import { readFileSync as read } from "node:fs";
const version = Number(JSON.parse(read("package.json")).version.split(".")[0]);
export const lab = read("lab.txt", "utf8")
  .trim()
  .split("\n")
  .map((row) => {
    const [release, id, group, icon, title, desc, help] = row.split("|");
    return { release, id, group, icon, title, desc, help };
  })
  .filter((t) => t.release <= version);
const dict = {};
export function labDict(lang) {
  return lang === "en"
    ? {}
    : (dict[lang] ??= JSON.parse(read("translations/" + lang + "-lab.json")));
}
const common = [
  "Original", "Editable text", "Review", "Apply", "Ready", "Download", "Processing", "This output could not be verified.",
  "Allow image pages. Text selection, links, forms and signatures can be lost.",
  "This operation needs more memory. Try fewer pages.",
  "Page",
  "Pages",
  "Limit",
  "File size exceeds the limit.",
  "Choose an unlocked, readable PDF.",
  "Too many pages. Use a shorter range.",
  "Editable Word",
  "Same look Word",
  "Image based Word. Text is not editable.",
  "Text only. Pictures, headers and table layout are omitted.",
  "Page order",
  "Recognition confidence",
  "Review names and numbers.",
  "Cancel",
  "Try the page manager",
  "Check fine print, forms and links.",
  "Choose a smaller paper size or lower DPI.",
  "Lossless",
  "Keep all original pages",
  "No readable text on this page.",
  "Target KB",
  "Custom range",
  "Enter one page number or a range such as 2-4,7.",
  "Output",
  "Save settings",
  "Forget settings",
  "Load settings",
  "Saved",
];
export function labLabels(html) {
  const full = html.includes('id="workbench"');
  const lang = html.match(/<html lang="(.*?)"/)[1],
    all = labDict(lang);
  if (
    lang === "en" ||
    (!full &&
      !html.includes("data-op=") &&
      !html.includes("data-i=") &&
      !html.includes("data-tool="))
  )
    return "";
  return (
    '<script type="application/json" id="labText">' +
    JSON.stringify(
      full ? all : Object.fromEntries(common.map((k) => [k, all[k]])),
    ).replaceAll("<", "\\u003c") +
    "</script>"
  );
}
export function labPage(t, page, back, save, badge) {
  page(
    t.id,
    t.title,
    t.desc,
    back +
      `<section class="nine lab"><div class="nTitle">${badge(t)}<h1>${t.title}</h1>${save(t)}</div><p>${t.desc}</p><div class="nWork" id="workbench"><form autocomplete="off"></form><div id="diagnosis"></div><section id="results" aria-live="polite"></section></div><p>${t.help}</p><h2>Related tools</h2><div class="shelf">${lab
        .filter((x) => x !== t)
        .slice(0, 4)
        .map(
          (x) =>
            '<a class="guideLink" href="/' + x.id + '/">' + x.title + "</a>",
        )
        .join(
          "",
        )}</div></section><link rel="stylesheet" href="/lab.css"><script type="module" src="/lab.js"></script>`,
  );
}
