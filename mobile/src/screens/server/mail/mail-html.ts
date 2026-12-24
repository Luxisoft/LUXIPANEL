// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
/**
 * Message HTML without a web view. The API already cleans it, but it is still
 * untrusted: nothing runs, only known tags and safe links survive, and images
 * load over https alone, like in the web panel.
 */
import { parseHtmlTree } from "../../../lib/html-lite";
import type { FullMessage, MailAddress } from "./mail-types";

type Node = ReturnType<typeof parseHtmlTree>[number];
type El = Extract<Node, { kind: "el" }>;
export type MailBlock =
  | { t: "html"; html: string }
  | { t: "image"; src: string; alt: string; width?: number; href?: string }
  | { t: "quote"; blocks: MailBlock[] };

/** Comments, code and the empty tags the parser would leave open. */
const prepare = (html: string) => html.replace(/<!--[\s\S]*?-->|<!doctype[^>]*>/gi, "").replace(/<(script|style|title)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<\/?(wbr|col|meta|link|base|input)\b[^>]*>/gi, "");
const DROP = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "button", "select", "textarea", "link", "meta", "base", "title", "head", "svg", "math", "video", "audio", "template", "noscript"]);
const INLINE = new Set(["a", "abbr", "b", "bdi", "bdo", "br", "cite", "code", "del", "em", "font", "i", "ins", "kbd", "mark", "q", "s", "samp", "small", "span", "strike", "strong", "sub", "sup", "time", "tt", "u", "var", "wbr"]);
const TEXT_TAG: Record<string, string> = { b: "strong", strong: "strong", i: "em", em: "em", cite: "em", u: "u", ins: "u", s: "s", strike: "s", del: "s", code: "code", kbd: "code", samp: "code", tt: "code" };
export const escapeHtml = (value: string) => value.replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);
export const safeLink = (value: string | undefined) => /^(https?:\/\/|mailto:|tel:)/i.test((value ?? "").trim()) ? value!.trim() : "";
const safeImage = (value: string | undefined) => /^https:\/\//i.test((value ?? "").trim()) ? value!.trim() : "";
const isHidden = (el: El) => "hidden" in el.attrs || /(display\s*:\s*none|visibility\s*:\s*hidden|mso-hide\s*:\s*all|max-height\s*:\s*0(px)?\s*(;|$)|opacity\s*:\s*0\s*(;|$)|font-size\s*:\s*0(px)?\s*(;|$))/i.test(el.attrs.style ?? "");
const skipped = (node: Node) => node.kind === "el" && (DROP.has(node.tag) || isHidden(node));
const isInline = (node: Node): boolean => node.kind === "text" || skipped(node) || (INLINE.has(node.tag) && node.children.every(isInline));

function inlineHtml(node: Node): string {
  if (node.kind === "text") return escapeHtml(node.text);
  if (skipped(node)) return "";
  if (node.tag === "br") return "<br>";
  const inner = node.children.map(inlineHtml).join("");
  if (node.tag === "a") { const href = safeLink(node.attrs.href); return href && inner.trim() ? `<a href="${escapeHtml(href)}">${inner}</a>` : inner; }
  const tag = TEXT_TAG[node.tag];
  return tag && inner.trim() ? `<${tag}>${inner}</${tag}>` : inner;
}
const plainOf = (nodes: Node[]): string => nodes.map(node => node.kind === "text" ? node.text : skipped(node) ? "" : node.tag === "br" ? "\n" : plainOf(node.children)).join("");

