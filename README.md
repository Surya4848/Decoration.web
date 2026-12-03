# Shubh Mangalam Decor

Full-stack wedding & event decorations web application with a storefront (`index.html`), responsive Admin Panel (`admin.html`), and Node/Express API + media upload backend.

## Setup & Running

### 1. Start the Backend (`http://localhost:3001`)

```bash
cd backend
npm install
npm start
```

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
