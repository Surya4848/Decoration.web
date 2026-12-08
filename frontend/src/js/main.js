import { initContactForm } from "./contact.js";
import { initGallery } from "./gallery.js";
import { getMediaRecord } from "./mediaDb.js";
import { initReviews } from "./reviews.js";
import { getSettings, hydrateStore } from "./store.js";
import { applyDesignTheme } from "./theme.js";
import { initWidgets } from "./widget.js";

function aspectRatioCss(value) {
  const allowed = new Set(["16:9", "4:3", "3:2", "1:1", "9:16"]);
  return allowed.has(value) ? value.replace(":", " / ") : "";
}

async function applySettings() {
  const s = getSettings();
  applyDesignTheme(s);
  const brand = s.brandName || "Shubh Mangalam";
  const tag = s.brandTag ?? "Decor";
  const fullBrand = tag ? `${brand} ${tag}` : brand;

  document.title = `${fullBrand} – Wedding Decorations`;

  const splashLogo = document.querySelector("#splash .logo");
  if (splashLogo) splashLogo.textContent = brand;

  const mainLogo = document.querySelector("body > header > .logo");
  if (mainLogo) {
    mainLogo.textContent = brand;
    if (tag) {
      mainLogo.append(" ");
      const sm = document.createElement("small");
      sm.textContent = tag;
      mainLogo.appendChild(sm);
    }
  }

  document.querySelectorAll("#gpage header .logo, #dpage header .logo, #album header .logo").forEach((el) => {
    el.textContent = brand;
  });

  const aboutFirstP = document.querySelector("#about p");
  if (aboutFirstP) {
    aboutFirstP.textContent =
      `Welcome to ${fullBrand}, your trusted partner for over 20 years. ` +
      "We specialize in creating unforgettable moments for weddings, receptions, engagements, baby showers, birthdays and corporate events.";
  }

  const footerLogo = document.querySelector("footer .logo");
  if (footerLogo) footerLogo.textContent = fullBrand;

  const footerCopy = document.querySelector("footer p");
  if (footerCopy) footerCopy.textContent = `© 2026 ${fullBrand}. All rights reserved.`;

  const rvPill = document.querySelector("#rv .pill");
  if (rvPill) {
    rvPill.innerHTML = "";
    rvPill.append(document.createElement("i"), brand);
  }
  const rvSub = document.querySelector("#rvform > p");
  if (rvSub) rvSub.textContent = `Leave a star rating for ${fullBrand}.`;

  const heroTitle = document.querySelector(".hero h1");
  const heroSub = document.querySelector(".hero p");
  const heroCta = document.querySelector(".hero .btn");
  if (heroTitle) heroTitle.textContent = s.heroTitle;
  if (heroSub) heroSub.textContent = s.heroSubtitle;
  if (heroCta) heroCta.textContent = s.heroCta;

  let heroMediaInfo = null;
  const hero = document.querySelector(".hero");
  if (hero) {
    let mediaUrl = s.heroVideoUrl;
    let mediaType = s.heroVideoType || "video";
    if (!mediaUrl && s.heroVideoId) {
      const media = await getMediaRecord(s.heroVideoId);
      mediaUrl = media?.url || "";
      mediaType = media?.mediaType || mediaType;
    }
    if (mediaUrl) {
      const isVideo = mediaType === "video";
      const media = document.createElement(isVideo ? "video" : "img");
      media.className = "hero-media";
      media.src = mediaUrl;
      media.style.objectFit = isVideo || s.heroObjectFit !== "contain" ? "cover" : "contain";
      media.setAttribute("aria-hidden", "true");
      if (isVideo) {
        media.autoplay = true;
        media.muted = true;
        media.defaultMuted = true;
        media.playsInline = true;
        media.setAttribute("muted", "");
        media.setAttribute("playsinline", "");
        media.preload = "auto";
      } else {
        media.alt = "";
        const applyNaturalRatio = () => {
          const width = media.naturalWidth;
          const height = media.naturalHeight;
          if (width && height && !aspectRatioCss(s.heroAspectRatio)) {
            hero.style.aspectRatio = `${width} / ${height}`;
          }
        };
        media.addEventListener("load", applyNaturalRatio, { once: true });
        const selectedRatio = aspectRatioCss(s.heroAspectRatio);
        if (selectedRatio) hero.style.aspectRatio = selectedRatio;
      }

      hero.classList.add("has-media");
      hero.insertBefore(media, hero.firstChild);
      heroMediaInfo = { hero, media, isVideo };
    }
  }

  const statBold = document.querySelectorAll(".stats b");
  if (statBold[0]) statBold[0].textContent = s.statYears;
  if (statBold[1]) statBold[1].textContent = s.statEvents;
  if (statBold[2]) statBold[2].textContent = s.statHappiness;

  const cleanPhone1 = s.phone1.replace(/[^\d+]/g, "");
  const cleanPhone2 = s.phone2.replace(/[^\d+]/g, "");
  document.querySelectorAll('a[aria-label="Call"]').forEach((el) => {
    el.href = `tel:${cleanPhone1}`;
  });
  const footerPhones = document.querySelectorAll('footer a[href^="tel:"]');
  if (footerPhones[0]) {
    footerPhones[0].href = `tel:${cleanPhone1}`;
    footerPhones[0].textContent = s.phone1;
  }
  if (footerPhones[1]) {
    footerPhones[1].href = `tel:${cleanPhone2}`;
    footerPhones[1].textContent = s.phone2;
  }

  const ig = document.querySelector('a[aria-label="Instagram"]');
  if (ig && s.instagram) ig.href = s.instagram;

  const waFloat = document.querySelector('a[aria-label="WhatsApp"]');
  if (waFloat && s.whatsapp) waFloat.href = `https://wa.me/${s.whatsapp}`;

  return heroMediaInfo;
}

