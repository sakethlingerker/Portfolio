/**
 * Research Page Entry Script
 * Handles global navigation, Engineering Workbench (Ctrl+K),
 * and empirical research benchmarks (Tabs & interactive controls)
 * conducted at Speech Lab (LTRC), IIIT Hyderabad.
 */

import { initGlobalNav } from "../modules/nav.js";
import { initWorkbench } from "../modules/workbench.js";
import { initScrollReveals } from "../animations/scroll-reveal.ts";
import { setupGlobalErrorHandling } from "../modules/utils.js";

const GAP_BENCHMARKS = {
  0: {
    label: "N = 0 (0.0 s)",
    accuracy: "91.54%",
    f1: "\u2014",
    recall: "\u2014",
    fnText: "Baseline (no fill)"
  },
  50: {
    label: "N = 50 (0.5 s)",
    accuracy: "95.67%",
    f1: "0.9770",
    recall: "0.9807",
    fnText: "1,116 missed"
  },
  80: {
    label: "N = 80 (0.8 s)",
    accuracy: "96.01%",
    f1: "0.9790",
    recall: "0.9912",
    fnText: "1,116 \u2192 507"
  },
  100: {
    label: "N = 100 (1.0 s)",
    accuracy: "96.02%",
    f1: "0.9791",
    recall: "0.9943",
    fnText: "1,116 \u2192 330"
  }
};

// 22-frame 1D sequence: speech blocks + short dropout (30f) + medium pause (65f) + genuine silence (>120f)
const SEQUENCE_FRAMES = [
  "speech", "speech", "speech",
  "short-gap", "short-gap", "short-gap",
  "speech", "speech", "speech",
  "medium-gap", "medium-gap", "medium-gap",
  "speech", "speech", "speech",
  "silence", "silence", "silence", "silence",
  "speech", "speech", "speech"
];

/**
 * Tab switcher function matching reference implementation.
 * Exposes switchTab to window for inline onclick handlers,
 * while also attaching direct event listeners for keyboard/touch accessibility.
 */
export function switchTab(event, tabId) {
  const buttons = document.querySelectorAll('.tab-btn');
  const panels = document.querySelectorAll('.tab-panel');

  buttons.forEach(btn => {
    btn.classList.remove('active');
    btn.setAttribute('aria-selected', 'false');
  });

  panels.forEach(panel => {
    panel.classList.remove('active');
  });

  if (event && event.currentTarget) {
    event.currentTarget.classList.add('active');
    event.currentTarget.setAttribute('aria-selected', 'true');
  } else {
    const btn = Array.from(buttons).find(b => b.getAttribute('onclick')?.includes(tabId));
    if (btn) {
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
    }
  }

  const target = document.getElementById(tabId);
  if (target) {
    target.classList.add('active');
    // Ensure all elements inside activated tab are 100% visible
    const innerElements = target.querySelectorAll('[data-reveal], [data-reveal-group] > *, .table-wrap, .callout, .signal-demo, .gap-visualizer');
    innerElements.forEach(el => {
      el.style.opacity = '1';
      el.style.transform = 'none';
      el.style.visibility = 'visible';
    });
    if (window.scrollAnimationController && window.scrollAnimationController.refresh) {
      window.scrollAnimationController.refresh();
    }
  }
}

// Expose globally on window so inline onclick="switchTab(event, 'exp1')" works without error
if (typeof window !== 'undefined') {
  window.switchTab = switchTab;
}

function initExperimentTabs() {
  const buttons = Array.from(document.querySelectorAll('.tab-btn'));
  buttons.forEach((btn, idx) => {
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', btn.classList.contains('active') ? 'true' : 'false');

    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        btn.click();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = buttons[(idx + 1) % buttons.length];
        next.focus();
        next.click();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = buttons[(idx - 1 + buttons.length) % buttons.length];
        prev.focus();
        prev.click();
      }
    });
  });
}

async function initResearchPage() {
  setupGlobalErrorHandling();

  // Initialize shared navigation shell for 'research' page
  initGlobalNav("research");

  // Dismiss any boot preloader
  const boot = document.querySelector(".boot");
  if (boot) boot.style.display = "none";
  document.body.classList.remove("preloader-active");
  document.body.classList.add("hero-ready");

  // Initialize Workbench in background for Ctrl+K
  try {
    await initWorkbench();
  } catch (err) {
    console.warn("Workbench initialization warning:", err);
  }

  // Initialize Experiment Tabs keyboard handlers
  initExperimentTabs();

  // Initialize Research Page Enhancements
  initResearchAskAI();
  initShortGapVisualizer();
  initInteractivePipeline();
  initScopeNoteJump();

  // Initialize GSAP scroll reveals
  const scrollController = initScrollReveals();
  window.scrollAnimationController = scrollController;

  // Register Service Worker
  registerServiceWorker();
}

