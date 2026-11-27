"use strict";

/* ---------- Data ---------- */

const STORAGE_KEYS = {
  favorites: "nsb-preorder-list",
  draft: "nsb-contact-draft"
};

const PRODUCTS = {
  "sourdough": { name: "Signature country sourdough", category: "Breads", price: "$6 to $9" },
  "multigrain": { name: "Seeded multigrain loaf", category: "Breads", price: "$6 to $9" },
  "rolls": { name: "Soft dinner rolls by the half dozen", category: "Breads", price: "$7 to $10" },
  "croissants": { name: "Butter croissants and almond croissants", category: "Pastries", price: "$3 to $6 each" },
  "danish": { name: "Seasonal fruit danishes", category: "Pastries", price: "$3 to $6 each" },
  "cookies": { name: "Chocolate chip and oatmeal cookies", category: "Pastries", price: "$3 to $6 each" },
  "layer-cake": { name: "Classic vanilla and chocolate layer cakes", category: "Cakes", price: "$28 to $65" },
  "carrot-cake": { name: "Carrot cake with cream cheese frosting", category: "Cakes", price: "$28 to $65" },
  "sheet-cake": { name: "Sheet cakes for large gatherings", category: "Cakes", price: "$28 to $65" }
};

const DRAFT_FIELDS = ["name", "email", "phone", "request-type"];

const CLOSED_DAY = 1;

const ERROR_MESSAGES = {
  nameRequired: "Please enter your full name.",
  nameShort: "Your name needs at least 2 characters.",
  emailRequired: "Please enter your email address so we can reply.",
  emailFormat: "Enter a valid email address, like name@example.com.",
  phoneFormat: "Use the format 555-123-4567, or leave this blank.",
  typeRequired: "Please choose a request type.",
  dateRequired: "Please choose a pickup date.",
  datePast: "Pickup date can't be in the past. Choose today or later.",
  dateClosed: "We're closed on Mondays. Please choose Tuesday to Sunday.",
  detailsRequired: "Please tell us what you would like to order or ask.",
  detailsShort: "Please add a little more detail (at least 10 characters).",
  detailsLong: "Please keep item details under 500 characters."
};

/* ---------- Storage helpers ---------- */

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    /* storage unavailable: the page still works for this visit */
  }
}

/* ---------- Pre-order list (feature) ---------- */

function loadFavorites() {
  const saved = readStorage(STORAGE_KEYS.favorites, []);
  return Array.isArray(saved) ? saved.filter(function (id) { return PRODUCTS[id]; }) : [];
}

function saveFavorites(list) {
  writeStorage(STORAGE_KEYS.favorites, list);
}

function toggleFavorite(id) {
  const list = loadFavorites();
  const index = list.indexOf(id);
  if (index === -1) {
    list.push(id);
  } else {
    list.splice(index, 1);
  }
  saveFavorites(list);
  refreshListViews();
}

function clearFavorites() {
  saveFavorites([]);
  refreshListViews();
}

function updateFavoriteButtons() {
  const list = loadFavorites();
  document.querySelectorAll(".favorite-button").forEach(function (button) {
    const id = button.dataset.item;
    const name = PRODUCTS[id].name;
    const isSaved = list.indexOf(id) !== -1;
    button.textContent = isSaved ? "Remove from list" : "Add to list";
    button.setAttribute("aria-pressed", String(isSaved));
    button.setAttribute("aria-label", (isSaved ? "Remove " : "Add ") + name + (isSaved ? " from" : " to") + " my pre-order list");
  });
}

function buildSavedItem(id) {
  const product = PRODUCTS[id];
  const item = document.createElement("li");
  const label = document.createElement("span");
  label.textContent = product.name + " (" + product.category + ", " + product.price + ")";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-saved";
  remove.dataset.item = id;
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", "Remove " + product.name + " from my pre-order list");
  item.append(label, remove);
  return item;
}

function renderSavedList() {
  const container = document.getElementById("saved-list");
  if (!container) {
    return;
  }
  const list = loadFavorites();
  container.replaceChildren();
  list.forEach(function (id) {
    container.appendChild(buildSavedItem(id));
  });
  document.getElementById("saved-empty").hidden = list.length > 0;
  document.getElementById("saved-actions").hidden = list.length === 0;
  container.hidden = list.length === 0;
}

function refreshListViews() {
  updateFavoriteButtons();
  renderSavedList();
}

function describeFavorites(list) {
  return list.map(function (id) {
    return PRODUCTS[id].name;
  }).join(", ");
}

function handleListClick(event) {
  const target = event.target.closest("button");
  if (!target) {
    return;
  }
  if (target.classList.contains("favorite-button") || target.classList.contains("remove-saved")) {
    toggleFavorite(target.dataset.item);
  } else if (target.id === "clear-list") {
    clearFavorites();
  }
}

/* ---------- Contact form: draft saving and prefill ---------- */

function loadDraft() {
  const draft = readStorage(STORAGE_KEYS.draft, {});
  return draft && typeof draft === "object" ? draft : {};
}

