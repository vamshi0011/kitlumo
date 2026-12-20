import { readdirSync, readFileSync } from "node:fs";
export function offline(write, pages) {
  const groups = {};
  for (const path of pages) {
    const lang = path.match(/^\/([a-z]{2})\//)?.[1] || "en";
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
export function extraLabels(lang, full) {
  const common = [
    "Start with a file",
    "Home",
    "Saved",
    "Tools",
    "Next step",
    "Time remaining",
    "Seconds",
    "Local usage summary",
    "Clear usage data",
    "Successful downloads",
    "Continue with this result",
    "Keep a copy. Compressing a PDF turns text into images.",
    "Compress PDF",
    "Compress images",
    "Create PDF",
    "Maximum KB",
    "Processing",
    "Download",
    "Choose an unlocked PDF with fewer pages.",
    "Select a smaller image or increase the size limit.",
    "Clear",
    "Check file type and size, then try again.",
  ];
  const extra =
    lang === "en"
      ? {}
      : JSON.parse(readFileSync("translations/" + lang + "-nine.json"));
  if(lang!=="en")Object.assign(extra,JSON.parse(readFileSync("translations/"+lang+"-global.json")))
  common.push(...readFileSync("global-labels.txt","utf8").trim().split("\n"))
  if (full)
    for (const line of readFileSync("nine.txt", "utf8").trim().split("\n"))
      common.push(line.split("|")[3]);
  const key = lang + full;
  if (lang === "en") return "";
  if (!ui[key]) {
    const d = JSON.parse(readFileSync("translations/" + lang + "-studio.json"));
    ui[key] =
      '<script type="application/json" id="extras">' +
      JSON.stringify(
        Object.fromEntries(
          [
            ...keys,
            ...(full
              ? [
                  ...common,
                  ...readFileSync("nine-labels.txt", "utf8").trim().split("\n"),
                ]
              : common),
          ].map((k) => [k, extra[k] || d[k]]),
        ),
      ).replaceAll("<", "\\u003c") +
      "</script>";
  }
  return ui[key];
}
