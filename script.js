const STORAGE_KEY = "devtariffs_selected_plan";
const TELEGRAM_USERNAME = "hohfloo";
const WEBHOOK_URL = "";

const ADDONS = [
  { id: "fast-start", label: "Швидкий старт (до 48 год)", price: 80 },
  { id: "extra-edits", label: "Додатковий раунд правок", price: 50 },
  { id: "analytics", label: "Базова аналітика та події", price: 60 },
  { id: "copy-polish", label: "Вичитка й підсилення офферів", price: 40 },
];

const SLIDE_PRESETS = [
  { target: "start", title: "Start", price: "250 $" },
  { target: "turnkey", title: "Під ключ", price: "500 $" },
  { target: "scale", title: "Scale", price: "900 $" },
];

const SLIDE_CAPTIONS = ["зайка", "солнце", "бести"];

const actionButtons = document.querySelectorAll(".card .action-btn");
const resetButtons = document.querySelectorAll(".reset-btn");
const selectedPlanEl = document.getElementById("selected-plan");
const orderForm = document.getElementById("order-form");
const clientNameInput = document.getElementById("client-name");
const formResultEl = document.getElementById("form-result");
const copyBtn = document.getElementById("copy-btn");
const tgDirectLink = document.getElementById("tg-direct-link");
const openModalBtn = document.getElementById("open-modal-btn");

const modal = document.getElementById("checkout-modal");
const modalTitle = document.getElementById("modal-title");
const modalCloseBtn = document.getElementById("modal-close-btn");
const modalForm = document.getElementById("modal-order-form");
const modalContact = document.getElementById("modal-contact");
const modalPayment = document.getElementById("modal-payment");
const modalLink = document.getElementById("modal-link");
const modalNotes = document.getElementById("modal-notes");
const modalResult = document.getElementById("modal-result");
const modalCopyBtn = document.getElementById("modal-copy-btn");
const modalTgLink = document.getElementById("modal-tg-link");
const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");

const lightbox = document.getElementById("lightbox-modal");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCloseBtn = document.getElementById("lightbox-close-btn");
const lightboxOrderBtn = document.getElementById("lightbox-order-btn");

let selectedPlan = null;
let selectedAddonIds = new Set();
let lastFormattedOrder = "";
let lastModalOrder = "";
let addonsTotalEl = null;
let closeTimer = null;
let lightboxTimer = null;
const copyTimers = new WeakMap();

const carouselEl = document.getElementById("hero-carousel");
const slides = Array.from(document.querySelectorAll(".carousel-slide"));
const dotsContainer = document.getElementById("carousel-dots");
const prevSlideBtn = document.getElementById("prev-slide-btn");
const nextSlideBtn = document.getElementById("next-slide-btn");
let activeSlide = 1;
let autoplayTimer = null;
let captionEl = null;

function ensureCaptionElement() {
  if (captionEl && captionEl.isConnected) return captionEl;
  captionEl =
    document.getElementById("carousel-caption") ||
    carouselEl?.querySelector(".carousel-caption") ||
    null;

  if (!captionEl && carouselEl) {
    captionEl = document.createElement("div");
    captionEl.id = "carousel-caption";
    captionEl.className = "carousel-caption";
    captionEl.style.cssText =
      "margin-top:12px;text-align:center;font-size:1rem;color:#e2e8f0;";
    carouselEl.insertAdjacentElement("afterend", captionEl);
  }
  return captionEl;
}

function getSlideCaption(index) {
  const custom = SLIDE_CAPTIONS[index];
  if (custom) return custom;
  const slide = slides[index];
  const img = slide?.querySelector("img");
  return slide?.dataset.caption || img?.alt || `Слайд ${index + 1}`;
}

