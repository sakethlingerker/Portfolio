/**
 * Engineering Workbench Controller Module
 * Dark Cinematic Diagnostic & Investigation Suite
 * Modes: Find Projects, Inspect Architecture, Compare Projects, Ask About My Work
 */

import { gsap } from 'gsap';
import {
  initContainerSmoothScroll,
  destroyContainerSmoothScroll,
  resizeContainerSmoothScroll,
  scrollContainerToTop,
  getContainerLenis,
} from '../animations/smooth-scroll.ts';
import { loadProjectsData } from './projects-data.js';
import { openProjectInStudio, getAssetUrl } from './projects.js';
import { renderChatMarkdown } from './chat-markdown.js';
import {
  AI_FALLBACK_ERROR_TEXT,
  AI_FOOTER_NOTE,
  AI_LOADING_TEXT,
  AI_SLOW_WAIT_TEXT,
  AI_WELCOME_MESSAGE,
  checkBackendHealth,
  createCopyButton,
  escapeHtml,
  getOrCreateSessionId,
  resetChatSession,
  rotateSessionId,
  sendChatQuestion,
} from './portfolio-ai-client.js';

const WORKBENCH_AI_SESSION_KEY = 'saketh_workbench_ai_session_id';
const PORTFOLIO_ARCHITECTURE_ID = 'portfolio_ai_system';

const CATEGORY_LABEL_MAP = {
  'ai-ml': 'GenAI & LLMs',
  mlops: 'MLOps & Cloud',
  fullstack: 'Full-Stack Systems',
  datascience: 'Predictive ML',
};

const PORTFOLIO_ARCHITECTURE_ENTRY = {
  id: PORTFOLIO_ARCHITECTURE_ID,
  title: "Saketh's Portfolio AI (This Site)",
  category: 'ai-ml',
  categoryLabel: 'GenAI & LLMs',
  isPortfolioSystem: true,
  architectureStages: [
    {
      stageNumber: 1,
      name: 'Vite Multi-Page Portfolio Shell & Unified Design Tokens',
      category: 'FRONTEND SHELL',
      tech: ['Vite MPA', 'ES2022', 'TypeScript', 'CSS Tokens'],
      inputs: 'Page routes (Home, About, Projects, Research, Contact) + projects.json',
      outputs: 'Sub-second MPA bundles styled via unified :root obsidian/ivory tokens',
      responsibility: 'Serves dedicated static bundles across /Portfolio/ with shared typography, layout tokens, and cached JSON hydration.',
      engineeringDecision: 'Multi-page Vite build isolates heavy page effects (canvas portrait, diagram zoom) from initial route paint.',
    },
    {
      stageNumber: 2,
      name: 'NEXUS Interaction Layer, API Client & ChatContext',
      category: 'CLIENT STATE',
      tech: ['NEXUS Drawer', 'Workbench Mode 04', 'AbortController', 'sessionStorage'],
      inputs: 'Visitor prompt, 4-80 char session UUID, optional { page, project_id, stage_index, stage_title }',
      outputs: 'Normalized POST /chat request with 32s client timeout & generation token guard',
      responsibility: 'Scopes questions to live page/project/stage state, prevents duplicate in-flight submits, and discards stale responses after reset.',
      engineeringDecision: 'Separate generation tokens and AbortControllers avoid silent cross-session leaks across drawer resets and context clears.',
    },
    {
      stageNumber: 3,
      name: 'FastAPI Gateway, Validation & Proxy-Aware Rate Limiter',
      category: 'API GATEWAY',
      tech: ['FastAPI', 'Pydantic v2', 'Render', 'Proxy IP Limiter'],
      inputs: 'JSON payload validated against frozen v3.1.0 schema (1-500 char question)',
      outputs: 'Sanitized request envelope or deterministic HTTP 400 / 422 / 429 fallback',
      responsibility: 'Enforces strict length/UUID validation, CORS allow-lists, and proxy-aware sliding-window rate limiting.',
      engineeringDecision: 'Explicit schema validation and rate-limit fallbacks return structured conversational notices instead of raw stack traces.',
    },
    {
      stageNumber: 4,
      name: 'Generation-Token Session Isolation, TTL & Intent Resolution',
      category: 'ORCHESTRATION',
      tech: ['Session Memory', 'Generation Token', 'TTL Store', 'Intent Router'],
      inputs: 'Validated question + session_id + ChatContext metadata',
      outputs: 'Classified intent route & isolated conversation window with TTL expiry',
      responsibility: 'Resolves structured-fact intents vs. RAG queries, maintains session generation fencing on /reset, and expires stale sessions.',
      engineeringDecision: 'Generation-fenced sessions prevent async in-flight turns from re-hydrating a cleared or context-switched conversation.',
    },
    {
      stageNumber: 5,
      name: 'Branching Execution: Deterministic Structured-Fact Composition OR Stage-Scoped TF-IDF Retrieval + Deadline-Bounded Groq Inference (22s budget)',
      category: 'RETRIEVAL & LLM',
      tech: ['TF-IDF + Synonyms', 'Deterministic Facts', 'Groq Llama-3', '22s Budget'],
      inputs: 'Scoped project/stage query + curated portfolio knowledge base',
      outputs: 'Deterministic structured facts OR grounded LLM synthesis with deadline fallback',
      responsibility: 'Routes contact/overview queries deterministically, or runs stage-scoped TF-IDF evidence retrieval feeding Groq within a 22s deadline.',
      engineeringDecision: 'Stage-number + alias-scoped retrieval prevents adjacent architecture stages or unrelated projects from leaking into LLM context.',
    },
    {
      stageNumber: 6,
      name: 'Safe Response Presentation (marked + DOMPurify DOM rendering)',
      category: 'SAFE RENDERING',
      tech: ['marked', 'DOMPurify', 'GFM + Breaks', '.chat-markdown'],
      inputs: 'Raw Markdown answer from FastAPI v3.1.0 response',
      outputs: 'Sanitized HTML DOM fragment with external link hardening & copyable raw Markdown',
      responsibility: 'Parses GFM Markdown cleanly, strips unsafe tags/handlers/javascript: links, and preserves raw Markdown for clipboard copy.',
      engineeringDecision: 'Shared DOMPurify pipeline across NEXUS Drawer and Workbench Mode 04 eliminates regex Markdown hacks and XSS vectors.',
    },
  ],
};

let isInitialized = false;
let projectsMap = {};
let projectsCache = null;
let hasPopulatedInitialData = false;
let projectsLoadState = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
let projectsFetchPromise = null;
let workbenchSessionId = null;
let isAskSending = false;
let askRequestGeneration = 0;
let askAbortController = null;
let lastWorkbenchHealthState = 'connecting';
let activeMode = 'projects';
let activeArchProjectId = 'enterprise_rag';
let activeArchStageIndex = 0;
let lastFocusedElement = null;
let recentSearches = ['RAG architecture', 'MLOps pipeline', 'AWS projects'];

function getNormalizedBaseUrl() {
  const base = import.meta.env?.BASE_URL || './';
  return base.endsWith('/') ? base : `${base}/`;
}

function getResumeAssetUrl() {
  return `${import.meta.env.BASE_URL}assets/Saketh_Lingerker_Resume.pdf`;
}

