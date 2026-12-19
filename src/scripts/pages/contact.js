/**
 * Contact Page Entry Script
 * Initializes EmailJS contact form, direct communication channels,
 * collaboration domain intent handoffs, technical coordinates map, and global navigation.
 */

import { initGlobalNav } from "../modules/nav.js";
import { initEmail } from "../modules/email.js";
import { initWorkbench } from "../modules/workbench.js";
import { initScrollReveals } from "../animations/scroll-reveal.ts";
import { setupGlobalErrorHandling } from "../modules/utils.js";

function getNormalizedBaseUrl() {
  const base = import.meta.env?.BASE_URL || "/";
  return base.endsWith("/") ? base : `${base}/`;
}

function resolveResumeLinks() {
  const resumeHref = `${import.meta.env.BASE_URL}assets/Saketh_Lingerker_8688791352.pdf`;
  document
    .querySelectorAll('a[data-resume-link], a[href*="Saketh_Lingerker_8688791352.pdf"]')
    .forEach((link) => {
      link.setAttribute("href", resumeHref);
    });
}

async function copyEmailToClipboard(emailText) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    await navigator.clipboard.writeText(emailText);
    return;
  }
  const helper = document.createElement("textarea");
  helper.value = emailText;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  document.execCommand("copy");
  helper.remove();
}

function selectEmailFallback(emailLink) {
  if (!emailLink || typeof window === "undefined" || typeof document === "undefined") return;
  try {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(emailLink);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Selection fallback is best-effort only
  }
}

function setupDirectChannels() {
  const copyBtn = document.getElementById("copy-email-btn");
  const copyStatus = document.getElementById("copy-email-status");
  const emailLink = document.getElementById("direct-email-link");

  if (copyBtn) {
    let resetTimer = null;
    const copyLabelEl = copyBtn.querySelector(".copy-btn-label");
    const defaultCopyLabel = copyLabelEl ? copyLabelEl.textContent : "Copy email";
    const setCopyButtonLabel = (text) => {
      if (copyLabelEl) {
        copyLabelEl.textContent = text;
      } else {
        copyBtn.textContent = text;
      }
    };

    copyBtn.addEventListener("click", async () => {
      try {
        await copyEmailToClipboard("saketh1805@gmail.com");
        setCopyButtonLabel("Copied \u2713");
        copyBtn.classList.add("is-copied");
        if (copyStatus) {
          copyStatus.textContent = "Copied saketh1805@gmail.com to clipboard.";
          copyStatus.hidden = false;
        }
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          setCopyButtonLabel(defaultCopyLabel);
          copyBtn.classList.remove("is-copied");
          if (copyStatus) {
            copyStatus.textContent = "";
            copyStatus.hidden = true;
          }
        }, 2200);
      } catch {
        selectEmailFallback(emailLink);
        setCopyButtonLabel("Manual copy");
        copyBtn.classList.remove("is-copied");
        if (copyStatus) {
          copyStatus.textContent =
            "Clipboard blocked by browser — press Ctrl+C or click saketh1805@gmail.com above.";
          copyStatus.hidden = false;
        }
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          setCopyButtonLabel(defaultCopyLabel);
        }, 3500);
      }
    });
  }

  const askAiBtn = document.getElementById("contact-ask-ai-btn");
  askAiBtn?.addEventListener("click", () => {
    const promptText =
      "Give me Saketh's availability, target roles, location, and strongest projects for an engineering interview.";
    const openNexus = window.openNexusWithPrompt || window.openSakethAIWithPrompt;
    if (typeof openNexus === "function") {
      openNexus(promptText, { page: "contact" });
    }
  });
}

function setupInquiryIntentHandoff() {
  const intentInput = document.getElementById("contact-intent");
  const intentPills = Array.from(document.querySelectorAll(".intent-pill"));
  const messageInput = document.getElementById("contact-message");
  const formFrame = document.querySelector(".contact-form-frame") || document.getElementById("contact-form");

  const setActiveIntent = (intentName, { allowToggleOff = false } = {}) => {
    const current = intentInput ? intentInput.value : "";
    const nextValue = allowToggleOff && current === intentName ? "" : intentName;

    if (intentInput) {
      intentInput.value = nextValue;
    }

    intentPills.forEach((pill) => {
      const isMatch = pill.getAttribute("data-intent") === nextValue;
      pill.classList.toggle("is-active", isMatch);
      pill.setAttribute("aria-pressed", String(isMatch));
    });
  };

  intentPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const intentName = pill.getAttribute("data-intent") || "";
      setActiveIntent(intentName, { allowToggleOff: true });
    });
  });

  document.querySelectorAll(".inquiry-card[data-intent-target]").forEach((card) => {
    const handleCardSelect = () => {
      const targetIntent = card.getAttribute("data-intent-target") || "";
      const starterText = card.getAttribute("data-starter") || "";
      const prefersReducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      setActiveIntent(targetIntent, { allowToggleOff: false });

      if (messageInput && !messageInput.value.trim() && starterText) {
        messageInput.value = starterText;
        messageInput.dispatchEvent(new Event("input", { bubbles: true }));
      }

      if (formFrame && typeof formFrame.scrollIntoView === "function") {
        formFrame.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "center",
        });
      }

      if (messageInput && typeof messageInput.focus === "function") {
        setTimeout(() => {
          messageInput.focus({ preventScroll: true });
        }, prefersReducedMotion ? 0 : 280);
      }
    };

    card.addEventListener("click", handleCardSelect);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleCardSelect();
      }
    });
  });
}

function formatIstTime() {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${formatter.format(new Date()).replace(/\b(AM|PM)\b/g, (m) => m.toLowerCase())} IST`;
}

function setupLiveIstTime() {
  const timeEl = document.getElementById("contact-ist-time");
  if (!timeEl) return;

  const update = () => {
    timeEl.textContent = formatIstTime();
  };

  update();
  window.setInterval(update, 60000);
}

async function initContactPage() {
  setupGlobalErrorHandling();

  // Initialize shared navigation shell for 'contact' page
  initGlobalNav("contact");
  resolveResumeLinks();

  // Dismiss any boot preloader
  const boot = document.querySelector(".boot");
  if (boot) boot.style.display = "none";
  document.body.classList.remove("preloader-active");
  document.body.classList.add("hero-ready");

  setupDirectChannels();
  setupLiveIstTime();
  setupInquiryIntentHandoff();

  // Initialize EmailJS contact form
  try {
    await initEmail();
  } catch (err) {
    console.error("EmailJS initialization error:", err);
  }

  // Initialize Workbench in background for Ctrl+K
  try {
    await initWorkbench();
  } catch (err) {
    console.warn("Workbench initialization warning:", err);
  }

  // Initialize GSAP scroll reveals
  const scrollController = initScrollReveals();
  window.scrollAnimationController = scrollController;

  // Register Service Worker
  registerServiceWorker();
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    const normalizedBase = getNormalizedBaseUrl();
    const swPath = `${normalizedBase}sw.js`;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(swPath).catch(() => {});
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initContactPage);
} else {
  initContactPage();
}