function applyImageFallbacks() {
  const candidates = [
    ["./slide-1.webp", "slide-1.webp", "slide-1.webp.webp"],
    ["./slide-2.webp", "slide-2.webp", "slide-2.webp.webp"],
    ["./slide-3.jpg", "slide-3.jpg", "slide-3.jpg.jpg"],
  ];

  slides.forEach((slide, idx) => {
    const img = slide.querySelector("img");
    if (!img) return;
    const list = candidates[idx] || [img.getAttribute("src")];
    let attempt = 0;

    img.addEventListener("error", () => {
      attempt += 1;
      if (attempt < list.length) {
        img.src = list[attempt];
        return;
      }
      img.style.display = "none";
      if (!slide.querySelector(".slide-fallback")) {
        const fallback = document.createElement("div");
        fallback.className = "slide-fallback";
        fallback.style.cssText =
          "height:300px;display:flex;align-items:center;justify-content:center;padding:16px;text-align:center;color:#cbd5e1;font-size:0.95rem;";
        fallback.textContent = `Файл не знайдено (404): ${list[0]}`;
        slide.prepend(fallback);
      }
    });
  });
}

function renderCarousel() {
  const total = slides.length;
  if (!total) return;

  slides.forEach((slide, idx) => {
    slide.classList.remove("is-center", "is-left", "is-right");
    const diff = (idx - activeSlide + total) % total;

    if (diff === 0) {
      slide.classList.add("is-center");
    } else if (diff === total - 1) {
      slide.classList.add("is-left");
    } else if (diff === 1) {
      slide.classList.add("is-right");
    }
  });

  const targetCaption = ensureCaptionElement();
  if (targetCaption) {
    targetCaption.textContent = getSlideCaption(activeSlide);
  }

  if (dotsContainer) {
    dotsContainer.querySelectorAll(".carousel-dot").forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === activeSlide);
      dot.setAttribute("aria-selected", String(idx === activeSlide));
    });
  }
}

function goToSlide(index) {
  const total = slides.length;
  if (!total) return;
  activeSlide = ((index % total) + total) % total;
  renderCarousel();
}

function startAutoplay() {
  stopAutoplay();
  if (slides.length < 2) return;
  if (!modal.hidden || (lightbox && !lightbox.hidden)) return;
  autoplayTimer = setInterval(() => {
    goToSlide(activeSlide + 1);
  }, 3000);
}

function stopAutoplay() {
  if (autoplayTimer) {
    clearInterval(autoplayTimer);
    autoplayTimer = null;
  }
}

function openLightbox(index) {
  if (!lightbox || !lightboxImg || !lightboxTitle) return;
  const slide = slides[index];
  const img = slide?.querySelector("img");
  if (!img || img.style.display === "none") return;

  if (lightboxTimer) {
    clearTimeout(lightboxTimer);
    lightboxTimer = null;
  }

  stopAutoplay();
  const caption = getSlideCaption(index);
  lightboxImg.src = img.currentSrc || img.src;
  lightboxImg.alt = caption || img.alt || `Слайд ${index + 1}`;
  lightboxTitle.textContent = caption || img.alt || `Приклад реалізації #${index + 1}`;
  lightbox.dataset.slideIndex = String(index);
  lightbox.hidden = false;
  lightbox.classList.remove("is-open");
  requestAnimationFrame(() => {
    lightbox.classList.add("is-open");
  });
}

function closeLightbox() {
  if (!lightbox) return;
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  lightbox.classList.remove("is-open");
  if (lightboxTimer) clearTimeout(lightboxTimer);
  lightboxTimer = setTimeout(() => {
    if (!lightbox.classList.contains("is-open")) {
      lightbox.hidden = true;
    }
    lightboxTimer = null;
    startAutoplay();
  }, 250);
}