function normalizeProjectRecord(raw = {}) {
  const rawCategory = String(raw.category || '').toLowerCase();
  const categoryLabel = CATEGORY_LABEL_MAP[rawCategory] || raw.category || 'Applied Systems';
  return {
    ...raw,
    category: rawCategory,
    categoryLabel,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    techStackDetailed: Array.isArray(raw.techStackDetailed) ? raw.techStackDetailed : [],
    architecture: Array.isArray(raw.architecture) ? raw.architecture : [],
    architectureStages: Array.isArray(raw.architectureStages) ? raw.architectureStages : [],
    keyFeatures: Array.isArray(raw.keyFeatures) ? raw.keyFeatures : [],
    quantifiableImpact: Array.isArray(raw.quantifiableImpact) ? raw.quantifiableImpact : [],
    links: raw.links && typeof raw.links === 'object' ? raw.links : {},
  };
}

/**
 * Load and normalize project specifications directly from data/projects.json with in-memory caching.
 */
async function loadWorkbenchProjects(forceReload = false) {
  if (!forceReload && projectsCache && Object.keys(projectsCache).length > 0) {
    projectsLoadState = 'ready';
    return projectsCache;
  }
  if (!forceReload && projectsFetchPromise) return projectsFetchPromise;

  projectsLoadState = 'loading';
  projectsFetchPromise = (async () => {
    try {
      let rawMap = await loadProjectsData();
      if (!rawMap || Object.keys(rawMap).length === 0) {
        let response = await fetch(`${import.meta.env.BASE_URL}data/projects.json`);
        if (!response.ok) {
          response = await fetch('./data/projects.json');
        }
        if (!response.ok) {
          response = await fetch('../data/projects.json');
        }
        if (response.ok) {
          rawMap = await response.json();
        }
      }

      const normalized = {};
      Object.entries(rawMap || {}).forEach(([id, project]) => {
        if (project && typeof project === 'object') {
          normalized[id] = normalizeProjectRecord({ id, ...project });
        }
      });

      if (Object.keys(normalized).length === 0) {
        projectsLoadState = 'error';
        projectsCache = null;
        return {};
      }

      projectsCache = normalized;
      projectsLoadState = 'ready';
      return projectsCache;
    } catch (err) {
      console.error('Workbench: Failed to load projects data:', err);
      projectsLoadState = 'error';
      projectsCache = null;
      return {};
    } finally {
      projectsFetchPromise = null;
    }
  })();

  return projectsFetchPromise;
}

async function retryLoadWorkbenchProjects() {
  projectsMap = await loadWorkbenchProjects(true);
  populateInitialData();
  if (activeMode === 'architecture') {
    renderArchitectureFlow();
  } else if (activeMode === 'compare') {
    renderComparisonMatrix();
  }
}

export async function initWorkbench() {
  if (isInitialized) return;

  const modal = document.getElementById('workbench-modal');
  if (!modal) return;

  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'workbench-modal-title');
  modal.setAttribute('data-active-mode', activeMode);

  // Sync quick-action resume link to BASE_URL (/Portfolio/assets/...)
  const quickResume = document.getElementById('quick-action-resume');
  if (quickResume) {
    quickResume.setAttribute('href', getResumeAssetUrl());
  }

  try {
    projectsMap = await loadWorkbenchProjects();
  } catch (err) {
    console.error('Workbench: Failed to load projects data:', err);
    projectsMap = {};
  }

  workbenchSessionId = getOrCreateSessionId(WORKBENCH_AI_SESSION_KEY);
  setupWorkbenchAskUI();
  setupEventListeners();
  syncModeAccessibilityAttributes();
  isInitialized = true;
}

function getFocusableElements(container) {
  if (!container) return [];
  const selectors = [
    'button:not([disabled])',
    'a[href]',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return Array.from(container.querySelectorAll(selectors)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.getClientRects().length > 0;
  });
}

function isEditableTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

