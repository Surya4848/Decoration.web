import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const AUTH_FILE = path.resolve(
  process.env.ADMIN_AUTH_FILE || path.join(import.meta.dirname, "data", "admin-auth.json")
);
const PASSWORD_BYTES = 64;

function readAccount() {
  if (!fs.existsSync(AUTH_FILE)) return null;
  return JSON.parse(fs.readFileSync(AUTH_FILE, "utf8"));
}

function writeAccount(account) {
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
  fs.writeFileSync(AUTH_FILE, JSON.stringify(account, null, 2), { encoding: "utf8", mode: 0o600 });
}

function normalizedEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  return email;
}

function validatedName(value) {
  const name = String(value || "").trim();
  if (!name || name.length > 80) throw new Error("Name must be between 1 and 80 characters.");
  return name;
}

function validatedPassword(value) {
  if (typeof value !== "string" || value.length < 10 || value.length > 128) {
    throw new Error("Password must be between 10 and 128 characters.");
  }
  return value;
}

async function passwordHash(password, salt) {
  return scrypt(password, salt, PASSWORD_BYTES);
}

function publicProfile(account) {
  if (!account) return null;
  return {
    name: account.name,
    email: account.email,
    logoDataUrl: account.logoDataUrl || "",
  };
}

export function hasAdminAccount() {
  return Boolean(readAccount());
}

export async function createAdminAccount({ name, email, password }) {
  if (readAccount()) throw new Error("An admin account already exists.");
  const salt = randomBytes(16).toString("hex");
  const account = {
    name: validatedName(name),
    email: normalizedEmail(email),
    salt,
    passwordHash: (await passwordHash(validatedPassword(password), salt)).toString("hex"),
    logoDataUrl: "",
    createdAt: new Date().toISOString(),
  };
  if (readAccount()) throw new Error("An admin account already exists.");
  writeAccount(account);
  return publicProfile(account);
}

export async function authenticateAdmin(emailValue, password) {
  const account = readAccount();
  const email = String(emailValue || "").trim().toLowerCase();
  if (!account || email !== account.email || typeof password !== "string") {
    await passwordHash(String(password || ""), "admin-login-dummy-salt");
    return null;
  }

  const actual = await passwordHash(password, account.salt);
  const expected = Buffer.from(account.passwordHash, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return publicProfile(account);
}

function validatedLogo(value) {
  if (value === "") return "";
  if (typeof value !== "string" || value.length > 1_500_000) {
    throw new Error("Profile logo must be an image smaller than 1 MB.");
  }
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");

  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 1_000_000) throw new Error("Profile logo must be smaller than 1 MB.");
  const validSignature = {
    png: bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    jpeg: bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    webp: bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
    gif: /^GIF8[79]a$/.test(bytes.toString("ascii", 0, 6)),
  }[match[1]];
  if (!validSignature) throw new Error("The selected file is not a valid image.");
  return value;
}

export async function updateAdminProfile({
  name,
  email,
  currentPassword,
  newPassword,
  logoDataUrl,
}) {
  const account = readAccount();
  if (!account) throw new Error("Admin account is not configured.");

  account.name = validatedName(name);
  account.email = normalizedEmail(email);
  if (logoDataUrl !== undefined) account.logoDataUrl = validatedLogo(logoDataUrl);

  if (newPassword) {
    const currentHash = await passwordHash(String(currentPassword || ""), account.salt);
    const expectedHash = Buffer.from(account.passwordHash, "hex");
    if (currentHash.length !== expectedHash.length || !timingSafeEqual(currentHash, expectedHash)) {
      throw new Error("Current password is incorrect.");
    }
    const salt = randomBytes(16).toString("hex");
    account.salt = salt;
    account.passwordHash = (await passwordHash(validatedPassword(newPassword), salt)).toString("hex");
  }

  writeAccount(account);
  return publicProfile(account);
}

const sessions = new Map();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function createAdminSession() {
  const now = Date.now();
  for (const [token, expiresAt] of sessions) {
    if (expiresAt <= now) sessions.delete(token);
  }
  const token = randomBytes(32).toString("hex");
  sessions.set(token, now + SESSION_TTL_MS);
  return { token, maxAgeSeconds: SESSION_TTL_MS / 1000 };
}

export function isAdminSessionValid(token) {
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function removeAdminSession(token) {
  sessions.delete(token);
}

export function removeAllAdminSessions() {
  sessions.clear();
}

export function getPublicAdminProfile() {
  return publicProfile(readAccount());
}