function initCarousel() {
  if (!carouselEl || !slides.length) return;
  applyImageFallbacks();

  if (dotsContainer) {
    dotsContainer.innerHTML = "";
    slides.forEach((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `Слайд ${idx + 1} — ${getSlideCaption(idx)}`);
      dot.addEventListener("click", () => {
        goToSlide(idx);
        startAutoplay();
      });
      dotsContainer.appendChild(dot);
    });
  }

  prevSlideBtn?.addEventListener("click", () => {
    goToSlide(activeSlide - 1);
    startAutoplay();
  });

  nextSlideBtn?.addEventListener("click", () => {
    goToSlide(activeSlide + 1);
    startAutoplay();
  });

  slides.forEach((slide, idx) => {
    slide.addEventListener("click", () => {
      if (slide.classList.contains("is-center")) {
        openLightbox(idx);
      } else if (slide.classList.contains("is-left") || slide.classList.contains("is-right")) {
        goToSlide(idx);
        startAutoplay();
      }
    });
  });

  carouselEl.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goToSlide(activeSlide - 1);
      startAutoplay();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goToSlide(activeSlide + 1);
      startAutoplay();
    }
  });

  let touchStartX = 0;
  carouselEl.addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.changedTouches[0]?.clientX || 0;
    },
    { passive: true }
  );
  carouselEl.addEventListener(
    "touchend",
    (event) => {
      const touchEndX = event.changedTouches[0]?.clientX || 0;
      const dx = touchEndX - touchStartX;
      if (Math.abs(dx) > 40) {
        goToSlide(dx < 0 ? activeSlide + 1 : activeSlide - 1);
        startAutoplay();
      }
    },
    { passive: true }
  );

  carouselEl.addEventListener("mouseenter", stopAutoplay);
  carouselEl.addEventListener("mouseleave", startAutoplay);

  renderCarousel();
  startAutoplay();
}

function parsePriceNumber(priceStr) {
  if (!priceStr) return 0;
  const match = String(priceStr).replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 0;
}

function getCurrencySymbol(priceStr) {
  if (!priceStr) return "$";
  const match = String(priceStr).match(/[$€₴£]/);
  return match ? match[0] : "$";
}

function getSelectedAddons() {
  return ADDONS.filter((addon) => selectedAddonIds.has(addon.id));
}

function getTotalPriceText() {
  if (!selectedPlan) return "";
  const base = parsePriceNumber(selectedPlan.price);
  const symbol = getCurrencySymbol(selectedPlan.price);
  const addonsSum = getSelectedAddons().reduce((acc, item) => acc + item.price, 0);
  if (!base && !addonsSum) return selectedPlan.price;
  return `${base + addonsSum} ${symbol}`;
}

function renderTotalPrice() {
  if (!addonsTotalEl) return;
  if (!selectedPlan) {
    addonsTotalEl.textContent = "Разом: —";
    return;
  }
  const addons = getSelectedAddons();
  const total = getTotalPriceText();
  addonsTotalEl.textContent = addons.length
    ? `Разом: ${total} (база ${selectedPlan.price} + опції)`
    : `Разом: ${total}`;
}

function initModalAddons() {
  if (!modalForm) return;
  const detailsPanel = document.querySelector('.tab-panel[data-panel="details"]');
  const mountTarget = detailsPanel || modalForm.querySelector(".modal-actions") || modalForm;

  const wrapper = document.createElement("div");
  wrapper.className = "modal-addons";

  const heading = document.createElement("div");
  heading.className = "modal-addons__title";
  heading.textContent = "Додаткові опції до тарифу:";
  wrapper.appendChild(heading);

  ADDONS.forEach((addon) => {
    const label = document.createElement("label");
    label.className = "modal-addons__item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = addon.id;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selectedAddonIds.add(addon.id);
      } else {
        selectedAddonIds.delete(addon.id);
      }
      renderTotalPrice();
    });

    const text = document.createElement("span");
    text.textContent = `${addon.label} (+${addon.price} $)`;

    label.append(checkbox, text);
    wrapper.appendChild(label);
  });

  addonsTotalEl = document.createElement("div");
  addonsTotalEl.id = "modal-total-price";
  addonsTotalEl.className = "modal-addons__total";
  wrapper.appendChild(addonsTotalEl);

  if (detailsPanel) {
    detailsPanel.appendChild(wrapper);
  } else {
    modalForm.insertBefore(wrapper, mountTarget);
  }
}