function setupEventListeners() {
  const modal = document.getElementById('workbench-modal');
  const dialog = modal?.querySelector('.workbench-dialog');
  const desktopTrigger = document.getElementById('workbench-nav-trigger');
  const mobileTrigger = document.getElementById('mobile-workbench-trigger');
  const closeBtn = document.getElementById('workbench-close-btn');
  const backdrop = document.getElementById('workbench-backdrop');
  const searchInput = document.getElementById('workbench-search-input');
  const askInput = document.getElementById('workbench-ask-input');
  const askSubmitBtn = document.getElementById('workbench-ask-submit-btn');

  desktopTrigger?.addEventListener('click', (e) => {
    e.preventDefault();
    openWorkbench();
  });

  mobileTrigger?.addEventListener('click', (e) => {
    e.preventDefault();
    const mobileMenu = document.querySelector('.mobile-cinematic-menu');
    const menuToggle = document.querySelector('.menu-toggle');
    if (mobileMenu) {
      mobileMenu.classList.remove('active', 'open');
      mobileMenu.setAttribute('aria-hidden', 'true');
      mobileMenu.inert = true;
    }
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'false');
    }
    openWorkbench();
  });

  closeBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    closeWorkbench();
  });

  backdrop?.addEventListener('click', (e) => {
    e.preventDefault();
    closeWorkbench();
  });

  // Global Keyboard Shortcuts, Escape, Focus Trap & Guarded Single-Key Shortcuts
  window.addEventListener('keydown', (e) => {
    const isCtrlOrCmd = e.metaKey || e.ctrlKey;

    if (isCtrlOrCmd && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      toggleWorkbench();
      return;
    }

    if (!isWorkbenchOpen()) return;

    if (e.key === 'Escape') {
      const hasBlockingLightbox =
        document.getElementById('finder-lightbox')?.classList.contains('active') ||
        document.getElementById('cert-lightbox-modal')?.classList.contains('active');
      if (hasBlockingLightbox) return;

      e.preventDefault();
      e.stopPropagation();
      closeWorkbench();
      return;
    }

    // Enforce keyboard focus trap inside open dialog
    if (e.key === 'Tab' && dialog) {
      const focusables = getFocusableElements(dialog);
      if (focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const current = document.activeElement;

        if (!dialog.contains(current)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && current === first) {
          e.preventDefault();
          last.focus();
          return;
        }

        if (!e.shiftKey && current === last) {
          e.preventDefault();
          first.focus();
          return;
        }
      }
      return;
    }

    // Guard single-key shortcuts during IME composition or inside editable/select controls
    if (
      e.isComposing ||
      e.keyCode === 229 ||
      isEditableTarget(e.target) ||
      isEditableTarget(document.activeElement)
    ) {
      return;
    }

    if (!isCtrlOrCmd && !e.altKey) {
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        triggerQuickAction('resume');
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        triggerQuickAction('github');
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        triggerQuickAction('linkedin');
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        triggerQuickAction('email');
      } else if (e.key === '1') {
        e.preventDefault();
        switchMode('projects');
      } else if (e.key === '2') {
        e.preventDefault();
        switchMode('architecture');
      } else if (e.key === '3') {
        e.preventDefault();
        switchMode('compare');
      } else if (e.key === '4') {
        e.preventDefault();
        switchMode('ask');
      }
    }
  });

  // Top search input live filtering
  searchInput?.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    handleSearchInput(query);
  });

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const query = searchInput.value.trim();
      if (query) {
        addRecentSearch(query);
      }
    }
  });

  // Dedicated Ask Pane Input & Button
  askInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      const query = askInput.value.trim();
      if (query) {
        handleAskSubmit(query);
        askInput.value = '';
        askInput.style.height = '';
      }
    }
  });

  askInput?.addEventListener('input', () => {
    askInput.style.height = 'auto';
    askInput.style.height = Math.min(112, Math.max(38, askInput.scrollHeight)) + 'px';
  });

  askSubmitBtn?.addEventListener('click', () => {
    const query = askInput ? askInput.value.trim() : '';
    if (query) {
      handleAskSubmit(query);
      askInput.value = '';
      askInput.style.height = '';
    }
  });

  // Mode Card Switchers
  const modeCards = document.querySelectorAll('.workbench-mode-card');
  modeCards.forEach((card) => {
    card.addEventListener('click', () => {
      const mode = card.getAttribute('data-mode');
      if (mode) switchMode(mode);
    });
  });

  // Try Chips in Search Area
  const tryChips = document.querySelectorAll('.workbench-try-chip');
  tryChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const query = chip.getAttribute('data-query');
      if (query && searchInput) {
        searchInput.value = query;
        switchMode('projects');
        handleSearchInput(query);
        addRecentSearch(query);
      }
    });
  });

  // Suggested Questions Cards in Find Projects pane
  const questionCards = document.querySelectorAll('.workbench-question-card');
  questionCards.forEach((card) => {
    card.addEventListener('click', () => {
      const q = card.getAttribute('data-question') || card.querySelector('.workbench-question-text')?.textContent?.trim();
      if (q) {
        switchMode('ask');
        handleAskSubmit(q);
      }
    });
  });

  // Ask Chips (Suggested question chips inside Ask pane)
  const askChips = document.querySelectorAll('[data-ask]');
  askChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.getAttribute('data-ask') || chip.textContent.trim();
      if (q) {
        switchMode('ask');
        handleAskSubmit(q);
      }
    });
  });

  // Architecture Project Selector
  const archSelect = document.getElementById('workbench-arch-project-select');
  archSelect?.addEventListener('change', (e) => {
    activeArchProjectId = e.target.value;
    activeArchStageIndex = 0;
    renderArchitectureFlow();
  });

  // Compare Selectors
  const compSelectA = document.getElementById('compare-select-a');
  const compSelectB = document.getElementById('compare-select-b');
  compSelectA?.addEventListener('change', () => renderComparisonMatrix());
  compSelectB?.addEventListener('change', () => renderComparisonMatrix());

  // Quick Action Links close modal cleanly
  ['quick-action-resume', 'quick-action-github', 'quick-action-linkedin', 'quick-action-email'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      closeWorkbench();
    });
  });

  // Recent Searches Clear
  document.getElementById('workbench-recent-clear')?.addEventListener('click', (e) => {
    e.preventDefault();
    recentSearches = [];
    renderRecentSearches();
  });

  // Delegated navigation & retry buttons across Workbench panes
  modal?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const retryBtn = target.closest('[data-workbench-retry="true"]');
    if (retryBtn) {
      e.preventDefault();
      retryLoadWorkbenchProjects();
      return;
    }

    const navBtn = target.closest('[data-nav-project]');
    if (navBtn) {
      e.preventDefault();
      const id = navBtn.getAttribute('data-nav-project');
      if (id) navigateToProject(id);
    }
  });
}

function syncModeAccessibilityAttributes() {
  const modeGrid = document.querySelector('.workbench-modes-grid');
  if (modeGrid) {
    modeGrid.setAttribute('role', 'tablist');
  }
  document.querySelectorAll('.workbench-mode-card').forEach((card) => {
    const mode = card.getAttribute('data-mode');
    card.setAttribute('role', 'tab');
    card.setAttribute('aria-selected', String(mode === activeMode));
    if (mode) {
      card.setAttribute('aria-controls', `workbench-pane-${mode}`);
    }
  });
  ['projects', 'architecture', 'compare', 'ask'].forEach((mode) => {
    const pane = document.getElementById(`workbench-pane-${mode}`);
    if (pane) {
      pane.setAttribute('role', 'tabpanel');
    }
  });
}

export function isWorkbenchOpen() {
  const modal = document.getElementById('workbench-modal');
  return modal ? modal.classList.contains('active') : false;
}

let lastAnimatedArchProjectId = null;
let workbenchProjectsCtx = null;
let workbenchArchCtx = null;
let workbenchCompareCtx = null;
let workbenchAskCtx = null;

function getWorkbenchContentArea() {
  return document.querySelector('#workbench-modal .workbench-content-area');
}

function getWorkbenchChatContainer() {
  return document.getElementById('workbench-ask-messages');
}

function ensureWorkbenchSmoothScroll() {
  const contentArea = getWorkbenchContentArea();
  const chatMessages = getWorkbenchChatContainer();

  if (contentArea) {
    initContainerSmoothScroll(contentArea, {
      prevent: (node) =>
        Boolean(
          node?.closest?.(
            '#workbench-ask-messages, .workbench-chat-messages, textarea, select, [data-lenis-prevent]'
          )
        ),
    });
  }

  if (chatMessages) {
    initContainerSmoothScroll(chatMessages, {
      prevent: (node) => Boolean(node?.closest?.('textarea, select, [data-lenis-prevent]')),
    });
  }
}

function revertWorkbenchScrollContexts() {
  if (workbenchProjectsCtx) {
    workbenchProjectsCtx.revert();
    workbenchProjectsCtx = null;
  }
  if (workbenchArchCtx) {
    workbenchArchCtx.revert();
    workbenchArchCtx = null;
  }
  if (workbenchCompareCtx) {
    workbenchCompareCtx.revert();
    workbenchCompareCtx = null;
  }
  if (workbenchAskCtx) {
    workbenchAskCtx.revert();
    workbenchAskCtx = null;
  }
}

function teardownWorkbenchSmoothScroll() {
  revertWorkbenchScrollContexts();
  destroyContainerSmoothScroll(getWorkbenchContentArea());
  destroyContainerSmoothScroll(getWorkbenchChatContainer());
}

/**
 * Applies fail-open GSAP entrance motion (fade / slide / scale, 0.6s, power2.out)
 * inside Workbench without gating visibility on ScrollTrigger.
 */
function animateWorkbenchScrollReveals(targets, { variant = 'slide', stagger = 0.04, delay = 0 } = {}) {
  const elements = (Array.isArray(targets) ? targets : Array.from(targets || [])).filter(Boolean);
  if (!elements.length || !isWorkbenchOpen()) return null;

  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    gsap.set(elements, { opacity: 1, clearProps: 'transform,transition,willChange' });
    return null;
  }

  const contentArea = getWorkbenchContentArea();

  try {
    return gsap.context(() => {
      const fromVars = { opacity: 0, transition: 'none', willChange: 'transform, opacity' };
      const toVars = {
        opacity: 1,
        duration: 0.6,
        delay,
        stagger: elements.length > 1 ? stagger : 0,
        ease: 'power2.out',
        overwrite: 'auto',
        clearProps: 'willChange,transform,transition',
      };

      if (variant === 'fade') {
        fromVars.willChange = 'opacity';
      } else if (variant === 'scale') {
        fromVars.scale = 0.96;
        toVars.scale = 1;
      } else {
        fromVars.y = 24;
        toVars.y = 0;
      }

      gsap.fromTo(elements, fromVars, toVars);
    }, contentArea || undefined);
  } catch {
    gsap.set(elements, { opacity: 1, clearProps: 'transform,transition,willChange' });
    return null;
  }
}

