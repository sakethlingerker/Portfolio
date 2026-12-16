import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";

// Bootstrap JSDOM before importing DOMPurify-backed modules
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "https://sakethlingerker.github.io/Portfolio/projects/",
});

globalThis.window = dom.window;
globalThis.document = dom.window.document;

const { renderChatMarkdown } = await import("../src/scripts/modules/chat-markdown.js");
const { PROJECT_ID_TO_BACKEND_ID, normalizeChatContext, resolveBackendProjectId } = await import(
  "../src/scripts/modules/portfolio-ai-client.js"
);

function parseHtml(html) {
  const container = dom.window.document.createElement("div");
  container.innerHTML = html;
  return container;
}

const results = [];
function runCase(name, fn) {
  fn();
  results.push(`PASS: ${name}`);
}

runCase("Valid bold & italic formatting", () => {
  const html = renderChatMarkdown("Built with **Python** and *Flask* plus _SQLite_.");
  const root = parseHtml(html);
  assert.equal(root.querySelector("strong")?.textContent, "Python");
  const emTexts = Array.from(root.querySelectorAll("em")).map((el) => el.textContent);
  assert.deepEqual(emTexts, ["Flask", "SQLite"]);
});

runCase("Malformed Audio source*: degrades gracefully", () => {
  const html = renderChatMarkdown("- Audio source*: Lecture audio stream\n- Calculation: 2 * 3 * 4");
  const root = parseHtml(html);
  assert.ok(root.textContent.includes("Audio source*: Lecture audio stream"));
  assert.ok(root.textContent.includes("2 * 3 * 4"));
  assert.equal(root.querySelectorAll("script, em").length, 0);
});

runCase("Headings (#, ##, ###) and Unicode symbols", () => {
  const html = renderChatMarkdown("# NEXUS\n## Summary\n### Stage 01 — Ingestion → Output");
  const root = parseHtml(html);
  assert.equal(root.querySelector("h1")?.textContent, "NEXUS");
  assert.equal(root.querySelector("h2")?.textContent, "Summary");
  assert.equal(root.querySelector("h3")?.textContent, "Stage 01 — Ingestion → Output");
});

runCase("Nested ordered and unordered lists", () => {
  const md = [
    "1. Backend",
    "   - Flask API",
    "   - SQLAlchemy + SQLite",
    "2. Frontend",
    "   1. Chart.js",
  ].join("\n");
  const root = parseHtml(renderChatMarkdown(md));
  assert.equal(root.querySelectorAll(":scope > ol > li").length, 2);
  assert.equal(root.querySelectorAll("ol ul li").length, 2);
  assert.equal(root.querySelectorAll("ol ol li").length, 1);
});

runCase("Valid GFM table wrapped in horizontal scroll container", () => {
  const md = "| Metric | Value |\n| --- | --- |\n| Accuracy | 96.02% |\n| F1 Score | 0.9791 |";
  const root = parseHtml(renderChatMarkdown(md));
  const wrap = root.querySelector(".chat-md-table-wrap");
  assert.ok(wrap, "Expected .chat-md-table-wrap");
  assert.ok(wrap.querySelector("table"));
  assert.equal(wrap.querySelectorAll("tbody tr").length, 2);
});

runCase("Malformed GFM table degrades safely without crashing", () => {
  const md = "| Broken | Header |\n| not-a-separator\n| cell 1 |";
  const html = renderChatMarkdown(md);
  const root = parseHtml(html);
  assert.equal(root.querySelector("table"), null);
  assert.ok(root.textContent.includes("Broken"));
});

runCase("Fenced code block preserves asterisks and wraps in .chat-md-code-wrap", () => {
  const md = "```python\nval = 2 * 3\nprint('**keep**')\n```";
  const root = parseHtml(renderChatMarkdown(md));
  const wrap = root.querySelector(".chat-md-code-wrap");
  assert.ok(wrap, "Expected .chat-md-code-wrap");
  const code = wrap.querySelector("pre > code.language-python");
  assert.ok(code);
  assert.ok(code.textContent.includes("val = 2 * 3"));
  assert.ok(code.textContent.includes("**keep**"));
});

