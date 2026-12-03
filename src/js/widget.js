/**
 * Initialize header navigation drawer and floating cat quick-actions widget.
 */
export function initWidgets() {
  const menu = document.getElementById("menu");
  const burger = document.getElementById("burger");

  burger.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("open");
    burger.setAttribute("aria-expanded", String(isOpen));
  });

  menu.addEventListener("click", () => {
    menu.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  });

  const floatBox = document.querySelector(".float");
  const catBtn = document.getElementById("cat");
  const meow = document.getElementById("meow");

  catBtn.setAttribute("aria-expanded", "false");
  catBtn.addEventListener("click", () => {
    const isOpen = floatBox.classList.toggle("open");
    catBtn.setAttribute("aria-expanded", String(isOpen));
    catBtn.classList.remove("jump");
    void catBtn.offsetWidth;
    catBtn.classList.add("jump");

    if (isOpen) {
      meow.classList.add("show");
      setTimeout(() => meow.classList.remove("show"), 1400);
    }
  });

  document.addEventListener("click", (e) => {
    if (!floatBox.contains(e.target)) {
      floatBox.classList.remove("open");
      catBtn.setAttribute("aria-expanded", "false");
    }
    if (menu.classList.contains("open") && !menu.contains(e.target) && !burger.contains(e.target)) {
      menu.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      menu.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
      floatBox.classList.remove("open");
      catBtn.setAttribute("aria-expanded", "false");
    }
  });
}