export function openWorkbench(targetMode = null) {
  const modal = document.getElementById('workbench-modal');
  if (!modal) return;

  lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'workbench-modal-title');
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  modal.setAttribute('data-active-mode', targetMode || activeMode);
  document.body.style.overflow = 'hidden';

  ensureWorkbenchSmoothScroll();

  if (!hasPopulatedInitialData && Object.keys(projectsMap).length > 0) {
    populateInitialData();
    hasPopulatedInitialData = true;
  }

  if (targetMode) {
    switchMode(targetMode);
  } else {
    const input = document.getElementById('workbench-search-input');
    const q = input ? input.value.trim() : '';
    handleSearchInput(q);
  }

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(getWorkbenchContentArea());
    resizeContainerSmoothScroll(getWorkbenchChatContainer());
  });

  if (activeMode === 'ask') {
    refreshWorkbenchHealth();
    setTimeout(() => {
      const askInput = document.getElementById('workbench-ask-input');
      if (askInput && !askInput.disabled) askInput.focus();
    }, 60);
  } else {
    setTimeout(() => {
      const input = document.getElementById('workbench-search-input');
      if (input && input.getClientRects().length > 0) {
        input.focus();
        input.select();
      } else {
        document.getElementById('workbench-close-btn')?.focus();
      }
    }, 60);
  }
}

export function closeWorkbench() {
  const modal = document.getElementById('workbench-modal');
  if (!modal) return;

  teardownWorkbenchSmoothScroll();
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';

  const targetToFocus = lastFocusedElement;
  lastFocusedElement = null;

  if (targetToFocus && document.contains(targetToFocus) && typeof targetToFocus.focus === 'function') {
    try {
      targetToFocus.focus();
    } catch {
      // Ignore unfocusable detached element
    }
  }
}

export function toggleWorkbench() {
  if (isWorkbenchOpen()) {
    closeWorkbench();
  } else {
    openWorkbench();
  }
}

function switchMode(mode) {
  const previousMode = activeMode;
  activeMode = mode;

  const modal = document.getElementById('workbench-modal');
  if (modal) {
    modal.setAttribute('data-active-mode', mode);
  }

  // Forward any typed global search text into the Mode 04 chat composer before collapsing the top bar
  if (mode === 'ask' && previousMode !== 'ask') {
    const searchInput = document.getElementById('workbench-search-input');
    const askInput = document.getElementById('workbench-ask-input');
    const pendingQuery = searchInput ? searchInput.value.trim() : '';
    if (pendingQuery && askInput && !askInput.value.trim()) {
      askInput.value = pendingQuery;
      searchInput.value = '';
      handleSearchInput('');
    }
  }

  document.querySelectorAll('.workbench-mode-card').forEach((card) => {
    const cardMode = card.getAttribute('data-mode');
    const isSelected = cardMode === mode;
    card.classList.toggle('active', isSelected);
    card.setAttribute('aria-selected', String(isSelected));
  });

  const panes = {
    projects: document.getElementById('workbench-pane-projects'),
    architecture: document.getElementById('workbench-pane-architecture'),
    compare: document.getElementById('workbench-pane-compare'),
    ask: document.getElementById('workbench-pane-ask'),
  };

  Object.entries(panes).forEach(([key, pane]) => {
    if (pane) pane.classList.toggle('active', key === mode);
  });

  revertWorkbenchScrollContexts();
  const contentArea = getWorkbenchContentArea();
  scrollContainerToTop(contentArea, true);

  if (mode === 'projects') {
    const items = document.querySelectorAll('#workbench-results-list .workbench-project-item');
    workbenchProjectsCtx = animateWorkbenchScrollReveals(items, {
      variant: 'slide',
      stagger: 0.035,
    });
  } else if (mode === 'architecture') {
    lastAnimatedArchProjectId = null;
    renderArchitectureFlow();
  } else if (mode === 'compare') {
    renderComparisonMatrix();
  } else if (mode === 'ask') {
    const askPane = panes.ask;
    if (askPane) {
      workbenchAskCtx = animateWorkbenchScrollReveals([askPane], {
        variant: 'fade',
      });
    }
    refreshWorkbenchHealth();
    const askInput = document.getElementById('workbench-ask-input');
    setTimeout(() => {
      if (askInput && !askInput.disabled) askInput.focus();
    }, 80);
  }

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(contentArea);
    resizeContainerSmoothScroll(getWorkbenchChatContainer());
  });
}

function populateInitialData() {
  hasPopulatedInitialData = true;
  populateArchitectureSelector();
  populateCompareSelectors();
  renderRecentSearches();
  renderArchitectureFlow();
  renderSearchResults(Object.values(projectsMap), '');
}

/* ==========================================================================
   MODE 1: FIND PROJECTS (SEARCH ENGINE)
   ========================================================================== */

function handleSearchInput(query) {
  const cleanQ = (query || '').toLowerCase().trim();
  const queryDisplay = document.getElementById('workbench-query-display');
  if (queryDisplay) {
    queryDisplay.textContent = cleanQ ? `"${cleanQ}"` : '"all"';
  }

  if (activeMode !== 'projects' && cleanQ.length > 0) {
    switchMode('projects');
  }

  const allProjects = Object.values(projectsMap);
  if (!cleanQ) {
    renderSearchResults(allProjects, '');
    return;
  }

  const matched = allProjects.filter((p) => {
    const title = (p.title || '').toLowerCase();
    const sub = (p.subtitle || '').toLowerCase();
    const overview = (p.overview || '').toLowerCase();
    const problem = (p.problem || '').toLowerCase();
    const solution = (p.solution || '').toLowerCase();
    const category = (p.category || '').toLowerCase();
    const categoryLabel = (p.categoryLabel || '').toLowerCase();
    const tags = (p.tags || []).join(' ').toLowerCase();
    const tech = (p.techStackDetailed || []).map((t) => t.name).join(' ').toLowerCase();
    const arch = (p.architecture || []).join(' ').toLowerCase();
    const features = (p.keyFeatures || []).join(' ').toLowerCase();
    const impact = (p.quantifiableImpact || []).map((i) => `${i.value} ${i.label}`).join(' ').toLowerCase();

    return (
      title.includes(cleanQ) ||
      sub.includes(cleanQ) ||
      overview.includes(cleanQ) ||
      problem.includes(cleanQ) ||
      solution.includes(cleanQ) ||
      category.includes(cleanQ) ||
      categoryLabel.includes(cleanQ) ||
      tags.includes(cleanQ) ||
      tech.includes(cleanQ) ||
      arch.includes(cleanQ) ||
      features.includes(cleanQ) ||
      impact.includes(cleanQ)
    );
  });

  renderSearchResults(matched, cleanQ);
}

