import { finder } from "./finder.js";
import { t } from "./messages.js";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
function read(k, def) {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? def;
  } catch {
    return def;
  }
}
function store(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}
let dark = read("theme", false),
  saved = new Set(read("saved", []));
function paint() {
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").setAttribute("aria-pressed", dark);
  all("[data-save]").forEach((el) =>
    el.setAttribute("aria-pressed", saved.has(el.dataset.save)),
  );
}
paint();
$("#theme").onclick = () => {
  dark = !dark;
  store("theme", dark);
  paint();
};
all("[data-save]").forEach(
  (el) =>
    (el.onclick = () => {
      let id = el.dataset.save;
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      store("saved", [...saved]);
      paint();
      filter();
    }),
);
const aliases = {
  "edit-pdf": "redact hide sensitive password protect encryption checkbox form field draw signature annotate",
  "upload-ready": "extract compress target size job portal application requirements",
  "pdf-page-manager": "organize crop split rotate quality check duplicate blank",
  "office-export": "pdf to csv odt epub rtf svg xlsx pptx spreadsheet presentation",
  "compress-image":
    "shrink compress photo jpg jpeg png 50kb 100kb 200kb reduce file size",
  "resize-image": "change dimensions scale jpg png webp convert photo",
  "typing-test": "wpm speed practice typing keyboard words per minute",
  "cgpa-percentage":
    "university conversion marks jntuh jntuk vtu vit cbse delhi anna nit warangal rourkela gpa calculator",
  "scanned-pdf-to-word-free": "ocr",
  "resize-pdf-under-200kb": "compress shrink reduce 200kb",
  "compress-pdf": "reduce file size shrink optimizer compress pdf",
  "pdf-to-jpg": "jpeg picture convert image",
  "jpg-to-pdf": "jpeg photos picture image",
  "merge-pdf": "join combine documents",
  "extract-pdf": "split separate pdf",
  "loan-emi": "mortgage payment",
  "word-counter": "character count",
  "change-case": "uppercase lowercase",
  "url-converter": "decode link",
  "qr-code": "barcode qr generator",
};
let group = "All";
const search = $("#search"),
  cards = all(".grid article");
const refresh =
  search &&
  finder(search, cards, aliases, t, () => ({
    group,
    only: location.hash === "#saved",
    saved,
    az: $("#order").selectedIndex === 1,
  }));
function filter() {
  if (!search) return;
  const only = location.hash === "#saved";
  $("#heading").textContent = t(only ? "Saved tools" : "Explore tools");
  $("#savedLink").classList.toggle("active", only);
  $("#all").classList.toggle("active", !only);
  refresh();
  all("[data-filter]").forEach((el) =>
    el.setAttribute("aria-pressed", el.dataset.filter === group),
  );
}
if (search) {
  search.oninput = filter;
  $("#order").onchange = filter;
  const update = () => {
    group = "All";
    search.value = "";
    filter();
    $("#tools").scrollIntoView();
  };
  for (let a of [$("#savedLink"), $("#all")])
    a.onclick = (e) => {
      e.preventDefault();
      history.pushState(null, "", a.hash);
      update();
    };
  window.onhashchange = update;
  all("[data-filter]").forEach(
    (el) =>
      (el.onclick = () => {
        group = el.dataset.filter;
        filter();
      }),
  );
  window.onkeydown = (e) => {
    if (
      e.key === "/" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.closest("input,textarea,select,[contenteditable]")
    ) {
      e.preventDefault();
      search.focus();
    }
  };
  filter();
  if (location.hash === "#saved") $("#tools").scrollIntoView();
  window.onpageshow = () => {
    saved = new Set(read("saved", []));
    paint();
    filter();
  };
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".language"))
    document.querySelector(".language")?.removeAttribute("open");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape")
    document.querySelector(".language")?.removeAttribute("open");
});