function initResearchAskAI() {
  const askBtn = document.getElementById("research-ask-ai-btn");
  if (!askBtn) return;

  askBtn.addEventListener("click", () => {
    if (typeof window.openSakethAIWithPrompt === "function") {
      window.openSakethAIWithPrompt(
        "Explain Saketh's IIIT Hyderabad Speech Lab research on rVAD 2.0, WhisperX alignment, and the SRT subtitle caveat.",
        {
          page: "research",
          scope_label: "IIIT-H Speech Research",
        }
      );
    }
  });
}

function initShortGapVisualizer() {
  const track = document.getElementById("gap-vis-track");
  const readout = document.getElementById("gap-vis-readout");
  const buttons = document.querySelectorAll(".gap-pill-btn[data-gap-n]");
  const rows = document.querySelectorAll("#exp1-benchmark-table tbody tr[data-gap-n]");

  if (!track || !readout) return;

  const renderThreshold = (rawN) => {
    const n = Number(rawN);
    const metrics = GAP_BENCHMARKS[n] || GAP_BENCHMARKS[100];

    buttons.forEach((btn) => {
      const isMatch = Number(btn.getAttribute("data-gap-n")) === n;
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    rows.forEach((row) => {
      const isMatch = Number(row.getAttribute("data-gap-n")) === n;
      row.classList.toggle("is-selected", isMatch);
    });

    track.innerHTML = SEQUENCE_FRAMES.map((kind) => {
      if (kind === "speech") {
        return `<span class="gap-cell cell-speech" title="Active Speech (1)">1</span>`;
      }
      if (kind === "short-gap") {
        const bridged = n >= 50;
        return `<span class="gap-cell ${bridged ? "cell-bridged" : "cell-dropout"}" title="${bridged ? "Short Dropout Bridged (1)" : "Short Intra-Word Dropout (0)"}">${bridged ? "1" : "0"}</span>`;
      }
      if (kind === "medium-gap") {
        const bridged = n >= 80;
        return `<span class="gap-cell ${bridged ? "cell-bridged" : "cell-dropout"}" title="${bridged ? "Medium Pause Bridged (1)" : "Medium Pause (0)"}">${bridged ? "1" : "0"}</span>`;
      }
      return `<span class="gap-cell cell-silence" title="Longer Genuine Silence (stays 0)">0</span>`;
    }).join("");

    readout.innerHTML = `${metrics.label} &middot; Accuracy: <strong>${metrics.accuracy}</strong> &middot; F1: <strong>${metrics.f1}</strong> &middot; Recall: <strong>${metrics.recall}</strong> &middot; FN: <strong>${metrics.fnText}</strong>`;
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      renderThreshold(btn.getAttribute("data-gap-n"));
    });
  });

  rows.forEach((row) => {
    const selectRow = () => renderThreshold(row.getAttribute("data-gap-n"));
    row.addEventListener("click", selectRow);
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectRow();
      }
    });
  });

  renderThreshold(100);
}

function jumpToExperiment(expId) {
  if (!expId) return;
  switchTab(null, expId);
  const targetSection = document.getElementById("benchmarks-section") || document.querySelector(".tabs-header");
  if (targetSection) {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    targetSection.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
  }
}

function initInteractivePipeline() {
  const interactiveNodes = document.querySelectorAll(".step-node-interactive[data-target-exp]");
  interactiveNodes.forEach((node) => {
    const handleActivate = () => {
      const targetExp = node.getAttribute("data-target-exp");
      document.querySelectorAll(".pipeline-steps .step-node").forEach((n) => n.classList.remove("active-step"));
      node.classList.add("active-step");
      jumpToExperiment(targetExp);
    };

    node.addEventListener("click", handleActivate);
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleActivate();
      }
    });
  });
}

function initScopeNoteJump() {
  document.querySelectorAll("[data-jump-exp]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      jumpToExperiment(link.getAttribute("data-jump-exp"));
    });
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
  document.addEventListener("DOMContentLoaded", initResearchPage);
} else {
  initResearchPage();
}
