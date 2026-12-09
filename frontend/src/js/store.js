import { BASE_REVIEWS, CATEGORIES, WHATSAPP_NUMBER } from "./data.js";
import { clearAllMediaFiles, deleteMediaFile, saveMediaFile } from "./mediaDb.js";

const KEYS = {
  categories: "smd_categories",
  reviews: "myrev",
  baseReviews: "smd_base_reviews",
  inquiries: "smd_inquiries",
  settings: "smd_settings",
  reviewDone: "rvdone",
};

export const DEFAULT_SETTINGS = {
  brandName: "Jk.orchid",
  brandTag: "Decor",
  adminName: "Admin",
  whatsapp: WHATSAPP_NUMBER,
  whatsappUrl: "",
  phone1: "+91 90000 00000",
  facebook: "",
  instagram: "https://instagram.com/",
  gmail: "",
  siteFontFamily: "",
  sitePrimaryColor: "",
  siteAccentColor: "",
  heroTitle: "We Design Your Dream Day With Us!",
  heroSubtitle: "Mandaps, stages, garlands and florals crafted for your perfect wedding.",
  heroCta: "Book a Consultation",
  heroVideoUrl: "",
  heroVideoId: "",
  heroVideoType: "",
  heroAspectRatio: "auto",
  heroObjectFit: "cover",
  statYears: "20+",
  statEvents: "1500+",
  statHappiness: "100%",
  ownerHeading: "The Person Behind Your Celebrations",
  ownerName: "Surya",
  ownerRole: "Owner",
  ownerDegree: "B Tech IT",
  ownerIntro: "Thoughtful decoration for weddings and life's special celebrations.",
  ownerSpecialties: "Weddings, Receptions, Engagements, Baby showers, Birthdays, Corporate events",
  ownerPhotoUrl: "",
  ownerPhotoId: "",
  locationAddress: "",
  locationLat: "",
  locationLng: "",
  aboutHeading: "About Us",
  aboutIntro:
    "Welcome to {brand}, your trusted partner for over 20 years. We specialize in creating unforgettable moments for weddings, receptions, engagements, baby showers, birthdays and corporate events.",
  aboutDetails: "From traditional muhurtham stages to modern floral themes, every detail is planned with you.",
};