/** Blocks in reading order: tables become the text of their cells, as on a narrow screen. */
export function mailBlocks(html: string): MailBlock[] {
  const walk = (nodes: Node[], href = ""): MailBlock[] => {
    const out: MailBlock[] = [];
    let line = "";
    const flush = () => { if (line.replace(/<br>|&nbsp;|[\s\u00a0\u200b\u200c\u200d\ufeff\u034f\u00ad]/g, "")) out.push({ t: "html", html: `<p>${line}</p>` }); line = ""; };
    const block = (blocks: MailBlock[]) => { flush(); out.push(...blocks); };
    for (const node of nodes) {
      if (skipped(node)) continue;
      if (isInline(node)) { const text = inlineHtml(node); line += href && node.kind === "text" && text.trim() ? `<a href="${escapeHtml(href)}">${text}</a>` : text; continue; }
      const el = node as El;
      switch (el.tag) {
        case "img": {
          const src = safeImage(el.attrs.src), width = Number.parseInt(el.attrs.width ?? /(?:^|;)\s*width\s*:\s*(\d+)px/i.exec(el.attrs.style ?? "")?.[1] ?? "", 10), height = Number.parseInt(el.attrs.height ?? "", 10);
          // One-pixel images are only there to track who opens the message.
          if (src && !(width <= 2) && !(height <= 2)) block([{ t: "image", src, alt: el.attrs.alt ?? "", ...(width > 0 ? { width } : {}), ...(href ? { href } : {}) }]);
          break;
        }
        case "hr": block([{ t: "html", html: "<hr>" }]); break;
        case "pre": block([{ t: "html", html: `<pre>${escapeHtml(plainOf(el.children))}</pre>` }]); break;
        case "ul": case "ol": {
          const items = el.children.filter((item): item is El => item.kind === "el" && item.tag === "li" && !skipped(item));
          if (items.every(item => item.children.every(isInline))) block([{ t: "html", html: `<${el.tag}>${items.map(item => `<li>${item.children.map(inlineHtml).join("")}</li>`).join("")}</${el.tag}>` }]);
          else block(items.flatMap(item => walk(item.children, href)));
          break;
        }
        case "h1": case "h2": case "h3": case "h4": case "h5": case "h6":
          if (el.children.every(isInline)) block([{ t: "html", html: `<h${Math.min(4, Number(el.tag[1]))}>${el.children.map(inlineHtml).join("")}</h${Math.min(4, Number(el.tag[1]))}>` }]);
          else block(walk(el.children, href));
          break;
        case "blockquote": { const blocks = walk(el.children, href); if (blocks.length) block([{ t: "quote", blocks }]); break; }
        case "tr": {
          const cells = el.children.filter((cell): cell is El => cell.kind === "el" && !skipped(cell));
          if (cells.length > 1 && cells.every(cell => cell.children.every(isInline))) block(walk([{ kind: "el", tag: "p", attrs: {}, children: cells.flatMap((cell, index) => index ? [{ kind: "text", text: " \u00a0 " } as Node, ...cell.children] : cell.children) }], href));
          else block(cells.flatMap(cell => walk(cell.children, href)));
          break;
        }
        case "a": block(walk(el.children, safeLink(el.attrs.href) || href)); break;
        default: block(walk(el.children, href));
      }
    }
    flush();
    return out;
  };
  return walk(parseHtmlTree(prepare(html)));
}

export function htmlToText(html: string): string {
  const read = (blocks: MailBlock[], prefix = ""): string[] => blocks.flatMap(block => {
    if (block.t === "image") return block.alt ? [prefix + block.alt] : [];
    if (block.t === "quote") return read(block.blocks, `${prefix}> `);
    const lines = (nodes: Node[]): string => nodes.map(node => node.kind === "text" ? node.text : node.tag === "br" ? "\n" : node.tag === "li" ? `- ${lines(node.children)}\n` : lines(node.children)).join("");
    return [lines(parseHtmlTree(block.html)).trim().split("\n").map(line => prefix + line.replace(/[ \t]+/g, " ").trim()).join("\n")];
  });
  return read(mailBlocks(html)).join("\n\n").trim();
}

