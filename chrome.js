// Only observe download controls. No document data is stored or sent.
export function polish({ home, historyOn, count, t, el }) {
  const $ = (s) => document.querySelector(s);
  const landmark = $(".klLanguage");
  if (!landmark) return () => {};
  const langMenu = $(".language"),
    langs = $(".langs");
  if (!langMenu && !langs) landmark.hidden = true;
  landmark.onclick = () => {
    const node = langMenu || langs;
    if (langMenu) langMenu.open = true;
    node.scrollIntoView({ block: "start" });
    node.querySelector("summary,a")?.focus({ preventScroll: true });
  };
  landmark.addEventListener("click", (e) => e.stopPropagation());
  const up = $(".klBottom button");
  up.onclick = (e) => {
    e.preventDefault();
    window.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    const logo = $("header .brand");
    logo?.focus({ preventScroll: true });
  };
  const nav = $(".nNav");
  function active() {
    for (const a of nav.querySelectorAll("a")) {
      if (location.pathname === a.pathname && location.hash === a.hash)
        a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  }
  active();
  window.addEventListener("hashchange", active);
  nav.addEventListener("click", () => queueMicrotask(active));
  document
    .querySelectorAll("#all,#savedLink")
    .forEach((a) => a.addEventListener("click", () => queueMicrotask(active)));
  const link = nav.children[1].cloneNode(true);
  const search = $("#search");
  link.href = new URL("#search", home);
  link.lastChild.textContent = search?.getAttribute("aria-label") ||
    $(".klFoot").dataset.searchLabel || t("Tools");
  link
    .querySelector("path")
    .setAttribute("d", "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6");
  nav.children[0].after(link);
  if (search) {
    link.onclick = (e) => {
      e.preventDefault();
      search.focus({ preventScroll: true });
      search.scrollIntoView({ block: "start" });
    };
    if (location.hash === "#search") link.click();
  }
  // Localized labels can wrap. Keep the bottom row of controls reachable.
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      document.body.style.setProperty("--nav-space", (nav.offsetHeight + 22) + "px");
    }).observe(nav);
  }
  const counter = $("#klClicks");
  function sync() {
    counter.hidden = !historyOn();
    counter.querySelector("b").textContent = count();
  }
  sync();
  for (const event of ["pageshow", "storage"])
    window.addEventListener(event, sync);
  const prepared = $("#klPrepared"),
    seen = new Set();
  function output(a) {
    if (
      !a.matches("a[download][href]") ||
      a.hidden ||
      !a.href.startsWith("blob:") ||
      seen.has(a.href)
    )
      return;
    seen.add(a.href);
    prepared.hidden = false;
    prepared.querySelector("b").textContent = seen.size;
  }
  if (!search && $("#download,#results")) {
    const tree = $("#results") || $("#download").parentElement;
    const box = el("aside", "", "klNext");
    box.hidden = true;
    const title = $("#related");
    box.append(
      el(
        "strong",
        title?.textContent || $(".klFoot>div:nth-child(3) strong").textContent,
      ),
    );
    const choices = title
      ? document.querySelectorAll("#related + .grid article a")
      : document.querySelectorAll(".klFoot>div:nth-child(2) a");
    for (const a of choices) {
      if (a.pathname === location.pathname || box.children.length >= 4)
        continue;
      const next = el("a", a.querySelector("h3")?.textContent || a.textContent);
      next.href = a.href;
      box.append(next);
    }
    ($("#workbench") || tree).after(box);
    const refresh = () => {
      box.hidden =
        box.children.length < 2 ||
        !tree.querySelector('a[download][href^="blob:"]:not([hidden])');
    };
    const scan = (n) => {
      if (n.nodeType !== 1) return;
      output(n);
      n.querySelectorAll("a[download][href]").forEach(output);
    };
    scan(tree);
    refresh();
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "attributes") output(m.target);
        else for (const node of m.addedNodes) scan(node);
      }
      refresh();
    }).observe(tree, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["href", "download", "hidden"],
    });
  }
  return sync;
}