function renderSearchResults(projects, query) {
  const container = document.getElementById('workbench-results-list');
  const countEl = document.getElementById('workbench-results-count');

  if (!container) return;

  if (projectsLoadState === 'loading' && Object.keys(projectsMap).length === 0) {
    if (countEl) countEl.textContent = 'Loading...';
    container.innerHTML = `
      <div style="padding: 32px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);">
        <div style="font-size: 13px; color: #F5F3F0;">Loading verified portfolio projects...</div>
      </div>
    `;
    return;
  }

  if (projectsLoadState === 'error' && Object.keys(projectsMap).length === 0) {
    if (countEl) countEl.textContent = '0 results';
    container.innerHTML = `
      <div style="padding: 32px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);">
        <div style="font-size: 13px; color: #F5F3F0; margin-bottom: 6px;">Unable to load projects catalog right now.</div>
        <button type="button" class="workbench-tag accent-tag" data-workbench-retry="true" style="cursor: pointer;">Retry Loading Projects</button>
      </div>
    `;
    return;
  }

  if (countEl) {
    countEl.textContent = `${projects.length} result${projects.length === 1 ? '' : 's'}`;
  }

  if (projects.length === 0) {
    container.innerHTML = `
      <div style="padding: 32px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);">
        <i class="fas fa-search" style="font-size: 22px; color: #FF521B; margin-bottom: 10px; display: block;"></i>
        <div style="font-size: 13px; color: #F5F3F0; margin-bottom: 4px;">No projects found matching "${escapeHtml(query)}"</div>
        <div style="font-size: 11px;">Try searching for <code>rag</code>, <code>aws</code>, <code>docker</code>, <code>genai</code>, or <code>mlops</code>.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = projects
    .map((p) => {
      const tags = (p.tags || []).slice(0, 3);
      const rawThumb = p.heroImage || 'assets/projects/enterprise_rag_agent.webp';
      const thumb = typeof getAssetUrl === 'function' ? getAssetUrl(rawThumb) : rawThumb;

      return `
        <div class="workbench-project-item" data-project-id="${escapeHtml(p.id)}" tabindex="0" role="button" aria-label="View project ${escapeHtml(p.title)}">
          <div class="workbench-project-info">
            <img src="${thumb}" alt="" class="workbench-project-thumb" loading="lazy" decoding="async" onerror="this.style.display='none'" aria-hidden="true" />
            <div class="workbench-project-text">
              <h4 class="workbench-project-title">${escapeHtml(p.title)}</h4>
              <p class="workbench-project-sub">${escapeHtml(p.subtitle || p.overview)}</p>
              <div class="workbench-tags-row">
                <span class="workbench-tag accent-tag">${escapeHtml(p.categoryLabel)}</span>
                ${tags.map((tag) => `<span class="workbench-tag">${escapeHtml(tag)}</span>`).join('')}
              </div>
            </div>
          </div>
          <span class="workbench-project-action">View project &rarr;</span>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.workbench-project-item').forEach((item) => {
    const handleSelect = () => {
      const id = item.getAttribute('data-project-id');
      if (id) {
        navigateToProject(id);
      }
    };

    item.addEventListener('click', handleSelect);
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSelect();
      }
    });
  });

  if (workbenchProjectsCtx) {
    workbenchProjectsCtx.revert();
    workbenchProjectsCtx = null;
  }

  workbenchProjectsCtx = animateWorkbenchScrollReveals(
    container.querySelectorAll('.workbench-project-item'),
    {
      variant: 'slide',
      stagger: 0.035,
    }
  );

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(getWorkbenchContentArea());
  });
}

function navigateToProject(projectId) {
  if (projectId === PORTFOLIO_ARCHITECTURE_ID) {
    switchMode('ask');
    handleAskSubmit('Explain the end-to-end architecture of this Portfolio AI system.');
    return;
  }

  closeWorkbench();

  setTimeout(() => {
    const studioSection = document.querySelector('#projects');
    if (studioSection && typeof openProjectInStudio === 'function') {
      openProjectInStudio(projectId);
    } else {
      const normalizedBase = getNormalizedBaseUrl();
      window.location.href = `${normalizedBase}projects/?project=${encodeURIComponent(projectId)}`;
    }
  }, 100);
}

if (typeof window !== 'undefined') {
  window.workbenchNavigateToProject = navigateToProject;
}

/* ==========================================================================
   MODE 2: ARCHITECTURE INSPECTOR (PROJECTS + PORTFOLIO SYSTEM)
   ========================================================================== */

function getArchitectureProject(projectId) {
  if (projectId === PORTFOLIO_ARCHITECTURE_ID) {
    return PORTFOLIO_ARCHITECTURE_ENTRY;
  }
  return projectsMap[projectId] || PORTFOLIO_ARCHITECTURE_ENTRY;
}

function populateArchitectureSelector() {
  const select = document.getElementById('workbench-arch-project-select');
  if (!select) return;

  const projects = Object.values(projectsMap).filter(
    (p) => p && p.architectureStages && p.architectureStages.length > 0
  );

  const available = [...(projects.length > 0 ? projects : Object.values(projectsMap)), PORTFOLIO_ARCHITECTURE_ENTRY];

  select.innerHTML = available
    .map(
      (p) =>
        `<option value="${escapeHtml(p.id)}" ${p.id === activeArchProjectId ? 'selected' : ''}>${escapeHtml(p.title)}</option>`
    )
    .join('');

  if (!available.some((p) => p.id === activeArchProjectId)) {
    activeArchProjectId = available[0]?.id || PORTFOLIO_ARCHITECTURE_ID;
  }
  select.value = activeArchProjectId;
}

