import { initContactForm } from "./contact.js";
import { initGallery } from "./gallery.js";
import { initReviews } from "./reviews.js";
import { getSettings } from "./store.js";
import { initWidgets } from "./widget.js";

function applySettings() {
  const s = getSettings();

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

applySettings();
initWidgets();
initGallery();
initReviews();
initContactForm();
hideSplash();