function resetModalAddons() {
  selectedAddonIds.clear();
  modalForm?.querySelectorAll('.modal-addons input[type="checkbox"]').forEach((cb) => {
    cb.checked = false;
  });
  renderTotalPrice();
}

function setTelegramLink(el, text) {
  if (!el) return;
  const cleanUser = TELEGRAM_USERNAME.trim().replace(/^@/, "");
  if (!text || !cleanUser) {
    el.href = "#";
    el.classList.add("is-disabled");
    el.setAttribute("aria-disabled", "true");
    return;
  }
  const url = `https://t.me/${encodeURIComponent(cleanUser)}?text=${encodeURIComponent(text)}`;
  el.href = url;
  el.classList.remove("is-disabled");
  el.removeAttribute("aria-disabled");
}

function flashCopied(btn, originalLabel) {
  const prevTimer = copyTimers.get(btn);
  if (prevTimer) clearTimeout(prevTimer);

  btn.textContent = "Скопійовано ✓";
  btn.classList.add("copied");

  const timer = setTimeout(() => {
    btn.textContent = originalLabel;
    btn.classList.remove("copied");
  }, 2000);

  copyTimers.set(btn, timer);
}

function buildMultilineOrder({ contact, payment = "", link = "", notes = "" }) {
  const addons = getSelectedAddons();
  const total = getTotalPriceText();

  const lines = [
    "Заявка DevTariffs",
    `Тариф: ${selectedPlan.title} (${selectedPlan.price})`,
  ];

  if (addons.length) {
    lines.push("Опції:");
    addons.forEach((a) => lines.push(`- ${a.label} (+${a.price}$)`));
    lines.push(`Разом: ${total}`);
  }

  lines.push(`Контакт: ${contact}`);
  if (payment) lines.push(`Оплата: ${payment}`);
  if (link) lines.push(`Макет: ${link}`);
  if (notes) lines.push(`ТЗ: ${notes}`);

  return lines.join("\n");
}

async function sendToWebhook(payload) {
  const cleanUrl = WEBHOOK_URL.trim();
  if (!cleanUrl) return { sent: false, reason: "no-webhook" };

  try {
    const res = await fetch(cleanUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "network-error" };
  }
}

function renderSelection() {
  actionButtons.forEach((btn) => {
    const isMatch = selectedPlan && btn.dataset.target === selectedPlan.target;
    btn.classList.toggle("done", Boolean(isMatch));
    btn.textContent = isMatch ? "Обрано" : "Обрати";
    const card = btn.closest(".card");
    card?.classList.toggle("is-selected", Boolean(isMatch));
  });

  if (selectedPlan) {
    selectedPlanEl.textContent = `${selectedPlan.title} (${selectedPlan.price})`;
    modalTitle.textContent = `${selectedPlan.title} — ${selectedPlan.price}`;
  } else {
    selectedPlanEl.textContent = "нічого не обрано";
    modalTitle.textContent = "Тариф не обрано";
    lastFormattedOrder = "";
    lastModalOrder = "";
    copyBtn.disabled = true;
    modalCopyBtn.disabled = true;
    setTelegramLink(tgDirectLink, "");
    setTelegramLink(modalTgLink, "");
  }

  renderTotalPrice();
}

function setPlan(plan) {
  selectedPlan = plan;
  if (plan) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  } else {
    localStorage.removeItem(STORAGE_KEY);
    resetModalAddons();
  }
  renderSelection();
}

function openModal() {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  stopAutoplay();
  if (clientNameInput.value.trim() && !modalContact.value.trim()) {
    modalContact.value = clientNameInput.value.trim();
  }
  modalResult.textContent = "";
  modal.hidden = false;
  modal.classList.remove("is-open");
  requestAnimationFrame(() => {
    modal.classList.add("is-open");
  });
  renderTotalPrice();
  modalContact.focus();
}

