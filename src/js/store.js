import { BASE_REVIEWS, CATEGORIES, WHATSAPP_NUMBER } from "./data.js";

const KEYS = {
  categories: "smd_categories",
  reviews: "myrev",
  baseReviews: "smd_base_reviews",
  inquiries: "smd_inquiries",
  settings: "smd_settings",
  reviewDone: "rvdone",
};

export const DEFAULT_SETTINGS = {
  adminName: "Admin",
  whatsapp: WHATSAPP_NUMBER,
  phone1: "+91 90000 00000",
  phone2: "+91 90000 00001",
  instagram: "https://instagram.com/",
  heroTitle: "We Design Your Dream Day With Us!",
  heroSubtitle: "Mandaps, stages, garlands and florals crafted for your perfect wedding.",
  heroCta: "Book a Consultation",
  statYears: "20+",
  statEvents: "1500+",
  statHappiness: "100%",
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

export function getSettings() {
  const saved = readJson(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(next) {
  return writeJson(KEYS.settings, { ...DEFAULT_SETTINGS, ...next });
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
    coverMediaId: cat.coverMediaId || "",
    coverMediaType: cat.coverMediaType || "",
    items: Array.isArray(cat.items) ? cat.items : [],
  };
}

export function getCategories() {
  const saved = readJson(KEYS.categories, null);
  const base = Array.isArray(saved) && saved.length ? saved : CATEGORIES;
  return base.map((cat, idx) => normalizeCategory(cat, idx));
}

export function saveCategories(list) {
  return writeJson(
    KEYS.categories,
    list.map((cat, idx) => normalizeCategory(cat, idx))
  );
}

export function getCategoryById(id) {
  return getCategories().find((cat) => cat.id === id) || null;
}

export function updateCategory(id, patch) {
  const next = getCategories().map((cat) => (cat.id === id ? { ...cat, ...patch } : cat));
  saveCategories(next);
  return next.find((cat) => cat.id === id) || null;
}

export function addCategoryItem(categoryId, item) {
  const entry = {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: item.name || "Untitled",
    mediaId: item.mediaId || "",
    mediaType: item.mediaType || "image",
    createdAt: new Date().toISOString(),
  };
  const next = getCategories().map((cat) =>
    cat.id === categoryId ? { ...cat, items: [entry, ...(cat.items || [])] } : cat
  );
  saveCategories(next);
  return entry;
}

export function removeCategoryItem(categoryId, itemId) {
  const next = getCategories().map((cat) =>
    cat.id === categoryId
      ? { ...cat, items: (cat.items || []).filter((item) => item.id !== itemId) }
      : cat
  );
  saveCategories(next);
}

export function getUserReviews() {
  const saved = readJson(KEYS.reviews, []);
  return Array.isArray(saved) ? saved : [];
}

export function saveUserReviews(list) {
  return writeJson(KEYS.reviews, list);
}

export function getBaseReviews() {
  const saved = readJson(KEYS.baseReviews, null);
  return Array.isArray(saved) ? saved : BASE_REVIEWS.map((r) => ({ ...r }));
}

export function saveBaseReviews(list) {
  return writeJson(KEYS.baseReviews, list);
}

export function getAllReviews() {
  const user = getUserReviews().map((r, i) => ({ ...r, source: "visitor", idx: i }));
  const base = getBaseReviews().map((r, i) => ({ ...r, source: "featured", idx: i }));
  return [...user, ...base];
}

export function getInquiries() {
  const saved = readJson(KEYS.inquiries, []);
  return Array.isArray(saved) ? saved : [];
}

export function saveInquiries(list) {
  return writeJson(KEYS.inquiries, list);
}

export function addInquiry(entry) {
  const list = getInquiries();
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: entry.name || "",
    phone: entry.phone || "",
    date: entry.date || "",
    message: entry.message || "",
    status: entry.status || "New",
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  saveInquiries(list);
  return item;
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
    userReviews: getUserReviews(),
    baseReviews: getBaseReviews(),
    inquiries: getInquiries(),
  };
}

export function importAllData(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid backup file format.");
  }
  if (payload.settings && typeof payload.settings === "object") {
    saveSettings(payload.settings);
  }
  if (Array.isArray(payload.categories)) {
    saveCategories(payload.categories);
  }
  if (Array.isArray(payload.userReviews)) {
    saveUserReviews(payload.userReviews);
  }
  if (Array.isArray(payload.baseReviews)) {
    saveBaseReviews(payload.baseReviews);
  }
  if (Array.isArray(payload.inquiries)) {
    saveInquiries(payload.inquiries);
  }
}

export function resetAllData() {
  try {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}