let revealedAt = 0;

function setupIntroSequence(heroMediaInfo) {
  const splash = document.getElementById("splash");
  const body = document.body;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let splashHidden = !splash;
  let revealed = false;
  let fallbackTimer = null;
  let splashTimer = null;

  const interactionEvents = ["touchstart", "pointerdown", "wheel", "scroll", "keydown"];

  function removeInteractionListeners() {
    interactionEvents.forEach((evt) => {
      window.removeEventListener(evt, onUserInteract, { passive: true });
    });
  }

  function revealSite() {
    if (revealed) return;
    revealed = true;
    revealedAt = Date.now();
    clearTimeout(fallbackTimer);
    removeInteractionListeners();

    if (splash && !splash.classList.contains("hide")) {
      splash.classList.add("hide");
      splashHidden = true;
    }

    body.classList.remove("intro-pending", "intro-live");
    body.classList.add("intro-revealed");

    if (heroMediaInfo?.isVideo) {
      const vid = heroMediaInfo.media;
      vid.loop = true;
      if (vid.ended || vid.paused) {
        vid.play().catch(() => {});
      }
    }
  }

  function onUserInteract() {
    if (!splashHidden) {
      hideSplashNow();
      if (!heroMediaInfo) revealSite();
      return;
    }
    revealSite();
  }

  function hideSplashNow() {
    if (splashHidden) return;
    splashHidden = true;
    clearTimeout(splashTimer);
    if (splash) splash.classList.add("hide");

    if (!heroMediaInfo || reducedMotion) {
      revealSite();
      return;
    }

    if (heroMediaInfo.isVideo) {
      const vid = heroMediaInfo.media;
      vid.currentTime = 0;
      vid.play().catch(() => {
        revealSite();
      });
      const waitMs =
        vid.duration && Number.isFinite(vid.duration) ? Math.ceil(vid.duration * 1000) + 600 : 20000;
      fallbackTimer = setTimeout(revealSite, waitMs);
    } else {
      // Brief showcase of full-screen hero photo before revealing UI
      fallbackTimer = setTimeout(revealSite, 1400);
    }
  }

  if (heroMediaInfo) {
    body.classList.add("intro-live");
    const { hero, media, isVideo } = heroMediaInfo;

    media.addEventListener(
      "error",
      () => {
        hero.classList.remove("has-media");
        hero.style.removeProperty("aspect-ratio");
        media.remove();
        heroMediaInfo = null;
        revealSite();
      },
      { once: true }
    );

    if (isVideo) {
      media.addEventListener("ended", revealSite, { once: true });
      media.addEventListener(
        "loadedmetadata",
        () => {
          if (media.duration && Number.isFinite(media.duration) && !revealed && splashHidden) {
            clearTimeout(fallbackTimer);
            fallbackTimer = setTimeout(revealSite, Math.ceil(media.duration * 1000) + 600);
          }
        },
        { once: true }
      );
    }
  }

  interactionEvents.forEach((evt) => {
    window.addEventListener(evt, onUserInteract, { passive: true });
  });

  if (reducedMotion) {
    hideSplashNow();
    return;
  }

  if (splash) {
    splashTimer = setTimeout(hideSplashNow, 1500);
  } else {
    hideSplashNow();
  }
}