function renderArchitectureFlow() {
  const project = getArchitectureProject(activeArchProjectId);
  if (!project) return;

  const stages = project.architectureStages || [];
  const flowContainer = document.getElementById('workbench-arch-flow');
  const detailContainer = document.getElementById('workbench-arch-detail');

  if (!flowContainer || !detailContainer) return;

  if (stages.length === 0) {
    flowContainer.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 28px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);">
        <i class="fas fa-info-circle" style="font-size: 20px; color: #FF521B; margin-bottom: 8px; display: block;"></i>
        <div style="color: #F5F3F0; margin-bottom: 4px;">Detailed architecture diagram is currently unavailable for ${escapeHtml(project.title)}.</div>
        <div style="font-size: 11px;">You can view project details directly in System Studio.</div>
        <button type="button" class="workbench-tag accent-tag" style="margin-top: 12px; cursor: pointer;" data-nav-project="${escapeHtml(project.id)}">
          Open in System Studio &rarr;
        </button>
      </div>
    `;
    detailContainer.innerHTML = '';
    return;
  }

  if (activeArchStageIndex >= stages.length) {
    activeArchStageIndex = 0;
  }

  flowContainer.innerHTML = stages
    .map((s, idx) => {
      const isActive = idx === activeArchStageIndex;
      const numStr = `0${s.stageNumber || idx + 1}`;
      return `
        <div class="workbench-stage-node ${isActive ? 'active' : ''}" data-stage-idx="${idx}" tabindex="0" role="button" aria-pressed="${isActive}" aria-label="Inspect stage ${numStr}: ${escapeHtml(s.name)}">
          <div class="workbench-stage-top">
            <span class="workbench-stage-num">${numStr}</span>
            <span class="workbench-stage-category">${escapeHtml(s.category || 'STAGE')}</span>
          </div>
          <h5 class="workbench-stage-title">${escapeHtml(s.name)}</h5>
        </div>
      `;
    })
    .join('');

  flowContainer.querySelectorAll('.workbench-stage-node').forEach((node) => {
    const handleStageSelect = () => {
      activeArchStageIndex = parseInt(node.getAttribute('data-stage-idx'), 10) || 0;
      renderArchitectureFlow();
    };

    node.addEventListener('click', handleStageSelect);
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleStageSelect();
      }
    });
  });

  const stage = stages[activeArchStageIndex] || stages[0];
  const techList = stage.tech || stage.technologies || [];
  const techPills = techList
    .map((t) => `<span class="workbench-tag accent-tag">${escapeHtml(t)}</span>`)
    .join(' ');

  const isPortfolioSystem = project.id === PORTFOLIO_ARCHITECTURE_ID;
  const actionFooterHtml = isPortfolioSystem
    ? `<button type="button" class="workbench-tag accent-tag" id="workbench-arch-ask-portfolio-btn" style="cursor: pointer;">
         Ask Mode 04 About Portfolio AI &rarr;
       </button>`
    : `<button type="button" class="workbench-tag" style="cursor: pointer;" data-nav-project="${escapeHtml(project.id)}">
         Inspect Complete System in Studio &rarr;
       </button>`;

  detailContainer.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 8px; flex-wrap: wrap; gap: 8px;">
      <div>
        <span style="font-family: var(--font-mono); font-size: 11px; color: #FF521B;">STAGE 0${stage.stageNumber || activeArchStageIndex + 1} &middot; ${escapeHtml(stage.category || 'PROCESSING')} &middot; ${escapeHtml(project.categoryLabel)}</span>
        <h4 style="font-family: var(--font-display); font-size: 15px; color: #F5F3F0; margin: 2px 0 0 0;">${escapeHtml(stage.name)}</h4>
      </div>
      <div style="display: flex; gap: 4px; flex-wrap: wrap;">${techPills}</div>
    </div>

    <div class="workbench-detail-row">
      <span class="workbench-detail-label">Inputs</span>
      <span class="workbench-detail-value">${escapeHtml(stage.inputs || 'Verified pipeline inputs')}</span>
    </div>

    <div class="workbench-detail-row">
      <span class="workbench-detail-label">Outputs</span>
      <span class="workbench-detail-value">${escapeHtml(stage.outputs || 'Verified stage outputs')}</span>
    </div>

    <div class="workbench-detail-row">
      <span class="workbench-detail-label">Component Responsibility</span>
      <span class="workbench-detail-value">${escapeHtml(stage.responsibility || stage.responsibilities || 'Documented system responsibility')}</span>
    </div>

    <div class="workbench-detail-row">
      <span class="workbench-detail-label">Engineering Decision</span>
      <span class="workbench-detail-value" style="color: #F5F3F0; font-style: italic;">"${escapeHtml(stage.engineeringDecision || stage.engineeringDecisions || 'Documented engineering trade-off')}"</span>
    </div>

    <div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: flex-end;">
      ${actionFooterHtml}
    </div>
  `;

  if (isPortfolioSystem) {
    document.getElementById('workbench-arch-ask-portfolio-btn')?.addEventListener('click', () => {
      switchMode('ask');
      handleAskSubmit('Explain how the Portfolio AI assistant works under the hood (Vite build, FastAPI, TF-IDF retrieval, and Groq fallback).');
    });
  }

  if (lastAnimatedArchProjectId !== project.id) {
    lastAnimatedArchProjectId = project.id;
    if (workbenchArchCtx) {
      workbenchArchCtx.revert();
      workbenchArchCtx = null;
    }
    workbenchArchCtx = animateWorkbenchScrollReveals(
      [
        ...Array.from(flowContainer.querySelectorAll('.workbench-stage-node')),
        ...Array.from(detailContainer.children),
      ],
      {
        variant: 'slide',
        stagger: 0.035,
      }
    );
  } else {
    animateWorkbenchScrollReveals(detailContainer.children, {
      variant: 'slide',
      stagger: 0.03,
    });
  }

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(getWorkbenchContentArea());
  });
}

/* ==========================================================================
   MODE 3: COMPARE PROJECTS
   ========================================================================== */

