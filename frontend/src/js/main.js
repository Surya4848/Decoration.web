import { initContactForm } from "./contact.js";
import { initGallery } from "./gallery.js";
import { initReviews } from "./reviews.js";
import { getSettings, hydrateStore } from "./store.js";
import { initWidgets } from "./widget.js";

function applySettings() {
  const s = getSettings();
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
  applySettings();
  initWidgets();
  initGallery();
  initReviews();
  initContactForm();
  hideSplash();
}

boot();
