import {pageAssets} from "./entry-assets.js"
import {finish} from "./finish.js"
import {glyphs} from "./icons19.js"
import {checkGuides,appendGuide} from "./tool-guides.js"
import {lab,labPage,labLabels} from "./lab-pages.js";
import {additions,renderNine} from './nine-pages.js'
import {offline,extraLabels} from './offline.js'
import {studio,renderStudio,checker,examGuides} from './studio-pages.js'
import {install} from './install.js'
import {expand} from "./international.js"
import { publish, hub } from "./search-pages.js";
import {
  lesson,
  lessons,
  guides,
  libraryPage,
  story,
  policies,
  guideLinks,
} from "./editorial.js";
const token = process.env.SEARCH_CONSOLE_TOKEN;
if (token && !/^[a-zA-Z0-9_-]{6,200}$/.test(token))
  throw Error("Invalid Search Console token");
const preview =
  process.env.CF_PAGES_BRANCH &&
  process.env.CF_PAGES_BRANCH !== (process.env.PRODUCTION_BRANCH || "main");
import * as icons from "lucide";
import { build } from "esbuild";
import {
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { logo, art } from "./art.js";
import { catalog, groups } from "./catalog.js";
const base = process.env.SITE_URL || process.env.CF_PAGES_URL;
const origin = base ? new URL(base).origin : "";
if (origin && !origin.startsWith("https://"))
  throw Error("Set an HTTPS site URL");
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
const write = (name, body) => writeFileSync("dist/" + name, body);
const bundle = await build({
  metafile: true,
  entryPoints: [
    "avif-worker.js","lab.js","lab.css","nine.js","typing.js","typing.css","heic-worker.js","studio.js","features.js","extras.css",
    "intent.js",
    "intent.css",
    "app.js",
    "tool.js",
    "worker.js",
    "style.css",
    "workspace.css",
  ],
  external: ["*.woff2"],
  bundle: true,
  minify: true,
  format: "esm",
  splitting: true,
  outdir: "dist",
  target: "es2022",
  legalComments: "eof",
});
for (const font of ["manrope"])
  copyFileSync(
    "node_modules/@fontsource-variable/" +
      font +
      "/files/" +
      font +
      "-latin-wght-normal.woff2",
    "dist/" + font + ".woff2",
  );
const preload = bundle.metafile.outputs["dist/tool.js"].imports
  .map(({ path }) => `<link rel="modulepreload" href="/${path.slice(5)}">`)
  .join("");
const icon = (name, size = 19) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[
    name
  ]
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ")}/>`,
    )
    .join("")}</svg>`;
write("mark.svg", logo);install(write,logo);
write("stack.svg", art(icon));
const brand = `<a class="brand" href="/"><img width="34" height="34" src="/mark.svg" alt="">Kitlumo</a>`;
const save = (t) =>
  `<button class="save" data-save="${t.id}" aria-label="Save ${t.title}" aria-pressed="false">${icon("Bookmark")}</button>`;
const badge = (t) =>
  `<span class="badge ${t.group}">${icon(glyphs[t.id]||t.icon, 25)}</span>`;
const card = (t) =>
  `<article data-id="${t.id}" data-group="${t.group}"><a href="/${t.id}/">${badge(t)}<h3>${t.title}</h3><p>${t.desc}</p></a>${save(t)}</article>`;
const home = `<section class="hero"><div><h1>Small tools.<br><span>Big time savers.</span></h1><p>Edit PDFs, shrink photos and format text.<br>Your tools run on your device. Your files stay yours.</p><label class="search">${icon("Search", 22)}<input type="search" placeholder="Find a tool or task…" aria-label="Search tools" id="search"><kbd>/</kbd></label><div class="quick">Quick access<a href="/merge-pdf/">Merge PDF</a><a href="/compress-image/">Compress image</a><a href="/qr-code/">QR code</a></div></div><img src="/stack.svg" alt="" width="520" height="350"></section>
<section id="tools"><div class="row"><h2 id="heading">Explore tools</h2><span id="count" aria-live="polite">${100+lab.length} tools</span><select id="order" aria-label="Sort tools"><option>Featured</option><option>A–Z</option></select></div>
<div class="filters">${Object.entries({All:groups.All,PDF:groups.PDF,Exams:"GraduationCap",...groups})
  .map(
    ([g, i]) =>
      `<button data-filter="${g}" aria-pressed="${g === "All"}">${icon(i, 16)}${g === "All" ? "All tools" : g}</button>`,
  )
  .join("")}</div><div class="grid">${[...catalog.slice(0,4),checker,...studio.slice(0,6),...catalog.slice(4),...studio.slice(6,-1),...additions,...lab].map(card).join("")}</div>
