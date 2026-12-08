import { getMediaRecord } from "./mediaDb.js";
import { getCategories, getSettings } from "./store.js";
import { openWhatsApp } from "./utils.js";

function createActionIcon(name) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const shapes = name === "booking"
    ? [
        ["rect", { x: "3", y: "5", width: "18", height: "16", rx: "2" }],
        ["path", { d: "M8 3v4m8-4v4M3 10h18M8 15l2.5 2.5L16 12" }],
      ]
    : [
        ["circle", { cx: "18", cy: "5", r: "3" }],
        ["circle", { cx: "6", cy: "12", r: "3" }],
        ["circle", { cx: "18", cy: "19", r: "3" }],
        ["path", { d: "m8.7 10.5 6.6-4m-6.6 7.5 6.6 4" }],
      ];

  shapes.forEach(([tagName, attributes]) => {
    const shape = document.createElementNS(namespace, tagName);
    Object.entries(attributes).forEach(([attribute, value]) => shape.setAttribute(attribute, value));
    svg.appendChild(shape);
  });

  return svg;
}

/**
 * Initialize service cards, masonry galleries, album/gallery overlays, and lightbox.
 */
export function initGallery() {
  const categories = getCategories();
  const cardsEl = document.getElementById("cards");
  const allCardsEl = document.getElementById("cards-all");
  const moreDecorationsEl = document.getElementById("services-more");
  const galEl = document.getElementById("gal");
  const gal2El = document.getElementById("gal2");
  const albumEl = document.getElementById("album");
  const albumBackgroundEl = document.getElementById("album-background");
  const celebrationLayerEl = document.getElementById("album-celebration");
  const gpageEl = document.getElementById("gpage");
  const dpageEl = document.getElementById("dpage");
  const albumTitleEl = document.getElementById("at");
  const masonEl = document.getElementById("mason");
  const albumItemDetailEl = document.getElementById("album-item-detail");
  let activeAlbumCategory = null;
  let activeAlbumItemTrigger = null;
  let albumItemDetailHistoryEntry = false;

  const celebrationThemes = [
    { match: /premium/, name: "premium", colors: ["#e6c35c", "#b8861b", "#fff1c1"] },
    { match: /gold/, name: "gold", colors: ["#f3d16b", "#b8861b", "#fff1c1"] },
    { match: /silver/, name: "silver", colors: ["#f4f7fb", "#a9b5c5", "#dce7f3"] },
    { match: /muhurtham/, name: "muhurtham", colors: ["#d8475b", "#f2a34a", "#ffe29a"] },
    { match: /maalai|garland/, name: "maalai", colors: ["#b72e55", "#668b42", "#f3c7d0"] },
    { match: /reception/, name: "reception", colors: ["#f5c2a8", "#d99a6c", "#fff0d9"] },
    { match: /haldi|mehendi/, name: "haldi", colors: ["#ffc928", "#ef7c24", "#fff19a"] },
    { match: /outdoor/, name: "outdoor", colors: ["#6d9d4e", "#b8cf77", "#e7f0c2"] },
    { match: /balloon|birthday/, name: "balloon", colors: ["#ee6683", "#5a9ee6", "#f5c84f"] },
  ];

  const lb = document.getElementById("lb");
  const lbPic = document.getElementById("lbpic");
  const lbCap = document.getElementById("lbcap");
  let lbItems = [];
  let lbIndex = 0;
  let albumBackgroundRequest = 0;
  let celebrationTimer = null;

  function clearAlbumBackground() {
    albumBackgroundRequest += 1;
    albumBackgroundEl.innerHTML = "";
    albumEl.classList.remove("has-background");
  }

  function clearAlbumCelebration() {
    window.clearTimeout(celebrationTimer);
    celebrationTimer = null;
    celebrationLayerEl.replaceChildren();
    albumEl.classList.remove("celebrating");
    albumEl.removeAttribute("data-celebration");
  }

  function celebrateAlbumOpen(cat) {
    clearAlbumCelebration();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const categoryName = `${cat.id || ""} ${cat.title || ""}`.toLowerCase();
    const theme = celebrationThemes.find((candidate) => candidate.match.test(categoryName))
      || { name: "default", colors: ["#e6c35c", "#c84f63", "#fff1c1"] };
    albumEl.dataset.celebration = theme.name;

    for (let i = 0; i < 22; i += 1) {
      const particle = document.createElement("span");
      particle.className = "album-celebration-particle";
      particle.style.setProperty("--particle-x", `${Math.random() * 100}%`);
      particle.style.setProperty("--particle-y", `${8 + Math.random() * 68}%`);
      particle.style.setProperty("--particle-drift", `${Math.round(Math.random() * 160 - 80)}px`);
      particle.style.setProperty("--particle-spin", `${Math.round(Math.random() * 640 - 320)}deg`);
      particle.style.setProperty("--particle-delay", `${Math.round(Math.random() * 240)}ms`);
      particle.style.setProperty("--particle-duration", `${1400 + Math.round(Math.random() * 700)}ms`);
      particle.style.setProperty("--particle-color", theme.colors[i % theme.colors.length]);
      if (theme.name === "balloon") particle.style.setProperty("--particle-y", "108%");
      celebrationLayerEl.appendChild(particle);
    }

    albumEl.classList.add("celebrating");
    celebrationTimer = setTimeout(clearAlbumCelebration, 2300);
  }

  function setAlbumBackground(cat) {
    const request = ++albumBackgroundRequest;
    albumBackgroundEl.innerHTML = "";
    albumEl.classList.remove("has-background");

    const renderBackground = (media) => {
      if (request !== albumBackgroundRequest || !media?.url) return;
      const isVideo = media.mediaType === "video";
      const element = document.createElement(isVideo ? "video" : "img");
      element.className = "album-background-media";
      element.style.objectFit = cat.coverObjectFit === "contain" ? "contain" : "cover";
      if (isVideo) {
        element.muted = true;
        element.loop = true;
        element.autoplay = true;
        element.playsInline = true;
      } else {
        element.alt = "";
      }
      element.src = media.url;
      albumBackgroundEl.appendChild(element);
      albumEl.classList.add("has-background");
    };

    if (cat.coverMediaUrl) {
      renderBackground({ url: cat.coverMediaUrl, mediaType: cat.coverMediaType });
    } else if (cat.coverMediaId) {
      getMediaRecord(cat.coverMediaId).then(renderBackground);
    }
  }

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

  function renderMediaInto(el, url, mediaType, fitMode = "cover", mediaRef = {}) {
    el.innerHTML = "";
    el.dataset.mediaUrl = url;
    el.dataset.mediaType = mediaType;
    const aspectRatio = mediaRef.aspectRatio || "";
    const applySizing = (media) => {
      media.style.objectFit = mediaRef.objectFit === "contain" ? "contain" : fitMode;
      if (aspectRatio === "auto") {
        const width = mediaType === "video" ? media.videoWidth : media.naturalWidth;
        const height = mediaType === "video" ? media.videoHeight : media.naturalHeight;
        if (width && height) {
          el.style.height = "auto";
          el.style.aspectRatio = `${width} / ${height}`;
        }
      } else if (["16:9", "4:3", "3:2", "1:1", "9:16"].includes(aspectRatio)) {
        el.style.height = "auto";
        el.style.aspectRatio = aspectRatio.replace(":", " / ");
      }
    };

    if (mediaType === "video") {
      const vid = document.createElement("video");
      vid.muted = true;
      vid.loop = true;
      vid.autoplay = true;
      vid.playsInline = true;
      if (aspectRatio === "auto") vid.addEventListener("loadedmetadata", () => applySizing(vid), { once: true });
      applySizing(vid);
      vid.src = url;
      el.appendChild(vid);
    } else {
      const img = document.createElement("img");
      img.alt = el.title || "Decoration";
      if (aspectRatio === "auto") img.addEventListener("load", () => applySizing(img), { once: true });
      applySizing(img);
      img.src = url;
      el.appendChild(img);
    }
  }

  function attachMediaToElement(el, mediaRef) {
    if (!mediaRef) return;
    if (mediaRef.url) {
      renderMediaInto(el, mediaRef.url, mediaRef.mediaType || "image", "cover", mediaRef);
      return;
    }
    if (mediaRef.id) {
      getMediaRecord(mediaRef.id).then((rec) => {
        if (rec) renderMediaInto(el, rec.url, rec.mediaType, "cover", mediaRef);
      });
    }
  }

  function makeTile(container, index, title, colors, angleStep, heightBase, heightMod, opacity, mediaRef) {
    const tile = document.createElement("div");
    const uniformAspectRatio = container.classList.contains("gallery-preview-grid");
    if (uniformAspectRatio) {
      tile.classList.add("gallery-preview-tile");
    } else {
      tile.style.height = `${heightBase + ((index * heightMod) % 100)}px`;
    }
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
    const uniformAspectRatio = container.classList.contains("gallery-preview-grid");
    const uploadedPool = categories.flatMap((cat) =>
      (cat.items || []).map((item) => ({
        title: `${cat.title} – ${item.name}`,
        colors: cat.colors,
        mediaRef: {
          url: item.mediaUrl,
          id: item.mediaId,
          mediaType: item.mediaType,
          aspectRatio: item.aspectRatio,
          objectFit: item.objectFit,
        },
      }))
    );

    for (let i = 0; i < count; i += 1) {
      if (i < uploadedPool.length || (uniformAspectRatio && uploadedPool.length)) {
        const entry = uploadedPool[i % uploadedPool.length];
        const mediaRef = uniformAspectRatio
          ? { ...entry.mediaRef, aspectRatio: "4:3" }
          : entry.mediaRef;
        makeTile(container, i, entry.title, entry.colors, 35, 160, 41, undefined, mediaRef);
      } else {
        const cat = categories[i % categories.length];
        makeTile(container, i, cat.title, cat.colors, 35, 120, 41, undefined, {
          url: cat.coverMediaUrl,
          id: cat.coverMediaId,
          mediaType: cat.coverMediaType,
          aspectRatio: uniformAspectRatio ? "4:3" : cat.coverAspectRatio,
          objectFit: cat.coverObjectFit,
        });
      }
    }
  }

  function openAlbum(cat) {
    activeAlbumCategory = cat;
    closeAlbumItemDetail(false);
    albumTitleEl.textContent = cat.title;
    setAlbumBackground(cat);
    masonEl.innerHTML = "";
    const isPremiumAlbum = cat.id === "cat-premium-decorations";
    masonEl.classList.toggle("premium-album-products", isPremiumAlbum);
    const uploaded = cat.items || [];
    if (uploaded.length) {
      uploaded.forEach((item) => {
        const card = document.createElement("article");
        card.className = "album-product-card";

        const openButton = document.createElement("a");
        openButton.href = "#album-item-detail";
        openButton.className = "album-product-open";
        openButton.setAttribute("aria-label", `View details for ${item.name}`);
        openButton.addEventListener("click", (event) => {
          event.preventDefault();
          activeAlbumItemTrigger = openButton;
          openAlbumItem(cat, item);
        });

        const imageArea = document.createElement("div");
        imageArea.className = "album-product-image";
        const mediaFrame = document.createElement("div");
        mediaFrame.className = "album-product-photo";
        mediaFrame.title = item.name;
        attachMediaToElement(mediaFrame, {
          url: item.mediaUrl,
          id: item.mediaId,
          mediaType: item.mediaType,
          aspectRatio: isPremiumAlbum ? "16:9" : item.aspectRatio,
          objectFit: item.objectFit,
        });
        const categoryLabel = document.createElement("span");
        categoryLabel.className = "album-product-category";
        categoryLabel.textContent = cat.title;
        imageArea.append(mediaFrame, categoryLabel);
        openButton.append(imageArea);

        const details = document.createElement("div");
        details.className = "album-product-details";
        const title = document.createElement("h3");
        title.textContent = item.name;
        openButton.append(title);

        details.append(createAlbumActions(cat, item));
        card.append(openButton, details);
        masonEl.appendChild(card);
      });
    } else {
      const empty = document.createElement("p");
      empty.className = "album-empty";
      empty.textContent = `No pictures have been uploaded to ${cat.title} yet.`;
      masonEl.appendChild(empty);
    }
    albumEl.classList.add("open");
    albumEl.classList.remove("showing-item-detail");
    albumItemDetailEl.hidden = true;
    albumEl.scrollTop = 0;
    celebrateAlbumOpen(cat);
    try {
      location.hash = "albums";
    } catch {
      // Ignore hash assignment failures in restricted contexts
    }
  }

  function createAlbumActions(cat, item) {
    const actions = document.createElement("div");
    actions.className = "album-product-actions";

    const bookButton = document.createElement("button");
    bookButton.type = "button";
    bookButton.className = "album-book-now";
    const bookLabel = document.createElement("span");
    bookLabel.textContent = "Book Now";
    bookButton.append(createActionIcon("booking"), bookLabel);
    bookButton.addEventListener("click", () => {
      openWhatsApp(
        getSettings().whatsapp,
        `Hello! I'm interested in ${item.name} from ${cat.title}. Please share more details.`
      );
    });

    const shareButton = document.createElement("button");
    shareButton.type = "button";
    shareButton.className = "album-share";
    shareButton.setAttribute("aria-label", `Share ${item.name}`);
    shareButton.title = `Share ${item.name}`;
    shareButton.appendChild(createActionIcon("share"));
    shareButton.addEventListener("click", async () => {
      const text = `${item.name} - ${cat.title}`;
      if (window.navigator.share) {
        try {
          await window.navigator.share({ title: item.name, text });
        } catch (error) {
          if (error.name !== "AbortError") window.alert("Could not share this decoration.");
        }
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      }
    });

    actions.append(bookButton, shareButton);
    return actions;
  }

  function openAlbumItem(cat, item) {
    clearAlbumCelebration();
    clearAlbumBackground();
    history.pushState(history.state, "", location.href);
    albumItemDetailHistoryEntry = true;

    const detailCard = document.createElement("article");
    detailCard.className = "album-item-detail-card";

    const image = document.createElement("div");
    image.className = "album-item-detail-photo";
    image.title = item.name;
    attachMediaToElement(image, {
      url: item.mediaUrl,
      id: item.mediaId,
      mediaType: item.mediaType,
      aspectRatio: cat.id === "cat-premium-decorations" ? "16:9" : item.aspectRatio,
      objectFit: item.objectFit,
    });

    const info = document.createElement("div");
    info.className = "album-item-detail-info";
    const category = document.createElement("p");
    category.className = "album-item-detail-category";
    category.textContent = cat.title;
    const title = document.createElement("h2");
    title.className = "album-item-detail-title";
    title.id = "album-item-detail-title";
    title.tabIndex = -1;
    title.textContent = item.name;

    info.append(category, title, createAlbumActions(cat, item));
    detailCard.append(image, info);
    albumItemDetailEl.replaceChildren(detailCard);
    albumItemDetailEl.hidden = false;
    albumEl.classList.add("showing-item-detail");
    albumEl.scrollTop = 0;
    title.focus();
  }

  function closeAlbumItemDetail(restoreFocus = true, useHistory = true) {
    if (!albumEl.classList.contains("showing-item-detail")) return;
    if (useHistory && albumItemDetailHistoryEntry) history.back();
    albumItemDetailHistoryEntry = false;
    albumEl.classList.remove("showing-item-detail");
    albumItemDetailEl.hidden = true;
    albumItemDetailEl.replaceChildren();
    if (activeAlbumCategory) setAlbumBackground(activeAlbumCategory);
    albumEl.scrollTop = 0;
    if (restoreFocus && activeAlbumItemTrigger?.isConnected) activeAlbumItemTrigger.focus();
  }

  function closeAlbum() {
    clearAlbumCelebration();
    closeAlbumItemDetail(false, false);
    if (location.hash === "#albums" && history.length > 1) {
      history.back();
    } else {
      albumEl.classList.remove("open");
    }
  }

  function goHome() {
    clearAlbumCelebration();
    closeAlbumItemDetail(false, false);
    albumEl.classList.remove("open");
    clearAlbumBackground();
    gpageEl.classList.remove("open");
    dpageEl.classList.remove("open");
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
      clearAlbumCelebration();
      closeAlbumItemDetail(false, false);
      albumEl.classList.remove("open");
      clearAlbumBackground();
    }
    if (h === "#gallery") {
      if (!gpageEl.classList.contains("open")) {
        gpageEl.classList.add("open");
        gpageEl.scrollTop = 0;
      }
      dpageEl.classList.remove("open");
    } else if (h === "#decorations") {
      if (!dpageEl.classList.contains("open")) {
        dpageEl.classList.add("open");
        dpageEl.scrollTop = 0;
      }
      gpageEl.classList.remove("open");
    } else if (h !== "#albums") {
      gpageEl.classList.remove("open");
      dpageEl.classList.remove("open");
    }
  }

  function makeCategoryCard(cat) {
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
        aspectRatio: "16:9",
        objectFit: cat.coverObjectFit,
      });
    }
    const lbl = document.createElement("div");
    lbl.className = "lbl";
    lbl.textContent = cat.title;
    btn.append(pic, lbl);
    btn.addEventListener("click", () => openAlbum(cat));
    return btn;
  }

  categories.forEach((cat) => {
    cardsEl.appendChild(makeCategoryCard(cat));
    allCardsEl.appendChild(makeCategoryCard(cat));
  });
  moreDecorationsEl.hidden = categories.length <= 5;

  fillGallery(galEl, 10);
  galEl.querySelectorAll(".gallery-preview-tile").forEach((tile, index, tiles) => {
    const midpoint = (tiles.length - 1) / 2;
    tile.style.setProperty("--helix-angle", `${(index / tiles.length) * 360}deg`);
    tile.style.setProperty("--helix-y", `${(midpoint - index) * 20}px`);
    tile.style.setProperty("--helix-index", index);
    tile.style.setProperty("--helix-count", tiles.length);
  });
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
  document.getElementById("home-decorations").addEventListener("click", goHome);
  document.querySelectorAll(".back").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (albumEl.classList.contains("showing-item-detail")) {
        closeAlbumItemDetail();
      } else if (albumEl.classList.contains("open")) {
        closeAlbum();
      } else if (history.length > 1) {
        history.back();
      } else {
        goHome();
      }
    });
  });

  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", () => {
    if (albumEl.classList.contains("showing-item-detail")) {
      closeAlbumItemDetail(true, false);
    }
    route();
  });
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
      if (albumEl.classList.contains("showing-item-detail")) {
        closeAlbumItemDetail();
      } else if (albumEl.classList.contains("open")) {
        closeAlbum();
      } else if (gpageEl.classList.contains("open")) {
        goHome();
      } else if (dpageEl.classList.contains("open")) {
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
