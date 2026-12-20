import { pdfTaskCap, limitLabel } from "./sizes.js";
import { readFileSync, copyFileSync, mkdirSync, cpSync } from "node:fs";
export const languages = readFileSync("locales.txt", "utf8")
  .trim()
  .slice(1)
  .split("\n@")
  .map((block) => {
    const [words, ...tasks] = block.split("\n").map((s) => s.split("|"));
    if (
      words.length !== 23 ||
      tasks.length !== 8 ||
      tasks.some((t) => t.length !== 4)
    )
      throw Error(words[0] + words.length);
    return { words, tasks, lang: words[0] };
  });
const slugs = [
  "compress-pdf-100kb-ssc-upsc",
  "resize-pdf-under-200kb",
  "merge-pdf-bank-exam",
  "pdf-marksheet-to-word",
  "pdf-to-word-keep-formatting",
  "pdf-to-docx-no-email",
  "scanned-pdf-to-word-free",
  "pdf-to-word-iphone-android",
];
export const codes = "eng spa por fra deu hin tel tam ara ind jpn kor ita tur vie tha pol nld ben chi_sim".split(" ");
const digits={"en": "Digits only", "es": "Solo dígitos", "pt": "Apenas dígitos", "fr": "Chiffres uniquement", "de": "Nur Ziffern", "hi": "केवल अंक", "te": "అంకెలు మాత్రమే", "ta": "இலக்கங்கள் மட்டும்", "ar": "أرقام فقط", "id": "Hanya angka", "ja": "数字のみ", "ko": "숫자만", "it": "Solo cifre", "tr": "Yalnızca rakamlar", "vi": "Chỉ chữ số", "th": "เฉพาะตัวเลข", "pl": "Tylko cyfry", "nl": "Alleen cijfers", "bn": "শুধু সংখ্যা", "zh": "仅数字"}
const path = (l, i) => "/" + l.lang + "/" + slugs[i] + "/";
const links = (l, skip) =>
  l.tasks
    .map(([t], i) =>
      i === skip ? "" : `<a class="guideLink" href="${path(l, i)}">${t}</a>`,
    )
    .join("");
