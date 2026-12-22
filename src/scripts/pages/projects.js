/**
 * Projects Page Entry Script
 * Initializes the full Project Explorer, macOS Finder / System Studio split-view,
 * interactive architecture diagrams with stage inspector,
 * Engineering Workbench (all 4 modes), closing AI/Contact strip, and lightbox preview.
 */

import { initGlobalNav } from "../modules/nav.js";
import { initProjects, openProjectInStudio } from "../modules/projects.js";
import { initWorkbench } from "../modules/workbench.js";
import { initScrollReveals } from "../animations/scroll-reveal.ts";
import { setupGlobalErrorHandling } from "../modules/utils.js";

async function initProjectsPage() {
  setupGlobalErrorHandling();

  // Initialize shared navigation shell for 'projects' page
  initGlobalNav("projects");

  // Dismiss any boot preloader immediately
  const boot = document.querySelector(".boot");
  if (boot) boot.style.display = "none";
  document.body.classList.remove("preloader-active");
  document.body.classList.add("hero-ready");

  // Initialize Projects module & System Studio
  try {
    await initProjects();
  } catch (err) {
    console.error("Failed to initialize Projects module:", err);
  }

  // Initialize Engineering Workbench
  try {
    await initWorkbench();
  } catch (err) {
    console.error("Failed to initialize Workbench:", err);
  }

  // Bind closing walkthrough strip ASK NEXUS button
  setupClosingAskAiTrigger();

  // Check URL parameters or hash for direct project targeting (e.g. ?project=enterprise_rag)
  handleInitialTargetProject();

  // Initialize GSAP scroll reveals
  const scrollController = initScrollReveals();
  window.scrollAnimationController = scrollController;

  // Register Service Worker
  registerServiceWorker();
}

function setupClosingAskAiTrigger() {
  const closingAskBtn = document.getElementById("projects-closing-ask-ai");
  if (!closingAskBtn) return;

  closingAskBtn.addEventListener("click", () => {
    if (typeof window.openSakethAIWithPrompt === "function") {
      window.openSakethAIWithPrompt("", { page: "projects" });
      return;
    }
    const drawerToggle = document.getElementById("ai-assistant-toggle");
    if (drawerToggle) drawerToggle.click();
  });
}

function handleInitialTargetProject() {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.replace(/^#/, "");
    const hashTargetId =
      rawHash && !rawHash.includes("?") && rawHash !== "projects" ? rawHash : "";
    const targetId = params.get("project") || params.get("id") || hashTargetId;
    if (targetId && typeof openProjectInStudio === "function") {
      // initProjects() already applies the initial slug synchronously; ensure URL is synced cleanly
      const studioTitle = document.querySelector("#finder-detail-container .finder-project-title");
      if (!studioTitle) {
        setTimeout(() => {
          openProjectInStudio(targetId, { updateHistory: false });
        }, 150);
      }
    }
  } catch (e) {
    // URL parsing fallback
  }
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
  document.addEventListener("DOMContentLoaded", initProjectsPage);
} else {
  initProjectsPage();
}

