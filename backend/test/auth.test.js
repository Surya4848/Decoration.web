import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shubh-mangalam-auth-"));
process.env.ADMIN_AUTH_FILE = path.join(tempDir, "admin-auth.json");

const {
  authenticateAdmin,
  createAdminAccount,
  createAdminSession,
  hasAdminAccount,
  isAdminSessionValid,
  removeAdminSession,
  updateAdminProfile,
} = await import("../auth.js");

test("admin account setup, password changes, profile data, and sessions", async (t) => {
  t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

  assert.equal(hasAdminAccount(), false);
  const profile = await createAdminAccount({
    name: "Wedding Admin",
    email: "Admin@Example.com",
    password: "A-strong-password-123",
  });
  assert.deepEqual(profile, { name: "Wedding Admin", email: "admin@example.com", logoDataUrl: "" });
  assert.equal(hasAdminAccount(), true);

  const storedAccount = JSON.parse(fs.readFileSync(process.env.ADMIN_AUTH_FILE, "utf8"));
  assert.equal(storedAccount.passwordHash.includes("A-strong-password-123"), false);
  assert.ok(await authenticateAdmin("ADMIN@example.com", "A-strong-password-123"));
  assert.equal(await authenticateAdmin("admin@example.com", "incorrect-password"), null);

  await assert.rejects(
    updateAdminProfile({
      name: "New Name",
      email: "new@example.com",
      currentPassword: "wrong-current-password",
      newPassword: "A-new-strong-password-123",
    }),
    /Current password is incorrect/
  );

  const updated = await updateAdminProfile({
    name: "New Name",
    email: "new@example.com",
    currentPassword: "A-strong-password-123",
    newPassword: "A-new-strong-password-123",
    logoDataUrl: "data:image/png;base64,iVBORw0KGgo=",
  });
  assert.equal(updated.name, "New Name");
  assert.equal(updated.email, "new@example.com");
  assert.equal(updated.logoDataUrl, "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(await authenticateAdmin("new@example.com", "A-strong-password-123"), null);
  assert.ok(await authenticateAdmin("new@example.com", "A-new-strong-password-123"));

  const session = createAdminSession();
  assert.equal(isAdminSessionValid(session.token), true);
  removeAdminSession(session.token);
  assert.equal(isAdminSessionValid(session.token), false);

  await assert.rejects(
    createAdminAccount({
      name: "Another Admin",
      email: "another@example.com",
      password: "Another-strong-password-123",
    }),
    /already exists/
  );
});
