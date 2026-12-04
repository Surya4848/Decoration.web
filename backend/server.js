import path from "node:path";
import { timingSafeEqual } from "node:crypto";
import express from "express";
import multer from "multer";
import {
  authenticateAdmin,
  createAdminAccount,
  createAdminSession,
  getPublicAdminProfile,
  hasAdminAccount,
  isAdminSessionValid,
  removeAllAdminSessions,
  removeAdminSession,
  updateAdminProfile,
} from "./auth.js";
import {
  clearAllUploads,
  deleteUploadFile,
  ensureStorage,
  getDefaultDb,
  readDb,
  UPLOADS_DIR,
  writeDb,
} from "./db.js";

ensureStorage();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

function sessionToken(req) {
  const cookies = String(req.headers.cookie || "").split(";");
  const item = cookies.find((cookie) => cookie.trim().startsWith("smd_admin="));
  return item ? item.trim().slice("smd_admin=".length) : "";
}

function requireAdmin(req, res, next) {
  if (!isAdminSessionValid(sessionToken(req))) {
    res.status(401).json({ error: "Admin login required." });
    return;
  }
  next();
}

function setSessionCookie(res, session) {
  res.cookie("smd_admin", session.token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api",
    maxAge: session.maxAgeSeconds * 1000,
  });
}

const loginFailures = new Map();
function limitLoginAttempts(req, res, next) {
  const now = Date.now();
  for (const [storedKey, storedEntry] of loginFailures) {
    if (now - storedEntry.updatedAt >= 15 * 60 * 1000) loginFailures.delete(storedKey);
  }
  if (loginFailures.size > 5000) {
    const oldestKey = loginFailures.keys().next().value;
    if (oldestKey) loginFailures.delete(oldestKey);
  }
  const email = String(req.body?.email || "").trim().toLowerCase();
  const key = `${req.ip}:${email}`;
  const entry = loginFailures.get(key);
  if (entry && entry.lockedUntil > now) {
    res.set("Retry-After", String(Math.ceil((entry.lockedUntil - now) / 1000)));
    res.status(429).json({ error: "Too many login attempts. Try again later." });
    return;
  }
  res.locals.loginFailureKey = key;
  next();
}

function recordLoginFailure(key) {
  const current = loginFailures.get(key);
  const recent = current && Date.now() - current.updatedAt < 15 * 60 * 1000 ? current : null;
  const failures = (recent?.failures || 0) + 1;
  loginFailures.set(key, {
    failures: failures >= 5 ? 0 : failures,
    lockedUntil: failures >= 5 ? Date.now() + 15 * 60 * 1000 : 0,
    updatedAt: Date.now(),
  });
}

function clearLoginFailures(key) {
  loginFailures.delete(key);
}

function loopbackRequest(req) {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)) return false;
  const origin = req.get("origin");
  if (!origin) return true;
  try {
    return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function validSetupKey(req, value) {
  const expected = process.env.ADMIN_SETUP_KEY;
  if (!expected) return loopbackRequest(req);
  if (typeof value !== "string") return false;
  const actualBytes = Buffer.from(value);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/");
    cb(ok ? null : new Error("Only image and video files are allowed."), ok);
  },
});

function mediaTypeFromFile(file) {
  return file?.mimetype?.startsWith("video/") ? "video" : "image";
}

function aspectRatioFrom(value) {
  const allowed = new Set(["auto", "16:9", "4:3", "3:2", "1:1", "9:16"]);
  const ratio = String(value || "auto");
  return allowed.has(ratio) ? ratio : "auto";
}

function objectFitFrom(value) {
  return value === "contain" ? "contain" : "cover";
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/auth/status", (req, res) => {
  res.set("Cache-Control", "no-store");
  const configured = hasAdminAccount();
  const profile = isAdminSessionValid(sessionToken(req)) ? getPublicAdminProfile() : null;
  res.json({
    configured,
    setupKeyRequired: Boolean(process.env.ADMIN_SETUP_KEY),
    authenticated: Boolean(profile),
    profile,
  });
});

