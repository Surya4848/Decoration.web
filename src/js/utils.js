/**
 * Set or clear a field validation error state.
 * @param {HTMLElement} el
 * @param {string} msg
 * @returns {boolean} True when valid.
 */
export function setFieldError(el, msg) {
  el.classList.toggle("bad", Boolean(msg));
  const errEl = el.parentNode?.querySelector(".fe");
  if (errEl) {
    errEl.textContent = msg;
  }
  return !msg;
}

/**
 * Validate customer name (at least 2 Unicode letters and safe punctuation).
 * @param {string} value
 * @returns {string}
 */
export function validateName(value) {
  const v = value.trim();
  if ((v.match(/\p{L}/gu) || []).length < 2) {
    return "Please enter your name (at least 2 letters).";
  }
  if (!/^[\p{L}\p{M} .'’-]+$/u.test(v)) {
    return "Name can only contain letters and spaces.";
  }
  return "";
}

/**
 * Strip disallowed characters and collapse double spaces in a name input.
 * @param {HTMLInputElement} el
 */
export function bindNameSanitizer(el) {
  el.addEventListener("input", () => {
    const cleaned = el.value
      .replace(/[^\p{L}\p{M} .'’-]/gu, "")
      .replace(/\s{2,}/g, " ");
    if (cleaned !== el.value) {
      el.value = cleaned;
    }
    if (el.classList.contains("bad")) {
      setFieldError(el, validateName(el.value));
    }
  });
}

/**
 * Open a pre-filled WhatsApp message in a new tab.
 * @param {string} phoneNumber
 * @param {string} message
 */
export function openWhatsApp(phoneNumber, message) {
  const url = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}