<div id="empty" hidden><h3>No matching tools</h3><p>Clear filters or use the bookmark on a tool to save it here.</p><a href="/">Show all tools</a></div></section>`;
const pages = [];
function page(slug, title, desc, content, tool) {
  const path = slug ? "/" + slug + "/" : "/";
  if (slug !== "404") pages.push(path);
  const meta =
    origin && slug !== "404"
      ? `<link rel="canonical" href="${origin + path}"><meta property="og:url" content="${origin + path}">`
      : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Kitlumo</title><meta name="description" content="${desc}"><meta property="og:title" content="${title} | Kitlumo"><meta property="og:description" content="${desc}">${meta}${slug === "" && token ? '<meta name="google-site-verification" content="' + token + '">' : ""}${preview || slug === "404" ? '<meta name="robots" content="noindex">' : ""}<link rel="icon" href="/mark.svg"><link rel="preload" href="/manrope.woff2" as="font" crossorigin><link rel="stylesheet" href="/style.css">${tool ? preload + '<link rel="stylesheet" href="/workspace.css"><script type="module" src="/tool.js"></script>' : ""}<script src="/app.js" type="module"></script>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": tool || lab.some(s=>s.id===slug) || additions.some(s=>s.id===slug) || studio.some(s=>s.id===slug) ? "WebApplication" : slug === "contact" ? "ContactPage" : slug === "about" ? "AboutPage" : guides.some((g) => g[0] === slug) ? "Article" : "WebPage", ...(origin && slug !== "404" ? { url: origin + path } : {}), inLanguage: "en", name: title, description: desc, ...(tool ? { applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" } } : {}) })}</script></head>
<body data-page="${slug}"><a class="skip" href="#main">Skip to content</a><header><nav class="wrap">${brand}<a href="/#tools" id="all">All tools</a><a href="/#saved" id="savedLink">${icon("Bookmark", 17)}Saved</a><a href="/guides/" class="navguide">Guides</a><a href="/about/" class="about">About</a><button id="theme" aria-label="Toggle dark theme">${icon("Moon")}${icon("Sun")}</button></nav></header>
<main class="wrap" id="main"><noscript>Enable JavaScript to run tools on this device.</noscript>${content}</main>
<footer><div class="wrap">${brand}<a href="/guides/">Guides</a><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/contact/">Contact</a></div></footer></body></html>`;
  if (slug === "404") return write("404.html", html);
  if (slug) mkdirSync("dist/" + slug);
  write((slug ? slug + "/" : "") + "index.html", html);
}
page(
  "",
  "Free online PDF, image, text and developer tools",
  "Merge PDFs, resize images, format JSON and calculate percentages locally with free browser tools.",
  home +
    hub + examGuides +
    `<section class="more"><h2>Practical guides</h2><div class="shelf">${guideLinks()}</div></section>`,
);
const back = `<a class="back" href="/#tools">${icon("ArrowLeft", 16)} All tools</a>`;
function field([name, type, max, value, int], i) {
  if (["pdf", "multiple", "image"].includes(type)) {
    const pics = type === "image";
    return `<label class="zone" id="zone"><input id="f0" aria-label="Choose ${name}" type="file" accept="${pics ? "image/jpeg,image/png,image/webp" : "application/pdf"}" ${type === "multiple" ? "multiple" : ""}>
    <span class="upload">${icon(pics ? "ImagePlus" : "FilePlus2", 32)}</span>
    <b>${pics ? "Drop an image here" : type === "multiple" ? "Drop PDFs here" : "Drop a PDF here"}</b>
    <span class="pick">${icon("Plus", 17)} <span id="choose">Choose ${pics ? "image" : type === "multiple" ? "PDFs" : "PDF"}</span></span>
    <small id="limits"></small></label>
    <div id="notice" role="status" hidden></div><div id="files"></div>`;
  }

  let attr = 'required id="f' + i + '"';
  return `<label>${name}${
    type === "area"
      ? `<textarea ${attr} rows="7" maxlength="100000" spellcheck="false" placeholder="Type or paste here…"></textarea>`
      : type.includes(",")
        ? `<select ${attr}>${type
            .split(",")
            .map((v) => "<option>" + v + "</option>")
            .join("")}</select>`
        : type === "date"
          ? `<input ${attr} type="date" min="0001-01-01" max="9999-12-31">`
          : type === "text"
            ? `<input ${attr} maxlength="6000" value="${max}">`
            : `<input ${attr} type="text" inputmode="${int ? "numeric" : "decimal"}" value="${value}" maxlength="32">`
  }</label>`;
}
for (let t of catalog) {
  const similar = catalog.filter((o) => o !== t && o.group === t.group);
  page(
    t.id,
    t.title,
    t.desc + " " + lessons[t.id].title + ". See examples and FAQs.",
    `${back}<div class="row title">${badge(t)}<h1>${t.title}</h1>${save(t)}</div><p>${t.desc}</p>
<div class="work"><section class="panel studio"><form autocomplete="off" data-tool='${JSON.stringify({ group: t.group, id: t.id, fields: t.fields })}'>${t.fields.map(field).join("")}${t.id === "compress-image" ? '<label>Size target<select id="target"><option value="">Use quality above</option><option value="50">Up to 50 KB</option><option value="100">Up to 100 KB</option><option value="200">Up to 200 KB</option><option value="500">Up to 500 KB</option><option value="1000">Up to 1 MB</option><option value="custom">Custom size</option></select></label><label id="customWrap" hidden>Custom target in KB<input id="customKB" type="number" min="10" max="5000" value="75" required disabled></label>' : ""}<div class="row"><button class="primary" type="submit">${t.action} ${icon("ArrowRight")}</button><button id="cancel" type="button" hidden>Cancel</button><button type="reset">Reset</button></div></form>
<div id="result" aria-live="polite" hidden><progress hidden aria-label="Processing"></progress><pre></pre><img alt="Generated output" hidden><button id="copy" hidden>Copy result</button><a id="download" class="primary" hidden>Download</a></div></section>
<aside><div class="private">${icon("ShieldCheck", 22)}<div><strong>On-device processing</strong><p>No file uploads or account required.</p></div></div><h2>Quick tip</h2><p>${t.tip}</p>${t.group === "Calculators" ? "<p>Amounts are rounded to two places. Other decimal results may be rounded to 16 significant digits.</p>" : ""}<a class="jump" href="#guide">Read the guide ↓</a></aside></div>
${lesson(t)}${t.group === "PDF" ? hub : ""}
<!-- Optional post-guide advertising position. Disabled. Keep controls separate. -->
<h2 id="related">Related tools</h2><div class="grid">${similar.slice(0, 4).map(card).join("")}</div>`,
    t,
  );
}
page(
  "guides",
  "Practical guides",
  "Step-by-step examples for document packets, photo uploads, comparing discounts and printing QR links.",
  back + libraryPage + examGuides,
);
for (const g of guides) page(g[0], g[1], g[2], back + story(g));
for (const [slug, title, desc, detail] of policies)
  page(
    slug,
    title,
    desc,
    back +
      '<section class="reading"><h1>' +
      title +
      "</h1>" +
      detail +
      "</section>",
  );
