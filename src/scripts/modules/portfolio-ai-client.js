/**
 * Shared Portfolio AI Backend Client (FastAPI v3.1.0 Contract)
 * Connects both the floating NEXUS drawer and Workbench Mode 04 ("Ask About My Work")
 * to https://portfolio-ai-backend-2fuo.onrender.com.
 */

export const API_BASE_URL = "https://portfolio-ai-backend-2fuo.onrender.com";
export const REQUEST_TIMEOUT_MS = 32000;
export const HEALTH_TIMEOUT_MS = 12000;
export const RESET_TIMEOUT_MS = 8000;

export const AI_BRAND_NAME = "NEXUS";
export const AI_BRAND_SUBTITLE = "Portfolio Intelligence";
export const AI_FOOTER_NOTE = "AI-assisted exploration \u00b7 Based on portfolio records";
export const AI_WELCOME_MESSAGE =
  "Hi! I'm **NEXUS**, Saketh Lingerker's portfolio assistant. Ask me about his **10 projects**, **IIIT Hyderabad research**, **skills**, **certifications**, or **TCS Digital status**.";
export const AI_LOADING_TEXT = "Connecting & analyzing...";
export const AI_SLOW_WAIT_TEXT = "Still analyzing (server may be waking up)...";
export const AI_FALLBACK_ERROR_TEXT =
  "Unable to reach NEXUS right now. Please try again shortly or email Saketh directly at saketh1805@gmail.com.";

/**
 * Explicit mapping from frontend projects.json slugs to canonical backend project IDs ("1"-"10").
 * Never derive backend IDs from array indices or filtered positions.
 */
export const PROJECT_ID_TO_BACKEND_ID = Object.freeze({
  enterprise_rag: "1",
  mlops: "2",
  smart_feedback: "3",
  ats_resume: "4",
  interior_design: "5",
  crop_yield: "6",
  flight_fare: "7",
  clearview: "8",
  polyglot: "9",
  cloudcast: "10",
});

export class ChatRequestError extends Error {
  constructor(message, { code = "UNKNOWN", status = 0, userMessage = AI_FALLBACK_ERROR_TEXT, isAborted = false } = {}) {
    super(message);
    this.name = "ChatRequestError";
    this.code = code;
    this.status = status;
    this.userMessage = userMessage;
    this.isAborted = isAborted;
  }
}

/**
 * Resolve a frontend project slug or numeric ID to a canonical backend project ID ("1"-"10").
 */
export function resolveBackendProjectId(rawId) {
  if (rawId === null || rawId === undefined) return undefined;
  const key = String(rawId).trim();
  if (!key) return undefined;
  if (Object.prototype.hasOwnProperty.call(PROJECT_ID_TO_BACKEND_ID, key)) {
    return PROJECT_ID_TO_BACKEND_ID[key];
  }
  if (/^(10|[1-9])$/.test(key)) {
    return key;
  }
  return undefined;
}

function clampSingleLine(value, maxLen) {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/[\r\n]+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, maxLen);
}

/**
 * Normalize optional ChatContext matching FastAPI v3.1.0 schema.
 */
