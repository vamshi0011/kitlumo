import { profiles, report } from "./exams.js";
import { edits, viewer, sorter, element } from "./editor.js";
import { t } from "./messages.js";
import { limits, inspect } from "./safety.js";
import { blockBytes, fileSize, limitLabel } from "./sizes.js";
import {
  processFiles,
  preview,
  canvas,
  paint,
  openPdf,
  render,
  bitmap,
  bad,
  fail,
} from "./process.js";
const $ = (s) => document.querySelector(s);
const form = $(".desk"),
  { op, kind, min } = form.dataset,
  zone = $(".vzone"),
  pick = $("#pick"),
  queue = $("#queue"),
  dl = $("#download"),
  before = $("#before"),
  after = $("#after"),
  state = $("#status"),
  go = $("[type=submit]"),
  bar = $("progress"),
  text = $("pre"),
  copy = $("#copyText"),
  l = limits();
const extra = JSON.parse($("#labText")?.textContent || "{}"),
  say = (k) => extra[k] || k;
const mobile = l.mb === 20;
const outputCap = (mobile ? 25 : 100) * 1000000;
const max =
  kind === "docx"
    ? 5e6
    : op === "encode"
      ? 1e6
      : kind === "pdf"
        ? (mobile ? 25 : 100) * 1000000
        : Math.min(20, l.mb) * blockBytes;
const pages =
  {
    split: mobile ? 50 : 200,
    compact: mobile ? 8 : 24,
    read: mobile ? 100 : 300,
    jpg: mobile ? 25 : 100,
    png: mobile ? 25 : 100,
    sheet: 12,
    graypdf: 12,
  }[op] || 100;
$("#cap").textContent =
  t("Input limit") +
  " " +
  limitLabel(max) +
  (kind === "pdf"
    ? " · " + t("Page") + " ≤ " + pages
    : op === "ai"
      ? " · 256 × 256 px"
      : "");
let files = [],
  version = 0,
  url,
  source;

if (["jpg", "png"].includes(op)) {
  const params = form.querySelector(".params") || form;
  function number(k, v, min, max) {
    const label = element("label", k);
    const x = element("input");
    Object.assign(x, {
      type: "number",
      name: k === "DPI" ? "dpi" : "quality",
      value: v,
      min,
      max,
      required: true,
    });
    label.append(x);
    params.append(label);
    return x;
  }
  number("DPI", 150, 72, 600);
  if (op === "jpg") number("JPEG %", 95, 1, 100);
  const q = element("label", say("Custom range"));
  const x = element("input");
  x.name = "range";
  x.placeholder = "1-3,5";
  q.append(x);
  params.append(q);
}
if (op === "word")
  form.before(
    element(
      "p",
      document.documentElement.lang === "en" ? "Basic DOCX layout · Pictures and headers are omitted. Review the PDF before sharing." : say("Check fine print, forms and links."),
    ),
  );
const profile = form.elements.profile;
const originalReport = element("div"),
  outputReport = element("div"),
  parts = element("div", "", "parts");
queue.after(originalReport);
state.after(outputReport);
dl.parentElement.after(parts);
const partURLs = [];
const key = () =>
  profile?.value || document.body.dataset.page.replace(/-resizer$/, "");
const getMode = () => (op === "check" ? profiles[key()][4] : op);
const fields = () => {
  const values = Object.fromEntries(new FormData(form));
  if (profile) {
    const [width, height, low, cap] = profiles[key()];
    Object.assign(values, { width, height, cap });
  }
  return values;
};
if (document.body.dataset.page === "passport-photo") {
  const q = new URLSearchParams(location.search);
  for (const [k, n] of [
    ["w", "width"],
    ["h", "height"],
    ["kb", "cap"],
  ]) {
    const f = form.elements[n],
      v = Number(q.get(k));
    if (f && Number.isInteger(v) && v >= 1 && v <= Number(f.max)) f.value = v;
  }
  if (q.has("dimensions")) form.elements.cap.value = 5000;
}
viewer($(".canvases"), before, after);
const history = edits(form, () => refresh());
const order =
  op === "order"
    ? sorter(form.elements.order, queue, () => {
        history.record();
        refresh();
      })
    : null;
