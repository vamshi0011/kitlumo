const norm = (value) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/(\d+)\s+kb\b/g, "$1kb");
const add = (parent, tag, cls, text) => {
  const n = document.createElement(tag);
  n.className = cls;
  if (text) n.textContent = text;
  parent.append(n);
  return n;
};
export function finder(input, cards, aliases, t, state) {
  const entries = [...cards, ...document.querySelectorAll("#pdf-tools a")].map(
    (el) => {
      const task = el.tagName === "A",
        a = task ? el : el.querySelector("a"),
        title = task ? a.textContent : el.querySelector("h3").textContent;
      const id = task
        ? a.pathname.split("/").filter(Boolean).at(-1)
        : el.dataset.id;
      const name = norm(title),
        key = norm(id),
        group = task ? "PDF" : el.dataset.group;
      const category =
        document
          .querySelector('[data-filter="' + group + '"]')
          ?.textContent.trim() || group;
      const extra = norm(
        [
          group,
          category,
          aliases[id] || "",
          task ? "" : el.querySelector("p").textContent,
        ].join(" "),
      );
      return {
        el,
        a,
        id,
        title,
        name,
        key,
        group,
        category,
        extra,
        task,
        words: (name + " " + key).split(" "),
      };
    },
  );
  const wrap = document.createElement("div");
  wrap.className = "klFinder";
  const label = input.closest("label");
  label.before(wrap);
  wrap.append(label);
  const menu = add(wrap, "div", "klMenu"),
    list = add(menu, "div", "klList");
  list.id = "toolOptions";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", input.getAttribute("aria-label"));
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-controls", list.id);
  input.setAttribute("aria-autocomplete", "list");
  input.autocomplete = "off";
  input.spellcheck = false;
  const footer = add(menu, "button", "klAll");
  footer.type = "button";
  let current = -1,
    items = [],
    nodes = [],
    query = "";
  const close = () => {
    menu.hidden = true;
    current = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  close();
  function rank(r, terms) {
    if (!query) return 0;
    if (
      terms.length === 1 &&
      query.length === 1 &&
      !r.words.some((w) => w.startsWith(query))
    )
      return -1;
    if (
      !terms.every(
        (term) =>
          r.name.includes(term) ||
          r.key.includes(term) ||
          r.extra.includes(term),
      )
    )
      return -1;
    if (r.name === query || r.key === query) return 200;
    if (query === "pdf") {
      const priority = [
        "compress-pdf",
        "merge-pdf",
        "pdf-to-jpg",
        "pdf-to-docx-no-email",
        "split-pdf",
        "edit-pdf",
        "jpg-to-pdf",
        "pdf-page-manager",
      ].indexOf(r.id);
      if (priority >= 0) return 150 - priority;
    }
    const score =
      r.name.startsWith(query) || r.key.startsWith(query)
        ? 100
        : terms.every((s) => r.words.some((w) => w.startsWith(s)))
          ? 70
          : terms.every((s) => r.name.includes(s) || r.key.includes(s))
            ? 50
            : 10;
    return score - (r.task ? 3 : 0);
  }
  const grid = document.querySelector(".grid"),
    hub = document.querySelector("#pdf-tools"),
    empty = document.querySelector("#empty");
  function filter() {
    const { group, only, saved, az } = state();
    query = norm(input.value);
    const terms = query.split(" ");
    items = [];
    let tasks = 0;
    for (const r of entries) {
      const allowed =
        (group === "All" || group === r.group) &&
        (!only || (!r.task && saved.has(r.id)));
      r.score = allowed ? rank(r, terms) : -1;
      r.el.hidden = r.score < 0;
      if (!r.el.hidden) {
        items.push(r);
        if (r.task) tasks++;
      }
    }
    const compare = (a, b) =>
      az ? a.title.localeCompare(b.title) : b.score - a.score;
    items.sort(compare);
    const order = entries
      .filter((r) => !r.task)
      .sort(compare)
      .map((r) => r.el);
    if (order.some((n, i) => grid.children[i] !== n))
      grid.replaceChildren(...order);
    hub.hidden = !tasks;
    const count = document.querySelector("#count");
    count.textContent =
      items.length + " " + t(items.length === 1 ? "tool" : "tools");
    empty.hidden = items.length > 0;
    close();
    if (query && document.activeElement === input) show();
  }
  function show() {
    if (!query) return;
    close();
    list.replaceChildren();
    nodes = items.slice(0, 8).map((r, i) => {
      const row = add(list, "div", "klOption");
      row.id = "klOpt" + i;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");
      const icon =
        r.a.querySelector(".badge")?.cloneNode(true) ||
        document
          .querySelector('article[data-id="pdf-to-text"] .badge')
          ?.cloneNode(true) ||
        add(row, "span", "badge PDF", "↗");
      icon.setAttribute("aria-hidden", "true");
      row.append(icon);
      const title = add(row, "span", "klName", r.title);
      const pos = r.title.toLowerCase().indexOf(query);
      if (pos >= 0) {
        title.textContent = r.title.slice(0, pos);
        add(title, "mark", "", r.title.slice(pos, pos + query.length));
        title.append(r.title.slice(pos + query.length));
      }
      add(row, "small", "", r.category);
      row.onclick = () => {
        close();
        r.a.click();
      };
      return row;
    });
    list.scrollTop = 0;
    footer.textContent = items.length
      ? document.querySelector("#count").textContent + "  ↓"
      : empty.querySelector("h3").textContent +
        " · " +
        empty.querySelector("a").textContent;
    menu.hidden = false;
    adjust();
    input.setAttribute("aria-expanded", "true");
  }
  function allResults() {
    close();
    if (!items.length) {
      empty.querySelector("a").click();
      return;
    }
    input.blur();
    const first = items.find((r) => !r.task);
    const dest = first ? document.querySelector("#tools") : hub;
    dest.scrollIntoView({ block: "start" });
    (first || items[0]).a.focus({ preventScroll: true });
  }
  footer.onclick = allResults;
  menu.addEventListener("mousedown", (e) => e.preventDefault());
  wrap.addEventListener("focusout", (e) => {
    if (!wrap.contains(e.relatedTarget)) close();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!wrap.contains(e.target)) close();
  });
  input.onfocus = show;
  // Reserve room below the field when an on-screen keyboard covers the page.
  const adjust = () => {
    if (menu.hidden || document.activeElement !== input) return;
    const height = window.visualViewport?.height || window.innerHeight;
    if (height < 550 && label.getBoundingClientRect().bottom > height * 0.45)
      label.scrollIntoView({ block: "start" });
  };
  window.visualViewport?.addEventListener("resize", adjust);
  input.onclick = () => {
    if (menu.hidden) show();
  };
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape" && !menu.hidden) {
      e.preventDefault();
      close();
      return;
    }
    if (!query) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (current >= 0) nodes[current].click();
      else if (items.length) allResults();
      else show();
    } else if (["ArrowDown", "ArrowUp"].includes(e.key) && items.length) {
      e.preventDefault();
      if (menu.hidden) show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      current =
        current === -1
          ? step > 0
            ? 0
            : nodes.length - 1
          : (current + step + nodes.length) % nodes.length;
      nodes.forEach((n, i) =>
        n.setAttribute("aria-selected", String(i === current)),
      );
      const n = nodes[current];
      input.setAttribute("aria-activedescendant", n.id);
      if (n.offsetTop < list.scrollTop) list.scrollTop = n.offsetTop;
      else if (
        n.offsetTop + n.offsetHeight >
        list.scrollTop + list.clientHeight
      )
        list.scrollTop = n.offsetTop + n.offsetHeight - list.clientHeight;
    }
  };
  return filter;
}
