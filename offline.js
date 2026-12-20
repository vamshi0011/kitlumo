import { readdirSync, readFileSync } from "node:fs";
export function offline(write, pages) {
  const groups = {};
  for (const path of pages) {
    const lang = path.match(/^\/(es|pt|de|hi|fr|te|ta|ar|id)\//)?.[1] || "en";
    (groups[lang] ??= []).push("." + path);
  }
  const assets = readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() &&
        !/\.html$|^LICENSE|^sw.js$|^_|^robots|^sitemap/.test(f.name),
    )
    .map(
      (f) =>
        f.parentPath.slice(4).replace(/^\//, "") +
        (f.parentPath === "dist" ? "" : "/") +
        f.name,
    );
  write("offline.json", JSON.stringify({ assets, pages: groups }));
}
const keys = [
  "Recently used",
  "Clear history",
  "Install app",
  "Save for offline use",
  "On iPhone, open Share and choose Add to Home Screen. On Android, use Install app in the browser menu.",
  "Available offline",
  "Offline storage unavailable",
  "Share file",
  "Share unavailable. Download the file and attach it in WhatsApp.",
  "Original",
  "Result",
];
const ui = {};
export function extraLabels(lang) {
  if (lang === "en") return "";
  if (!ui[lang]) {
    const d = JSON.parse(readFileSync("translations/" + lang + "-studio.json"));
    ui[lang] =
      '<script type="application/json" id="extras">' +
      JSON.stringify(Object.fromEntries(keys.map((k) => [k, d[k]]))).replaceAll(
        "<",
        "\\u003c",
      ) +
      "</script>";
  }
  return ui[lang];
}