function populateCompareSelectors() {
  const selectA = document.getElementById('compare-select-a');
  const selectB = document.getElementById('compare-select-b');
  if (!selectA || !selectB) return;

  const projects = Object.values(projectsMap);
  const optionsHtml = projects
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)}</option>`)
    .join('');

  selectA.innerHTML = optionsHtml;
  selectB.innerHTML = optionsHtml;

  if (projectsMap.enterprise_rag) selectA.value = 'enterprise_rag';
  if (projectsMap.mlops) selectB.value = 'mlops';
}

function renderComparisonMatrix() {
  const selectA = document.getElementById('compare-select-a');
  const selectB = document.getElementById('compare-select-b');
  const container = document.getElementById('workbench-compare-matrix');
  if (!selectA || !selectB || !container) return;

  const projectList = Object.values(projectsMap);
  if (projectsLoadState === 'loading' && projectList.length === 0) {
    container.innerHTML = `<div style="padding: 28px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);">Loading comparison catalog...</div>`;
    return;
  }
  if (projectsLoadState === 'error' && projectList.length === 0) {
    container.innerHTML = `<div style="padding: 28px 16px; text-align: center; color: #A8A29E; font-family: var(--font-mono);"><div style="color: #F5F3F0; margin-bottom: 8px;">Unable to load projects for comparison.</div><button type="button" class="workbench-tag accent-tag" data-workbench-retry="true" style="cursor: pointer;">Retry</button></div>`;
    return;
  }

  const pA = projectsMap[selectA.value] || projectList[0];
  const pB = projectsMap[selectB.value] || projectList[1] || projectList[0];
  if (!pA || !pB) return;

  const renderCol = (p) => {
    const tech = (p.tags || []).slice(0, 4).map((t) => `<span class="workbench-tag">${escapeHtml(t)}</span>`).join(' ');
    const impact = (p.quantifiableImpact || [])
      .map((i) => `<li><strong>${escapeHtml(i.value)}</strong> ${escapeHtml(i.label)}</li>`)
      .join('');

    return `
      <div class="workbench-compare-column">
        <div style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 8px;">
          <span style="font-family: var(--font-mono); font-size: 10px; color: #FF521B; text-transform: uppercase; letter-spacing: 0.06em;">${escapeHtml(p.categoryLabel)}</span>
          <h4 style="font-family: var(--font-display); font-size: 14.5px; color: #F5F3F0; margin: 2px 0 6px 0;">${escapeHtml(p.title)}</h4>
          <div style="display: flex; flex-wrap: wrap; gap: 4px;">${tech}</div>
        </div>

        <div class="workbench-detail-row">
          <span class="workbench-detail-label">Problem Solved</span>
          <span class="workbench-detail-value">${escapeHtml(p.problem || 'Standardized problem domain.')}</span>
        </div>

        <div class="workbench-detail-row">
          <span class="workbench-detail-label">Architectural Solution</span>
          <span class="workbench-detail-value">${escapeHtml(p.solution || 'Modular system architecture.')}</span>
        </div>

        <div class="workbench-detail-row">
          <span class="workbench-detail-label">Reported Impact</span>
          <ul style="padding-left: 16px; margin: 0; font-size: 11.5px; color: #D8DFD6; line-height: 1.45;">
            ${impact || '<li>Documented engineering metrics.</li>'}
          </ul>
        </div>

        <div style="margin-top: auto; padding-top: 10px; display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" class="workbench-tag accent-tag" style="cursor: pointer;" data-nav-project="${escapeHtml(p.id)}">
            View in Studio &rarr;
          </button>
          ${p.links?.github ? `<a href="${escapeHtml(p.links.github)}" target="_blank" rel="noopener noreferrer" class="workbench-tag" style="text-decoration: none;"><i class="fab fa-github"></i> GitHub</a>` : ''}
          ${p.links?.demo ? `<a href="${escapeHtml(p.links.demo)}" target="_blank" rel="noopener noreferrer" class="workbench-tag" style="text-decoration: none;"><i class="fas fa-external-link-alt"></i> Demo</a>` : ''}
        </div>
      </div>
    `;
  };

  container.innerHTML = `${renderCol(pA)}${renderCol(pB)}`;

  if (workbenchCompareCtx) {
    workbenchCompareCtx.revert();
    workbenchCompareCtx = null;
  }

  workbenchCompareCtx = animateWorkbenchScrollReveals(
    container.querySelectorAll('.workbench-compare-column'),
    {
      variant: 'slide',
      stagger: 0.06,
    }
  );

  requestAnimationFrame(() => {
    resizeContainerSmoothScroll(getWorkbenchContentArea());
  });
}

/* ==========================================================================
   MODE 4: ASK ABOUT MY WORK (NEXUS // PORTFOLIO INTELLIGENCE)
   ========================================================================== */

function setWorkbenchAskStatus(stateKey, text) {
  const statusEl = document.getElementById('workbench-ask-status');
  if (!statusEl) return;
  statusEl.setAttribute('data-state', stateKey);
  statusEl.textContent = text;
}

function applyWorkbenchHealthState(healthState) {
  lastWorkbenchHealthState = healthState;
  if (isAskSending) return;
  if (healthState === 'ready') {
    setWorkbenchAskStatus('ready', 'Ready');
  } else if (healthState === 'degraded') {
    setWorkbenchAskStatus('degraded', 'Degraded');
  } else if (healthState === 'unavailable') {
    setWorkbenchAskStatus('unavailable', 'Unavailable');
  } else {
    setWorkbenchAskStatus('connecting', 'Connecting');
  }
}

async function refreshWorkbenchHealth() {
  if (!isAskSending) {
    setWorkbenchAskStatus('connecting', 'Connecting');
  }
  const result = await checkBackendHealth();
  applyWorkbenchHealthState(result.state);
}

function setupWorkbenchAskUI() {
  const header = document.querySelector('#workbench-pane-ask .workbench-section-header');
  if (header && !document.getElementById('workbench-ask-reset-btn')) {
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'workbench-ask-reset-btn';
    resetBtn.className = 'workbench-ask-reset-btn';
    resetBtn.title = 'Start a new conversation';
    resetBtn.textContent = 'New Chat';
    resetBtn.addEventListener('click', handleAskReset);

    const meta = header.querySelector('.workbench-section-meta');
    if (meta) {
      const rightGroup = document.createElement('div');
      rightGroup.className = 'workbench-ask-header-actions';
      meta.parentNode.insertBefore(rightGroup, meta);
      rightGroup.appendChild(meta);
      rightGroup.appendChild(resetBtn);
    } else {
      header.appendChild(resetBtn);
    }
  }

  const askContainer = document.querySelector('#workbench-pane-ask .workbench-ask-container');
  if (askContainer && !document.getElementById('workbench-ask-footer-note')) {
    const note = document.createElement('div');
    note.id = 'workbench-ask-footer-note';
    note.className = 'workbench-ask-footer-note';
    note.textContent = AI_FOOTER_NOTE;
    askContainer.appendChild(note);
  }

  const messagesContainer = document.getElementById('workbench-chat-messages');
  if (messagesContainer && messagesContainer.children.length === 0) {
    renderWorkbenchWelcome(messagesContainer);
  }
}

function setWorkbenchAskLoading(loading) {
  isAskSending = loading;
  const askInput = document.getElementById('workbench-ask-input');
  const askSubmitBtn = document.getElementById('workbench-ask-submit-btn');
  const resetBtn = document.getElementById('workbench-ask-reset-btn');
  if (askInput) askInput.disabled = loading;
  if (askSubmitBtn) askSubmitBtn.disabled = loading;
  // Keep reset enabled so users can cancel slow requests cleanly
  if (resetBtn) resetBtn.disabled = false;
  document.querySelectorAll('#workbench-pane-ask [data-ask], .workbench-question-card').forEach((chip) => {
    if ('disabled' in chip) chip.disabled = loading;
  });
}

function isWorkbenchNearBottom(container) {
  return container.scrollHeight - container.scrollTop - container.clientHeight <= 72;
}

function appendWorkbenchAssistantMessage(
  messagesContainer,
  rawMarkdownText,
  { isError = false, includeActions = true } = {}
) {
  const nearBottom = isWorkbenchNearBottom(messagesContainer);
  const wrapper = document.createElement('div');
  wrapper.className = 'workbench-chat-msg-wrap assistant';
  wrapper.dataset.rawMarkdown = rawMarkdownText;

  const assistantBubble = document.createElement('div');
  assistantBubble.className = `workbench-chat-bubble assistant chat-markdown${isError ? ' is-error' : ''}`;
  assistantBubble.innerHTML = renderChatMarkdown(rawMarkdownText);
  bindChatActions(assistantBubble);
  wrapper.appendChild(assistantBubble);

  if (includeActions) {
    const actions = document.createElement('div');
    actions.className = 'workbench-chat-msg-actions';
    actions.appendChild(createCopyButton(rawMarkdownText, 'workbench-copy-btn'));
    wrapper.appendChild(actions);
  }

  messagesContainer.appendChild(wrapper);
  if (nearBottom) {
    scrollChatToLatest(messagesContainer);
  }
}

function renderWorkbenchWelcome(messagesContainer) {
  messagesContainer.innerHTML = '';
  // Welcome greeting does not render a stray Copy action
  appendWorkbenchAssistantMessage(messagesContainer, AI_WELCOME_MESSAGE, { includeActions: false });
}

function cancelWorkbenchRequest() {
  askRequestGeneration += 1;
  if (askAbortController) {
    askAbortController.abort('cancelled');
    askAbortController = null;
  }
  const messagesContainer = document.getElementById('workbench-chat-messages');
  messagesContainer?.querySelectorAll('[data-typing="true"]').forEach((node) => node.remove());
}

async function handleAskReset() {
  cancelWorkbenchRequest();
  const messagesContainer = document.getElementById('workbench-chat-messages');
  const previousSessionId = workbenchSessionId;
  workbenchSessionId = rotateSessionId(WORKBENCH_AI_SESSION_KEY);
  setWorkbenchAskLoading(false);
  if (messagesContainer) renderWorkbenchWelcome(messagesContainer);
  applyWorkbenchHealthState(lastWorkbenchHealthState);

  try {
    await resetChatSession(previousSessionId);
  } catch {
    // Rotate local session cleanly even if backend reset fails
  } finally {
    document.getElementById('workbench-ask-input')?.focus();
  }
}

async function handleAskSubmit(questionText) {
  const question = String(questionText || '').trim();
  const messagesContainer = document.getElementById('workbench-chat-messages');
  if (!messagesContainer || !question || isAskSending) return;

  if (question.length > 500) {
    appendWorkbenchAssistantMessage(
      messagesContainer,
      'Questions are limited to 500 characters. Please shorten your question and try again.',
      { isError: true, includeActions: false }
    );
    return;
  }

  if (!workbenchSessionId) {
    workbenchSessionId = getOrCreateSessionId(WORKBENCH_AI_SESSION_KEY);
  }

  const currentGeneration = ++askRequestGeneration;
  const controller = new AbortController();
  askAbortController = controller;

  const userBubble = document.createElement('div');
  userBubble.className = 'workbench-chat-bubble user';
  userBubble.textContent = question;
  userBubble.setAttribute('dir', 'auto');
  messagesContainer.appendChild(userBubble);

  const loadingBubble = document.createElement('div');
  loadingBubble.className = 'workbench-chat-bubble assistant is-typing';
  loadingBubble.dataset.typing = 'true';
  loadingBubble.setAttribute('role', 'status');
  loadingBubble.setAttribute('aria-label', 'Generating response');
  loadingBubble.innerHTML = `<span class="workbench-typing-indicator" aria-hidden="true"><span></span><span></span><span></span></span> <span class="workbench-loading-text">${escapeHtml(AI_LOADING_TEXT)}</span>`;
  messagesContainer.appendChild(loadingBubble);
  scrollChatToLatest(messagesContainer);

  setWorkbenchAskLoading(true);
  setWorkbenchAskStatus('sending', 'Sending');

  const loadingTextEl = loadingBubble.querySelector('.workbench-loading-text');

  try {
    const data = await sendChatQuestion(question, workbenchSessionId, {
      context: { page: 'workbench' },
      signal: controller.signal,
      onSlowWait: () => {
        if (currentGeneration !== askRequestGeneration) return;
        setWorkbenchAskStatus('sending', 'Still analyzing');
        if (loadingTextEl) {
          loadingTextEl.textContent = AI_SLOW_WAIT_TEXT;
        }
      },
    });

    if (currentGeneration !== askRequestGeneration) return;

    loadingBubble.remove();

    if (data.isRateLimitFallback) {
      setWorkbenchAskStatus('rate-limited', 'Rate limited');
      appendWorkbenchAssistantMessage(messagesContainer, data.answer, {
        isError: true,
        includeActions: false,
      });
    } else if (data.isDeadlineFallback) {
      setWorkbenchAskStatus('timed-out', 'Timed out');
      appendWorkbenchAssistantMessage(messagesContainer, data.answer, {
        isError: true,
        includeActions: false,
      });
    } else {
      lastWorkbenchHealthState = 'ready';
      setWorkbenchAskStatus('ready', 'Ready');
      appendWorkbenchAssistantMessage(messagesContainer, data.answer, { includeActions: true });
    }
  } catch (err) {
    if (currentGeneration !== askRequestGeneration || err?.isAborted) {
      loadingBubble.remove();
      return;
    }

    loadingBubble.remove();
    if (err?.code === 'RATE_LIMITED') {
      setWorkbenchAskStatus('rate-limited', 'Rate limited');
    } else if (err?.code === 'TIMEOUT') {
      setWorkbenchAskStatus('timed-out', 'Timed out');
    } else if (err?.code === 'UNAVAILABLE') {
      lastWorkbenchHealthState = 'unavailable';
      setWorkbenchAskStatus('unavailable', 'Unavailable');
    } else {
      applyWorkbenchHealthState(lastWorkbenchHealthState);
    }

    appendWorkbenchAssistantMessage(messagesContainer, err?.userMessage || AI_FALLBACK_ERROR_TEXT, {
      isError: true,
      includeActions: false,
    });
  } finally {
    if (askAbortController === controller) {
      askAbortController = null;
    }
    if (currentGeneration === askRequestGeneration) {
      setWorkbenchAskLoading(false);
      if (activeMode === 'ask') {
        document.getElementById('workbench-ask-input')?.focus();
      }
    }
  }
}

function scrollChatToLatest(container) {
  if (!container) return;
  window.requestAnimationFrame(() => {
    const lenis = getContainerLenis(container);
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(container.scrollHeight);
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({ top: container.scrollHeight, behavior: prefersReduced ? 'auto' : 'smooth' });
  });
}

function bindChatActions(messageBubble) {
  messageBubble.querySelectorAll('[data-open-project]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const projectId = button.getAttribute('data-open-project');
      if (projectId) navigateToProject(projectId);
    });
  });

  messageBubble.querySelectorAll('[data-inspect-arch]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const projectId = button.getAttribute('data-inspect-arch');
      if (!projectId) return;
      activeArchProjectId = projectId;
      activeArchStageIndex = 0;
      const selector = document.getElementById('workbench-arch-project-select');
      if (selector) selector.value = projectId;
      switchMode('architecture');
    });
  });
}

/* ==========================================================================
   QUICK ACTIONS & RECENT SEARCHES
   ========================================================================== */

function triggerQuickAction(action) {
  closeWorkbench();

  if (action === 'resume') {
    const link = document.createElement('a');
    link.href = getResumeAssetUrl();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  } else if (action === 'github') {
    window.open('https://github.com/sakethlingerker', '_blank', 'noopener,noreferrer');
  } else if (action === 'linkedin') {
    window.open('https://www.linkedin.com/in/sakethlingerker/', '_blank', 'noopener,noreferrer');
  } else if (action === 'email') {
    window.location.href = 'mailto:saketh1805@gmail.com';
  }
}

function addRecentSearch(query) {
  if (!query) return;
  const filtered = recentSearches.filter((s) => s.toLowerCase() !== query.toLowerCase());
  recentSearches = [query, ...filtered].slice(0, 5);
  renderRecentSearches();
}

function renderRecentSearches() {
  const container = document.getElementById('workbench-recent-list');
  if (!container) return;

  if (recentSearches.length === 0) {
    container.innerHTML = `<span style="font-size: 11px; color: #A8A29E; font-family: var(--font-mono); padding: 4px 8px;">No recent searches</span>`;
    return;
  }

  container.innerHTML = recentSearches
    .map(
      (s) => `
      <button type="button" class="workbench-recent-item" data-query="${escapeHtml(s)}">
        <span>${escapeHtml(s)}</span>
        <i class="fas fa-arrow-right"></i>
      </button>
    `
    )
    .join('');

  container.querySelectorAll('.workbench-recent-item').forEach((item) => {
    item.addEventListener('click', () => {
      const q = item.getAttribute('data-query');
      if (q) {
        const input = document.getElementById('workbench-search-input');
        if (input) {
          input.value = q;
          switchMode('projects');
          handleSearchInput(q);
        }
      }
    });
  });
}
