# Shubh Mangalam Decor

Full-stack wedding & event decorations web application with a storefront (`index.html`), responsive Admin Panel (`admin.html`), and Node/Express API + media upload backend.

## File Structure

```text
shubh-mangalam-decor/
├── frontend/                  # Vite static web app & Admin UI
│   ├── index.html             # Customer storefront
│   ├── admin.html             # Admin panel (top-left menu, category uploads, settings)
│   ├── package.json           # Frontend scripts (dev, build, check)
│   ├── vite.config.js         # Multi-page Vite config + /api & /uploads proxy
│   └── src/
│       ├── styles/            # Royal Sindoor & Temple Gold theme + responsive CSS
│       └── js/                # Storefront, gallery, reviews, contact, admin & API store
├── backend/                   # Node + Express API & media upload server
│   ├── server.js              # REST API + Multer image/video upload endpoints
│   ├── db.js                  # JSON database helper (data/db.json) & uploads cleanup
│   ├── package.json           # Backend dependencies (express, cors, multer)
│   ├── data/                  # Persistent db.json (created on startup)
│   └── uploads/               # Uploaded category pictures & videos
└── README.md                  # Setup & usage guide
```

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