app.post("/api/auth/setup", async (req, res) => {
  if (!validSetupKey(req, req.body?.setupKey)) {
    res.status(403).json({ error: "Admin setup is restricted to the local computer or requires the setup key." });
    return;
  }
  try {
    const profile = await createAdminAccount(req.body || {});
    setSessionCookie(res, createAdminSession());
    res.status(201).json({ profile });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/auth/login", limitLoginAttempts, async (req, res) => {
  try {
    const profile = await authenticateAdmin(req.body?.email, req.body?.password);
    if (!profile) {
      recordLoginFailure(res.locals.loginFailureKey);
      res.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    clearLoginFailures(res.locals.loginFailureKey);
    setSessionCookie(res, createAdminSession());
    res.set("Cache-Control", "no-store");
    res.json({ profile });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  removeAdminSession(sessionToken(req));
  res.clearCookie("smd_admin", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/api",
  });
  res.json({ ok: true });
});

app.get("/api/auth/profile", requireAdmin, (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(getPublicAdminProfile());
});

app.put("/api/auth/profile", requireAdmin, async (req, res) => {
  try {
    const passwordChanged = Boolean(req.body?.newPassword);
    const profile = await updateAdminProfile(req.body || {});
    if (passwordChanged) {
      removeAllAdminSessions();
      setSessionCookie(res, createAdminSession());
    }
    res.set("Cache-Control", "no-store");
    res.json({ profile });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/api/state", (_req, res) => {
  const { settings, categories, reviews } = readDb();
  res.json({ settings, categories, reviews });
});

app.get("/api/admin/state", requireAdmin, (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readDb());
});

// Settings
app.get("/api/settings", (_req, res) => {
  res.json(readDb().settings);
});

app.put("/api/settings", requireAdmin, (req, res) => {
  const db = readDb();
  db.settings = { ...db.settings, ...(req.body || {}) };
  writeDb(db);
  res.json(db.settings);
});

app.put("/api/settings/hero-media", requireAdmin, upload.single("media"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "A picture or video file is required." });
    return;
  }

  const db = readDb();
  const previousUrl = db.settings.heroVideoUrl;
  db.settings = {
    ...db.settings,
    heroVideoUrl: `/uploads/${req.file.filename}`,
    heroVideoType: mediaTypeFromFile(req.file),
    heroAspectRatio: aspectRatioFrom(req.body?.aspectRatio),
    heroObjectFit: objectFitFrom(req.body?.objectFit),
  };
  writeDb(db);
  deleteUploadFile(previousUrl);
  res.json(db.settings);
});

app.delete("/api/settings/hero-media", requireAdmin, (_req, res) => {
  const db = readDb();
  deleteUploadFile(db.settings.heroVideoUrl);
  db.settings = {
    ...db.settings,
    heroVideoUrl: "",
    heroVideoType: "",
    heroAspectRatio: "auto",
    heroObjectFit: "cover",
  };
  writeDb(db);
  res.json(db.settings);
});

// Categories
app.get("/api/categories", (_req, res) => {
  res.json(readDb().categories);
});