for(const tool of lab)labPage(tool,page,back,save,badge);
copyFileSync("node_modules/@jsquash/avif/codec/enc/avif_enc.wasm","dist/avif_enc.wasm")
for(const ext of ["wasm","js"])copyFileSync("node_modules/@neslinesli93/qpdf-wasm/dist/qpdf."+ext,"dist/qpdf."+ext)
copyFileSync("structure-worker.js","dist/structure-worker.js")
renderNine({page,back,badge,save,all:[...catalog,...studio,...additions]});
renderStudio({page,save,badge,back,icon});
publish({ origin, preview, write, pages, brand, icon });
expand({origin,write,pages,icon})
checkGuides(pages)
const assetLinks = pageAssets(bundle.metafile.outputs)
for(const path of [...pages,"/404.html"]){
 const file=path==="/404.html"?"404.html":path.slice(1)+"index.html"
 const html=finish(appendGuide(path,readFileSync("dist/"+file,"utf8")),icon)
 write(file,assetLinks(html.replace("<footer",'<aside data-ad-slot="after-content" hidden></aside><footer').replace("</head>",(html.includes('/typing.js"')?'<link rel="stylesheet" href="/typing.css">':"")+labLabels(html)+extraLabels(html.match(/<html lang="(.*?)"/)[1],html.includes("nineForm"))+'<link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/extras.css"><script type="module" src="/features.js"></script></head>')))
}
write("sw.js",readFileSync("sw.js","utf8").replace("BUILD_ID",process.env.GITHUB_SHA||Date.now().toString()))
write(
  "robots.txt",
  "User-agent: *\nAllow: /\n" +
    (origin ? "Sitemap: " + origin + "/sitemap.xml\n" : ""),
);
if (origin)
  write(
    "sitemap.xml",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      pages
        .map((path) => "<url><loc>" + origin + path + "</loc></url>")
        .join("") +
      "</urlset>",
  );
