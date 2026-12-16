/**
 * About Page Entry Script
 * Initializes professional identity, 8-stage cinematic portrait animation,
 * Engineering Mindset, interactive Systems Atlas, Learning Frontier (Agentic AI),
 * The Journey timeline with distinct milestones, verified certifications,
 * closing CTA, and global navigation.
 */

import { initGlobalNav } from "../modules/nav.js";
import { initJourneyTimeline } from "../modules/ui.js";
import { initCertifications, initAboutCredentials } from "../modules/certifications.js";
import { initWorkbench } from "../modules/workbench.js";
import { initScrollReveals } from "../animations/scroll-reveal.ts";
import { setupGlobalErrorHandling } from "../modules/utils.js";
import { initSystemsAtlas } from "../modules/skills.js";
import { initCinematicHeroPortrait } from "../modules/cinematic.js";

async function initAboutPage() {
  setupGlobalErrorHandling();

  // Initialize shared navigation shell for 'about' page
  initGlobalNav("about");

  // Dismiss any boot preloader
  const boot = document.querySelector(".boot");
  if (boot) boot.style.display = "none";
  document.body.classList.remove("preloader-active");
  document.body.classList.add("hero-ready");

  // Initialize exact 8-stage cinematic hero portrait animation & HUD frame on About page
  initCinematicHeroPortrait();

  // Initialize dynamic Systems Atlas & Credentials Evidence before GSAP measurements
  initSystemsAtlas();
  initAboutCredentials();
  initJourneyTimeline();
  initCertifications();
  initAboutAskAI();

  // Initialize Workbench in background for Ctrl+K
  try {
    await initWorkbench();
  } catch (err) {
    console.warn("Workbench initialization warning:", err);
  }

  // Initialize GSAP scroll reveals after dynamic DOM layout is settled
  const scrollController = initScrollReveals();
  window.scrollAnimationController = scrollController;
  requestAnimationFrame(() => {
    scrollController?.refresh?.();
  });

  // Register Service Worker
  registerServiceWorker();
}

function initAboutAskAI() {
  const askBtn = document.getElementById("about-closing-ask-ai-btn");
  if (!askBtn) return;

  askBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const prompt =
      "Give me a quick recruiter summary of Saketh's background, IIIT Hyderabad research, core technical strengths, and verified credentials.";
    if (typeof window.openSakethAIWithPrompt === "function") {
      window.openSakethAIWithPrompt(prompt, { page: "about" });
    }
  });
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    const base = import.meta.env?.BASE_URL || "./";
    const swPath = `${base.endsWith("/") ? base : `${base}/`}sw.js`;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(swPath).catch(() => {});
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAboutPage);
} else {
  initAboutPage();
}
