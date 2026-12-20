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
  "compress-image":
    "shrink compress photo jpg jpeg png 50kb 100kb 200kb reduce file size",
  "resize-image": "change dimensions scale jpg png webp convert photo",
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
  cards = all("article");
function filter() {
  if (!search) return;
  const only = location.hash === "#saved";
  $("#heading").textContent = t(only ? "Saved tools" : "Explore tools");
  $("#savedLink").classList.toggle("active", only);
  $("#all").classList.toggle("active", !only);
  let count = 0;
  const sorted = $("#order").selectedIndex
    ? [...cards].sort((a, b) => a.textContent.localeCompare(b.textContent))
    : cards;
  if (sorted.some((el, i) => $(".grid").children[i] !== el))
    $(".grid").replaceChildren(...sorted);
  sorted.forEach((el) => {
    let match =
      (group === "All" || el.dataset.group === group) &&
      (!only || saved.has(el.dataset.id)) &&
      search.value
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((x) =>
          (
            el.textContent +
            " " +
            el.dataset.group +
            " " +
            el.dataset.id +
            " " +
            (aliases[el.dataset.id] || "")
          )
            .toLowerCase()
            .includes(x),
        );
    el.hidden = !match;
    if (match) count++;
  });
  const terms = search.value
    .toLowerCase()
    .trim()
    .replace(/(\d+)\s+kb/g, "$1kb")
    .split(/\s+/);
  const hub = $("#pdf-tools");
  let matches = 0;
  for (const a of all("#pdf-tools a")) {
    const label = (
      a.textContent +
      " " +
      a.pathname +
      (a.pathname.includes("scanned") ? " OCR" : "") +
      (a.pathname.includes("resize") ? " compress shrink" : "")
    ).toLowerCase();
    a.hidden = !terms.every((term) => label.includes(term));
    if (!a.hidden) matches++;
  }
  hub.hidden = only || !["All", "PDF"].includes(group) || !matches;
  if (!hub.hidden && (group === "PDF" || search.value.trim())) count += matches;
  $("#count").textContent = count + " " + t(count === 1 ? "tool" : "tools");
  $("#empty").hidden = count > 0;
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
    if (e.key === "/" && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
  };
  search.onkeydown = (e) => {
    if (e.key === "Enter")
      (
        $("article:not([hidden]) a") ||
        $("#pdf-tools:not([hidden]) a:not([hidden])")
      )?.click();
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
