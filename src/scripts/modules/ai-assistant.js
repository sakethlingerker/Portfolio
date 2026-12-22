/**
 * NEXUS // Portfolio Intelligence Widget
 * Floating bottom-right launcher and expandable chat drawer wired to the FastAPI v3.1.0 backend.
 */

import { renderChatMarkdown } from "./chat-markdown.js";
import {
  AI_BRAND_NAME,
  AI_BRAND_SUBTITLE,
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
} from "./portfolio-ai-client.js";

export { escapeHtml, renderChatMarkdown };

const SESSION_STORAGE_KEY = "saketh_portfolio_ai_session_id";
const NEAR_BOTTOM_THRESHOLD_PX = 72;

const GENERAL_STARTER_CHIPS = [
  { label: "All 10 Projects", question: "Show all 10 projects" },
  { label: "IIIT-H Research", question: "Tell me about his IIIT Hyderabad research" },
  { label: "TCS & Credentials", question: "What is his TCS Digital status and verified credentials?" },
];

const RESEARCH_STARTER_CHIPS = [
  {
    label: "rVAD Short-Gap Fix",
    question: "How did short-gap recovery improve rVAD 2.0 frame accuracy from 91.54% to 96.02%?",
  },
  {
    label: "WhisperX Alignment",
    question: "What did the WhisperX forced word alignment audit find?",
  },
  {
    label: "SRT Subtitle Caveat",
    question: "Explain the SRT subtitle methodological caveat in Saketh's IIIT-H research.",
  },
];

const PROJECT_STARTER_CHIPS = [
  {
    label: "Active Architecture",
    question: "Explain the architecture and key engineering decisions of this project.",
  },
  {
    label: "RAG vs MLOps",
    question: "Compare Enterprise-Ready RAG Agent and Vehicle Insurance MLOps Pipeline.",
  },
  { label: "All 10 Projects", question: "Show all 10 projects" },
];

const STAGE_STARTER_CHIPS = [
  {
    label: "Stage Tradeoffs",
    question: "What are the key engineering tradeoffs and decisions in this stage?",
  },
  {
    label: "Inputs & Outputs",
    question: "Explain the inputs, outputs, and responsibility of this stage.",
  },
  {
    label: "End-to-End Flow",
    question: "How does this stage fit into the project's full architecture?",
  },
];

let sessionId = null;
let isSending = false;
let isInitialized = false;
let requestGeneration = 0;
let activeAbortController = null;
let hasConversationStarted = false;
let activeContext = null;
let lastHealthState = "connecting";
let lastHealthCheckedAt = 0;
let lastFocusedElement = null;

function detectCurrentPage() {
  const path = (window.location.pathname || "").toLowerCase();
  if (path.includes("/projects")) return "projects";
  if (path.includes("/research")) return "research";
  if (path.includes("/about")) return "about";
  if (path.includes("/contact")) return "contact";
  return "home";
}

function getSuggestedChipsForState() {
  if (activeContext?.stage_title) {
    return STAGE_STARTER_CHIPS;
  }
  const currentPage = activeContext?.page || detectCurrentPage();
  if (currentPage === "research") {
    return RESEARCH_STARTER_CHIPS;
  }
  if (currentPage === "projects") {
    return PROJECT_STARTER_CHIPS;
  }
  return GENERAL_STARTER_CHIPS;
}

function formatContextPillLabel(ctx) {
  if (!ctx) return "";
  if (ctx.project_title && ctx.stage_title) {
    const stageNum = Number.isInteger(ctx.stage_index) ? String(ctx.stage_index + 1).padStart(2, "0") : "";
    const shortProject = ctx.project_title.split(/[–—-]/)[0].trim() || ctx.project_title;
    return stageNum
      ? `${shortProject} / Stage ${stageNum} \u2014 ${ctx.stage_title}`
      : `${shortProject} / ${ctx.stage_title}`;
  }
  if (ctx.project_title) {
    return ctx.project_title;
  }
  if (ctx.scope_label) {
    return ctx.scope_label;
  }
  return "";
}

function hasVisibleScope(ctx) {
  return Boolean(ctx && (ctx.project_title || ctx.project_id || ctx.stage_title || ctx.scope_label));
}