function initHeaderScroll() {
  const header = document.querySelector("body > header");
  if (header) {
    const sync = () => {
      header.classList.toggle("scrolled", window.scrollY > 40);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
  }

  for (const id of ["gpage", "dpage", "album"]) {
    const page = document.getElementById(id);
    const stickyHeader = page?.querySelector(".stk");
    if (!page || !stickyHeader) continue;

    const sync = () => {
      stickyHeader.classList.toggle("scrolled", page.scrollTop > 40);
    };
    sync();
    page.addEventListener("scroll", sync, { passive: true });
  }
}

function initHeroToDecorationsSnap() {
  const services = document.getElementById("services");
  const hero = document.querySelector(".hero");
  if (!services || !hero || hero.nextElementSibling !== services) return;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let isSnapping = false;
  let touchStartY = null;

  function hasOverlayOpen() {
    return Boolean(document.querySelector("#lb.open, #rv.open, #album.open, #gpage.open, #dpage.open, #menu.open"));
  }

  function canSnapFromHero() {
    if (!document.body.classList.contains("intro-revealed")) return false;
    if (Date.now() - revealedAt < 450) return false;
    if (hasOverlayOpen()) return false;
    return window.scrollY < Math.max(40, services.offsetTop - 90);
  }

  function snapToDecorations(e) {
    if (e?.cancelable) e.preventDefault();
    if (isSnapping) return;
    isSnapping = true;
    services.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
    setTimeout(() => {
      isSnapping = false;
    }, 750);
  }

  window.addEventListener(
    "wheel",
    (e) => {
      if (isSnapping) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (e.deltaY > 4 && canSnapFromHero()) {
        snapToDecorations(e);
      }
    },
    { passive: false }
  );

  window.addEventListener(
    "touchstart",
    (e) => {
      touchStartY = e.touches[0]?.clientY ?? null;
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      if (isSnapping) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (touchStartY === null) return;
      const currentY = e.touches[0]?.clientY ?? touchStartY;
      if (touchStartY - currentY > 16 && canSnapFromHero()) {
        touchStartY = null;
        snapToDecorations(e);
      }
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if ((e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") && canSnapFromHero()) {
      snapToDecorations(e);
    }
  });
}

async function boot() {
  document.body.classList.add("intro-pending");
  await hydrateStore();
  const heroMediaInfo = await applySettings();
  initHeaderScroll();
  initHeroToDecorationsSnap();
  initWidgets();
  initGallery();
  initReviews();
  initContactForm();
  setupIntroSequence(heroMediaInfo);
}

boot();
