#!/usr/bin/env node
/* ==========================================================================
   Build index.html and Keyguard.html (identical, standalone) from index.src.html

     node tools/build-standalone.mjs

   Re-run this after changing index.src.html, css/styles.css or anything in js/
   (UPI ID, prices, WhatsApp number, sign-in…). Both output files are written
   from the same build, so they are always byte-for-byte the same.
   Needs Node 18+; no packages to install.

   What it does, starting from index.src.html:
   - css/styles.css and js/config.js, js/auth.js, js/main.js are inlined, so
     the page doesn't need the css/ or js/ folders (and a browser can never mix
     a cached old stylesheet or script with new HTML after a deploy);
   - the QR library is inlined from tools/vendor (the same file the source page
     loads from cdnjs), so "Buy Now" QR codes work offline too;
   - images in the page markup (logo, favicons, hero badge) are embedded;
   - product photos still load from images/ (5+ MB, too big to embed). If the
     file is used without that folder, cards fall back to their no-photo
     layout instead of showing broken images.
   Google Fonts stays a link: offline, the page uses the system font.
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "index.src.html";
const OUTPUTS = ["index.html", "Keyguard.html"];
const QR_CDN_TAG = '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>';
const QR_VENDOR = "tools/vendor/qrcode-generator-1.4.4.min.js";
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

const read = (rel) => fs.readFileSync(path.join(ROOT, rel));
const readText = (rel) => read(rel).toString("utf8");
const fail = (msg) => { console.error(`build-standalone: ${msg}`); process.exit(1); };

if (!fs.existsSync(path.join(ROOT, SOURCE))) fail(`${SOURCE} not found — it's the page to edit; index.html is generated from it`);
let html = readText(SOURCE);

// Replace exactly one occurrence. A function replacement keeps "$&", "${…}" etc. in CSS/JS literal.
function replaceOnce(label, from, to) {
  const i = html.indexOf(from);
  if (i === -1) fail(`couldn't find ${label} in ${SOURCE}: ${from}`);
  if (html.indexOf(from, i + from.length) !== -1) fail(`${label} appears more than once in ${SOURCE}`);
  html = html.slice(0, i) + to + html.slice(i + from.length);
}
function inlineScript(label, code) {
  if (/<\/script/i.test(code)) fail(`${label} contains "</script", which would end the inline script early`);
  return `<script>/* ${label} */\n${code.trim()}\n</script>`;
}

// 0. Drop the source page's own "edit this file" note
html = html.replace(/<!-- SOURCE PAGE \(edit this one\)[\s\S]*?-->\r?\n/, "");

// 1. Images in the page markup -> data URIs (done first, so only markup is touched)
const embedded = new Map();
html = html.replace(/(src|href)="(images\/[^"]+)"/g, (whole, attr, ref) => {
  const rel = decodeURIComponent(ref);
  const type = MIME[path.extname(rel).toLowerCase()];
  if (!type) fail(`don't know the type of ${rel}`);
  if (!embedded.has(rel)) embedded.set(rel, `data:${type};base64,${read(rel).toString("base64")}`);
  return `${attr}="${embedded.get(rel)}"`;
});

// 2. Stylesheet
const css = readText("css/styles.css");
if (/<\/style/i.test(css)) fail('css/styles.css contains "</style"');
replaceOnce("the stylesheet", '<link rel="stylesheet" href="css/styles.css" />', `<style>/* css/styles.css */\n${css.trim()}\n</style>`);

// 3. Scripts: QR library from tools/vendor, then the site's own scripts in their original order
replaceOnce("the QR library", QR_CDN_TAG, inlineScript(QR_VENDOR, readText(QR_VENDOR)));
const localScripts = [...html.matchAll(/<script src="(js\/[\w.-]+\.js)"><\/script>/g)].map((m) => m[1]);
for (const ref of ["js/config.js", "js/auth.js", "js/main.js"]) {
  if (!localScripts.includes(ref)) fail(`${SOURCE} no longer loads ${ref}; update this script`);
}
for (const ref of localScripts) replaceOnce(ref, `<script src="${ref}"></script>`, inlineScript(ref, readText(ref)));

// 4. Standalone-only: a product photo that can't load (no images/ folder) shows the no-photo layout
replaceOnce("the inlined config script", "<script>/* js/config.js */", inlineScript("standalone: product photo fallback", `
document.addEventListener("error", function (e) {
  var img = e.target, media = img && img.closest && img.closest(".card-media");
  if (img.tagName === "IMG" && media) { img.hidden = true; media.classList.add("is-empty"); }
}, true);`) + "\n  <script>/* js/config.js */");

// 5. Header note right after the doctype
const doctype = (html.match(/^\s*<!doctype html>/i) || fail(`${SOURCE} doesn't start with <!doctype html>`))[0];
replaceOnce("the doctype", doctype, `${doctype}
<!-- GENERATED by tools/build-standalone.mjs from index.src.html — don't edit by hand.
     index.html and Keyguard.html are identical copies of this build. Styles, scripts, site details
     (js/config.js) and brand images are built in; product photos load from images/.
     To change the site: edit index.src.html, css/ or js/, then run  node tools/build-standalone.mjs -->`);

// 6. Sanity checks: nothing left that points at css/ or js/
const leftovers = html.match(/(?:src|href)="(?:css|js)\/[^"]*"/g);
if (leftovers) fail(`still references local files: ${leftovers.join(", ")}`);

for (const out of OUTPUTS) fs.writeFileSync(path.join(ROOT, out), html);
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`Wrote ${OUTPUTS.join(" and ")} (identical, ${kb(Buffer.byteLength(html))} each) from ${SOURCE}`);
console.log(`  inlined: css/styles.css, ${QR_VENDOR}, ${localScripts.join(", ")}`);
console.log(`  embedded images: ${[...embedded.keys()].join(", ")}`);