function sanitizeIncomingContext(rawContext) {
  if (!rawContext || typeof rawContext !== "object") return null;
  const cleaned = {};
  if (typeof rawContext.page === "string" && rawContext.page.trim()) {
    cleaned.page = rawContext.page.trim();
  }
  if (rawContext.project_id !== undefined && rawContext.project_id !== null && String(rawContext.project_id).trim()) {
    cleaned.project_id = String(rawContext.project_id).trim();
  }
  if (typeof rawContext.project_title === "string" && rawContext.project_title.trim()) {
    cleaned.project_title = rawContext.project_title.trim();
  }
  if (Number.isInteger(rawContext.stage_index) && rawContext.stage_index >= 0) {
    cleaned.stage_index = rawContext.stage_index;
  }
  if (typeof rawContext.stage_title === "string" && rawContext.stage_title.trim()) {
    cleaned.stage_title = rawContext.stage_title.trim();
  }
  if (typeof rawContext.stage_summary === "string" && rawContext.stage_summary.trim()) {
    cleaned.stage_summary = rawContext.stage_summary.trim();
  }
  if (typeof rawContext.scope_label === "string" && rawContext.scope_label.trim()) {
    cleaned.scope_label = rawContext.scope_label.trim();
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

/**
 * Build and inject the floating toggle button and expandable NEXUS chat drawer.
 */
function createWidgetDOM() {
  if (document.getElementById("ai-assistant-toggle") || document.getElementById("ai-assistant-drawer")) {
    return;
  }

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.id = "ai-assistant-toggle";
  toggleBtn.className = "ai-assistant-toggle";
  toggleBtn.setAttribute("aria-expanded", "false");
  toggleBtn.setAttribute("aria-controls", "ai-assistant-drawer");
  toggleBtn.setAttribute("aria-label", `Open ${AI_BRAND_NAME} \u2014 ${AI_BRAND_SUBTITLE}`);
  toggleBtn.innerHTML = `
    <span class="ai-toggle-icon-wrap" aria-hidden="true">
      <svg class="ai-toggle-icon ai-toggle-icon-sparkle" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/>
        <path d="M5 18l.9 2.1L8 21l-2.1.9L5 24l-.9-2.1L2 21l2.1-.9L5 18z" transform="translate(0 -2)"/>
      </svg>
      <svg class="ai-toggle-icon ai-toggle-icon-close" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    </span>
    <span class="ai-toggle-label" aria-hidden="true">${escapeHtml(AI_BRAND_NAME)}</span>
    <span id="ai-toggle-status-dot" class="ai-toggle-status-dot" data-state="ready" aria-hidden="true"></span>
    <span class="ai-toggle-tooltip" role="tooltip">${escapeHtml(AI_BRAND_NAME)} // ${escapeHtml(AI_BRAND_SUBTITLE)}</span>
  `;

  const drawer = document.createElement("aside");
  drawer.id = "ai-assistant-drawer";
  drawer.className = "ai-assistant-drawer";
  drawer.setAttribute("role", "dialog");
  drawer.setAttribute("aria-modal", "false");
  drawer.setAttribute("aria-label", `${AI_BRAND_NAME} \u2014 ${AI_BRAND_SUBTITLE}`);
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;

  drawer.innerHTML = `
    <div class="ai-drawer-surface">
      <header class="ai-drawer-header">
        <div class="ai-drawer-identity">
          <span id="ai-status-dot" class="ai-status-dot" data-state="connecting" aria-hidden="true"></span>
          <div class="ai-drawer-heading-group">
            <div class="ai-drawer-titles">
              <span class="ai-drawer-title">${escapeHtml(AI_BRAND_NAME)}</span>
              <span class="ai-drawer-subtitle">${escapeHtml(AI_BRAND_SUBTITLE)}</span>
            </div>
            <span id="ai-drawer-status" class="ai-drawer-status" data-state="connecting" aria-live="polite">Connecting</span>
          </div>
        </div>
        <div class="ai-drawer-actions">
          <button type="button" id="ai-new-chat-btn" class="ai-reset-btn" title="Start a new conversation" aria-label="Reset conversation">
            <span class="ai-reset-prefix" aria-hidden="true">&gt;_</span>
            <span>RESET</span>
          </button>
          <button type="button" id="ai-close-drawer-btn" class="ai-close-btn" aria-label="Close ${escapeHtml(AI_BRAND_NAME)}">&times;</button>
        </div>
      </header>
      <div id="ai-context-bar" class="ai-context-bar" hidden>
        <div class="ai-context-pill">
          <span class="ai-context-prefix" aria-hidden="true">SCOPE</span>
          <span id="ai-context-label" class="ai-context-label"></span>
          <button type="button" id="ai-clear-context-btn" class="ai-context-clear" aria-label="Clear active context and return to general portfolio scope" title="Return to general portfolio scope">&times;</button>
        </div>
      </div>
      <div id="ai-messages-area" class="ai-messages-area" role="log" aria-live="polite" aria-relevant="additions" tabindex="0"></div>
      <form id="ai-input-form" class="ai-input-form" novalidate>
        <div class="ai-input-wrap">
          <span class="ai-input-prefix" aria-hidden="true">&gt;_</span>
          <input
            type="text"
            id="ai-input-field"
            class="ai-input-field"
            placeholder="Ask NEXUS about projects, research, skills..."
            autocomplete="off"
            maxlength="500"
            aria-label="Ask NEXUS a question"
          />
        </div>
        <button type="submit" id="ai-send-btn" class="ai-send-btn" aria-label="Send message">
          <span>SEND</span>
          <span class="ai-send-arrow" aria-hidden="true">&#8599;</span>
        </button>
      </form>
      <div class="ai-drawer-footer">${escapeHtml(AI_FOOTER_NOTE)}</div>
    </div>
  `;

  document.body.appendChild(toggleBtn);
  document.body.appendChild(drawer);
}

/**
 * Initialize NEXUS cleanly once per page load.
 */
export function initPortfolioAI() {
  if (isInitialized) return;
  isInitialized = true;

  sessionId = getOrCreateSessionId(SESSION_STORAGE_KEY);
  createWidgetDOM();

  const toggleBtn = document.getElementById("ai-assistant-toggle");
  const drawer = document.getElementById("ai-assistant-drawer");
  const closeBtn = document.getElementById("ai-close-drawer-btn");
  const resetBtn = document.getElementById("ai-new-chat-btn");
  const statusDot = document.getElementById("ai-status-dot");
  const toggleStatusDot = document.getElementById("ai-toggle-status-dot");
  const statusLabel = document.getElementById("ai-drawer-status");
  const contextBar = document.getElementById("ai-context-bar");
  const contextLabel = document.getElementById("ai-context-label");
  const clearContextBtn = document.getElementById("ai-clear-context-btn");
  const messagesArea = document.getElementById("ai-messages-area");
  const form = document.getElementById("ai-input-form");
  const inputField = document.getElementById("ai-input-field");
  const sendBtn = document.getElementById("ai-send-btn");

  if (!toggleBtn || !drawer || !messagesArea || !form || !inputField || !sendBtn) return;

  function setStatusState(stateKey, text) {
    if (statusDot) statusDot.setAttribute("data-state", stateKey);
    if (toggleStatusDot) toggleStatusDot.setAttribute("data-state", stateKey);
    if (statusLabel) {
      statusLabel.setAttribute("data-state", stateKey);
      statusLabel.textContent = text;
    }
  }

  function applyHealthState(healthState) {
    lastHealthState = healthState;
    if (isSending) return;
    if (healthState === "ready") {
      setStatusState("ready", "Ready");
    } else if (healthState === "degraded") {
      setStatusState("degraded", "Degraded");
    } else if (healthState === "unavailable") {
      setStatusState("unavailable", "Unavailable");
    } else {
      setStatusState("connecting", "Connecting");
    }
  }

  async function refreshHealthStatus({ force = false } = {}) {
    const now = Date.now();
    if (!force && lastHealthState === "ready" && now - lastHealthCheckedAt < 45000) {
      applyHealthState(lastHealthState);
      return;
    }
    if (!isSending) {
      setStatusState("connecting", "Connecting");
    }
    const result = await checkBackendHealth();
    lastHealthCheckedAt = Date.now();
    applyHealthState(result.state);
  }

  function isNearBottom() {
    const remaining = messagesArea.scrollHeight - messagesArea.scrollTop - messagesArea.clientHeight;
    return remaining <= NEAR_BOTTOM_THRESHOLD_PX;
  }

  function scrollToBottom(force = false) {
    if (!force && !isNearBottom()) return;
    window.requestAnimationFrame(() => {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    });
  }

  function updateContextPillUI() {
    if (!contextBar || !contextLabel) return;
    if (hasVisibleScope(activeContext)) {
      const label = formatContextPillLabel(activeContext);
      contextLabel.textContent = label;
      contextLabel.title = label;
      contextBar.hidden = false;
    } else {
      contextLabel.textContent = "";
      contextLabel.removeAttribute("title");
      contextBar.hidden = true;
    }
  }

  function collapseStarterChips() {
    const existing = messagesArea.querySelector(".ai-starter-chips");
    if (existing) existing.remove();
  }

  function refreshStarterChipsIfEmpty() {
    if (hasConversationStarted) return;
    collapseStarterChips();
    messagesArea.appendChild(createStarterChipsNode());
  }

  function setDrawerOpen(shouldOpen, { restoreFocus = false } = {}) {
    const wasOpen = drawer.classList.contains("is-open");
    if (shouldOpen && !wasOpen) {
      lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : toggleBtn;
    }

    drawer.classList.toggle("is-open", shouldOpen);
    toggleBtn.classList.toggle("is-open", shouldOpen);
    drawer.setAttribute("aria-hidden", String(!shouldOpen));
    drawer.inert = !shouldOpen;
    toggleBtn.setAttribute("aria-expanded", String(shouldOpen));
    toggleBtn.setAttribute(
      "aria-label",
      shouldOpen
        ? `Close ${AI_BRAND_NAME} \u2014 ${AI_BRAND_SUBTITLE}`
        : `Open ${AI_BRAND_NAME} \u2014 ${AI_BRAND_SUBTITLE}`
    );
    document.body.classList.toggle("ai-drawer-open", shouldOpen);

    if (shouldOpen) {
      refreshHealthStatus();
      window.setTimeout(() => {
        if (!inputField.disabled) inputField.focus();
      }, 90);
    } else if (restoreFocus && wasOpen) {
      const target =
        lastFocusedElement && lastFocusedElement.isConnected && lastFocusedElement !== document.body
          ? lastFocusedElement
          : toggleBtn;
      target.focus();
    }
  }

  function setSendingState(sending) {
    isSending = sending;
    inputField.disabled = sending;
    sendBtn.disabled = sending;
    // Keep resetBtn enabled so visitors can always cancel/reset a slow request
    if (resetBtn) resetBtn.disabled = false;
    messagesArea.querySelectorAll(".ai-starter-chip").forEach((chip) => {
      chip.disabled = sending;
    });
  }

  function appendUserMessage(text) {
    const shouldScroll = true;
    const group = document.createElement("div");
    group.className = "ai-message-group user";

    const bubble = document.createElement("div");
    bubble.className = "ai-msg-bubble";
    bubble.textContent = text;

    group.appendChild(bubble);
    messagesArea.appendChild(group);
    scrollToBottom(shouldScroll);
  }

  function appendAssistantMessage(rawMarkdownText, { isError = false, includeActions = true } = {}) {
    const nearBottomBeforeInsert = isNearBottom();
    const group = document.createElement("div");
    group.className = `ai-message-group assistant${isError ? " is-error" : ""}`;
    group.dataset.rawMarkdown = rawMarkdownText;

    const bubble = document.createElement("div");
    bubble.className = "ai-msg-bubble chat-markdown";
    bubble.innerHTML = renderChatMarkdown(rawMarkdownText);

    group.appendChild(bubble);

    if (includeActions) {
      const actions = document.createElement("div");
      actions.className = "ai-msg-actions";
      actions.appendChild(createCopyButton(rawMarkdownText));
      group.appendChild(actions);
    }

    messagesArea.appendChild(group);
    scrollToBottom(nearBottomBeforeInsert);
  }

  function appendScopeNotice(text) {
    const nearBottomBeforeInsert = isNearBottom();
    const notice = document.createElement("div");
    notice.className = "ai-scope-notice";
    notice.textContent = text;
    messagesArea.appendChild(notice);
    scrollToBottom(nearBottomBeforeInsert);
  }

  function appendLoadingBubble() {
    const nearBottomBeforeInsert = isNearBottom();
    const group = document.createElement("div");
    group.className = "ai-message-group assistant is-loading";

    const bubble = document.createElement("div");
    bubble.className = "ai-msg-bubble ai-loading-bubble";
    bubble.innerHTML = `
      <span class="ai-typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="ai-loading-status-text">${escapeHtml(AI_LOADING_TEXT)}</span>
    `;

    group.appendChild(bubble);
    messagesArea.appendChild(group);
    scrollToBottom(nearBottomBeforeInsert);
    return group;
  }

  function createStarterChipsNode() {
    const chipsContainer = document.createElement("div");
    chipsContainer.className = "ai-starter-chips";
    chipsContainer.setAttribute("aria-label", "Suggested starter questions");

    const chips = getSuggestedChipsForState();
    chips.forEach((chip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ai-starter-chip";
      btn.setAttribute("data-question", chip.question);
      btn.textContent = chip.label;
      btn.disabled = isSending;
      btn.addEventListener("click", () => {
        sendQuestion(chip.question);
      });
      chipsContainer.appendChild(btn);
    });

    return chipsContainer;
  }

  function renderWelcomeGreeting() {
    hasConversationStarted = false;
    messagesArea.innerHTML = "";
    appendAssistantMessage(AI_WELCOME_MESSAGE, { includeActions: false });
    messagesArea.appendChild(createStarterChipsNode());
  }

  function cancelInFlightRequest() {
    requestGeneration += 1;
    if (activeAbortController) {
      activeAbortController.abort("cancelled");
      activeAbortController = null;
    }
    messagesArea.querySelectorAll(".ai-message-group.is-loading").forEach((node) => node.remove());
  }

  async function clearActiveScope({ resetServer = true, showNotice = true } = {}) {
    const hadScope = hasVisibleScope(activeContext);
    activeContext = null;
    updateContextPillUI();
    refreshStarterChipsIfEmpty();

    if (resetServer && hadScope) {
      cancelInFlightRequest();
      setSendingState(false);
      const previousSessionId = sessionId;
      sessionId = rotateSessionId(SESSION_STORAGE_KEY);
      resetChatSession(previousSessionId).catch(() => {});
      if (showNotice && hasConversationStarted) {
        appendScopeNotice("Returned to general portfolio scope");
      }
      applyHealthState(lastHealthState);
    }
  }

  async function sendQuestion(rawQuestion) {
    const question = String(rawQuestion ?? "").trim();
    if (!question || isSending) return;

    if (question.length > 500) {
      appendAssistantMessage("Questions are limited to 500 characters. Please shorten your question and try again.", {
        isError: true,
        includeActions: false,
      });
      return;
    }

    hasConversationStarted = true;
    collapseStarterChips();

    const currentGeneration = ++requestGeneration;
    const controller = new AbortController();
    activeAbortController = controller;

    appendUserMessage(question);
    inputField.value = "";
    setSendingState(true);
    setStatusState("sending", "Sending");
    const loadingNode = appendLoadingBubble();
    const loadingTextEl = loadingNode.querySelector(".ai-loading-status-text");

    const requestContext = activeContext
      ? {
          page: activeContext.page || detectCurrentPage(),
          project_id: activeContext.project_id,
          project_title: activeContext.project_title,
          stage_index: activeContext.stage_index,
          stage_title: activeContext.stage_title,
          stage_summary: activeContext.stage_summary,
        }
      : { page: detectCurrentPage() };

    try {
      const data = await sendChatQuestion(question, sessionId, {
        context: requestContext,
        signal: controller.signal,
        onSlowWait: () => {
          if (currentGeneration !== requestGeneration) return;
          setStatusState("sending", "Still analyzing");
          if (loadingTextEl) {
            loadingTextEl.textContent = AI_SLOW_WAIT_TEXT;
          }
        },
      });

      if (currentGeneration !== requestGeneration) return;

      loadingNode.remove();

      if (data.isRateLimitFallback) {
        setStatusState("rate-limited", "Rate limited");
        appendAssistantMessage(data.answer, { isError: true, includeActions: false });
      } else if (data.isDeadlineFallback) {
        setStatusState("timed-out", "Timed out");
        appendAssistantMessage(data.answer, { isError: true, includeActions: false });
      } else {
        lastHealthState = "ready";
        setStatusState("ready", "Ready");
        appendAssistantMessage(data.answer, { isError: false, includeActions: true });
      }
    } catch (err) {
      if (currentGeneration !== requestGeneration || err?.isAborted) {
        loadingNode.remove();
        return;
      }

      loadingNode.remove();

      if (err?.code === "RATE_LIMITED") {
        setStatusState("rate-limited", "Rate limited");
      } else if (err?.code === "TIMEOUT") {
        setStatusState("timed-out", "Timed out");
      } else if (err?.code === "UNAVAILABLE") {
        lastHealthState = "unavailable";
        setStatusState("unavailable", "Unavailable");
      } else {
        applyHealthState(lastHealthState);
      }

      appendAssistantMessage(err?.userMessage || AI_FALLBACK_ERROR_TEXT, {
        isError: true,
        includeActions: false,
      });
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      if (currentGeneration === requestGeneration) {
        setSendingState(false);
        if (drawer.classList.contains("is-open")) {
          inputField.focus();
        }
      }
    }
  }

  async function resetConversation() {
    cancelInFlightRequest();
    const previousSessionId = sessionId;
    sessionId = rotateSessionId(SESSION_STORAGE_KEY);
    setSendingState(false);
    renderWelcomeGreeting();
    updateContextPillUI();
    applyHealthState(lastHealthState);

    try {
      await resetChatSession(previousSessionId);
    } catch {
      // Local state and rotated session_id are already clean
    }

    if (drawer.classList.contains("is-open")) {
      inputField.focus();
    }
  }

  renderWelcomeGreeting();
  updateContextPillUI();

  toggleBtn.addEventListener("click", () => {
    const open = !drawer.classList.contains("is-open");
    setDrawerOpen(open, { restoreFocus: !open });
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      setDrawerOpen(false, { restoreFocus: true });
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", resetConversation);
  }

  if (clearContextBtn) {
    clearContextBtn.addEventListener("click", () => {
      clearActiveScope({ resetServer: true, showNotice: true });
      inputField.focus();
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendQuestion(inputField.value);
  });

  drawer.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !drawer.classList.contains("is-open")) return;
    const focusables = Array.from(
      drawer.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.closest("[hidden]") && el.getClientRects().length > 0);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("is-open")) {
      const topOverlayOpen =
        document.getElementById("workbench-modal")?.classList.contains("active") ||
        document.getElementById("finder-lightbox")?.classList.contains("active") ||
        document.getElementById("cert-lightbox-modal")?.classList.contains("active");
      if (topOverlayOpen) return;
      e.preventDefault();
      e.stopPropagation();
      setDrawerOpen(false, { restoreFocus: true });
    }
  });

  // Sync project switches in System Studio so stale stage context never persists
  window.addEventListener("nexus:project-changed", (e) => {
    const detail = e?.detail;
    if (!activeContext || !activeContext.project_id) return;
    const nextProjectId = detail?.project_id ? String(detail.project_id) : "";
    if (!nextProjectId || nextProjectId === activeContext.project_id) return;

    const hadStageOrProject = hasVisibleScope(activeContext);
    activeContext = {
      page: "projects",
      project_id: nextProjectId,
      project_title: detail?.project_title || undefined,
    };
    updateContextPillUI();
    refreshStarterChipsIfEmpty();

    if (hadStageOrProject) {
      cancelInFlightRequest();
      setSendingState(false);
      const oldSession = sessionId;
      sessionId = rotateSessionId(SESSION_STORAGE_KEY);
      resetChatSession(oldSession).catch(() => {});
      if (hasConversationStarted) {
        appendScopeNotice(`Switched scope to ${detail?.project_title || "new project"}`);
      }
    }
  });

  /**
   * Public bridge for external UI triggers (Projects, Research, About, Contact).
   * Opens NEXUS, applies optional live context, clears stale stage/project context when switching,
   * and optionally sends questionText via POST /chat.
   */
  function openNexusWithPrompt(questionText, rawContext = undefined) {
    if (rawContext === null) {
      clearActiveScope({ resetServer: true, showNotice: true });
    } else if (rawContext !== undefined) {
      const nextCtx = sanitizeIncomingContext(rawContext);
      if (nextCtx) {
        const prevProject = activeContext?.project_id || "";
        const nextProject = nextCtx.project_id || "";
        const prevStage = activeContext?.stage_index;
        const nextStage = nextCtx.stage_index;
        const prevScopeLabel = activeContext?.scope_label || "";
        const nextScopeLabel = nextCtx.scope_label || "";

        const contextSwitched =
          Boolean(activeContext) &&
          (prevProject !== nextProject ||
            prevStage !== nextStage ||
            prevScopeLabel !== nextScopeLabel);

        if (contextSwitched) {
          cancelInFlightRequest();
          setSendingState(false);
          const previousSessionId = sessionId;
          sessionId = rotateSessionId(SESSION_STORAGE_KEY);
          resetChatSession(previousSessionId).catch(() => {});
        }

        activeContext = nextCtx;
        updateContextPillUI();
        refreshStarterChipsIfEmpty();
      }
    }

    setDrawerOpen(true);

    const trimmed = String(questionText ?? "").trim();
    if (!trimmed) return;
    if (isSending) {
      inputField.value = trimmed.slice(0, 500);
      return;
    }
    sendQuestion(trimmed);
  }

  window.openNexusWithPrompt = openNexusWithPrompt;
  // Backward-compatible alias
  window.openSakethAIWithPrompt = openNexusWithPrompt;
}
