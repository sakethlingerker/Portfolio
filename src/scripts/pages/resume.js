/**
 * Resume Page Entry Script
 * Initializes global navigation shell, lightweight section-index
 * IntersectionObserver highlighting, Workbench modal, and Service Worker.
 */

import { initGlobalNav } from "../modules/nav.js";
import { initWorkbench } from "../modules/workbench.js";
import { setupGlobalErrorHandling } from "../modules/utils.js";

function getNormalizedBaseUrl() {
  const base = import.meta.env?.BASE_URL || "/";
  return base.endsWith("/") ? base : `${base}/`;
}

function setupSectionIndexObserver() {
  const links = Array.from(document.querySelectorAll(".resume-index-link[data-section]"));
  if (!links.length || typeof IntersectionObserver === "undefined") return;

  const sectionMap = new Map();
  links.forEach((link) => {
    const id = link.getAttribute("data-section");
    const target = id ? document.getElementById(id) : null;
    if (target) {
      sectionMap.set(target, link);
    }
  });

  if (!sectionMap.size) return;

  const setActiveLink = (activeLink) => {
    links.forEach((link) => {
      const isActive = link === activeLink;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

      if (visible.length > 0) {
        const activeLink = sectionMap.get(visible[0].target);
        if (activeLink) setActiveLink(activeLink);
      }
    },
    {
      rootMargin: "-96px 0px -60% 0px",
      threshold: 0,
    }
  );

  sectionMap.forEach((_, sectionEl) => observer.observe(sectionEl));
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

async function initResumePage() {
  setupGlobalErrorHandling();

  // Initialize shared navigation shell for 'resume' page
  initGlobalNav("resume");

  // Dismiss any boot preloader
  const boot = document.querySelector(".boot");
  if (boot) boot.style.display = "none";
  document.body.classList.remove("preloader-active");
  document.body.classList.add("hero-ready");

  setupSectionIndexObserver();

  // Initialize Workbench in background for Ctrl+K
  try {
    await initWorkbench();
  } catch (err) {
    console.warn("Workbench initialization warning:", err);
  }

  registerServiceWorker();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initResumePage);
} else {
  initResumePage();
}