runCase("Long external URLs, mailto, and internal portfolio links", () => {
  const longUrl = "https://github.com/sakethlingerker/Enterprise-Ready-RAG-Agent/blob/main/very/long/path/to/module.py?ref=portfolio_check";
  const md = `[Repo](${longUrl}) | [Projects](/Portfolio/projects/) | [Email](mailto:saketh1805@gmail.com)`;
  const root = parseHtml(renderChatMarkdown(md));
  const links = Array.from(root.querySelectorAll("a"));
  assert.equal(links.length, 3);

  assert.equal(links[0].getAttribute("href"), longUrl);
  assert.equal(links[0].getAttribute("target"), "_blank");
  assert.equal(links[0].getAttribute("rel"), "noopener noreferrer");

  assert.equal(links[1].getAttribute("href"), "/Portfolio/projects/");
  assert.equal(links[1].getAttribute("target"), null);

  assert.equal(links[2].getAttribute("href"), "mailto:saketh1805@gmail.com");
  assert.equal(links[2].getAttribute("target"), null);
});

runCase("XSS tags, inline styles, and event handlers stripped", () => {
  const payload = [
    "<script>window.__xss=1</script>",
    "<img src=x onerror=alert(1)>",
    "<svg onload=alert(1)><circle/></svg>",
    "<iframe src='https://evil.example'></iframe>",
    "<style>body{display:none}</style>",
    "<form action='https://evil.example'><input></form>",
    "<object data='evil.swf'></object><embed src='evil.swf'>",
    '<p onclick="alert(1)" style="color:red">Safe text</p>',
  ].join("\n");
  const root = parseHtml(renderChatMarkdown(payload));
  assert.equal(root.querySelectorAll("script, img, svg, iframe, style, form, input, object, embed").length, 0);
  const p = root.querySelector("p");
  assert.equal(p?.textContent, "Safe text");
  assert.equal(p?.getAttribute("onclick"), null);
  assert.equal(p?.getAttribute("style"), null);
});

runCase("Unsafe javascript:, data:, and protocol-relative URLs blocked", () => {
  const md = [
    "[JS1](javascript:alert(1))",
    "[JS2](JAVASCRIPT:alert(1))",
    "[DATA](data:text/html,<script>alert(1)</script>)",
    "[PROTO](//evil.example/phish)",
  ].join(" ");
  const root = parseHtml(renderChatMarkdown(md));
  assert.equal(root.querySelectorAll("a").length, 0);
  assert.ok(root.textContent.includes("JS1"));
  assert.ok(root.textContent.includes("JS2"));
  assert.ok(root.textContent.includes("DATA"));
  assert.ok(root.textContent.includes("PROTO"));
});

runCase("Canonical projects.json -> backend project ID mapping (1-10)", () => {
  const projectsPath = path.resolve("public/data/projects.json");
  const projectsData = JSON.parse(fs.readFileSync(projectsPath, "utf8"));
  const slugs = Object.keys(projectsData);
  assert.equal(slugs.length, 10);
  for (const slug of slugs) {
    assert.ok(PROJECT_ID_TO_BACKEND_ID[slug], `Missing backend ID map for ${slug}`);
  }
  assert.equal(resolveBackendProjectId("crop_yield"), "6");
  assert.equal(resolveBackendProjectId("interior_design"), "5");
  assert.equal(resolveBackendProjectId("clearview"), "8");

  const ctx = normalizeChatContext({
    page: "projects",
    project_id: "clearview",
    project_title: "ClearView – Interactive Air Quality Insights",
    stage_index: 5,
    stage_title: "Public Interactive Exploration Web UI",
    stage_summary: "Provides the public Streamlit explorer",
  });
  assert.equal(ctx?.project_id, "8");
  assert.equal(ctx?.stage_index, 5);
});

for (const line of results) {
  console.log(line);
}
console.log(`All ${results.length} Markdown/XSS & mapping checks passed.`);
