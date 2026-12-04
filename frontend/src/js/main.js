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

  document.querySelectorAll("#gpage header .logo, #album header .logo").forEach((el) => {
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
      media.style.objectFit = s.heroObjectFit === "contain" ? "contain" : "cover";
      media.setAttribute("aria-hidden", "true");
      if (isVideo) {
        media.autoplay = true;
        media.muted = true;
        media.loop = true;
        media.playsInline = true;
        media.preload = "metadata";
      } else {
        media.alt = "";
      }

      const applyNaturalRatio = () => {
        const width = isVideo ? media.videoWidth : media.naturalWidth;
        const height = isVideo ? media.videoHeight : media.naturalHeight;
        if (width && height && !aspectRatioCss(s.heroAspectRatio)) {
          hero.style.aspectRatio = `${width} / ${height}`;
        }
      };
      media.addEventListener(isVideo ? "loadedmetadata" : "load", applyNaturalRatio, { once: true });
      media.addEventListener("error", () => {
        hero.classList.remove("has-media");
        hero.style.removeProperty("aspect-ratio");
        media.remove();
      }, { once: true });
      const selectedRatio = aspectRatioCss(s.heroAspectRatio);
      if (selectedRatio) hero.style.aspectRatio = selectedRatio;
      hero.classList.add("has-media");
      hero.insertBefore(media, hero.firstChild);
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
}

function hideSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  setTimeout(() => splash.classList.add("hide"), 1600);
}

async function boot() {
  await hydrateStore();
  await applySettings();
  initWidgets();
  initGallery();
  initReviews();
  initContactForm();
  hideSplash();
}

boot();
