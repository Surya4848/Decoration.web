import { getMediaRecord } from "./mediaDb.js";
import { getCategories } from "./store.js";

/**
 * Initialize service cards, masonry galleries, album/gallery overlays, and lightbox.
 */
export function initGallery() {
  const categories = getCategories();
  const cardsEl = document.getElementById("cards");
  const galEl = document.getElementById("gal");
  const gal2El = document.getElementById("gal2");
  const albumEl = document.getElementById("album");
  const gpageEl = document.getElementById("gpage");
  const albumTitleEl = document.getElementById("at");
  const masonEl = document.getElementById("mason");

  const lb = document.getElementById("lb");
  const lbPic = document.getElementById("lbpic");
  const lbCap = document.getElementById("lbcap");
  let lbItems = [];
  let lbIndex = 0;

  function renderLightboxItem() {
    const el = lbItems[lbIndex];
    if (!el) return;
    lbPic.innerHTML = "";
    lbPic.style.backgroundImage = "";

    const mediaUrl = el.dataset.mediaUrl;
    const mediaType = el.dataset.mediaType;
    if (mediaUrl) {
      if (mediaType === "video") {
        const vid = document.createElement("video");
        vid.src = mediaUrl;
        vid.controls = true;
        vid.autoplay = true;
        vid.playsInline = true;
        lbPic.appendChild(vid);
      } else {
        const img = document.createElement("img");
        img.src = mediaUrl;
        img.alt = el.title || "Gallery photo";
        lbPic.appendChild(img);
      }
    } else {
      lbPic.style.backgroundImage = getComputedStyle(el).backgroundImage;
    }

    lbCap.textContent = `${el.title || ""}  (${lbIndex + 1}/${lbItems.length})`;
  }

  function openLightbox(container, index) {
    lbItems = Array.from(container.children);
    lbIndex = index;
    renderLightboxItem();
    lb.classList.add("open");
  }

  function stepLightbox(delta) {
    lbPic.classList.add("sw");
    setTimeout(() => {
      lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
      renderLightboxItem();
      lbPic.classList.remove("sw");
    }, 180);
  }

  function closeLightbox() {
    lb.classList.remove("open");
    lbPic.innerHTML = "";
  }

  function renderMediaInto(el, url, mediaType, fitMode = "cover") {
    el.innerHTML = "";
    el.dataset.mediaUrl = url;
    el.dataset.mediaType = mediaType;
    if (mediaType === "video") {
      const vid = document.createElement("video");
      vid.src = url;
      vid.muted = true;
      vid.loop = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.style.objectFit = fitMode;
      el.appendChild(vid);
    } else {
      const img = document.createElement("img");
      img.src = url;
      img.alt = el.title || "Decoration";
      img.style.objectFit = fitMode;
      el.appendChild(img);
    }
  }

  function attachMediaToElement(el, mediaRef) {
    if (!mediaRef) return;
    if (mediaRef.url) {
      renderMediaInto(el, mediaRef.url, mediaRef.mediaType || "image");
      return;
    }
    if (mediaRef.id) {
      getMediaRecord(mediaRef.id).then((rec) => {
        if (rec) renderMediaInto(el, rec.url, rec.mediaType);
      });
    }
  }

  function makeTile(container, index, title, colors, angleStep, heightBase, heightMod, opacity, mediaRef) {
    const tile = document.createElement("div");
    tile.style.height = `${heightBase + ((index * heightMod) % 100)}px`;
    tile.style.background = `linear-gradient(${index * angleStep}deg, ${colors[0]}, ${colors[1]})`;
    tile.style.cursor = "pointer";
    tile.style.animationDelay = `${200 + index * 50}ms`;
    if (opacity !== undefined) {
      tile.style.opacity = String(opacity);
    }
    tile.title = title;
    tile.setAttribute("role", "button");
    tile.setAttribute("tabindex", "0");
    tile.setAttribute("aria-label", `${title} photo ${index + 1}`);
    if (mediaRef && (mediaRef.url || mediaRef.id)) {
      tile.style.overflow = "hidden";
      attachMediaToElement(tile, mediaRef);
    }
    const open = () => openLightbox(container, index);
    tile.addEventListener("click", open);
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    container.appendChild(tile);
  }

  function fillGallery(container, count) {
    if (!categories.length) return;
    const uploadedPool = categories.flatMap((cat) =>
      (cat.items || []).map((item) => ({
        title: `${cat.title} – ${item.name}`,
        colors: cat.colors,
        mediaRef: { url: item.mediaUrl, id: item.mediaId, mediaType: item.mediaType },
      }))
    );

    for (let i = 0; i < count; i += 1) {
      if (i < uploadedPool.length) {
        const entry = uploadedPool[i];
        makeTile(container, i, entry.title, entry.colors, 35, 160, 41, undefined, entry.mediaRef);
      } else {
        const cat = categories[i % categories.length];
        makeTile(container, i, cat.title, cat.colors, 35, 120, 41, undefined, {
          url: cat.coverMediaUrl,
          id: cat.coverMediaId,
          mediaType: cat.coverMediaType,
        });
      }
    }
  }

  function openAlbum(cat) {
    albumTitleEl.textContent = cat.title;
    masonEl.innerHTML = "";
    const uploaded = cat.items || [];
    if (uploaded.length) {
      uploaded.forEach((item, i) => {
        makeTile(masonEl, i, item.name, cat.colors, 30, 180, 37, undefined, {
          url: item.mediaUrl,
          id: item.mediaId,
          mediaType: item.mediaType,
        });
      });
    } else {
      for (let i = 0; i < 12; i += 1) {
        const opacity = 0.55 + (i % 4) * 0.15;
        makeTile(masonEl, i, cat.title, cat.colors, 30, 110, 37, opacity);
      }
    }
    albumEl.classList.add("open");
    albumEl.scrollTop = 0;
    try {
      location.hash = "albums";
    } catch {
      // Ignore hash assignment failures in restricted contexts
    }
  }

  function closeAlbum() {
    if (location.hash === "#albums" && history.length > 1) {
      history.back();
    } else {
      albumEl.classList.remove("open");
    }
  }

  function goHome() {
    albumEl.classList.remove("open");
    gpageEl.classList.remove("open");
    try {
      history.replaceState(null, "", location.pathname);
    } catch {
      // Ignore replaceState failures in restricted contexts
    }
    window.scrollTo(0, 0);
  }

  function route() {
    const h = location.hash;
    if (h !== "#albums") {
      albumEl.classList.remove("open");
    }
    if (h === "#gallery") {
      if (!gpageEl.classList.contains("open")) {
        gpageEl.classList.add("open");
        gpageEl.scrollTop = 0;
      }
    } else if (h !== "#albums") {
      gpageEl.classList.remove("open");
    }
  }

  // Render category cards
  categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card";
    const pic = document.createElement("div");
    pic.className = "pic";
    pic.style.background = `linear-gradient(135deg,${cat.colors[0]},${cat.colors[1]})`;
    pic.style.color = "#fff";
    pic.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#arch"/></svg>`;
    if (cat.coverMediaUrl || cat.coverMediaId) {
      pic.title = cat.title;
      attachMediaToElement(pic, {
        url: cat.coverMediaUrl,
        id: cat.coverMediaId,
        mediaType: cat.coverMediaType,
      });
    }
    const lbl = document.createElement("div");
    lbl.className = "lbl";
    lbl.textContent = cat.title;
    btn.append(pic, lbl);
    btn.addEventListener("click", () => openAlbum(cat));
    cardsEl.appendChild(btn);
  });

  fillGallery(galEl, 4);
  fillGallery(gal2El, 24);

  const cardObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("show");
          cardObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  document.querySelectorAll(".card").forEach((c) => cardObserver.observe(c));

  document.getElementById("home").addEventListener("click", goHome);
  document.getElementById("home2").addEventListener("click", goHome);
  document.querySelectorAll(".back").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (albumEl.classList.contains("open")) {
        closeAlbum();
      } else if (history.length > 1) {
        history.back();
      } else {
        goHome();
      }
    });
  });

  window.addEventListener("hashchange", route);
  route();

  // Lightbox controls
  document.getElementById("lbx").addEventListener("click", closeLightbox);
  document.getElementById("lbp").addEventListener("click", () => stepLightbox(-1));
  document.getElementById("lbnx").addEventListener("click", () => stepLightbox(1));
  lb.addEventListener("click", (e) => {
    if (e.target === lb) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (lb.classList.contains("open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
      return;
    }
    if (e.key === "Escape") {
      if (albumEl.classList.contains("open")) {
        closeAlbum();
      } else if (gpageEl.classList.contains("open")) {
        goHome();
      }
    }
  });

  let touchStartX = 0;
  lb.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.touches[0].clientX;
    },
    { passive: true }
  );
  lb.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) {
      stepLightbox(dx < 0 ? 1 : -1);
    }
  });
}