let backendOnline = false;
const state = {
  settings: { ...DEFAULT_SETTINGS },
  categories: [],
  reviews: [],
  inquiries: [],
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeCategory(cat, index = 0) {
  const slug = String(cat.title || `category-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    id: cat.id || `cat-${slug || index + 1}`,
    title: cat.title || "Untitled Category",
    colors: Array.isArray(cat.colors) && cat.colors.length === 2 ? [...cat.colors] : ["#f3e3b3", "#7a1c24"],
    coverMediaUrl: cat.coverMediaUrl || "",
    coverMediaId: cat.coverMediaId || "",
    coverMediaType: cat.coverMediaType || "",
    coverAspectRatio: cat.coverAspectRatio || "",
    coverObjectFit: cat.coverObjectFit === "contain" ? "contain" : "cover",
    items: Array.isArray(cat.items)
      ? cat.items.map((item) => ({
          ...item,
          aspectRatio: item.aspectRatio || "",
          objectFit: item.objectFit === "contain" ? "contain" : "cover",
        }))
      : [],
  };
}

function loadLocalState() {
  state.settings = { ...DEFAULT_SETTINGS, ...readJson(KEYS.settings, {}) };
  const localCats = readJson(KEYS.categories, null);
  const rawCats = Array.isArray(localCats) && localCats.length ? localCats : CATEGORIES;
  state.categories = rawCats.map((cat, idx) => normalizeCategory(cat, idx));

  const userRev = readJson(KEYS.reviews, []).map((r, i) => ({
    ...r,
    id: r.id || `rev-u-${i}`,
    source: "visitor",
  }));
  const baseSaved = readJson(KEYS.baseReviews, null);
  const baseRev = (Array.isArray(baseSaved) ? baseSaved : BASE_REVIEWS).map((r, i) => ({
    ...r,
    id: r.id || `rev-b-${i}`,
    source: "featured",
  }));
  state.reviews = [...userRev, ...baseRev];
  state.inquiries = readJson(KEYS.inquiries, []);
}

function persistLocalMirror() {
  writeJson(KEYS.settings, state.settings);
  writeJson(KEYS.categories, state.categories);
  writeJson(KEYS.inquiries, state.inquiries);
}

function csrfHeaders() {
  const csrfCookie = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("smd_csrf="));
  if (!csrfCookie) return {};
  return { "X-CSRF-Token": csrfCookie.slice("smd_csrf=".length) };
}

async function apiJson(url, options = {}) {
  const { headers: customHeaders = {}, ...requestOptions } = options;
  const res = await fetch(url, {
    ...requestOptions,
    headers: { "Content-Type": "application/json", ...csrfHeaders(), ...customHeaders },
  });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json();
}

export function isBackendOnline() {
  return backendOnline;
}

export async function hydrateStore() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) throw new Error("Backend unavailable");
    const data = await res.json();
    backendOnline = true;
    state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    state.categories = (Array.isArray(data.categories) ? data.categories : CATEGORIES).map((c, idx) =>
      normalizeCategory(c, idx)
    );
    state.reviews = Array.isArray(data.reviews) ? data.reviews : [];
    state.inquiries = Array.isArray(data.inquiries) ? data.inquiries : [];
    return true;
  } catch {
    backendOnline = false;
    loadLocalState();
    return false;
  }
}

export async function hydrateAdminStore() {
  const res = await fetch("/api/admin/state", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(res.status === 401 ? "Admin login has expired. Please sign in again." : "Could not load admin data.");
  }
  const data = await res.json();
  backendOnline = true;
  state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  state.categories = (Array.isArray(data.categories) ? data.categories : CATEGORIES).map((category, index) =>
    normalizeCategory(category, index)
  );
  state.reviews = Array.isArray(data.reviews) ? data.reviews : [];
  state.inquiries = Array.isArray(data.inquiries) ? data.inquiries : [];
  return true;
}

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...state.settings };
}

export async function saveSettings(next) {
  const merged = { ...DEFAULT_SETTINGS, ...state.settings, ...next };
  if (backendOnline) {
    state.settings = await apiJson("/api/settings", {
      method: "PUT",
      body: JSON.stringify(merged),
    });
  } else {
    state.settings = merged;
    persistLocalMirror();
  }
  return state.settings;
}

export async function uploadHeroMedia(file, { aspectRatio = "auto", objectFit = "cover" } = {}) {
  if (backendOnline) {
    const formData = new FormData();
    formData.append("media", file);
    formData.append("aspectRatio", aspectRatio);
    formData.append("objectFit", objectFit);
    const res = await fetch("/api/settings/hero-media", {
      method: "PUT",
      headers: csrfHeaders(),
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to upload homepage media.");
    state.settings = { ...DEFAULT_SETTINGS, ...data };
    return state.settings;
  }

  const saved = await saveMediaFile(file);
  const previousId = state.settings.heroVideoId;
  state.settings = {
    ...state.settings,
    heroVideoUrl: "",
    heroVideoId: saved.id,
    heroVideoType: saved.mediaType,
    heroAspectRatio: aspectRatio,
    heroObjectFit: objectFit,
  };
  persistLocalMirror();
  if (previousId) await deleteMediaFile(previousId);
  return state.settings;
}

export async function clearHeroMedia() {
  if (backendOnline) {
    const res = await fetch("/api/settings/hero-media", { method: "DELETE", headers: csrfHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to remove homepage media.");
    state.settings = { ...DEFAULT_SETTINGS, ...data };
    return state.settings;
  }

  if (state.settings.heroVideoId) await deleteMediaFile(state.settings.heroVideoId);
  state.settings = {
    ...state.settings,
    heroVideoUrl: "",
    heroVideoId: "",
    heroVideoType: "",
    heroAspectRatio: "auto",
    heroObjectFit: "cover",
  };
  persistLocalMirror();
  return state.settings;
}

export async function uploadOwnerPhoto(file) {
  if (backendOnline) {
    const formData = new FormData();
    formData.append("media", file);
    const res = await fetch("/api/settings/owner-photo", {
      method: "PUT",
      headers: csrfHeaders(),
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to upload the owner profile photo.");
    state.settings = { ...DEFAULT_SETTINGS, ...data };
    return state.settings;
  }

  const saved = await saveMediaFile(file);
  const previousId = state.settings.ownerPhotoId;
  state.settings = {
    ...state.settings,
    ownerPhotoUrl: "",
    ownerPhotoId: saved.id,
  };
  persistLocalMirror();
  if (previousId) await deleteMediaFile(previousId);
  return state.settings;
}

export async function clearOwnerPhoto() {
  if (backendOnline) {
    const res = await fetch("/api/settings/owner-photo", { method: "DELETE", headers: csrfHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to remove the owner profile photo.");
    state.settings = { ...DEFAULT_SETTINGS, ...data };
    return state.settings;
  }

  if (state.settings.ownerPhotoId) await deleteMediaFile(state.settings.ownerPhotoId);
  state.settings = { ...state.settings, ownerPhotoUrl: "", ownerPhotoId: "" };
  persistLocalMirror();
  return state.settings;
}

export function getCategories() {
  return state.categories;
}

export function getCategoryById(id) {
  return state.categories.find((cat) => cat.id === id) || null;
}

export async function createCategory({ title, colors, file, aspectRatio = "auto", objectFit = "cover" }) {
  if (backendOnline) {
    const fd = new FormData();
    fd.append("title", title);
    fd.append("color1", colors[0]);
    fd.append("color2", colors[1]);
    if (file) {
      fd.append("media", file);
      fd.append("aspectRatio", aspectRatio);
      fd.append("objectFit", objectFit);
    }
    const res = await fetch("/api/categories", { method: "POST", headers: csrfHeaders(), body: fd });
    if (!res.ok) throw new Error("Failed to create category");
    const created = normalizeCategory(await res.json());
    state.categories.push(created);
    return created;
  }

  let coverMediaId = "";
  let coverMediaType = "";
  if (file) {
    const saved = await saveMediaFile(file);
    coverMediaId = saved.id;
    coverMediaType = saved.mediaType;
  }
  const created = normalizeCategory({
    id: `cat-${Date.now().toString(36)}`,
    title,
    colors,
    coverMediaId,
    coverMediaType,
    coverAspectRatio: file ? aspectRatio : "",
    coverObjectFit: file ? objectFit : "cover",
    items: [],
  });
  state.categories.push(created);
  persistLocalMirror();
  return created;
}

export async function updateCategoryCover(
  categoryId,
  { file = null, clearCover = false, aspectRatio = "auto", objectFit = "cover" }
) {
  if (backendOnline) {
    const fd = new FormData();
    if (clearCover) fd.append("clearCover", "true");
    if (file) {
      fd.append("media", file);
      fd.append("aspectRatio", aspectRatio);
      fd.append("objectFit", objectFit);
    }
    const res = await fetch(`/api/categories/${encodeURIComponent(categoryId)}`, {
      method: "PUT",
      headers: csrfHeaders(),
      body: fd,
    });
    if (!res.ok) throw new Error("Failed to update cover");
    const updated = normalizeCategory(await res.json());
    state.categories = state.categories.map((c) => (c.id === categoryId ? updated : c));
    return updated;
  }

  const current = getCategoryById(categoryId);
  if (!current) return null;
  if (current.coverMediaId) await deleteMediaFile(current.coverMediaId);
  let coverMediaId = "";
  let coverMediaType = "";
  if (file && !clearCover) {
    const saved = await saveMediaFile(file);
    coverMediaId = saved.id;
    coverMediaType = saved.mediaType;
  }
  state.categories = state.categories.map((c) =>
    c.id === categoryId
      ? {
          ...c,
          coverMediaId,
          coverMediaType,
          coverAspectRatio: clearCover ? "" : file ? aspectRatio : c.coverAspectRatio,
          coverObjectFit: clearCover ? "cover" : file ? objectFit : c.coverObjectFit,
        }
      : c
  );
  persistLocalMirror();
  return getCategoryById(categoryId);
}

export async function reorderCategories(ids) {
  const map = new Map(state.categories.map((c) => [c.id, c]));
  const next = ids.map((id) => map.get(id)).filter(Boolean);
  state.categories = next;
  if (backendOnline) {
    state.categories = (
      await apiJson("/api/categories/reorder", {
        method: "PUT",
        body: JSON.stringify({ ids }),
      })
    ).map((c, idx) => normalizeCategory(c, idx));
  } else {
    persistLocalMirror();
  }
  return state.categories;
}

export async function deleteCategory(categoryId) {
  if (backendOnline) {
    await apiJson(`/api/categories/${encodeURIComponent(categoryId)}`, { method: "DELETE" });
    state.categories = state.categories.filter((c) => c.id !== categoryId);
    return;
  }
  const target = getCategoryById(categoryId);
  if (target?.coverMediaId) await deleteMediaFile(target.coverMediaId);
  for (const item of target?.items || []) {
    if (item.mediaId) await deleteMediaFile(item.mediaId);
  }
  state.categories = state.categories.filter((c) => c.id !== categoryId);
  persistLocalMirror();
}

export async function addCategoryItem(
  categoryId,
  { name, file, aspectRatio = "auto", objectFit = "cover" }
) {
  if (backendOnline) {
    const fd = new FormData();
    fd.append("name", name);
    fd.append("media", file);
    fd.append("aspectRatio", aspectRatio);
    fd.append("objectFit", objectFit);
    const res = await fetch(`/api/categories/${encodeURIComponent(categoryId)}/items`, {
      method: "POST",
      headers: csrfHeaders(),
      body: fd,
    });
    if (!res.ok) throw new Error("Failed to upload item");
    const item = await res.json();
    state.categories = state.categories.map((c) =>
      c.id === categoryId ? { ...c, items: [item, ...(c.items || [])] } : c
    );
    return item;
  }

  const saved = await saveMediaFile(file);
  const item = {
    id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    mediaId: saved.id,
    mediaType: saved.mediaType,
    aspectRatio,
    objectFit,
    createdAt: new Date().toISOString(),
  };
  state.categories = state.categories.map((c) =>
    c.id === categoryId ? { ...c, items: [item, ...(c.items || [])] } : c
  );
  persistLocalMirror();
  return item;
}

export async function removeCategoryItem(categoryId, itemId) {
  if (backendOnline) {
    await apiJson(
      `/api/categories/${encodeURIComponent(categoryId)}/items/${encodeURIComponent(itemId)}`,
      { method: "DELETE" }
    );
  } else {
    const cat = getCategoryById(categoryId);
    const target = (cat?.items || []).find((i) => i.id === itemId);
    if (target?.mediaId) await deleteMediaFile(target.mediaId);
  }
  state.categories = state.categories.map((c) =>
    c.id === categoryId ? { ...c, items: (c.items || []).filter((i) => i.id !== itemId) } : c
  );
  if (!backendOnline) persistLocalMirror();
}

export function getAllReviews() {
  return state.reviews;
}

export async function addReview({ n, r, t, source = "featured" }) {
  if (backendOnline) {
    const created = await apiJson("/api/reviews", {
      method: "POST",
      body: JSON.stringify({ n, r, t, source }),
    });
    state.reviews.unshift(created);
    return created;
  }
  const created = {
    id: `rev-${Date.now().toString(36)}`,
    n,
    r,
    t,
    source,
  };
  state.reviews.unshift(created);
  writeJson(
    KEYS.reviews,
    state.reviews.filter((item) => item.source === "visitor")
  );
  writeJson(
    KEYS.baseReviews,
    state.reviews.filter((item) => item.source !== "visitor")
  );
  return created;
}

export async function deleteReview(reviewId) {
  if (backendOnline) {
    await apiJson(`/api/reviews/${encodeURIComponent(reviewId)}`, { method: "DELETE" });
  }
  state.reviews = state.reviews.filter((r) => r.id !== reviewId);
  if (!backendOnline) {
    writeJson(
      KEYS.reviews,
      state.reviews.filter((item) => item.source === "visitor")
    );
    writeJson(
      KEYS.baseReviews,
      state.reviews.filter((item) => item.source !== "visitor")
    );
  }
}

export function getInquiries() {
  return state.inquiries;
}

export async function addInquiry(entry) {
  if (backendOnline) {
    const created = await apiJson("/api/inquiries", {
      method: "POST",
      body: JSON.stringify(entry),
    });
    state.inquiries.unshift(created);
    return created;
  }
  const created = {
    id: `inq-${Date.now().toString(36)}`,
    name: entry.name || "",
    phone: entry.phone || "",
    date: entry.date || "",
    message: entry.message || "",
    status: entry.status || "New",
    createdAt: new Date().toISOString(),
  };
  state.inquiries.unshift(created);
  persistLocalMirror();
  return created;
}

export async function updateInquiryStatus(inquiryId, status) {
  if (backendOnline) {
    await apiJson(`/api/inquiries/${encodeURIComponent(inquiryId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  }
  state.inquiries = state.inquiries.map((i) => (i.id === inquiryId ? { ...i, status } : i));
  if (!backendOnline) persistLocalMirror();
}

export async function deleteInquiry(inquiryId) {
  if (backendOnline) {
    await apiJson(`/api/inquiries/${encodeURIComponent(inquiryId)}`, { method: "DELETE" });
  }
  state.inquiries = state.inquiries.filter((i) => i.id !== inquiryId);
  if (!backendOnline) persistLocalMirror();
}

export function resetReviewPrompt() {
  try {
    localStorage.removeItem(KEYS.reviewDone);
    return true;
  } catch {
    return false;
  }
}

export function exportAllData() {
  return {
    exportedAt: new Date().toISOString(),
    settings: getSettings(),
    categories: getCategories(),
    reviews: getAllReviews(),
    inquiries: getInquiries(),
  };
}

export async function importAllData(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid backup file format.");
  }
  if (backendOnline) {
    const data = await apiJson("/api/import", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    state.categories = (data.categories || []).map((c, idx) => normalizeCategory(c, idx));
    state.reviews = data.reviews || [];
    state.inquiries = data.inquiries || [];
    return;
  }
  if (payload.settings) state.settings = { ...DEFAULT_SETTINGS, ...payload.settings };
  if (Array.isArray(payload.categories)) {
    state.categories = payload.categories.map((c, idx) => normalizeCategory(c, idx));
  }
  if (Array.isArray(payload.reviews)) state.reviews = payload.reviews;
  if (Array.isArray(payload.inquiries)) state.inquiries = payload.inquiries;
  persistLocalMirror();
}

export async function resetAllData() {
  if (backendOnline) {
    const data = await apiJson("/api/reset", { method: "POST" });
    state.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
    state.categories = (data.categories || []).map((c, idx) => normalizeCategory(c, idx));
    state.reviews = data.reviews || [];
    state.inquiries = data.inquiries || [];
    return;
  }
  await clearAllMediaFiles();
  Object.values(KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // Ignore storage failures
    }
  });
  loadLocalState();
}