function closeModal() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  modal.classList.remove("is-open");
  setPlan(null);

  if (closeTimer) clearTimeout(closeTimer);
  closeTimer = setTimeout(() => {
    if (!modal.classList.contains("is-open")) {
      modal.hidden = true;
    }
    closeTimer = null;
    startAutoplay();
  }, 250);
}

initModalAddons();
initCarousel();

actionButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    resetModalAddons();
    setPlan({
      target: btn.dataset.target,
      title: btn.dataset.title,
      price: btn.dataset.price,
    });
    formResultEl.textContent = "";
    openModal();
  });
});

resetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (selectedPlan && selectedPlan.target === btn.dataset.target) {
      setPlan(null);
      formResultEl.textContent = "Вибір тарифу скинуто.";
    }
  });
});

openModalBtn.addEventListener("click", openModal);
modalCloseBtn.addEventListener("click", closeModal);

lightboxCloseBtn?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", (event) => {
  if (event.target.hasAttribute("data-close-lightbox")) {
    closeLightbox();
  }
});

lightboxOrderBtn?.addEventListener("click", () => {
  const idx = Number(lightbox?.dataset.slideIndex ?? activeSlide);
  const preset = SLIDE_PRESETS[idx] || SLIDE_PRESETS[1];
  closeLightbox();
  resetModalAddons();
  setPlan(preset);
  openModal();
});

modal.addEventListener("click", (event) => {
  if (event.target.hasAttribute("data-close-modal")) {
    closeModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (lightbox && !lightbox.hidden) {
      closeLightbox();
    } else if (!modal.hidden) {
      closeModal();
    }
  }
});

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetTab = btn.dataset.tab;

    tabButtons.forEach((tab) => {
      const active = tab === btn;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    tabPanels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.panel === targetTab);
    });
  });
});

const faqItems = document.querySelectorAll(".faq-item");

faqItems.forEach((item) => {
  const btn = item.querySelector(".faq-question");
  if (!btn) return;

  btn.addEventListener("click", () => {
    const isExpanded = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!isExpanded));
    item.classList.toggle("is-open", !isExpanded);
  });
});

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const contact = clientNameInput.value.trim();

  if (!selectedPlan) {
    formResultEl.textContent = "Спочатку обери тариф вище.";
    copyBtn.disabled = true;
    setTelegramLink(tgDirectLink, "");
    return;
  }

  if (contact.length < 2) {
    formResultEl.textContent = "Вкажи ім'я або @username у Telegram.";
    clientNameInput.focus();
    copyBtn.disabled = true;
    setTelegramLink(tgDirectLink, "");
    return;
  }

  lastFormattedOrder = buildMultilineOrder({ contact });
  copyBtn.disabled = false;
  setTelegramLink(tgDirectLink, lastFormattedOrder);

  const hook = await sendToWebhook({
    source: "page-form",
    plan: selectedPlan,
    addons: getSelectedAddons(),
    total: getTotalPriceText(),
    contact,
    text: lastFormattedOrder,
  });

  formResultEl.textContent = hook.sent
    ? "Заявку надіслано через webhook. Також доступне копіювання і Telegram."
    : `Готово:\n${lastFormattedOrder}`;
});

copyBtn.addEventListener("click", async () => {
  if (!lastFormattedOrder) return;

  try {
    await navigator.clipboard.writeText(lastFormattedOrder);
    formResultEl.textContent = "Текст заявки скопійовано в буфер обміну.";
    flashCopied(copyBtn, "Копіювати");
  } catch {
    formResultEl.textContent = "Не вдалося скопіювати автоматично — скопіюй рядок вище вручну.";
  }
});

modalForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!selectedPlan) {
    modalResult.textContent = "Спочатку закрий вікно й обери тариф.";
    modalCopyBtn.disabled = true;
    setTelegramLink(modalTgLink, "");
    return;
  }

  const contact = modalContact.value.trim();
  if (contact.length < 2) {
    modalResult.textContent = "Вкажи контакт у вкладці «Швидка заявка».";
    tabButtons[0].click();
    modalContact.focus();
    modalCopyBtn.disabled = true;
    setTelegramLink(modalTgLink, "");
    return;
  }

  const payment = modalPayment.value;
  const link = modalLink.value.trim();
  const notes = modalNotes.value.trim();

  lastModalOrder = buildMultilineOrder({ contact, payment, link, notes });
  lastFormattedOrder = lastModalOrder;

  modalCopyBtn.disabled = false;
  copyBtn.disabled = false;
  setTelegramLink(modalTgLink, lastModalOrder);
  setTelegramLink(tgDirectLink, lastFormattedOrder);
  clientNameInput.value = contact;

  const hook = await sendToWebhook({
    source: "modal-form",
    plan: selectedPlan,
    addons: getSelectedAddons(),
    total: getTotalPriceText(),
    contact,
    payment,
    link,
    notes,
    text: lastModalOrder,
  });

  if (hook.sent) {
    modalResult.textContent = "Заявку відправлено через webhook. Можеш також скопіювати або відкрити Telegram.";
  } else if (WEBHOOK_URL.trim()) {
    modalResult.textContent = `Webhook не відповів (${hook.reason}), але текст готовий — скопіюй або відкрий Telegram.`;
  } else {
    modalResult.textContent = `Сформовано:\n${lastModalOrder}`;
  }
  formResultEl.textContent = `Готово:\n${lastFormattedOrder}`;
});

modalCopyBtn.addEventListener("click", async () => {
  if (!lastModalOrder) return;

  try {
    await navigator.clipboard.writeText(lastModalOrder);
    modalResult.textContent = "Текст заявки скопійовано в буфер обміну.";
    flashCopied(modalCopyBtn, "Копіювати текст");
  } catch {
    modalResult.textContent = "Не вдалося скопіювати автоматично — скопіюй рядок вище вручну.";
  }
});

try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (parsed && parsed.target && parsed.title && parsed.price) {
      selectedPlan = parsed;
    }
  }
} catch {
  selectedPlan = null;
}

renderSelection();

const progressBar = document.createElement("div");
progressBar.className = "scroll-progress";
document.body.prepend(progressBar);

function updateScrollProgress() {
  const scrollTop = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const percent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
  progressBar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
}

window.addEventListener("scroll", updateScrollProgress, { passive: true });
updateScrollProgress();

const navLinks = document.querySelectorAll('.nav a[href^="#"]');
const sectionMap = Array.from(navLinks)
  .map((link) => {
    const section = document.querySelector(link.getAttribute("href"));
    return section ? { link, section } : null;
  })
  .filter(Boolean);

const navObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const match = sectionMap.find((item) => item.section === entry.target);
      if (!match) return;
      navLinks.forEach((a) => a.classList.remove("is-active"));
      match.link.classList.add("is-active");
    });
  },
  { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
);

sectionMap.forEach(({ section }) => navObserver.observe(section));

const revealTargets = document.querySelectorAll(".process-box, .faq-box, .order-box");
revealTargets.forEach((el, idx) => {
  el.classList.add("reveal");
  el.style.transitionDelay = `${Math.min(idx * 50, 200)}ms`;
});

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

revealTargets.forEach((el) => observer.observe(el));
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  e.preventDefault();

  const getVal = (names) => {
    for (const name of names) {
      const el = form.querySelector(`[name="${name}"], #${name}`);
      if (el && "value" in el) return String(el.value || "").trim();
    }
    return "";
  };

  const payload = {
    name: getVal(["name", "user_name", "client"]),
    contact: getVal(["contact", "phone", "telegram", "email"]),
    tariff: getVal(["tariff", "plan", "package"]),
    comment: getVal(["comment", "message", "notes"]),
  };

  try {
    const res = await fetch("https://devtariffs-orders.vova-28-07-07onyshynko.workers.dev", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    alert(res.ok ? "Заявка отправлена!" : "Ошибка отправки, попробуйте ещё раз.");
  } catch {
    alert("Нет связи с сервером отправки.");
  }
});