// ── Compose ──────────────────────────────────────────────────────────────────
const KEEP = new Set([...INLINE, "blockquote", "center", "dd", "div", "dl", "dt", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "img", "li", "ol", "p", "pre", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul"]);
/** Quoted message ready to send again: only known tags, safe links and plain styles. */
export function cleanHtml(html: string): string {
  const write = (node: Node): string => {
    if (node.kind === "text") return escapeHtml(node.text);
    if (DROP.has(node.tag)) return "";
    const inner = node.children.map(write).join("");
    if (!KEEP.has(node.tag)) return inner;
    const attrs: string[] = [];
    const add = (name: string, value: string | undefined) => { if (value) attrs.push(` ${name}="${escapeHtml(value)}"`); };
    if (node.tag === "a") { add("href", safeLink(node.attrs.href)); add("title", node.attrs.title); }
    if (node.tag === "img") { const src = safeImage(node.attrs.src); if (!src) return ""; add("src", src); for (const name of ["alt", "title", "width", "height"]) add(name, node.attrs[name]); }
    if (node.tag === "td" || node.tag === "th") for (const name of ["colspan", "rowspan"]) add(name, node.attrs[name]);
    if (!/url\s*\(|expression|@import|javascript:/i.test(node.attrs.style ?? "")) add("style", node.attrs.style);
    return ["br", "hr", "img", "wbr"].includes(node.tag) ? `<${node.tag}${attrs.join("")}>` : `<${node.tag}${attrs.join("")}>${inner}</${node.tag}>`;
  };
  return parseHtmlTree(prepare(html)).map(write).join("");
}

/** The editor writes these marks around the selection; they become tags when the message is sent. */
export const MARKS = { bold: "**", italic: "*", underline: "__", strike: "~~" } as const;
const PAIRS: [RegExp, string][] = [[/\*\*(\S(?:.*?\S)?)\*\*/g, "strong"], [/__(\S(?:.*?\S)?)__/g, "u"], [/~~(\S(?:.*?\S)?)~~/g, "s"], [/(?<![\w*])\*(\S(?:.*?\S)?)\*(?![\w*])/g, "em"]];
const LIST = /^\s*(-|\d+\.)\s+(.*)$/;
export function markupToHtml(text: string): string {
  const inline = (line: string) => PAIRS.reduce((out, [mark, tag]) => out.replace(mark, `<${tag}>$1</${tag}>`), escapeHtml(line));
  const out: string[] = [];
  let list = "";
  const close = () => { if (list) out.push(`</${list}>`); list = ""; };
  for (const line of text.split("\n")) {
    const item = LIST.exec(line);
    if (!item) { close(); out.push(`<div>${inline(line) || "<br>"}</div>`); continue; }
    const tag = item[1] === "-" ? "ul" : "ol";
    if (list !== tag) { close(); out.push(`<${tag}>`); list = tag; }
    out.push(`<li>${inline(item[2])}</li>`);
  }
  close();
  return out.join("");
}
export const markupToText = (text: string) => PAIRS.reduce((out, [mark]) => out.replace(mark, "$1"), text);

export type Selection = { start: number; end: number };
export function applyMark(text: string, { start, end }: Selection, mark: string) {
  const middle = text.slice(start, end), size = mark.length;
  if (middle.startsWith(mark) && middle.endsWith(mark) && middle.length >= size * 2) return { text: text.slice(0, start) + middle.slice(size, -size) + text.slice(end), selection: { start, end: end - size * 2 } };
  return { text: text.slice(0, start) + mark + middle + mark + text.slice(end), selection: { start: start + size, end: end + size } };
}
export function applyList(text: string, { start, end }: Selection, ordered: boolean) {
  const from = text.lastIndexOf("\n", start - 1) + 1, next = text.indexOf("\n", end), to = next < 0 ? text.length : next;
  const lines = text.slice(from, to).split("\n");
  const has = (line: string) => ordered ? /^\s*\d+\.\s+/.test(line) : /^\s*-\s+/.test(line);
  const off = lines.every(has);
  const block = lines.map((line, index) => { const bare = line.replace(/^\s*(-|\d+\.)\s+/, ""); return off ? bare : `${ordered ? `${index + 1}.` : "-"} ${bare}`; }).join("\n");
  return { text: text.slice(0, from) + block + text.slice(to), selection: { start: from + block.length, end: from + block.length } };
}

const SIMPLE = new Set(["b", "strong", "i", "em", "u", "s", "strike", "del", "br", "div", "p", "span", "ul", "ol", "li"]);
const isSimple = (node: Node): boolean => node.kind === "text" || (SIMPLE.has(node.tag) && !node.attrs.style && node.children.every(isSimple));
function toMarkup(nodes: Node[]): string {
  let out = "";
  const line = () => { if (out && !out.endsWith("\n")) out += "\n"; };
  for (const node of nodes) {
    if (node.kind === "text") { out += node.text.replace(/\s+/g, " "); continue; }
    const inner = toMarkup(node.children), text = TEXT_TAG[node.tag];
    const mark = text === "strong" ? MARKS.bold : text === "em" ? MARKS.italic : text === "u" ? MARKS.underline : text === "s" ? MARKS.strike : "";
    if (node.tag === "br") out += "\n";
    else if (mark) out += inner.trim() ? `${mark}${inner.trim()}${mark}${/\s$/.test(inner) ? " " : ""}` : inner;
    else if (node.tag === "ul" || node.tag === "ol") {
      line();
      node.children.filter(item => item.kind === "el" && item.tag === "li").forEach((item, index) => { out += `${node.tag === "ol" ? `${index + 1}.` : "-"} ${toMarkup((item as El).children).trim()}\n`; });
    } else if (node.tag === "div" || node.tag === "p") { line(); out += inner === "\n" ? "\n" : `${inner.replace(/\n$/, "")}\n`; }
    else out += inner;
  }
  return out;
}
/** What the editor can represent goes to it; the rest of the draft (a quoted message, tables) is kept as it is. */
export function splitDraft(html: string): { body: string; rest: string } {
  let nodes = parseHtmlTree(cleanHtml(html));
  while (nodes.length === 1 && nodes[0].kind === "el" && nodes[0].tag === "div" && !nodes[0].attrs.style) nodes = nodes[0].children;
  const cut = nodes.findIndex(node => !isSimple(node));
  const kept = cut < 0 ? [] : nodes.slice(cut);
  const write = (node: Node): string => node.kind === "text" ? escapeHtml(node.text) : `<${node.tag}${Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join("")}>${["br", "hr", "img", "wbr"].includes(node.tag) ? "" : `${node.children.map(write).join("")}</${node.tag}>`}`;
  return { body: toMarkup(cut < 0 ? nodes : nodes.slice(0, cut)).replace(/\n+$/, ""), rest: kept.map(write).join("") };
}

export const addressOf = (value: MailAddress | null | undefined) => !value ? "" : typeof value === "string" ? (/<([^>]+)>/.exec(value)?.[1] ?? value).trim() : value.address ?? "";
export function formatAddress(value: MailAddress[] | MailAddress | null | undefined): string {
  if (!value) return "";
  if (Array.isArray(value)) return value.map(item => formatAddress(item)).filter(Boolean).join(", ");
  if (typeof value === "string") return value;
  return value.name && value.address ? `${value.name} <${value.address}>` : value.address || value.name || "";
}
export type QuoteLabels = { from: string; to: string; date: string; subject: string; forwarded: string };
export function quoteHtml(message: FullMessage, mode: "reply" | "forward", labels: QuoteLabels, date: string): string {
  const row = (label: string, value: string) => `<p><b>${escapeHtml(label)}</b> ${escapeHtml(value)}</p>`;
  const body = cleanHtml(message.html ?? "") || `<pre>${escapeHtml(message.text ?? "")}</pre>`;
  const style = mode === "reply" ? "border-left:3px solid #3b82f6;padding-left:16px;margin-top:16px" : "border-top:1px solid #d0d5dd;margin-top:16px;padding-top:16px";
  return `<div style="${style}">${mode === "forward" ? `<p><b>${escapeHtml(labels.forwarded)}</b></p>` : ""}${row(labels.from, formatAddress(message.from))}${mode === "forward" ? row(labels.to, formatAddress(message.to)) : ""}${row(labels.date, date)}${row(labels.subject, message.subject ?? "")}<br>${body}</div>`;
}
