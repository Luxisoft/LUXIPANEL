// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { expect, it } from "vitest";
import { applyList, applyMark, cleanHtml, htmlToText, mailBlocks, markupToHtml, markupToText, quoteHtml, splitDraft } from "./mail-html";
import { accountIdOf, accountUsage, flattenFolders, folderTree, formatPercent, formatStorage, isCredentialError, isDraftsFolder, isProtectedFolder, isSelectable, messagesQuery, storageSummary, trackQuery } from "./mail-logic";
import type { MailAccount, MailFolder } from "./mail-types";

const folder = (path: string, extra: Partial<MailFolder> = {}): MailFolder => ({ path, name: path.split(/[./]/).pop()!, ...extra });

it("derives the same account id as the server", () => {
  expect(accountIdOf("")).toBe(2166136261 & 0x7fffffff);
  expect(accountIdOf("a")).toBe(0xe40c292c & 0x7fffffff);
  expect(accountIdOf("foobar")).toBe(0xbf9cf968 & 0x7fffffff);
});

it("shows sizes and usage like the web", () => {
  expect([formatStorage(5), formatStorage(512), formatStorage(2048), formatStorage(20480), formatPercent(5), formatPercent(123.45), formatPercent(1500)]).toEqual(["5.00 MB", "512 MB", "2.00 GB", "20.0 GB", "5.00%", "123.5%", "1500%"]);
  const account = { id: 1, address: "a@b.c", domain: "b.c", enabled: true, quotaMb: 200, usedMb: 50 } as MailAccount;
  expect(accountUsage(account)).toMatchObject({ percent: 25, limited: true, label: "50.00 MB / 200 MB · 25.00%" });
  expect(accountUsage({ ...account, quotaMb: 0 })).toMatchObject({ limited: false, label: "50.00 MB / ∞" });
  expect(accountUsage({ ...account, usedMb: null }).label).toBe("n/d / 200 MB");
  const summary = { total: 1, domains: [], usedMb: 100, quotaMb: 400, hasUnlimited: false };
  expect(storageSummary(summary, 1000)?.percent).toBe(10);
  expect(storageSummary(summary, null)?.percent).toBe(25);
  expect(storageSummary({ ...summary, hasUnlimited: true }, null)?.limit).toBeNull();
});

it("builds the queries of deliveries and messages", () => {
  expect(trackQuery({ recipient: " a@b.c ", mode: "blocked_failed", max: "100", success: true, deferred: false, failure: true, inProgress: false })).toBe("?recipient=a%40b.c&mode=blocked_failed&max=100&showSuccess=1&showDeferred=0&showFailures=1&showInProgress=0");
  expect(messagesQuery("INBOX/A b", 2, { search: "hola", email: "", from: new Date(2026, 0, 5), to: null, sort: "asc" })).toBe("?folder=INBOX%2FA%20b&page=2&limit=25&search=hola&dateFrom=2026-01-05&sort=asc");
});

it("orders folders like the web, adds missing parents and protects system ones", () => {
  const folders = [folder("Trash"), folder("Work/2026/Bills"), folder("Alpha"), folder("Sent", { specialUse: "\\Sent" }), folder("Drafts"), folder("INBOX"), folder("Cuarentena")];
  const rows = flattenFolders(folderTree(folders));
  expect(rows.map(row => row.path)).toEqual(["INBOX", "Drafts", "Sent", "Alpha", "Work", "Work/2026", "Work/2026/Bills", "Trash", "Cuarentena"]);
  expect(rows.find(row => row.path === "Work")?.folder).toBeNull();
  expect(rows.find(row => row.path === "Work/2026/Bills")?.depth).toBe(2);
  expect(flattenFolders(folderTree(folders), new Set(["Work"])).some(row => row.path === "Work/2026")).toBe(false);
  expect(isProtectedFolder(folder("INBOX"))).toBe(true);
  expect(isProtectedFolder(folder("Old", { flags: ["\\Junk"] }))).toBe(true);
  expect(isProtectedFolder(folder("Box"), [folder("Box"), folder("Box/Sent")])).toBe(true);
  expect(isProtectedFolder(folder("Box"), [folder("Box"), folder("Box/Other")])).toBe(false);
  expect(isDraftsFolder(folder("Borr", { specialUse: "\\Drafts" }))).toBe(true);
  expect(isSelectable(folder("X", { flags: ["\\Noselect"] }))).toBe(false);
  expect(isCredentialError({ code: "MAIL_PASSWORD_NOT_SET" })).toBe(true);
});

