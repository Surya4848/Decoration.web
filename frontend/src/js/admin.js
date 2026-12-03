import { getMediaRecord } from "./mediaDb.js";
import {
  addCategoryItem,
  addInquiry,
  addReview,
  createCategory,
  deleteCategory,
  deleteInquiry,
  deleteReview,
  exportAllData,
  getAllReviews,
  getCategories,
  getCategoryById,
  getInquiries,
  getSettings,
  hydrateStore,
  importAllData,
  isBackendOnline,
  removeCategoryItem,
  reorderCategories,
  resetAllData,
  resetReviewPrompt,
  saveSettings,
  updateCategoryCover,
  updateInquiryStatus,
} from "./store.js";
import { openWhatsApp } from "./utils.js";

const toastEl = document.getElementById("adm-toast");
const shellEl = document.getElementById("adm-shell");
const sideEl = document.getElementById("adm-side");
const backdropEl = document.getElementById("adm-backdrop");
const menuBtn = document.getElementById("adm-menu-toggle");

let toastTimer = null;
let activeTab = "overview";
let activeCategoryId = null;
let catPreviewUrl = "";
let itemPreviewUrl = "";

function notify(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearInterval(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function isDesktop() {
  return window.innerWidth >= 860;
}

function closeMobileDrawer() {
  sideEl.classList.remove("open");
  backdropEl.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (isDesktop()) {
    const collapsed = shellEl.classList.toggle("collapsed");
    menuBtn.setAttribute("aria-expanded", String(!collapsed));
    return;
  }
  const open = sideEl.classList.toggle("open");
  backdropEl.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
}

function renderMediaPreview(container, url, mediaType, controls = false) {
  container.innerHTML = "";
  if (!url) return;
  if (mediaType === "video") {
    const vid = document.createElement("video");
    vid.src = url;
    vid.controls = controls;
    vid.muted = !controls;
    vid.playsInline = true;
    if (!controls) {
      vid.autoplay = true;
      vid.loop = true;
    }
    container.appendChild(vid);
  } else {
    const img = document.createElement("img");
    img.src = url;
    img.alt = "Uploaded media";
    container.appendChild(img);
  }
}

async function mountMedia(container, mediaRef, fallbackColors, controls = false) {
  container.style.background = `linear-gradient(135deg, ${fallbackColors[0]}, ${fallbackColors[1]})`;
  if (mediaRef?.url) {
    renderMediaPreview(container, mediaRef.url, mediaRef.mediaType || "image", controls);
    return;
  }
  if (mediaRef?.id) {
    const rec = await getMediaRecord(mediaRef.id);
    if (rec) {
      renderMediaPreview(container, rec.url, rec.mediaType, controls);
    }
  }
}

function renderAdminIdentity() {
  const s = getSettings();
  const brand = s.brandName || "Shubh Mangalam";
  const fullBrand = s.brandTag ? `${brand} ${s.brandTag}` : brand;
  const name = s.adminName || "Admin";

  document.title = `Admin Panel – ${fullBrand}`;
  document.getElementById("adm-brand-display").textContent = brand;
  document.getElementById("adm-name-display").textContent = name;
  document.getElementById("ov-admin-name").textContent = name;
  const noteEl = document.querySelector(".adm-note");
  if (noteEl) {
    noteEl.textContent = isBackendOnline()
      ? "Connected to backend API (uploads & data saved on server)."
      : "Backend offline: saving locally in browser storage.";
  }
}

function renderCategoryMenu() {
  const menuEl = document.getElementById("adm-cat-menu");
  menuEl.innerHTML = "";
  const categories = getCategories();

  categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "adm-tab";
    if (activeTab === "category-detail" && activeCategoryId === cat.id) {
      btn.classList.add("active");
    }

    const label = document.createElement("span");
    label.textContent = cat.title;

    const count = document.createElement("span");
    count.className = "adm-cat-pill";
    count.textContent = String((cat.items || []).length);

    btn.append(label, count);
    btn.addEventListener("click", () => openCategoryDetail(cat.id));
    menuEl.appendChild(btn);
  });
}