app.post("/api/categories", requireAdmin, upload.single("media"), (req, res) => {
  const title = String(req.body?.title || "").trim();
  if (!title) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    res.status(400).json({ error: "Category title is required." });
    return;
  }

  const db = readDb();
  const color1 = String(req.body?.color1 || "#f3e3b3");
  const color2 = String(req.body?.color2 || "#7a1c24");

  const category = {
    id: `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title,
    colors: [color1, color2],
    coverMediaUrl: req.file ? `/uploads/${req.file.filename}` : "",
    coverMediaType: req.file ? mediaTypeFromFile(req.file) : "",
    coverAspectRatio: req.file ? aspectRatioFrom(req.body?.aspectRatio) : "auto",
    coverObjectFit: req.file ? objectFitFrom(req.body?.objectFit) : "cover",
    items: [],
  };

  db.categories.push(category);
  writeDb(db);
  res.status(201).json(category);
});

app.put("/api/categories/reorder", requireAdmin, (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids)) {
    res.status(400).json({ error: "ids array is required." });
    return;
  }
  const db = readDb();
  const map = new Map(db.categories.map((c) => [c.id, c]));
  const reordered = ids.map((id) => map.get(id)).filter(Boolean);
  db.categories.forEach((c) => {
    if (!ids.includes(c.id)) reordered.push(c);
  });
  db.categories = reordered;
  writeDb(db);
  res.json(db.categories);
});

app.put("/api/categories/:id", requireAdmin, upload.single("media"), (req, res) => {
  const db = readDb();
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    res.status(404).json({ error: "Category not found." });
    return;
  }

  const current = db.categories[idx];
  const next = { ...current };

  if (req.body?.title) next.title = String(req.body.title).trim();
  if (req.body?.color1 && req.body?.color2) {
    next.colors = [String(req.body.color1), String(req.body.color2)];
  }
  if (req.body?.clearCover === "true") {
    deleteUploadFile(current.coverMediaUrl);
    next.coverMediaUrl = "";
    next.coverMediaType = "";
    next.coverAspectRatio = "auto";
    next.coverObjectFit = "cover";
  }
  if (req.file) {
    deleteUploadFile(current.coverMediaUrl);
    next.coverMediaUrl = `/uploads/${req.file.filename}`;
    next.coverMediaType = mediaTypeFromFile(req.file);
    next.coverAspectRatio = aspectRatioFrom(req.body?.aspectRatio);
    next.coverObjectFit = objectFitFrom(req.body?.objectFit);
  }

  db.categories[idx] = next;
  writeDb(db);
  res.json(next);
});

app.delete("/api/categories/:id", requireAdmin, (req, res) => {
  const db = readDb();
  if (db.categories.length <= 1) {
    res.status(400).json({ error: "At least one category must remain." });
    return;
  }
  const target = db.categories.find((c) => c.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: "Category not found." });
    return;
  }

  deleteUploadFile(target.coverMediaUrl);
  (target.items || []).forEach((item) => deleteUploadFile(item.mediaUrl));

  db.categories = db.categories.filter((c) => c.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Category items (picture / video uploads inside a category)
app.post("/api/categories/:id/items", requireAdmin, upload.single("media"), (req, res) => {
  const db = readDb();
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    res.status(404).json({ error: "Category not found." });
    return;
  }

  const name = String(req.body?.name || "").trim();
  if (!name || !req.file) {
    if (req.file) deleteUploadFile(`/uploads/${req.file.filename}`);
    res.status(400).json({ error: "Item name and picture/video file are required." });
    return;
  }

  const item = {
    id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    mediaUrl: `/uploads/${req.file.filename}`,
    mediaType: mediaTypeFromFile(req.file),
    aspectRatio: aspectRatioFrom(req.body?.aspectRatio),
    objectFit: objectFitFrom(req.body?.objectFit),
    createdAt: new Date().toISOString(),
  };

  const cat = db.categories[idx];
  cat.items = [item, ...(cat.items || [])];
  writeDb(db);
  res.status(201).json(item);
});

app.delete("/api/categories/:id/items/:itemId", requireAdmin, (req, res) => {
  const db = readDb();
  const cat = db.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    res.status(404).json({ error: "Category not found." });
    return;
  }
  const target = (cat.items || []).find((i) => i.id === req.params.itemId);
  if (!target) {
    res.status(404).json({ error: "Item not found." });
    return;
  }
  deleteUploadFile(target.mediaUrl);
  cat.items = (cat.items || []).filter((i) => i.id !== req.params.itemId);
  writeDb(db);
  res.json({ ok: true });
});

// Reviews
app.get("/api/reviews", (_req, res) => {
  res.json(readDb().reviews);
});

app.post("/api/reviews", (req, res) => {
  const n = String(req.body?.n || "").trim();
  const r = Math.max(1, Math.min(5, Number(req.body?.r) || 5));
  const t = String(req.body?.t || "").trim();
  const source = req.body?.source === "visitor" ? "visitor" : "featured";
  if (!n || !t) {
    res.status(400).json({ error: "Reviewer name and text are required." });
    return;
  }
  const db = readDb();
  const entry = {
    id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    n,
    r,
    t,
    source,
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(entry);
  writeDb(db);
  res.status(201).json(entry);
});

app.delete("/api/reviews/:id", requireAdmin, (req, res) => {
  const db = readDb();
  db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Inquiries
app.get("/api/inquiries", requireAdmin, (_req, res) => {
  res.json(readDb().inquiries);
});

app.post("/api/inquiries", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const phone = String(req.body?.phone || "").trim();
  if (!name || !phone) {
    res.status(400).json({ error: "Name and phone are required." });
    return;
  }
  const db = readDb();
  const entry = {
    id: `inq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    phone,
    date: String(req.body?.date || ""),
    message: String(req.body?.message || "").trim(),
    status: ["New", "Contacted", "Booked"].includes(req.body?.status) ? req.body.status : "New",
    createdAt: new Date().toISOString(),
  };
  db.inquiries.unshift(entry);
  writeDb(db);
  res.status(201).json(entry);
});

app.patch("/api/inquiries/:id", requireAdmin, (req, res) => {
  const db = readDb();
  const item = db.inquiries.find((i) => i.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: "Inquiry not found." });
    return;
  }
  if (["New", "Contacted", "Booked"].includes(req.body?.status)) {
    item.status = req.body.status;
  }
  writeDb(db);
  res.json(item);
});

app.delete("/api/inquiries/:id", requireAdmin, (req, res) => {
  const db = readDb();
  db.inquiries = db.inquiries.filter((i) => i.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Backup / Restore / Reset
app.get("/api/export", requireAdmin, (_req, res) => {
  res.json({ exportedAt: new Date().toISOString(), ...readDb() });
});

app.post("/api/import", requireAdmin, (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== "object") {
    res.status(400).json({ error: "Invalid JSON payload." });
    return;
  }
  const current = readDb();
  const next = {
    settings: payload.settings ? { ...current.settings, ...payload.settings } : current.settings,
    categories: Array.isArray(payload.categories) ? payload.categories : current.categories,
    reviews: Array.isArray(payload.reviews) ? payload.reviews : current.reviews,
    inquiries: Array.isArray(payload.inquiries) ? payload.inquiries : current.inquiries,
  };
  writeDb(next);
  res.json(next);
});

app.post("/api/reset", requireAdmin, (_req, res) => {
  clearAllUploads();
  const defaults = writeDb(getDefaultDb());
  res.json(defaults);
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err?.message || "Bad request" });
});

app.listen(PORT, () => {
  console.log(`Shubh Mangalam backend listening on http://localhost:${PORT}`);
});