it("never keeps code, unsafe links, plain http images or trackers of a message", () => {
  const html = `<style>p{}</style><script>alert(1)</script><p onclick="x()">Hola <a href="javascript:alert(1)">mal</a> <a href="https://a.test/?a=1&amp;b=2">bien</a></p>
    <img src="http://a.test/i.png"><img src="https://a.test/t.gif" width="1" height="1"><img src="cid:1"><img src="https://a.test/ok.png" width="80" alt="Logo"><div style="display:none">oculto</div><iframe src="https://a.test"></iframe><form><input value="x">f</form>`;
  const blocks = mailBlocks(html), all = JSON.stringify(blocks);
  expect(all).not.toMatch(/alert|onclick|http:|t\.gif|cid:|oculto|iframe|script|<form/);
  expect(blocks).toContainEqual({ t: "image", src: "https://a.test/ok.png", alt: "Logo", width: 80 });
  expect(all).toContain("https://a.test/?a=1&amp;b=2");
  const clean = cleanHtml(html);
  expect(clean).not.toMatch(/alert|onclick|http:|cid:|iframe|script|<form/);
  expect(clean).toContain('<a href="https://a.test/?a=1&amp;b=2">bien</a>');
});

it("reads nested tables, lists and quotes in order", () => {
  const html = `<table><tr><td><table><tr><td><h1>Título</h1></td></tr><tr><td>Uno<br>Dos</td></tr></table></td></tr><tr><td>A</td><td>B</td></tr></table><ul><li>x</li><li><b>y</b></li></ul><blockquote><p>cita</p></blockquote><a href="https://a.test"><table><tr><td>Botón</td></tr></table></a>`;
  expect(htmlToText(html)).toBe("Título\n\nUno\nDos\n\nA B\n\n- x\n- y\n\n> cita\n\nBotón".replace("A B", htmlToText("<p>A &nbsp; B</p>")));
  expect(JSON.stringify(mailBlocks(html))).toContain('<a href=\\"https://a.test\\">Botón</a>');
});

it("turns the marks of the editor into HTML and back without losing the rest of a draft", () => {
  expect(markupToHtml("Hola **Ana** & *tú*\n\n- uno\n- __dos__\n1. ~~tres~~")).toBe("<div>Hola <strong>Ana</strong> &amp; <em>tú</em></div><div><br></div><ul><li>uno</li><li><u>dos</u></li></ul><ol><li><s>tres</s></li></ol>");
  expect(markupToHtml("a_b_c 2*3*4 https://x.test/a_b")).toBe("<div>a_b_c 2*3*4 https://x.test/a_b</div>");
  expect(markupToText("**a** <b>")).toBe("a <b>");
  expect(applyMark("hola ana", { start: 5, end: 8 }, "**")).toEqual({ text: "hola **ana**", selection: { start: 7, end: 10 } });
  expect(applyMark("hola **ana**", { start: 5, end: 12 }, "**").text).toBe("hola ana");
  expect(applyList("a\nb", { start: 0, end: 3 }, true).text).toBe("1. a\n2. b");
  expect(applyList("1. a\n2. b", { start: 0, end: 9 }, true).text).toBe("a\nb");
  const body = "Hola **Ana**\n\n- uno\n- dos", quote = '<div style="border-left:3px solid #3b82f6"><p><b>De:</b> x</p><table><tbody><tr><td>t</td></tr></tbody></table></div>';
  expect(splitDraft(markupToHtml(body) + quote)).toEqual({ body, rest: quote });
});

it("quotes the original with escaped headers and clean content", () => {
  const labels = { from: "De:", to: "Para:", date: "Fecha:", subject: "Asunto:", forwarded: "Reenviado" };
  const html = quoteHtml({ from: { name: "<x>", address: "a@b.c" }, subject: "<img>", html: "<p>ok</p><script>1</script>" }, "reply", labels, "hoy");
  expect(html).toContain("&lt;x&gt; &lt;a@b.c&gt;"); expect(html).toContain("&lt;img&gt;"); expect(html).toContain("<p>ok</p>"); expect(html).not.toContain("script");
  expect(quoteHtml({ text: "a<b", to: ["z@b.c"] }, "forward", labels, "hoy")).toMatch(/Reenviado.*z@b\.c.*<pre>a&lt;b<\/pre>/s);
});