function switchTab(tabId) {
  activeTab = tabId;
  if (tabId !== "category-detail") {
    activeCategoryId = null;
  }
  document.querySelectorAll("#adm-tabs .adm-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
  document.querySelectorAll(".adm-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabId}`);
  });
  renderCategoryMenu();
  if (!isDesktop()) {
    closeMobileDrawer();
  }
}

function openCategoryDetail(categoryId) {
  const cat = getCategoryById(categoryId);
  if (!cat) return;
  activeCategoryId = categoryId;
  switchTab("category-detail");
  hideAddItemForm();
  renderCategoryDetail();
}

function hideAddItemForm() {
  const form = document.getElementById("cat-item-form");
  form.hidden = true;
  form.reset();
  if (itemPreviewUrl) {
    URL.revokeObjectURL(itemPreviewUrl);
    itemPreviewUrl = "";
  }
  document.getElementById("item-preview-wrap").hidden = true;
  document.getElementById("item-preview").innerHTML = "";
}

function renderCategoryDetail() {
  const cat = getCategoryById(activeCategoryId);
  if (!cat) {
    switchTab("categories");
    return;
  }

  document.getElementById("cat-det-title").textContent = cat.title;
  document.getElementById("cat-item-target-name").textContent = cat.title;
  const items = cat.items || [];
  document.getElementById("cat-det-count").textContent =
    `${items.length} uploaded ${items.length === 1 ? "item" : "items"}`;

  const coverBox = document.getElementById("cat-det-cover");
  coverBox.innerHTML = "";
  mountMedia(
    coverBox,
    { url: cat.coverMediaUrl, id: cat.coverMediaId, mediaType: cat.coverMediaType },
    cat.colors,
    false
  );

  const itemsGrid = document.getElementById("cat-det-items");
  itemsGrid.innerHTML = "";

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "adm-card adm-empty";
    empty.textContent = `No photos or videos in "${cat.title}" yet. Click "+ Add" above to upload one.`;
    itemsGrid.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "adm-cat-card";

    const mediaBox = document.createElement("div");
    mediaBox.className = "adm-swatch";
    mountMedia(
      mediaBox,
      { url: item.mediaUrl, id: item.mediaId, mediaType: item.mediaType },
      cat.colors,
      item.mediaType === "video"
    );

    const body = document.createElement("div");
    body.className = "adm-cat-body";

    const title = document.createElement("strong");
    title.textContent = item.name;

    const meta = document.createElement("span");
    meta.className = "adm-item-meta";
    meta.textContent = item.mediaType === "video" ? "Video" : "Picture";

    const actions = document.createElement("div");
    actions.className = "adm-item-actions";

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "adm-btn adm-btn-ghost adm-btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      await removeCategoryItem(cat.id, item.id);
      renderAll();
      notify(`Deleted "${item.name}".`);
    });

    actions.appendChild(delBtn);
    body.append(title, meta, actions);
    card.append(mediaBox, body);
    itemsGrid.appendChild(card);
  });
}

