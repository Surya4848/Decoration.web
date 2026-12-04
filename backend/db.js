import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(import.meta.dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
export const UPLOADS_DIR = path.resolve(import.meta.dirname, "uploads");

export const DEFAULT_CATEGORIES = [
  { id: "cat-premium-decorations", title: "Premium Decorations", colors: ["#f3e3b3", "#d9b53f"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-gold-decorations", title: "Gold Decorations", colors: ["#fff1c1", "#b8901c"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-silver-decorations", title: "Silver Decorations", colors: ["#e6e6ea", "#8c8c99"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-muhurtham-stage", title: "Muhurtham Stage", colors: ["#ffd9a8", "#c4561a"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-maalai-garlands", title: "Maalai Garlands", colors: ["#ffc4cf", "#b2234c"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-reception-stage", title: "Reception Stage", colors: ["#e9d5ff", "#7a3fb0"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-haldi-mehendi", title: "Haldi & Mehendi", colors: ["#d9f2b4", "#5f9a1f"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-outdoor-decoration", title: "Outdoor Decoration", colors: ["#c9ecf5", "#2f8aa6"], coverMediaUrl: "", coverMediaType: "", items: [] },
  { id: "cat-balloon-birthday", title: "Balloon & Birthday", colors: ["#ffe0b8", "#e0771c"], coverMediaUrl: "", coverMediaType: "", items: [] },
];

export const DEFAULT_REVIEWS = [
  {
    id: "rev-base-1",
    n: "Priya & Karthik",
    r: 5,
    t: "Our wedding stage looked like a dream. Every detail was perfect and the team was so patient with us.",
    source: "featured",
  },
  {
    id: "rev-base-2",
    n: "Meena Rajan",
    r: 5,
    t: "Beautiful garlands and a grand muhurtham stage. All our guests kept asking who did the decoration!",
    source: "featured",
  },
  {
    id: "rev-base-3",
    n: "Suresh Kumar",
    r: 4,
    t: "Very professional work, delivered on time. The reception decoration was elegant and well planned.",
    source: "featured",
  },
];

export const DEFAULT_SETTINGS = {
  brandName: "Shubh Mangalam",
  brandTag: "Decor",
  adminName: "Admin",
  whatsapp: "919000000000",
  phone1: "+91 90000 00000",
  phone2: "+91 90000 00001",
  instagram: "https://instagram.com/",
  siteFontFamily: "",
  sitePrimaryColor: "",
  siteAccentColor: "",
  heroTitle: "We Design Your Dream Day With Us!",
  heroSubtitle: "Mandaps, stages, garlands and florals crafted for your perfect wedding.",
  heroCta: "Book a Consultation",
  heroVideoUrl: "",
  heroVideoType: "",
  heroAspectRatio: "auto",
  heroObjectFit: "cover",
  statYears: "20+",
  statEvents: "1500+",
  statHappiness: "100%",
};

export function getDefaultDb() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, colors: [...c.colors], items: [] })),
    reviews: DEFAULT_REVIEWS.map((r) => ({ ...r })),
    inquiries: [],
  };
}

export function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(getDefaultDb(), null, 2), "utf8");
  }
}

export function readDb() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      categories: Array.isArray(parsed.categories) ? parsed.categories : getDefaultDb().categories,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : getDefaultDb().reviews,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch {
    return getDefaultDb();
  }
}

export function writeDb(data) {
  ensureStorage();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf8");
  return data;
}

export function deleteUploadFile(mediaUrl) {
  if (!mediaUrl || typeof mediaUrl !== "string" || !mediaUrl.startsWith("/uploads/")) return;
  const filename = path.basename(mediaUrl);
  const fullPath = path.resolve(UPLOADS_DIR, filename);
  if (!fullPath.startsWith(UPLOADS_DIR)) return;
  try {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch {
    // Ignore file cleanup failures
  }
}

export function clearAllUploads() {
  ensureStorage();
  try {
    for (const name of fs.readdirSync(UPLOADS_DIR)) {
      const target = path.join(UPLOADS_DIR, name);
      if (fs.statSync(target).isFile()) {
        fs.unlinkSync(target);
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}
