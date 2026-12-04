async function authRequest(path, { method = "GET", body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

function showAuthError(message) {
  const error = document.getElementById("adm-auth-error");
  error.textContent = message;
  error.hidden = false;
}

function clearAuthError() {
  const error = document.getElementById("adm-auth-error");
  error.textContent = "";
  error.hidden = true;
}

export async function initializeAdminAuth(onAuthenticated) {
  const gate = document.getElementById("adm-auth-gate");
  const app = document.getElementById("adm-app");
  const loginForm = document.getElementById("adm-login-form");
  const setupForm = document.getElementById("adm-setup-form");
  const title = document.getElementById("adm-auth-title");
  const description = document.getElementById("adm-auth-description");

  gate.hidden = false;
  app.hidden = true;

  async function enterAdmin(profile) {
    clearAuthError();
    await onAuthenticated(profile);
    gate.hidden = true;
    app.hidden = false;
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthError();
    const submit = loginForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const { profile } = await authRequest("/api/auth/login", {
        method: "POST",
        body: {
          email: document.getElementById("adm-login-email").value,
          password: document.getElementById("adm-login-password").value,
        },
      });
      await enterAdmin(profile);
    } catch (error) {
      showAuthError(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  setupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthError();
    const password = document.getElementById("adm-setup-password").value;
    if (password !== document.getElementById("adm-setup-confirm").value) {
      showAuthError("The passwords do not match.");
      return;
    }
    const submit = setupForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const { profile } = await authRequest("/api/auth/setup", {
        method: "POST",
        body: {
          name: document.getElementById("adm-setup-name").value,
          email: document.getElementById("adm-setup-email").value,
          password,
          setupKey: document.getElementById("adm-setup-key").value,
        },
      });
      setupForm.reset();
      await enterAdmin(profile);
    } catch (error) {
      showAuthError(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  try {
    const status = await authRequest("/api/auth/status");
    if (status.authenticated && status.profile) {
      await enterAdmin(status.profile);
      return;
    }
    if (status.configured) {
      title.textContent = "Admin sign in";
      description.textContent = "Sign in with your admin email and password.";
      loginForm.hidden = false;
      setupForm.hidden = true;
      document.getElementById("adm-login-email").focus();
      return;
    }

    title.textContent = "Create admin account";
    description.textContent = status.setupKeyRequired
      ? "Create your admin account using the setup key configured on the server."
      : "Set up the first admin account from this computer.";
    const setupKeyField = document.getElementById("adm-setup-key-field");
    setupKeyField.hidden = !status.setupKeyRequired;
    setupKeyField.querySelector("input").required = status.setupKeyRequired;
    setupForm.hidden = false;
    loginForm.hidden = true;
    document.getElementById("adm-setup-name").focus();
  } catch (error) {
    title.textContent = "Admin service unavailable";
    description.textContent = "The admin API could not be reached. Start the backend and try again.";
    showAuthError(error.message);
  }
}

export function updateAdminProfile(profileData) {
  return authRequest("/api/auth/profile", {
    method: "PUT",
    body: profileData,
  });
}

export function logoutAdmin() {
  return authRequest("/api/auth/logout", { method: "POST" });
}
