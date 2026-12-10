# Jk.orchid Decor

Full-stack wedding & event decorations web application with a storefront (`index.html`), responsive Admin Panel (`admin.html`), and Node/Express API + media upload backend.

## Setup & Running

### 1. Start the Backend (`http://localhost:3001`)

```bash
cd backend
npm install
npm test    # Run admin authentication tests
npm start
```

The backend loads `backend/.env` when started with these npm scripts. Copy `backend/.env.example` to `backend/.env` and keep the latter private; it is Git-ignored. For remote first-time setup, set a random `ADMIN_SETUP_KEY` with at least 32 characters and enter it on the setup screen.

To configure or replace the admin login from `backend/.env`, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` there, then run `npm run admin:configure` from `backend`. This explicit command replaces the current account; the password is stored as a salted hash in ignored runtime data. The live server removes those variables from its process environment. Use a unique password of at least 10 characters, and never commit `.env`.

### Security and deployment

- Production startup requires `NODE_ENV=production`, a strong `ADMIN_SETUP_KEY`, an HTTPS `PUBLIC_ORIGIN`, and a configured trusted `TRUST_PROXY`. The backend serves HTTP behind the HTTPS reverse proxy; firewall its port so only that proxy can reach it, and do not trust arbitrary forwarded headers. The backend binds to `0.0.0.0` by default in production, so set `HOST` to a more restrictive address when possible.
- Admin writes require a same-origin request and a per-session CSRF token. Sessions use `HttpOnly`, `SameSite=Strict`, and production-only `Secure` cookies, expire after 12 hours, and are invalidated when credentials change. HTTPS/HSTS must also be configured on the public proxy or static frontend host.
- API responses use Helmet headers; the Vite dev/preview servers set frontend CSP and related headers. For any other static hosting provider, configure equivalent CSP, `frame-ancestors`, `Referrer-Policy`, `X-Content-Type-Options`, and HSTS headers at that host.
- Same-origin requests are enforced and CORS is not enabled. API and authentication rate limits use an in-memory store; use a shared rate-limit store before running multiple backend instances. Security events are emitted as structured JSON to stdout without credentials; forward logs to a protected monitoring service and apply a retention policy.
- The database is a local JSON file, not SQL, so parameterized SQL queries do not apply. Writes are atomic and data/auth files are private on POSIX systems; keep `backend/data` and `backend/uploads` outside public/static hosting and protect the Windows directory ACLs. Back up the data securely.
- Uploads accept JPEG, PNG, WebP, GIF, MP4, or WebM, verify file signatures, cap images at 20 MB and videos at 100 MB. Password reset uses single-use 15-minute tokens; configure SMTP settings in `.env` before enabling email reset in production.
- The backend uses only one local process by default. It does not configure a database encryption key or external log service; deployments handling sensitive customer data should use encrypted storage/backups and managed monitoring.

### Deploy the frontend to Vercel with the Render backend

- Set the Vercel project's **Root Directory** to `frontend`.
- Use `npm run build` as the build command and `dist` as the output directory.
- `frontend/vercel.json` forwards `/api/*` and `/uploads/*` to `https://decoration-web.onrender.com`, so the browser uses one same-origin Vercel URL for pages, API requests, and uploaded media.
- In the Render service, set `PUBLIC_ORIGIN` to the stable production domain listed in **Vercel → Project → Settings → Domains** (not a one-off preview/deployment URL). The backend uses this configured origin for production write-request validation.
- Keep `NODE_ENV=production`, `HOST=0.0.0.0`, `TRUST_PROXY=1`, and a unique `ADMIN_SETUP_KEY` of at least 32 characters in Render. Do not put backend secrets in Vercel or commit `.env`.
- After deploying, verify `https://YOUR-PRODUCTION-DOMAIN/api/health` returns `{"ok":true}` and test an inquiry submission plus an admin sign-in.

### 2. Start the Frontend (`http://localhost:4173`)

```bash
cd frontend
npm install
npm run check   # Validate HTML (index.html, admin.html) & lint JS
npm run dev     # Start Vite dev server with /api and /uploads proxied to :3001
npm run build   # Build production bundle into frontend/dist/
```
- First-time setup is limited to the local computer. For remote deployment, set `ADMIN_SETUP_KEY` on the backend before its first start and enter that key on the setup screen. Serve the site over HTTPS in production.
- In **Admin Panel → Site Settings**, paste a CSS `font-family` value (for example `font-family: "Lora", Georgia, serif;`) and CSS color values such as `#7a1c24`. Preview the changes, then select **Save Settings** to apply them across the storefront and admin panel. Google Fonts load when available.
- In the admin upload sections, picture previews show the full image first. Selecting a preset ratio center-crops the actual picture; use **Crop** to adjust the area or **Free crop** for any shape. The top-right **×** removes the pending upload. Confirm to upload; videos remain uncropped. Homepage background media can be up to 100 MB.