export const hub = `<section class="more" id="pdf-tools"><h2>PDF tools by task</h2><div class="shelf">${links(languages[0])}</div></section>`;
export function publish({ origin, preview, write, pages, brand, icon }) {
  const copy = (file, name) =>
    copyFileSync("node_modules/" + file, "dist/" + name);
  copy("pdfjs-dist/build/pdf.min.mjs", "reader.js");
  copy("pdfjs-dist/build/pdf.worker.min.mjs", "reader-worker.js");
  for (const dir of ["standard_fonts", "cmaps", "wasm"])
    cpSync("node_modules/pdfjs-dist/" + dir, "dist/" + dir, {
      recursive: true,
    });
  copy("tesseract.js/dist/worker.min.js", "ocr-worker.js");
  copy("tesseract.js-core/tesseract-core-lstm.wasm.js", "ocr-core.js");
  for (const code of codes)
    copy(
      "@tesseract.js-data/" +
        code +
        "/4.0.0_best_int/" +
        code +
        ".traineddata.gz",
      code + ".traineddata.gz",
    );
  for (const l of languages) {
    const { lang, words: w } = l;
    const prefix = lang === "en" ? "" : "/" + lang;
    const terms = {
      en: ["Privacy", "Terms", "Contact"],
      es: ["Privacidad", "Condiciones", "Contacto"],
      pt: ["Privacidade", "Termos", "Contato"],
      fr: ["Confidentialité", "Conditions", "Contact"],
      de: ["Datenschutz", "Nutzungsbedingungen", "Kontakt"],
      te:["గోప్యత","నియమాలు","సంప్రదించండి"],ta:["தனியுரிமை","விதிகள்","தொடர்பு"],ar:["الخصوصية","الشروط","تواصل"],id:["Privasi","Ketentuan","Kontak"],
      hi: ["गोपनीयता", "शर्तें", "संपर्क"],
    }[lang] || ["Privacy","Terms","Contact"].map(k=>JSON.parse(readFileSync("translations/"+lang+".json"))[k]||k);
    const homeBrand = brand.replace('href="/"', 'href="' + prefix + '/"');

    l.tasks.forEach(([title, desc, help, review], i) => {
      const url = path(l, i);
      pages.push(url);
      mkdirSync("dist" + url, { recursive: true });
      const alt = origin
        ? languages
            .map(
              (v) =>
                `<link rel="alternate" hreflang="${v.lang}" href="${origin + path(v, i)}">`,
            )
            .join("") +
          `<link rel="alternate" hreflang="x-default" href="${origin + path(languages[0], i)}"><link rel="canonical" href="${origin + url}"><meta property="og:url" content="${origin + url}">`
        : "";
      const ext = i < 3 ? "PDF" : "DOCX";
      const max = [6, 6, 250, 20, 6, 20, 3, 5][i];
      const words = JSON.stringify(w).replaceAll("'", "&#39;");
      const langs = languages
        .map(
          (v) =>
            `<a href="${path(v, i)}" hreflang="${v.lang}" lang="${v.lang}" ${lang === v.lang ? 'aria-current="page"' : ""}>${v.words[1]}</a>`,
        )
        .join("");
      write(
        url.slice(1) + "index.html",
        `<!doctype html><html lang="${lang}"${lang==="ar"?' dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Kitlumo</title><meta name="description" content="${desc}">${alt}${preview ? '<meta name="robots" content="noindex">' : ""}<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/workspace.css"><link rel="stylesheet" href="/intent.css"><script type="module" src="/intent.js"></script>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: title, description: desc, inLanguage: lang, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, ...(origin ? { url: origin + url } : {}) })}</script></head>
<body><header><nav class="wrap">${homeBrand}<a href="${prefix}/#pdf-tools">${w[16]} ↗</a><button id="theme" aria-label="${({en:"Theme",fr:"Thème",es:"Tema",pt:"Tema",de:"Farbschema",hi:"थीम",te:"థీమ్",ta:"தோற்றம்",ar:"المظهر",id:"Tema"})[lang]||"Theme"}">${icon("Moon")}${icon("Sun")}</button></nav></header>
<main class="wrap"><div class="langs">${langs}</div><div class="format">PDF → ${ext} ${i === 6 ? " · OCR" : ""}${i === 0 ? " · 100 KB" : i === 1 ? " · 200 KB" : ""}</div>
<h1>${title}</h1><p class="lead">${desc}</p><div class="work">
<section class="panel studio"><form data-i="${i}" data-max="${max}" data-words='${words}'>
<label class="zone"><input id="pick" type="file" accept="application/pdf,.pdf" ${i === 2 ? "multiple" : ""} required><span class="upload">${icon("Files", 32)}</span><span class="pick">${w[2]}</span><small>${i === 2 ? "2–10 PDF · " : ""}${limitLabel(pdfTaskCap)} · ${w[19]} ≤ ${max}</small></label>
<div id="queue"></div>
${i >= 3 ? `<label>${w[20]}<select id="range"><option value="all">${w[21]}</option><option value="one" ${i === 7 ? "selected" : ""}>${w[22]}</option></select></label><label ${i === 7 ? "" : "hidden"} id="number">${w[20]}<input id="page" type="number" min="1" max="250" value="1"></label>` : ""}
${i === 6 ? `<label>${w[12]}<select id="language">${languages.slice(0,codes.length).map((v, j) => `<option value="${codes[j]}" ${v === l ? "selected" : ""}>${v.words[1]}</option>`).join("")}</select></label><label class="digitChoice"><input id="digits" type="checkbox"> ${digits[lang]} (0–9)</label>` : ""}
<div class="row"><button type="submit" class="primary">${w[3]} · ${ext} →</button><button id="stop" type="button" hidden>${w[5]}</button></div>
</form><div role="status" id="status"></div><a class="primary" id="download" hidden></a></section>
<aside><div class="private">${icon("ShieldCheck", 22)}${w[11]}</div><p>${help}</p><h2>${w[13]}</h2><p>${review}</p></aside></div>
<h2>${w[10]}</h2><div class="shelf">${links(l, i)}</div></main><footer><div class="wrap">${homeBrand}<a href="${prefix}/privacy/">${terms[0]}</a><a href="${prefix}/terms/">${terms[1]}</a><a href="${prefix}/contact/">${terms[2]}</a></div></footer></body></html>`,
      );
    });
  }
}
