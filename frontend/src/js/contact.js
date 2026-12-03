import { addInquiry, getSettings } from "./store.js";
import { bindNameSanitizer, openWhatsApp, setFieldError, validateName } from "./utils.js";

function validatePhone(value) {
  let x = value.replace(/[\s-]/g, "");
  if (!x) return "Please enter your mobile number.";
  if (/^\+91\d{10}$/.test(x)) x = x.slice(3);
  else if (/^91\d{10}$/.test(x)) x = x.slice(2);
  else if (/^0\d{10}$/.test(x)) x = x.slice(1);
  return /^[6-9]\d{9}$/.test(x) ? "" : "Enter a valid 10-digit mobile number.";
}

function getLocalTodayIso() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}

/**
 * Initialize contact form validation and WhatsApp booking submission.
 */
export function initContactForm() {
  const form = document.getElementById("f");
  const nameEl = document.getElementById("n");
  const phoneEl = document.getElementById("p");
  const dateEl = document.getElementById("d");
  const msgEl = document.getElementById("m");

  const today = getLocalTodayIso();
  dateEl.min = today;

  const validators = {
    n: validateName,
    p: validatePhone,
    d: (v) => (v && v < today ? "Please choose today or a future date." : ""),
    m: (v) => (v.length > 500 ? "Message must be under 500 characters." : ""),
  };

  const fields = { n: nameEl, p: phoneEl, d: dateEl, m: msgEl };

  bindNameSanitizer(nameEl);

  Object.keys(validators).forEach((key) => {
    const el = fields[key];
    el.addEventListener("blur", () => setFieldError(el, validators[key](el.value)));
    el.addEventListener("input", () => {
      if (el.classList.contains("bad")) {
        setFieldError(el, validators[key](el.value));
      }
    });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let valid = true;
    let firstInvalid = null;

    Object.keys(validators).forEach((key) => {
      const el = fields[key];
      if (!setFieldError(el, validators[key](el.value))) {
        valid = false;
        if (!firstInvalid) firstInvalid = el;
      }
    });

    if (!valid) {
      firstInvalid.focus();
      return;
    }

    const nameVal = nameEl.value.trim();
    const phoneVal = phoneEl.value.trim();
    const dateVal = dateEl.value;
    const msgVal = msgEl.value.trim();

    await addInquiry({
      name: nameVal,
      phone: phoneVal,
      date: dateVal,
      message: msgVal,
    });

    const message =
      `Hello! I\u2019m ${nameVal} (${phoneVal}). ` +
      `Wedding date: ${dateVal || "not decided"}. ${msgVal}`;
    openWhatsApp(getSettings().whatsapp, message);
    form.reset();
  });
}
