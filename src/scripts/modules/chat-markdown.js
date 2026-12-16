/**
 * Shared XSS-Safe Markdown Renderer for NEXUS & Workbench Mode 04
 * Uses marked (GFM + line breaks) and DOMPurify with strict tag, attribute, and URL sanitization.
 */

import { Marked } from "marked";
import DOMPurify from "dompurify";

const chatMarked = new Marked({
  gfm: true,
  breaks: true,
});

const SANITIZE_CONFIG = {
  ALLOWED_TAGS: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "blockquote",
    "strong",
    "b",
    "em",
    "i",
    "del",
    "s",
    "ul",
    "ol",
    "li",
    "pre",
    "code",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "a",
  ],
  ALLOWED_ATTR: ["href", "title", "align", "class"],
  FORBID_TAGS: [
    "script",
    "style",
    "iframe",
    "form",
    "object",
    "embed",
    "img",
    "svg",
    "input",
    "button",
    "textarea",
    "select",
    "video",
    "audio",
    "canvas",
  ],
  FORBID_ATTR: ["style"],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  RETURN_DOM_FRAGMENT: true,
};

function getPurifier() {
  if (DOMPurify && typeof DOMPurify.sanitize === "function") {
    return DOMPurify;
  }
  if (typeof DOMPurify === "function" && typeof globalThis.window !== "undefined") {
    return DOMPurify(globalThis.window);
  }
  throw new Error("DOMPurify instance unavailable");
}

/**
 * Validate link hrefs strictly: allow only https:, http:, mailto:, and safe site-relative paths.
 * Returns { safe: true, href, isExternal } or { safe: false }.
 */
export function classifySafeHref(rawHref) {
  if (typeof rawHref !== "string") {
    return { safe: false };
  }

  const trimmed = rawHref.trim();
  if (!trimmed) {
    return { safe: false };
  }

  // Strip ASCII control characters and whitespace when checking protocol prefixes
  const normalizedForSchemeCheck = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (!normalizedForSchemeCheck || normalizedForSchemeCheck.startsWith("//")) {
    return { safe: false };
  }

  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalizedForSchemeCheck);
  if (hasExplicitScheme) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "mailto:") {
        return { safe: true, href: trimmed, isExternal: false };
      }
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        const isSamePortfolioOrigin =
          typeof globalThis.window !== "undefined" &&
          globalThis.window.location &&
          globalThis.window.location.origin !== "null" &&
          parsed.origin === globalThis.window.location.origin &&
          (parsed.pathname.startsWith("/Portfolio/") || parsed.pathname === "/Portfolio");
        return {
          safe: true,
          href: parsed.href,
          isExternal: !isSamePortfolioOrigin,
        };
      }
      return { safe: false };
    } catch {
      return { safe: false };
    }
  }

  // Relative / anchor paths (no colon in the path/segment before query/hash)
  const beforeQueryOrHash = normalizedForSchemeCheck.split(/[?#]/)[0];
  if (beforeQueryOrHash.includes(":")) {
    return { safe: false };
  }

  const isSafeRelative =
    normalizedForSchemeCheck.startsWith("/") ||
    normalizedForSchemeCheck.startsWith("./") ||
    normalizedForSchemeCheck.startsWith("../") ||
    normalizedForSchemeCheck.startsWith("#") ||
    /^[a-zA-Z0-9_-]/.test(normalizedForSchemeCheck);

  if (!isSafeRelative) {
    return { safe: false };
  }

  return { safe: true, href: trimmed, isExternal: false };
}

/**
 * Render assistant Markdown safely into sanitized HTML suitable for a `.chat-markdown` container.
 */
export function renderChatMarkdown(markdown) {
  const source = String(markdown ?? "");
  if (!source.trim()) {
    return "";
  }

  const rawHtml = chatMarked.parse(source, { async: false });
  const purifier = getPurifier();
  const fragment = purifier.sanitize(rawHtml, SANITIZE_CONFIG);
  const doc = fragment.ownerDocument || globalThis.document;

  // Strip untrusted classes while preserving safe language-* markers on <code>
  fragment.querySelectorAll("[class]").forEach((el) => {
    if (el.tagName === "CODE") {
      const langClass = Array.from(el.classList).find((cls) => /^language-[a-z0-9_-]+$/i.test(cls));
      if (langClass) {
        el.className = langClass;
      } else {
        el.removeAttribute("class");
      }
      return;
    }
    el.removeAttribute("class");
  });

  // Enforce link protocol rules and external target/rel attributes
  fragment.querySelectorAll("a").forEach((anchor) => {
    const result = classifySafeHref(anchor.getAttribute("href") ?? "");
    if (!result.safe) {
      const textNode = doc.createTextNode(anchor.textContent || "");
      anchor.replaceWith(textNode);
      return;
    }

    anchor.setAttribute("href", result.href);
    if (result.isExternal) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    } else {
      anchor.removeAttribute("target");
      anchor.removeAttribute("rel");
    }
  });

  // Wrap tables and fenced code blocks in horizontal-scroll wrappers
  fragment.querySelectorAll("table").forEach((table) => {
    const parent = table.parentElement;
    if (parent && parent.classList.contains("chat-md-table-wrap")) return;
    const wrapper = doc.createElement("div");
    wrapper.className = "chat-md-table-wrap";
    table.replaceWith(wrapper);
    wrapper.appendChild(table);
  });

  fragment.querySelectorAll("pre").forEach((pre) => {
    const parent = pre.parentElement;
    if (parent && parent.classList.contains("chat-md-code-wrap")) return;
    const wrapper = doc.createElement("div");
    wrapper.className = "chat-md-code-wrap";
    pre.replaceWith(wrapper);
    wrapper.appendChild(pre);
  });

  const container = doc.createElement("div");
  container.appendChild(fragment);
  return container.innerHTML;
}