export function normalizeChatContext(rawContext) {
  if (!rawContext || typeof rawContext !== "object") return undefined;

  const normalized = {};
  const page = clampSingleLine(rawContext.page, 120);
  if (page) normalized.page = page;

  const backendProjectId = resolveBackendProjectId(rawContext.project_id ?? rawContext.frontend_project_id);
  if (backendProjectId) normalized.project_id = backendProjectId;

  const projectTitle = clampSingleLine(rawContext.project_title, 160);
  if (projectTitle) normalized.project_title = projectTitle;

  if (Number.isInteger(rawContext.stage_index) && rawContext.stage_index >= 0 && rawContext.stage_index <= 50) {
    normalized.stage_index = rawContext.stage_index;
  }

  const stageTitle = clampSingleLine(rawContext.stage_title, 160);
  if (stageTitle) normalized.stage_title = stageTitle;

  const stageSummary = clampSingleLine(rawContext.stage_summary, 500);
  if (stageSummary) normalized.stage_summary = stageSummary;

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

/**
 * Generate a valid 4-80 char session UUID.
 */
export function createSessionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `nexus-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidSessionId(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length >= 4 && trimmed.length <= 80;
}

/**
 * Retrieve or initialize a per-tab session ID stored under storageKey.
 */
export function getOrCreateSessionId(storageKey) {
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (isValidSessionId(existing)) return existing.trim();
    const nextId = createSessionId();
    window.sessionStorage.setItem(storageKey, nextId);
    return nextId;
  } catch {
    return createSessionId();
  }
}

/**
 * Replace and persist a fresh session ID under storageKey.
 */
export function rotateSessionId(storageKey) {
  const nextId = createSessionId();
  try {
    window.sessionStorage.setItem(storageKey, nextId);
  } catch {
    // Session storage unavailable in restricted contexts
  }
  return nextId;
}

/**
 * Escape HTML entities (&, <, >, ") when inserting trusted non-Markdown text into HTML templates.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Copy text cleanly to clipboard with execCommand fallback.
 */
export async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    await navigator.clipboard.writeText(text);
    return;
  }
  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.opacity = "0";
  document.body.appendChild(helper);
  helper.select();
  document.execCommand("copy");
  helper.remove();
}

/**
 * Create a standardized Copy button wired to rawMarkdownText.
 */
export function createCopyButton(rawMarkdownText, className = "ai-copy-btn") {
  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = className;
  copyBtn.setAttribute("aria-label", "Copy Markdown response");
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", async () => {
    try {
      await copyTextToClipboard(rawMarkdownText);
      copyBtn.textContent = "Copied!";
      copyBtn.classList.add("is-copied");
      setTimeout(() => {
        copyBtn.textContent = "Copy";
        copyBtn.classList.remove("is-copied");
      }, 1600);
    } catch {
      copyBtn.textContent = "Copy failed";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1400);
    }
  });
  return copyBtn;
}

function linkAbortSignals(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timerId = window.setTimeout(() => {
    timedOut = true;
    controller.abort("timeout");
  }, timeoutMs);

  const cleanup = () => {
    window.clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  };

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup,
  };
}

/**
 * Query GET /health to dynamically inspect backend readiness ("ready" | "degraded" | "unavailable").
 */
export async function checkBackendHealth({ timeoutMs = HEALTH_TIMEOUT_MS, signal } = {}) {
  const { signal: combinedSignal, cleanup } = linkAbortSignals(signal, timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      signal: combinedSignal,
    });

    if (!response.ok) {
      return { state: "unavailable", status: response.status, data: null };
    }

    const data = await response.json();
    const rawStatus = String(data?.status || "").toLowerCase();
    if (rawStatus === "ready") {
      return { state: "ready", status: response.status, data };
    }
    if (rawStatus === "degraded") {
      return { state: "degraded", status: response.status, data };
    }
    return { state: "unavailable", status: response.status, data };
  } catch {
    return { state: "unavailable", status: 0, data: null };
  } finally {
    cleanup();
  }
}

/**
 * Fire-and-forget health warm helper retained for compatibility.
 */
export function warmBackendHealth() {
  return checkBackendHealth();
}

function buildHttpError(status, detail) {
  if (status === 400 || status === 422) {
    return new ChatRequestError(`HTTP ${status}: ${detail || "Validation error"}`, {
      code: "VALIDATION_ERROR",
      status,
      userMessage:
        "That question couldn't be processed (questions must be 1\u2013500 characters). Please shorten or rephrase it.",
    });
  }
  if (status === 429) {
    return new ChatRequestError(`HTTP 429: ${detail || "Rate limited"}`, {
      code: "RATE_LIMITED",
      status: 429,
      userMessage:
        "Rate limit reached (20 requests/minute). Please wait a minute before asking another question.",
    });
  }
  if (status === 502) {
    return new ChatRequestError(`HTTP 502: ${detail || "Bad gateway"}`, {
      code: "UNAVAILABLE",
      status: 502,
      userMessage:
        "NEXUS encountered a temporary backend issue (502). Please try again shortly or email saketh1805@gmail.com.",
    });
  }
  if (status === 503) {
    return new ChatRequestError(`HTTP 503: ${detail || "Service unavailable"}`, {
      code: "UNAVAILABLE",
      status: 503,
      userMessage:
        "NEXUS is temporarily unavailable while its knowledge base initializes (503). Please try again shortly.",
    });
  }
  return new ChatRequestError(`HTTP ${status}: ${detail || "Request failed"}`, {
    code: "HTTP_ERROR",
    status,
    userMessage: AI_FALLBACK_ERROR_TEXT,
  });
}

/**
 * Send a chat question to POST /chat without automatic retries (prevents duplicate turns).
 * Enforces a 32s client request budget via AbortController.
 */
export async function sendChatQuestion(question, sessionId, options = {}) {
  const cleanQuestion = String(question ?? "").trim();
  if (!cleanQuestion || cleanQuestion.length > 500) {
    throw new ChatRequestError("Question must be between 1 and 500 characters.", {
      code: "VALIDATION_ERROR",
      status: 400,
      userMessage: "Please enter a question between 1 and 500 characters.",
    });
  }

  const cleanSessionId = isValidSessionId(sessionId) ? sessionId.trim() : createSessionId();
  const normalizedContext = normalizeChatContext(options.context);
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : REQUEST_TIMEOUT_MS;

  const bodyPayload = {
    question: cleanQuestion,
    session_id: cleanSessionId,
  };
  if (normalizedContext) {
    bodyPayload.context = normalizedContext;
  }

  const { signal: combinedSignal, didTimeout, cleanup } = linkAbortSignals(options.signal, timeoutMs);
  const slowTimer =
    typeof options.onSlowWait === "function"
      ? window.setTimeout(() => {
          if (!combinedSignal.aborted) {
            options.onSlowWait();
          }
        }, 4500)
      : null;

  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyPayload),
      signal: combinedSignal,
    });

    if (!response.ok) {
      let detail = "";
      try {
        const errJson = await response.json();
        if (typeof errJson?.detail === "string") {
          detail = errJson.detail;
        }
      } catch {
        // Ignore non-JSON error body
      }
      throw buildHttpError(response.status, detail);
    }

    const data = await response.json();
    if (!data || typeof data.answer !== "string") {
      throw new ChatRequestError("Invalid response payload from /chat", {
        code: "INVALID_PAYLOAD",
        status: response.status,
        userMessage: AI_FALLBACK_ERROR_TEXT,
      });
    }

    const intent = typeof data.intent === "string" && data.intent.trim() ? data.intent.trim() : "UNKNOWN";
    return {
      answer: data.answer,
      intent,
      isDeadlineFallback: intent === "DEADLINE_FALLBACK",
      isRateLimitFallback: intent === "RATE_LIMIT_FALLBACK",
    };
  } catch (err) {
    if (err instanceof ChatRequestError) {
      throw err;
    }

    if (err?.name === "AbortError" || combinedSignal.aborted) {
      if (didTimeout()) {
        throw new ChatRequestError("Request timed out after 32s", {
          code: "TIMEOUT",
          status: 0,
          userMessage:
            "NEXUS timed out after 32 seconds (the Render server may be waking from sleep). Please try again or email saketh1805@gmail.com.",
        });
      }
      throw new ChatRequestError("Request cancelled", {
        code: "ABORTED",
        status: 0,
        isAborted: true,
        userMessage: "",
      });
    }

    throw new ChatRequestError(err?.message || "Network failure", {
      code: "UNAVAILABLE",
      status: 0,
      userMessage: AI_FALLBACK_ERROR_TEXT,
    });
  } finally {
    if (slowTimer !== null) {
      window.clearTimeout(slowTimer);
    }
    cleanup();
  }
}

/**
 * Notify the backend to clear conversation memory for sessionId.
 */
export async function resetChatSession(sessionId, { timeoutMs = RESET_TIMEOUT_MS } = {}) {
  if (!isValidSessionId(sessionId)) return;
  const { signal, cleanup } = linkAbortSignals(undefined, timeoutMs);
  try {
    await fetch(`${API_BASE_URL}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId.trim() }),
      signal,
    });
  } finally {
    cleanup();
  }
}