function renderOverview() {
  const inquiries = getInquiries();
  const categories = getCategories();
  const reviews = getAllReviews();
  const settings = getSettings();

  const newCount = inquiries.filter((i) => i.status === "New").length;
  const avg = reviews.length
    ? (reviews.reduce((sum, r) => sum + Number(r.r || 5), 0) / reviews.length).toFixed(1)
    : "0.0";

  document.getElementById("kpi-inquiries").textContent = String(inquiries.length);
  document.getElementById("kpi-new").textContent = `${newCount} new`;
  document.getElementById("kpi-categories").textContent = String(categories.length);
  document.getElementById("kpi-reviews").textContent = String(reviews.length);
  document.getElementById("kpi-rating").textContent = `${avg} avg rating`;
  document.getElementById("kpi-wa").textContent = settings.whatsapp;

  const recentBox = document.getElementById("ov-recent");
  recentBox.innerHTML = "";
  const recent = inquiries.slice(0, 4);
  if (!recent.length) {
    const empty = document.createElement("p");
    empty.className = "adm-empty";
    empty.textContent = "No inquiries yet. Submissions from the contact form will appear here.";
    recentBox.appendChild(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "adm-list";
  recent.forEach((item) => {
    const row = document.createElement("div");
    row.className = "adm-item";
    const top = document.createElement("div");
    top.className = "adm-item-top";

    const title = document.createElement("span");
    title.className = "adm-item-title";
    title.textContent = `${item.name} (${item.phone})`;

    const pill = document.createElement("span");
    pill.className = `adm-pill ${item.status.toLowerCase()}`;
    pill.textContent = item.status;

    top.append(title, pill);
    const meta = document.createElement("div");
    meta.className = "adm-item-meta";
    meta.textContent = `Event: ${item.date || "Not decided"}${item.message ? ` — ${item.message}` : ""}`;
    row.append(top, meta);
    list.appendChild(row);
  });
  recentBox.appendChild(list);
}

function renderInquiries() {
  const filter = document.getElementById("inq-filter").value;
  const listEl = document.getElementById("inq-list");
  listEl.innerHTML = "";

  const all = getInquiries();
  const filtered = filter === "All" ? all : all.filter((i) => i.status === filter);

  if (!filtered.length) {
    const empty = document.createElement("div");
    empty.className = "adm-card adm-empty";
    empty.textContent = "No matching inquiries found.";
    listEl.appendChild(empty);
    return;
  }

  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.className = "adm-item";

    const top = document.createElement("div");
    top.className = "adm-item-top";

    const title = document.createElement("span");
    title.className = "adm-item-title";
    title.textContent = `${item.name} • ${item.phone}`;

    const pill = document.createElement("span");
    pill.className = `adm-pill ${item.status.toLowerCase()}`;
    pill.textContent = item.status;
    top.append(title, pill);

    const meta = document.createElement("div");
    meta.className = "adm-item-meta";
    const created = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "";
    meta.textContent = `Event date: ${item.date || "Not decided"}${created ? ` • Received ${created}` : ""}`;

    card.append(top, meta);

    if (item.message) {
      const msg = document.createElement("p");
      msg.textContent = item.message;
      card.appendChild(msg);
    }

    const actions = document.createElement("div");
    actions.className = "adm-item-actions";

    const statusSelect = document.createElement("select");
    statusSelect.className = "adm-select";
    statusSelect.setAttribute("aria-label", `Status for ${item.name}`);
    ["New", "Contacted", "Booked"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      opt.selected = item.status === st;
      statusSelect.appendChild(opt);
    });
    statusSelect.addEventListener("change", async () => {
      await updateInquiryStatus(item.id, statusSelect.value);
      renderAll();
      notify(`Updated ${item.name} to ${statusSelect.value}.`);
    });

    const waBtn = document.createElement("button");
    waBtn.type = "button";
    waBtn.className = "adm-btn adm-btn-sm";
    waBtn.textContent = "Reply on WhatsApp";
    waBtn.addEventListener("click", () => {
      const digits = item.phone.replace(/\D/g, "");
      const target = digits.length === 10 ? `91${digits}` : digits || getSettings().whatsapp;
      const s = getSettings();
      const fullBrand = s.brandTag ? `${s.brandName} ${s.brandTag}` : s.brandName;
      openWhatsApp(
        target,
        `Namaste ${item.name}, thank you for contacting ${fullBrand} regarding your event${item.date ? ` on ${item.date}` : ""}.`
      );
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "adm-btn adm-btn-ghost adm-btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      await deleteInquiry(item.id);
      renderAll();
      notify("Inquiry removed.");
    });

    actions.append(statusSelect, waBtn, delBtn);
    card.appendChild(actions);
    listEl.appendChild(card);
  });
}