write(
  "_headers",
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'; worker-src 'self'; script-src 'self' 'wasm-unsafe-eval'; font-src 'self' blob: data:
`,
);
console.log(
  pages.length,
  "pages built",
  origin || "without host-specific URLs",
);

const notices = [
  "@neslinesli93/qpdf-wasm","@jsquash/avif","exceljs","pptxgenjs","@pdf-lib/fontkit","@fontsource/noto-sans","jsqr","jsbarcode","heic-decode","libheif-js","@js-temporal/polyfill","jsbi","fflate","@tensorflow/tfjs","@upscalerjs/default-model","pdfjs-dist",
  "docx",
  "tesseract.js",
  "tesseract.js-core",
  "@fontsource-variable/inter",
  "@fontsource-variable/manrope",
  "lucide",
  "pdf-lib",
  "@pdf-lib/standard-fonts",
  "@pdf-lib/upng",
  "decimal.js",
  "qrcode",
  "dijkstrajs",
  "pako",
  "tslib",
].map((n) => {
  const dir = "node_modules/" + n + "/";
  return (
    n +
    "\n" +
    readdirSync(dir)
      .filter((f) => /^(licen[sc]e|copyright)/i.test(f))
      .map((f) => readFileSync(dir + f, "utf8"))
      .join("\n")
  );
});
notices.push(
  "Tesseract language data from tessdata_best and tessdata_fast via @tesseract.js-data. See https://github.com/tesseract-ocr/tessdata_best and https://github.com/tesseract-ocr/tessdata_fast (Apache 2.0).",
);
notices.push("TensorFlow.js · Apache License 2.0\n"+readFileSync("apache-license.txt","utf8"));
notices.push(readFileSync("node_modules/libheif-js/libheif-wasm/LICENSE","utf8"))
notices.push("heic-decode · Kiril Vatev · ISC · https://github.com/catdad-experiments/heic-decode")
notices.push("libheif-js 1.23.7, unmodified WASM bundle (LGPL-3.0). Source and rebuild instructions: https://github.com/catdad-experiments/libheif-js and https://github.com/strukturag/libheif/releases/tag/v1.23.7");
write("licenses.txt", notices.join("\n\n"));
for (const path of pages) {
  const source = readFileSync("dist" + path + "index.html", "utf8");
  for (const [, link] of source.matchAll(/href="(\/[^"#]*\/)(?:#[^"]*)?"/g))
    if (!pages.includes(link)) throw Error("Broken link " + link);
}
import { auditContent } from "./content-test.js";
auditContent(pages, origin);offline(write,pages);
