// Translates the app's own texts with the wording the web already uses.
//   node scripts/i18n-from-web.mjs <area> <file or folder>...
//   node scripts/i18n-from-web.mjs <area> --add <file.json>
// Finds every literal passed to nativeText()/t()/tx() (and `text: "..."`) that has
// no translation yet and copies the row of the web text with the same Spanish.
// The web has no Chinese, so it lists the texts that need it, and those the web
// does not have at all. Write both in a JSON file and load it with --add:
//   { "Spanish": "Chinese", "Spanish": [en, fr, pt, it, ru, zh, ko, ja, hi, ar] }
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "../web/frontend");
const { build } = createRequire(join(web, "package.json"))("esbuild");
const LOCALES = ["es", "en", "fr", "pt", "it", "ru", "zh", "ko", "ja", "hi", "ar"];
const walk = path => statSync(path).isDirectory() ? readdirSync(path).flatMap(name => walk(join(path, name))) : [path];
const [area, ...targets] = process.argv.slice(2);
if (!area || !targets.length) { console.error("usage: i18n-from-web.mjs <area> <path>..."); process.exit(2); }

const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join();
const target = join(root, `src/i18n/native/parity/${area}.json`);
const output = JSON.parse(readFileSync(target, "utf8"));
const save = () => writeFileSync(target, `${JSON.stringify(output, null, 1)}\n`);
if (targets[0] === "--add") {
  for (const [es, value] of Object.entries(JSON.parse(readFileSync(targets[1], "utf8")))) {
    output[es] = Array.isArray(value) ? Object.fromEntries(LOCALES.map((code, i) => [code, i ? value[i - 1] : es])) : { ...output[es], es, zh: value };
    const bad = LOCALES.filter(code => typeof output[es][code] !== "string" || !output[es][code] || placeholders(output[es][code]) !== placeholders(es));
    if (bad.length) { console.error(`${JSON.stringify(es)}: wrong or missing ${bad.join(", ")}`); process.exit(1); }
  }
  save();
  process.exit(0);
}

const temp = mkdtempSync(join(homedir(), ".lxp-i18n-"));
async function load(source, name, resolveDir) {
  const outfile = join(temp, `${name}.mjs`);
  await build({ stdin: { contents: source, resolveDir, loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile, logLevel: "error", alias: { "@": join(web, "src") } });
  return import(pathToFileURL(outfile));
}
const rows = new Map(), known = new Set();
const collect = (nodes, use) => {
  if (typeof nodes.es === "string") use(nodes);
  else if (nodes.es && typeof nodes.es === "object") for (const key of Object.keys(nodes.es)) collect(Object.fromEntries(LOCALES.map(code => [code, nodes[code]?.[key]])), use);
};
const complete = row => LOCALES.every(code => code === "zh" || typeof row[code] === "string" && row[code] && placeholders(row[code]) === placeholders(row.es));
try {
  const locale = join(web, "src/i18n");
  const files = walk(join(locale, "es")).filter(file => file.endsWith(".ts") && !file.endsWith(".test.ts")).map(file => relative(join(locale, "es"), file));
  const webLocales = LOCALES.filter(code => { try { return statSync(join(locale, code)).isDirectory(); } catch { return false; } });
  const present = (code, file) => { try { return statSync(join(locale, code, file)).isFile(); } catch { return false; } };
  const source = webLocales.map(code => files.map((file, i) => present(code, file) ? `import * as ${code}${i} from ${JSON.stringify(join(locale, code, file))};` : "").join("\n")
    + `\nexport const ${code} = { ${files.map((file, i) => present(code, file) ? `f${i}: ${code}${i}` : "").filter(Boolean).join(", ")} };`).join("\n");
  const texts = await load(source, "web", web);
  collect({ ...texts }, row => { if (complete(row) && !rows.has(row.es)) rows.set(row.es, Object.fromEntries(LOCALES.map(code => [code, row[code]]))); });
  const app = await load(`export { ALL_MESSAGES } from "./src/i18n/messages"; export { parityTexts } from "./src/i18n/native/parity"; export { default as text } from "./src/i18n/native/text.json";`, "app", root);
  collect(app.ALL_MESSAGES, row => { if (complete(row) && row.zh) for (const code of LOCALES) known.add(row[code]); });
  for (const table of [app.text, app.parityTexts]) for (const [key, row] of Object.entries(table)) if (row.zh) { known.add(key); for (const value of Object.values(row)) known.add(value); }
} finally { rmSync(temp, { recursive: true, force: true }); }

const quoted = String.raw`("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')`;
const literal = new RegExp(String.raw`(?:\bnativeText|\btx?)\(\s*(?:[^()"',;]*\?\s*)?${quoted}(?:\s*:\s*${quoted})?|\btext:\s*${quoted}`, "g");
const wanted = new Set();
for (const file of targets.flatMap(target => walk(join(process.cwd(), target))).filter(file => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(literal)) for (const raw of match.slice(1)) {
    if (!raw) continue;
    const text = raw.startsWith("'") ? raw.slice(1, -1).replace(/\\'/g, "'").replace(/\\n/g, "\n") : JSON.parse(raw);
    if (/\p{L}{2}/u.test(text) && !/^#|^\w+(\.\w+)+$/.test(text)) wanted.add(text);
  }
}
const missing = [], chinese = [];
for (const text of wanted) {
  if (known.has(text)) continue;
  if (!output[text] && rows.has(text)) { const { zh, ...row } = rows.get(text); output[text] = row; }
  if (output[text]) chinese.push(text); else missing.push(text);
}
save();
console.log(`${area}: ${chinese.length} need Chinese, ${missing.length} need every language`);
for (const text of chinese) console.log(`  zh  ${JSON.stringify(text)}  (${output[text].en})`);
for (const text of missing) console.log(`  all ${JSON.stringify(text)}`);