function saveDraft() {
  const draft = {};
  DRAFT_FIELDS.forEach(function (id) {
    const field = document.getElementById(id);
    if (field) {
      draft[id] = field.value;
    }
  });
  writeStorage(STORAGE_KEYS.draft, draft);
}

function restoreDraft() {
  const draft = loadDraft();
  DRAFT_FIELDS.forEach(function (id) {
    const field = document.getElementById(id);
    if (field && typeof draft[id] === "string") {
      field.value = draft[id];
    }
  });
}

function prefillItemDetails() {
  const details = document.getElementById("item-details");
  const favorites = loadFavorites();
  if (details && details.value.trim() === "" && favorites.length > 0) {
    details.value = "Pre-order list: " + describeFavorites(favorites) + ".";
  }
}

/* ---------- Contact form: validation ---------- */

function todayAtMidnight() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function toInputDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}

function parseInputDate(value) {
  const parts = value.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getErrorMessage(field) {
  const value = field.value.trim();

  switch (field.id) {
    case "name":
      if (value === "") { return ERROR_MESSAGES.nameRequired; }
      if (value.length < 2) { return ERROR_MESSAGES.nameShort; }
      return "";
    case "email":
      if (value === "") { return ERROR_MESSAGES.emailRequired; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) { return ERROR_MESSAGES.emailFormat; }
      return "";
    case "phone":
      if (value !== "" && !/^\d{3}-\d{3}-\d{4}$/.test(value)) { return ERROR_MESSAGES.phoneFormat; }
      return "";
    case "request-type":
      return value === "" ? ERROR_MESSAGES.typeRequired : "";
    case "pickup-date": {
      if (value === "") { return ERROR_MESSAGES.dateRequired; }
      const chosen = parseInputDate(value);
      if (chosen < todayAtMidnight()) { return ERROR_MESSAGES.datePast; }
      if (chosen.getDay() === CLOSED_DAY) { return ERROR_MESSAGES.dateClosed; }
      return "";
    }
    case "item-details":
      if (value === "") { return ERROR_MESSAGES.detailsRequired; }
      if (value.length < 10) { return ERROR_MESSAGES.detailsShort; }
      if (value.length > 500) { return ERROR_MESSAGES.detailsLong; }
      return "";
    default:
      return "";
  }
}

function showFieldError(field, message) {
  const output = document.getElementById(field.id + "-error");
  if (output) {
    output.textContent = message ? "Error: " + message : "";
  }
  if (message) {
    field.setAttribute("aria-invalid", "true");
  } else {
    field.removeAttribute("aria-invalid");
  }
}

function validateField(field) {
  const message = getErrorMessage(field);
  showFieldError(field, message);
  return message === "";
}

function getValidatedFields(form) {
  return Array.from(form.elements).filter(function (element) {
    return document.getElementById(element.id + "-error") !== null;
  });
}

function handleFieldInput(event) {
  const field = event.target;
  if (DRAFT_FIELDS.indexOf(field.id) !== -1) {
    saveDraft();
  }
  if (field.getAttribute("aria-invalid") === "true") {
    validateField(field);
  }
}

function handleFieldBlur(event) {
  const field = event.target;
  if (document.getElementById(field.id + "-error") && field.value !== "") {
    validateField(field);
  }
}

function showSuccess(form) {
  const status = document.getElementById("form-status");
  const name = document.getElementById("name").value.trim();
  const dateText = parseInputDate(document.getElementById("pickup-date").value).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric"
  });
  status.textContent = "Thank you, " + name + "! Your request for pickup on " + dateText + " has been received. We will email you within one business day to confirm.";
  status.focus();
  document.getElementById("item-details").value = "";
  document.getElementById("allergy-notes").value = "";
  document.getElementById("pickup-date").value = "";
  clearFavorites();
}

function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.getElementById("form-status");
  status.textContent = "";

  const invalid = getValidatedFields(form).filter(function (field) {
    return !validateField(field);
  });

  if (invalid.length > 0) {
    status.textContent = "Please fix " + invalid.length + (invalid.length === 1 ? " field" : " fields") + " marked above and try again.";
    invalid[0].focus();
    return;
  }
  showSuccess(form);
}

function handleReset() {
  window.setTimeout(function () {
    const form = document.getElementById("preorder-form");
    getValidatedFields(form).forEach(function (field) {
      showFieldError(field, "");
    });
    document.getElementById("form-status").textContent = "";
    writeStorage(STORAGE_KEYS.draft, {});
  }, 0);
}

function initContactForm() {
  const form = document.getElementById("preorder-form");
  if (!form) {
    return;
  }
  document.getElementById("pickup-date").min = toInputDate(todayAtMidnight());
  restoreDraft();
  prefillItemDetails();
  form.addEventListener("input", handleFieldInput);
  form.addEventListener("focusout", handleFieldBlur);
  form.addEventListener("submit", handleSubmit);
  form.addEventListener("reset", handleReset);
}

/* ---------- Start ---------- */

function init() {
  document.addEventListener("click", handleListClick);
  refreshListViews();
  initContactForm();
}

document.addEventListener("DOMContentLoaded", init);
