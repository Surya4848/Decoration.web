# Shubh Mangalam Decor

Modularized web project refactored from `d:\wedding-decor.html`.

## File Structure

```text
shubh-mangalam-decor/
├── index.html                 # Main HTML5 document & SVG symbols
├── package.json               # Project scripts & devDependencies (vite, eslint, html-validate)
├── eslint.config.js           # ESLint flat config for src/js
├── .htmlvalidate.json         # HTML validation rules
├── ANALYSIS.md                # Detailed code analysis of d:\wedding-decor.html
├── README.md                  # Usage & structure guide
└── src/
    ├── styles/
    │   ├── tokens.css         # CSS variables, dark mode, base typography & reset
    │   ├── layout.css         # Header, menu, hero, sections, footer, overlays, splash
    │   ├── components.css     # Cards, masonry, forms, review modal/carousel, lightbox, cat widget
    │   └── responsive.css     # Responsive breakpoints & prefers-reduced-motion
    └── js/
        ├── data.js            # Categories, base reviews, WhatsApp number config
        ├── utils.js           # Field error helper, name validation/sanitization, WhatsApp opener
        ├── gallery.js         # Category cards, masonry gallery, album/gallery routes, lightbox
        ├── reviews.js         # Client review carousel & rating prompt modal
        ├── contact.js         # Contact form validation & WhatsApp submission
        ├── widget.js          # Navigation drawer & floating cat quick-actions widget
        └── main.js            # Entrypoint & splash screen hide
```

## Setup & Commands

```bash
npm install
npm run check   # Validate HTML & lint JS
npm run dev     # Start local dev server on http://localhost:4173
npm run build   # Build production bundle into dist/
```