function updateProfile() {
  if (!profile) return;
  const [w, h, low, cap, mode, policy] = profiles[key()];
  for (const a of document.querySelectorAll("[data-source]"))
    a.hidden = !key().startsWith(a.dataset.source);
  for (const id of ["zoom", "x", "y"])
    form.elements[id].closest("label").hidden = mode === "fit";
  go.textContent = t(
    policy === "live" ? "Practice only" : "Auto fix and download",
  );
  $("#rules").querySelector("p")?.remove();
  $("#rules").append(
    element(
      "p",
      policy === "live"
        ? t(
            "Live photo required. Use the official portal camera for this step.",
          )
        : w + " × " + h + " px · JPEG · " + low + "–" + cap + " KB",
    ),
  );
}
updateProfile();
async function checks() {
  if (!source || !profiles[key()]) return;
  const node = element("div"),
    start = version;
  await report(node, key(), files[0], source.width, source.height);
  if (start === version) originalReport.replaceChildren(node);
}
function refresh() {
  updateProfile();
  if (!files.length) return;
  clear();
  crop();
  order?.redraw();
  checks();
}

function clear() {
  version++;
  for (const url of partURLs.splice(0)) URL.revokeObjectURL(url);
  parts.replaceChildren();
  outputReport.replaceChildren();
  after.width = 1;
  if (url) URL.revokeObjectURL(url);
  url = null;
  dl.hidden =
    bar.hidden =
    text.hidden =
    copy.hidden =
    after.parentElement.hidden =
      true;
  dl.file = null;
  dl.removeAttribute("href");
  text.textContent = "";
  state.textContent = "";
  go.disabled = !files.length;
}
function crop() {
  if (!source || !["photo", "fit"].includes(getMode()) || !form.checkValidity())
    return;
  const a = fields(),
    scale = Math.min(1, 560 / Math.max(a.width, a.height));
  const c = canvas(
    Math.max(1, Math.round(a.width * scale)),
    Math.max(1, Math.round(a.height * scale)),
    true,
  );
  paint(
    c,
    source,
    getMode() === "photo",
    +a.x || 0,
    +a.y || 0,
    getMode() === "photo" ? +a.zoom || 100 : 100,
  );
  preview(after, c);
}
function problem(e) {
  const key = e.message;
  if (key === "Enter one page number or a range such as 2-4,7.") {
    state.textContent = say(key);
    return;
  }
  if (key === "dpi") {
    state.textContent = say("Choose a smaller paper size or lower DPI.");
    return;
  }
  state.textContent = t(
    /^(Choose a valid|The result|Image dimensions|No readable|Use a DOCX|Page limit|This size|Select a supported)/.test(
      key,
    )
      ? key
      : bad,
  );
}
async function select(arr) {
  files = [];
  clear();
  queue.replaceChildren();
  originalReport.replaceChildren();
  order?.clear();
  before.width = 1;
  before.parentElement.hidden = true;
  source?.close();
  source = null;
  const stamp = version;
  if (!arr.length) {
    pick.value = "";
    state.textContent = t("Choose a file to see a preview.");
    return;
  }
  const invalid = "Select a supported file within the size limit.";
  try {
    if (
      arr.length > (pick.multiple ? 10 : 1) ||
      arr.reduce((s, x) => s + x.size, 0) > max
    )
      fail(invalid);
    for (const f of arr) {
      if (kind === "docx") {
        if (!/\.docx$/i.test(f.name)) fail(invalid);
      } else
        await inspect([f], kind === "pdf" ? "PDF" : "Images", {
          ...l,
          mb: max / blockBytes,
        }).catch(() => fail(invalid));
    }
    if (stamp !== version) return;
    if (kind === "image") {
      const b = await bitmap(arr[0]);
      if (stamp !== version) {
        b.close();
        return;
      }
      if (op === "ai" && Math.max(b.width, b.height) > 256) {
        b.close();
        fail("Image dimensions exceed the limit.");
      }
      source = b;
      preview(before, b);
    } else if (kind === "pdf") {
      const d = await openPdf(arr[0]);
      let loading = false;
      try {
        if (stamp !== version) return;
        if (
          d.numPages > pages &&
          !(["jpg", "png"].includes(op) && d.numPages <= 1000)
        )
          fail("Page limit exceeded.");
        const { c } = await render(d, 1, 560);
        if (stamp !== version) return;
        preview(before, c);
        if (op === "order")
          form.elements.order.value = Array.from(
            { length: d.numPages },
            (_, i) => i + 1,
          ).join(",");
        if (order) {
          loading = true;
          const current = arr[0];
          order
            .load(d, () => files[0] === current || stamp === version)
            .catch(() => {})
            .finally(() => d.destroy());
        }
      } finally {
        if (!loading) await d.destroy();
      }
    }
    if (stamp !== version) return;
    files = arr;
    history.reset?.();
    checks();
    go.disabled = false;
    files.forEach((f, i) => {
      const row = document.createElement("div"),
        s = document.createElement("span");
      s.textContent = f.name + " · " + fileSize(f.size);
      row.append(s);
      for (const step of pick.multiple ? [-1, 1, 0] : [0]) {
        const b = document.createElement("button");
        b.type = "button";
        b.disabled = step !== 0 && !files[i + step];
        b.textContent = step === 0 ? "×" : step === 1 ? "↓" : "↑";
        b.setAttribute(
          "aria-label",
          t(step === 0 ? "Remove" : step === 1 ? "Move down" : "Move up") +
            " " +
            (i + 1),
        );
        b.onclick = () => {
          let next = files.slice();
          if (step) [next[i], next[i + step]] = [next[i + step], next[i]];
          else next.splice(i, 1);
          select(next);
        };
        row.append(b);
      }
      queue.append(row);
    });
    state.textContent =
      fileSize(files.reduce((s, f) => s + f.size, 0)) +
      (source ? " · " + source.width + " × " + source.height + " px" : "");
    crop();
  } catch (e) {
    if (stamp === version) {
      pick.value = "";
      problem(e);
    }
  }
}
pick.required = false;
go.disabled = true;
pick.onchange = () => {
  const arr = [...pick.files];
  pick.value = "";
  select(pick.multiple ? [...files, ...arr] : arr);
};
zone.ondragover = (e) => {
  e.preventDefault();
  zone.classList.add("over");
};
zone.ondragleave = () => zone.classList.remove("over");
zone.ondrop = (e) => {
  e.preventDefault();
  zone.ondragleave();
  select([...(pick.multiple ? files : []), ...e.dataTransfer.files]);
};
form.oninput = (e) => {
  if (e.target.closest(".params")) refresh();
};
form.onreset = () => {
  select([]);
  queueMicrotask(() => {
    updateProfile();
    history.reset?.();
  });
};
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(text.textContent);
    copy.textContent = t("Copied");
  } catch {
    getSelection().selectAllChildren(text);
  }
};
form.onsubmit = async (e) => {
  e.preventDefault();
  if (!files.length || go.disabled) return;
  clear();
  go.disabled = true;
  const stamp = version;
  bar.hidden = false;
  const progress = (n) => {
    if (stamp !== version) return;
    bar.value = Math.round(n);
    state.textContent = t("Processing") + " · " + bar.value + "%";
  };
  try {
    progress(0);
    if (matchMedia("(max-width:780px)").matches)
      $(".viewer").scrollIntoView({ block: "nearest" });
    const a = fields();
    if (getMode() === "fit") a.zoom = 100;
    if (source && !pick.multiple) a.bitmap = source;
    const result = await processFiles(getMode(), files, a, progress);
    if (stamp !== version) return;
    const { blob, ext } = result;
    if (blob.size > (kind === "pdf" ? outputCap : l.mb * blockBytes))
      fail("The result is too large for this device.");
    let valid = false;
    if (blob.type.startsWith("image/")) {
      const b = await bitmap(blob);
      if (stamp === version) preview(after, b);
      if (profiles[key()]) {
        const node = element("div");
        valid = await report(node, key(), blob, b.width, b.height, true);
        if (stamp === version) outputReport.replaceChildren(node);
      }
      b.close();
    } else if (ext === "pdf") {
      const d = await openPdf(blob);
      try {
        const { c } = await render(d, 1, 560);
        if (stamp === version) preview(after, c);
      } finally {
        await d.destroy();
      }
    }
    if (stamp !== version) return;
    if (result.text) {
      text.hidden = copy.hidden = false;
      text.textContent = result.text;
      copy.textContent = t("Copy text");
    }
    if (result.entries) {
      parts.append(element("strong", t("Download separately")));
      result.entries.forEach((item, i) => {
        const a = element("a", i + 1 + " · " + fileSize(item.size));
        a.href = URL.createObjectURL(item);
        partURLs.push(a.href);
        a.download = "kitlumo-" + (i + 1) + "." + result.partExt;
        parts.append(a);
      });
    }
    progress(100);
    const warning =
      blob.size < (profile ? profiles[key()][2] : Number(min)) * 1000
        ? t(
            "Below the minimum size. Use a more detailed original or larger dimensions if permitted.",
          )
        : "";
    state.textContent =
      fileSize(blob.size) + " · " + ext.toUpperCase() + " " + warning;
    url = URL.createObjectURL(blob);
    dl.file = blob;
    dl.href = url;
    dl.download = "kitlumo-" + document.body.dataset.page + "." + ext;
    dl.hidden = false;
    if (profile) {
      if (valid) dl.click();
      else if (!warning)
        state.textContent +=
          " · " +
          t(
            profiles[key()][5] === "live"
              ? "Practice only"
              : "This file still needs changes. Check the highlighted rules before downloading.",
          );
    }
  } catch (err) {
    if (stamp === version) {
      bar.hidden = true;
      problem(err);
    }
  } finally {
    if (stamp === version) go.disabled = false;
  }
};
window.addEventListener("pagehide", () => select([]));
