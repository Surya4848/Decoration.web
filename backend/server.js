import path from "node:path";
import cors from "cors";
import express from "express";
import multer from "multer";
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

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(UPLOADS_DIR));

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

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/state", (_req, res) => {
  res.json(readDb());
});

// Settings
app.get("/api/settings", (_req, res) => {
  res.json(readDb().settings);
});

app.put("/api/settings", (req, res) => {
  const db = readDb();
  db.settings = { ...db.settings, ...(req.body || {}) };
  writeDb(db);
  res.json(db.settings);
});

// Categories
app.get("/api/categories", (_req, res) => {
  res.json(readDb().categories);
});

app.post("/api/categories", upload.single("media"), (req, res) => {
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
    items: [],
  };

  db.categories.push(category);
  writeDb(db);
  res.status(201).json(category);
});

app.put("/api/categories/reorder", (req, res) => {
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

app.put("/api/categories/:id", upload.single("media"), (req, res) => {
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
  }
  if (req.file) {
    deleteUploadFile(current.coverMediaUrl);
    next.coverMediaUrl = `/uploads/${req.file.filename}`;
    next.coverMediaType = mediaTypeFromFile(req.file);
  }

  db.categories[idx] = next;
  writeDb(db);
  res.json(next);
});

app.delete("/api/categories/:id", (req, res) => {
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
app.post("/api/categories/:id/items", upload.single("media"), (req, res) => {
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
    createdAt: new Date().toISOString(),
  };

  const cat = db.categories[idx];
  cat.items = [item, ...(cat.items || [])];
  writeDb(db);
  res.status(201).json(item);
});

app.delete("/api/categories/:id/items/:itemId", (req, res) => {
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

app.delete("/api/reviews/:id", (req, res) => {
  const db = readDb();
  db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Inquiries
app.get("/api/inquiries", (_req, res) => {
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

app.patch("/api/inquiries/:id", (req, res) => {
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

app.delete("/api/inquiries/:id", (req, res) => {
  const db = readDb();
  db.inquiries = db.inquiries.filter((i) => i.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

// Backup / Restore / Reset
app.get("/api/export", (_req, res) => {
  res.json({ exportedAt: new Date().toISOString(), ...readDb() });
});

app.post("/api/import", (req, res) => {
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

app.post("/api/reset", (_req, res) => {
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
