# Shubh Mangalam Decor

Full-stack wedding & event decorations web application with a storefront (`index.html`), responsive Admin Panel (`admin.html`), and Node/Express API + media upload backend.

## Setup & Running

### 1. Start the Backend (`http://localhost:3001`)

```bash
cd backend
npm install
npm test    # Run admin authentication tests
npm start
```

The backend loads `backend/.env` when started with these npm scripts. The file is Git-ignored. For remote first-time setup, set a private `ADMIN_SETUP_KEY` there and enter the same value on the setup screen; use `NODE_ENV=production` when serving the admin over HTTPS.

### 2. Start the Frontend (`http://localhost:4173`)

```bash
cd frontend
npm install
npm run check   # Validate HTML (index.html, admin.html) & lint JS
npm run dev     # Start Vite dev server with /api and /uploads proxied to :3001
npm run build   # Build production bundle into frontend/dist/
```

- **Storefront:** `http://localhost:4173/`
- **Admin Panel:** `http://localhost:4173/admin.html`
- On the first local admin visit, create an account with your name, email, and a password of at least 10 characters. Later visits require sign-in. Use the final **Profile** item in the admin menu to update your logo, name, email, password, or log out. Passwords are stored as scrypt hashes in ignored backend runtime data; admin API actions require a signed-in session.
- First-time setup is limited to the local computer. For remote deployment, set `ADMIN_SETUP_KEY` on the backend before its first start and enter that key on the setup screen. Serve the site over HTTPS in production.
- In **Admin Panel → Site Settings**, paste a CSS `font-family` value (for example `font-family: "Lora", Georgia, serif;`) and CSS color values such as `#7a1c24`. Preview the changes, then select **Save Settings** to apply them across the storefront and admin panel. Google Fonts load when available.
- In the admin upload sections, picture previews show the full image first. Selecting a preset ratio center-crops the actual picture; use **Crop** to adjust the area or **Free crop** for any shape. The top-right **×** removes the pending upload. Confirm to upload; videos remain uncropped. Homepage background media can be up to 100 MB.
