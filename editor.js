import { t } from "./messages.js";
import { render } from "./process.js";
export function element(tag, txt = "", cls = "") {
  const el = document.createElement(tag);
  el.textContent = txt;
  el.className = cls;
  if (tag === "button") el.type = "button";
  return el;
}
export function edits(form, refresh) {
  const fields = [...form.querySelectorAll(".params input,.params select")];
  if (!fields.length) return {};
  const group = element("div", "", "editRow");
  const undo = element("button", "↶ " + t("Undo")),
    redo = element("button", "↷ " + t("Redo"));
  group.append(undo, redo);
  form.querySelector(".params").after(group);
  let history = [],
    index = -1;
  function update() {
    undo.disabled = index <= 0;
    redo.disabled = index === history.length - 1;
  }
  function record() {
    const val = JSON.stringify(fields.map((x) => x.type==="checkbox"?x.checked:x.value));
    if (val === history[index]) return;
    history.splice(index + 1);
    history.push(val);
    if (history.length > 40) history.shift();
    index = history.length - 1;
    update();
  }
  function reset() {
    history = [];
    index = -1;
    record();
  }
  function move(n) {
    if (!history[index + n]) return;
    index += n;
    JSON.parse(history[index]).forEach((v, i) => (fields[i][fields[i].type==="checkbox"?"checked":"value"] = v));
    update();
    refresh();
  }
  undo.onclick = () => move(-1);
  redo.onclick = () => move(1);
  form.addEventListener("change", (e) => {
    if (fields.includes(e.target)) record();
  });
  reset();
  return { reset, record };
}
export function viewer(box, first, last) {
  const actions = element("div", "", "viewControls");
  const expand = element("button", "⛶ " + t("Full screen"));
  const compare = element("button", "◧ " + t("Compare"));
  const range = element("input");
  range.type = "range";
  range.value = 50;
  range.setAttribute("aria-label", t("Compare"));
  actions.append(compare, expand, range);
  box.after(actions);
  function slide() {
    last.parentElement.style.clipPath = "inset(0 0 0 " + range.value + "%)";
    box.style.setProperty("--cut", range.value + "%");
  }
  function mode(on) {
    box.classList.toggle("wipe", on);
    compare.setAttribute("aria-pressed", on);
    range.hidden = !on;
    if (on) slide();
    else last.parentElement.style.clipPath = "";
  }
  compare.onclick = () => mode(range.hidden);
  range.oninput = slide;
  function sync() {
    actions.hidden = first.parentElement.hidden && last.parentElement.hidden;
    compare.hidden = first.parentElement.hidden || last.parentElement.hidden;
    if (compare.hidden) mode(false);
  }
  const modal = element("dialog", "", "imageDialog"),
    close = element("button", t("Close") + " ×");
  document.body.append(modal);
  expand.onclick = () => {
    const imgs = [first, last]
      .filter((c) => !c.parentElement.hidden)
      .map((c) => {
        const img = element("img");
        img.src = c.toDataURL();
        img.alt = c.parentElement.innerText;
        return img;
      });
    modal.replaceChildren(close, ...imgs);
    modal.showModal();
  };
  close.onclick = () => modal.close();
  modal.onclose = () => modal.replaceChildren();
  const changes = new MutationObserver(sync);
  for (const c of [first, last])
    changes.observe(c.parentElement, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  mode(false);
  sync();
}
export function sorter(field, queue, change) {
  const section = element("section", "", "sorter"),
    tiles = element("div", "", "tiles");
  const caption = element(
    "p",
    t(
      "Drag pages to reorder or use the arrow buttons. Remove unwanted pages before saving.",
    ),
  );
  section.append(caption, tiles);
  queue.after(section);
  section.hidden = true;
  const images = new Map();
  let start = -1;
  function redraw() {
    tiles.replaceChildren();
    const seq = field.value.split(",").map(Number);
    if (seq.length > 100 || seq.some((x) => !images.has(x))) return;
    function edit(from, to) {
      if (from < 0 || from >= seq.length || from === to) return;
      const [n] = seq.splice(from, 1);
      if (to >= 0) seq.splice(to, 0, n);
      field.value = seq.join(",");
      change();
      redraw();
    }
    seq.forEach((n, i) => {
      const tile = element("div", "", "tile"),
        img = element("img");
      img.alt = t("Page") + " " + n;
      img.src = images.get(n);
      img.draggable = false;
      tile.draggable = true;
      tile.dataset.index = i;
      tile.ondragstart = (e) => {
        start = i;
        e.dataTransfer.setData("text/plain", String(i));
      };
      tile.ondragover = (e) => e.preventDefault();
      tile.ondrop = (e) => {
        e.preventDefault();
        edit(start, i);
        start = -1;
      };
      tile.ondragend = () => (start = -1);
      let finger;
      img.onpointerdown = (e) => {
        if (e.pointerType === "mouse") return;
        finger = e.pointerId;
        img.setPointerCapture(finger);
        tile.classList.add("moving");
      };
      img.onpointerup = (e) => {
        if (e.pointerId !== finger) return;
        tile.classList.remove("moving");
        const end = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".tile");
        if (end) edit(i, +end.dataset.index);
        finger = null;
      };
      img.onpointercancel = () => {
        finger = null;
        tile.classList.remove("moving");
      };
      tile.append(img, element("strong", String(n)));
      const controls = element("div");
      for (const [label, glyph, to, disabled] of [
        ["Move up", "←", i - 1, !i],
        ["Move down", "→", i + 1, i === seq.length - 1],
        ["Remove", "×", -1, seq.length === 1],
      ]) {
        const button = element("button", glyph);
        button.disabled = disabled;
        button.setAttribute("aria-label", t(label) + " " + n);
        button.onclick = () => edit(i, to);
        controls.append(button);
      }
      tile.append(controls);
      tiles.append(tile);
    });
  }
  function clear() {
    section.hidden = true;
    tiles.replaceChildren();
    images.clear();
  }
  async function load(doc, alive) {
    clear();
    for (let i = 1; i <= doc.numPages && alive(); i++) {
      const { c } = await render(doc, i, 142);
      if (!alive()) return;
      images.set(i, c.toDataURL("image/jpeg", 0.78));
      c.width = 1;
    }
    if (alive()) {
      section.hidden = false;
      redraw();
    }
  }
  return { load, clear, redraw };
}