function renderCategories() {
  const listEl = document.getElementById("cat-list");
  listEl.innerHTML = "";
  const categories = getCategories();

  categories.forEach((cat, idx) => {
    const card = document.createElement("div");
    card.className = "adm-cat-card";

    const swatch = document.createElement("div");
    swatch.className = "adm-swatch";
    mountMedia(
      swatch,
      { url: cat.coverMediaUrl, id: cat.coverMediaId, mediaType: cat.coverMediaType },
      cat.colors,
      false
    );

    const body = document.createElement("div");
    body.className = "adm-cat-body";

    const title = document.createElement("strong");
    title.textContent = cat.title;

    const meta = document.createElement("span");
    meta.className = "adm-item-meta";
    const count = (cat.items || []).length;
    meta.textContent = `${count} ${count === 1 ? "item" : "items"}`;

    const actions = document.createElement("div");
    actions.className = "adm-item-actions";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "adm-btn adm-btn-sm";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", () => openCategoryDetail(cat.id));

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "adm-btn adm-btn-ghost adm-btn-sm";
    upBtn.textContent = "Move Up";
    upBtn.disabled = idx === 0;
    upBtn.addEventListener("click", async () => {
      const ids = categories.map((c) => c.id);
      [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
      await reorderCategories(ids);
      renderAll();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "adm-btn adm-btn-ghost adm-btn-sm";
    delBtn.textContent = "Remove";
    delBtn.disabled = categories.length <= 1;
    delBtn.addEventListener("click", async () => {
      await deleteCategory(cat.id);
      if (activeCategoryId === cat.id) activeCategoryId = null;
      renderAll();
      notify(`Removed "${cat.title}".`);
    });

    actions.append(openBtn, upBtn, delBtn);
    body.append(title, meta, actions);
    card.append(swatch, body);
    listEl.appendChild(card);
  });
}

function renderReviews() {
  const listEl = document.getElementById("rev-list");
  listEl.innerHTML = "";
  const reviews = getAllReviews();

  if (!reviews.length) {
    const empty = document.createElement("div");
    empty.className = "adm-card adm-empty";
    empty.textContent = "No reviews published.";
    listEl.appendChild(empty);
    return;
  }

  reviews.forEach((rev) => {
    const card = document.createElement("div");
    card.className = "adm-item";

    const top = document.createElement("div");
    top.className = "adm-item-top";

    const title = document.createElement("span");
    title.className = "adm-item-title";
    title.textContent = `${rev.n} — ${"\u2605".repeat(rev.r)}${"\u2606".repeat(5 - rev.r)}`;

    const tag = document.createElement("span");
    tag.className = "adm-pill";
    tag.textContent = rev.source === "visitor" ? "Visitor" : "Featured";
    top.append(title, tag);

    const quote = document.createElement("p");
    quote.textContent = rev.t;

    const actions = document.createElement("div");
    actions.className = "adm-item-actions";
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "adm-btn adm-btn-ghost adm-btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      await deleteReview(rev.id);
      renderAll();
      notify("Review deleted.");
    });

    actions.appendChild(delBtn);
    card.append(top, quote, actions);
    listEl.appendChild(card);
  });
}

function populateSettingsForm() {
  const s = getSettings();
  document.getElementById("set-brand-name").value = s.brandName || "Shubh Mangalam";
  document.getElementById("set-brand-tag").value = s.brandTag ?? "Decor";
  document.getElementById("set-admin-name").value = s.adminName || "Admin";
  document.getElementById("set-wa").value = s.whatsapp;
  document.getElementById("set-ig").value = s.instagram;
  document.getElementById("set-p1").value = s.phone1;
  document.getElementById("set-p2").value = s.phone2;
  document.getElementById("set-ht").value = s.heroTitle;
  document.getElementById("set-hs").value = s.heroSubtitle;
  document.getElementById("set-cta").value = s.heroCta;
  document.getElementById("set-y").value = s.statYears;
  document.getElementById("set-e").value = s.statEvents;
  document.getElementById("set-happy").value = s.statHappiness;
}

function renderAll() {
  renderAdminIdentity();
  renderCategoryMenu();
  renderOverview();
  renderInquiries();
  renderCategories();
  if (activeTab === "category-detail" && activeCategoryId) {
    renderCategoryDetail();
  }
  renderReviews();
  populateSettingsForm();
}

function clearCategoryPreview() {
  if (catPreviewUrl) {
    URL.revokeObjectURL(catPreviewUrl);
    catPreviewUrl = "";
  }
  document.getElementById("cat-media").value = "";
  const prev = document.getElementById("cat-media-preview");
  prev.innerHTML = "";
  prev.hidden = true;
  document.getElementById("cat-media-clear").hidden = true;
}

function bindEvents() {
  menuBtn.addEventListener("click", toggleMenu);
  document.getElementById("adm-side-close").addEventListener("click", closeMobileDrawer);
  backdropEl.addEventListener("click", closeMobileDrawer);

  // Editable website brand name in header
  const brandView = document.getElementById("adm-brand-view");
  const brandForm = document.getElementById("adm-brand-form");
  const brandInput = document.getElementById("adm-brand-input");
  const tagInput = document.getElementById("adm-tag-input");

  document.getElementById("adm-brand-edit-btn").addEventListener("click", () => {
    const s = getSettings();
    brandInput.value = s.brandName || "Shubh Mangalam";
    tagInput.value = s.brandTag ?? "Decor";
    brandView.hidden = true;
    brandForm.hidden = false;
    brandInput.focus();
  });

  document.getElementById("adm-brand-cancel").addEventListener("click", () => {
    brandForm.hidden = true;
    brandView.hidden = false;
  });

  brandForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextBrand = brandInput.value.trim();
    if (!nextBrand) return;
    const nextTag = tagInput.value.trim();
    await saveSettings({ ...getSettings(), brandName: nextBrand, brandTag: nextTag });
    brandForm.hidden = true;
    brandView.hidden = false;
    renderAll();
    notify(`Website name updated to "${nextTag ? `${nextBrand} ${nextTag}` : nextBrand}".`);
  });

  // Editable admin name in header
  const profileBox = document.getElementById("adm-profile");
  const nameForm = document.getElementById("adm-name-form");
  const nameInput = document.getElementById("adm-name-input");

  document.getElementById("adm-name-edit-btn").addEventListener("click", () => {
    nameInput.value = getSettings().adminName || "Admin";
    profileBox.hidden = true;
    nameForm.hidden = false;
    nameInput.focus();
  });

  document.getElementById("adm-name-cancel").addEventListener("click", () => {
    nameForm.hidden = true;
    profileBox.hidden = false;
  });

  nameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextName = nameInput.value.trim();
    if (!nextName) return;
    await saveSettings({ ...getSettings(), adminName: nextName });
    nameForm.hidden = true;
    profileBox.hidden = false;
    renderAll();
    notify(`Admin name updated to "${nextName}".`);
  });

  document.getElementById("adm-tabs").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (btn) switchTab(btn.dataset.tab);
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.jump));
  });

  document.getElementById("inq-filter").addEventListener("change", renderInquiries);

  document.getElementById("inq-add-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await addInquiry({
      name: document.getElementById("inq-name").value.trim(),
      phone: document.getElementById("inq-phone").value.trim(),
      date: document.getElementById("inq-date").value,
      status: document.getElementById("inq-status").value,
      message: document.getElementById("inq-msg").value.trim(),
    });
    e.target.reset();
    renderAll();
    notify("Inquiry added.");
  });

  // Add category with picture/video preview
  document.getElementById("cat-media").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (catPreviewUrl) {
      URL.revokeObjectURL(catPreviewUrl);
      catPreviewUrl = "";
    }
    const prev = document.getElementById("cat-media-preview");
    const clearBtn = document.getElementById("cat-media-clear");
    if (!file) {
      prev.innerHTML = "";
      prev.hidden = true;
      clearBtn.hidden = true;
      return;
    }
    catPreviewUrl = URL.createObjectURL(file);
    const type = file.type.startsWith("video/") ? "video" : "image";
    renderMediaPreview(prev, catPreviewUrl, type, type === "video");
    prev.hidden = false;
    clearBtn.hidden = false;
  });

  document.getElementById("cat-media-clear").addEventListener("click", clearCategoryPreview);

  document.getElementById("cat-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("cat-title").value.trim();
    if (!title) return;

    const c1 = document.getElementById("cat-c1").value;
    const c2 = document.getElementById("cat-c2").value;
    const file = document.getElementById("cat-media").files?.[0] || null;

    await createCategory({ title, colors: [c1, c2], file });
    e.target.reset();
    document.getElementById("cat-c1").value = "#f3e3b3";
    document.getElementById("cat-c2").value = "#7a1c24";
    clearCategoryPreview();
    renderAll();
    notify(`Added "${title}" to Decorations and left menu.`);
  });

  // Category detail: cover upload / clear
  document.getElementById("cat-det-cover-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    const cat = getCategoryById(activeCategoryId);
    if (!file || !cat) return;
    await updateCategoryCover(cat.id, { file });
    e.target.value = "";
    renderAll();
    notify(`Updated cover for "${cat.title}".`);
  });

  document.getElementById("cat-det-cover-clear").addEventListener("click", async () => {
    const cat = getCategoryById(activeCategoryId);
    if (!cat) return;
    await updateCategoryCover(cat.id, { clearCover: true });
    renderAll();
    notify("Cover media cleared.");
  });

  // Category detail: + Add button -> Name + Picture/Video + Cancel + Save
  document.getElementById("cat-item-add-btn").addEventListener("click", () => {
    const form = document.getElementById("cat-item-form");
    form.hidden = false;
    document.getElementById("item-name").focus();
  });

  document.getElementById("item-cancel-btn").addEventListener("click", hideAddItemForm);

  document.getElementById("item-media").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (itemPreviewUrl) {
      URL.revokeObjectURL(itemPreviewUrl);
      itemPreviewUrl = "";
    }
    const wrap = document.getElementById("item-preview-wrap");
    const prev = document.getElementById("item-preview");
    if (!file) {
      wrap.hidden = true;
      prev.innerHTML = "";
      return;
    }
    itemPreviewUrl = URL.createObjectURL(file);
    const type = file.type.startsWith("video/") ? "video" : "image";
    renderMediaPreview(prev, itemPreviewUrl, type, type === "video");
    wrap.hidden = false;
  });

  document.getElementById("cat-item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cat = getCategoryById(activeCategoryId);
    if (!cat) return;
    const name = document.getElementById("item-name").value.trim();
    const file = document.getElementById("item-media").files?.[0];
    if (!name || !file) return;

    await addCategoryItem(cat.id, { name, file });
    hideAddItemForm();
    renderAll();
    notify(`Saved "${name}" to ${cat.title}.`);
  });

  // Reviews
  document.getElementById("rev-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const n = document.getElementById("rev-name").value.trim();
    const r = Number(document.getElementById("rev-rating").value);
    const t = document.getElementById("rev-text").value.trim();
    if (!n || !t) return;
    await addReview({ n, r, t, source: "featured" });
    e.target.reset();
    renderAll();
    notify("Review published.");
  });

  document.getElementById("rev-reset-prompt").addEventListener("click", () => {
    resetReviewPrompt();
    notify("Visitor review prompt flag cleared.");
  });

  // Settings
  document.getElementById("set-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const waDigits = document.getElementById("set-wa").value.replace(/\D/g, "");
    await saveSettings({
      brandName: document.getElementById("set-brand-name").value.trim() || "Shubh Mangalam",
      brandTag: document.getElementById("set-brand-tag").value.trim(),
      adminName: document.getElementById("set-admin-name").value.trim() || "Admin",
      whatsapp: waDigits || getSettings().whatsapp,
      instagram: document.getElementById("set-ig").value.trim(),
      phone1: document.getElementById("set-p1").value.trim(),
      phone2: document.getElementById("set-p2").value.trim(),
      heroTitle: document.getElementById("set-ht").value.trim(),
      heroSubtitle: document.getElementById("set-hs").value.trim(),
      heroCta: document.getElementById("set-cta").value.trim(),
      statYears: document.getElementById("set-y").value.trim(),
      statEvents: document.getElementById("set-e").value.trim(),
      statHappiness: document.getElementById("set-happy").value.trim(),
    });
    renderAll();
    notify("Settings saved.");
  });

  document.getElementById("bk-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(exportAllData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shubh-mangalam-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    notify("Backup exported.");
  });

  document.getElementById("bk-import").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await importAllData(JSON.parse(String(reader.result || "{}")));
        renderAll();
        notify("Backup imported.");
      } catch {
        notify("Could not import backup: invalid JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  const resetBtn = document.getElementById("bk-reset");
  let resetArmed = false;
  resetBtn.addEventListener("click", async () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = "Click again to confirm reset";
      setTimeout(() => {
        resetArmed = false;
        resetBtn.textContent = "Reset All to Defaults";
      }, 3500);
      return;
    }
    resetArmed = false;
    resetBtn.textContent = "Reset All to Defaults";
    await resetAllData();
    activeCategoryId = null;
    switchTab("overview");
    renderAll();
    notify("All data reset to defaults.");
  });
}

async function boot() {
  await hydrateStore();
  bindEvents();
  renderAll();
}

boot();
