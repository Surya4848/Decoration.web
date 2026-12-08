import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shubh-mangalam-api-"));
process.env.NODE_ENV = "test";
process.env.PORT = "3001";
process.env.ADMIN_AUTH_FILE = path.join(tempDir, "admin-auth.json");
process.env.DB_DIR = path.join(tempDir, "data");
process.env.UPLOADS_DIR = path.join(tempDir, "uploads");
process.env.ADMIN_SETUP_KEY = "";
for (const key of ["TRUST_PROXY", "TLS_KEY_PATH", "TLS_CERT_PATH", "PUBLIC_ORIGIN"]) delete process.env[key];

const { app } = await import("../server.js");

test("API enforces same-origin writes, admin CSRF, route access, and upload signatures", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const headers = { Origin: origin, "Content-Type": "application/json" };
  const crossOriginWrite = await fetch(`${origin}/api/inquiries`, {
    method: "POST",
    headers: { ...headers, Origin: "https://attacker.example" },
    body: JSON.stringify({ name: "Visitor", phone: "1234567890" }),
  });
  assert.equal(crossOriginWrite.status, 403);
  assert.equal(crossOriginWrite.headers.get("access-control-allow-origin"), null);
  const missingOrigin = await fetch(`${origin}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Visitor", phone: "1234567890" }),
  });
  assert.equal(missingOrigin.status, 403);

  const setupResponse = await fetch(`${origin}/api/auth/setup`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: "Test Admin",
      email: "security-test@example.com",
      password: "A-test-admin-password-123",
    }),
  });
  assert.equal(setupResponse.status, 201);
  const setCookies = setupResponse.headers.getSetCookie();
  const cookieHeader = setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
  const csrfToken = cookieHeader.match(/(?:^|;\s*)smd_csrf=([^;]+)/)?.[1];
  assert.ok(csrfToken);
  assert.match(setCookies.find((cookie) => cookie.startsWith("smd_admin=")), /HttpOnly/i);
  assert.match(setCookies.find((cookie) => cookie.startsWith("smd_admin=")), /SameSite=Strict/i);
  assert.match(setCookies.find((cookie) => cookie.startsWith("smd_csrf=")), /SameSite=Strict/i);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const failedLogin = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email: "security-test@example.com", password: "incorrect-password" }),
    });
    assert.equal(failedLogin.status, 401);
  }
  const lockedLogin = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: "security-test@example.com", password: "incorrect-password" }),
  });
  assert.equal(lockedLogin.status, 429);

  const adminState = await fetch(`${origin}/api/inquiries`, { headers: { Origin: origin } });
  assert.equal(adminState.status, 401);

  const featuredReview = await fetch(`${origin}/api/reviews`, {
    method: "POST",
    headers,
    body: JSON.stringify({ n: "Visitor", r: 5, t: "Attempted promotion", source: "featured" }),
  });
  assert.equal(featuredReview.status, 401);

  const categoriesResponse = await fetch(`${origin}/api/categories`);
  const categories = await categoriesResponse.json();
  const reorderUrl = `${origin}/api/categories/reorder`;
  const adminCookies = { Origin: origin, Cookie: cookieHeader, "Content-Type": "application/json" };
  const missingCsrf = await fetch(reorderUrl, {
    method: "PUT",
    headers: adminCookies,
    body: JSON.stringify({ ids: categories.map((category) => category.id) }),
  });
  assert.equal(missingCsrf.status, 403);

  const validAdminWrite = await fetch(reorderUrl, {
    method: "PUT",
    headers: { ...adminCookies, "X-CSRF-Token": csrfToken },
    body: JSON.stringify({ ids: categories.map((category) => category.id) }),
  });
  assert.equal(validAdminWrite.status, 200);

  const unauthenticatedOwnerPhoto = await fetch(`${origin}/api/settings/owner-photo`, {
    method: "PUT",
    headers: { Origin: origin },
  });
  assert.equal(unauthenticatedOwnerPhoto.status, 401);

  const ownerSettings = await fetch(`${origin}/api/settings`, {
    method: "PUT",
    headers: { ...adminCookies, "X-CSRF-Token": csrfToken },
    body: JSON.stringify({
      ownerHeading: "Meet Our Owner",
      ownerName: "Test Owner",
      ownerRole: "Owner",
      ownerDegree: "B Tech IT",
      ownerIntro: "A test profile introduction.",
      ownerSpecialties: "Weddings, Receptions",
    }),
  });
  assert.equal(ownerSettings.status, 200);
  assert.equal((await ownerSettings.json()).ownerName, "Test Owner");

  const ownerPhoto = new FormData();
  ownerPhoto.set(
    "media",
    new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=", "base64")], {
      type: "image/png",
    }),
    "owner.png"
  );
  const uploadedOwnerPhoto = await fetch(`${origin}/api/settings/owner-photo`, {
    method: "PUT",
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      "X-CSRF-Token": csrfToken,
    },
    body: ownerPhoto,
  });
  assert.equal(uploadedOwnerPhoto.status, 200);
  const uploadedPhotoSettings = await uploadedOwnerPhoto.json();
  assert.match(uploadedPhotoSettings.ownerPhotoUrl, /^\/uploads\/.+\.png$/);

  const ownerVideo = new FormData();
  ownerVideo.set(
    "media",
    new Blob([Buffer.from("000000186674797069736f6d0000020069736f6d69736f32", "hex")], {
      type: "video/mp4",
    }),
    "not-a-photo.mp4"
  );
  const rejectedOwnerVideo = await fetch(`${origin}/api/settings/owner-photo`, {
    method: "PUT",
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      "X-CSRF-Token": csrfToken,
    },
    body: ownerVideo,
  });
  assert.equal(rejectedOwnerVideo.status, 415);
  const photoSettingsAfterRejectedVideo = await fetch(`${origin}/api/settings`);
  assert.equal((await photoSettingsAfterRejectedVideo.json()).ownerPhotoUrl, uploadedPhotoSettings.ownerPhotoUrl);

  const removedOwnerPhoto = await fetch(`${origin}/api/settings/owner-photo`, {
    method: "DELETE",
    headers: { ...adminCookies, "X-CSRF-Token": csrfToken },
  });
  assert.equal(removedOwnerPhoto.status, 200);
  assert.equal((await removedOwnerPhoto.json()).ownerPhotoUrl, "");

  const fakeImage = new FormData();
  fakeImage.set("title", "Spoofed image");
  fakeImage.set("media", new Blob(["not an image"], { type: "image/png" }), "spoof.png");
  const spoofedUpload = await fetch(`${origin}/api/categories`, {
    method: "POST",
    headers: {
      Origin: origin,
      Cookie: cookieHeader,
      "X-CSRF-Token": csrfToken,
    },
    body: fakeImage,
  });
  assert.equal(spoofedUpload.status, 415);

  const securityHeaders = await fetch(`${origin}/api/health`);
  assert.equal(securityHeaders.headers.get("x-content-type-options"), "nosniff");
  assert.equal(securityHeaders.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.match(securityHeaders.headers.get("content-security-policy"), /object-src 'none'/);
});
