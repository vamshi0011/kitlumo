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
const max =
  kind === "docx"
    ? 5e6
    : op === "encode"
      ? 1e6
      : Math.min(20, l.mb) * blockBytes;
const pages =
  { split: 30, compact: 8, read: 60, jpg: 12, png: 12, sheet: 12, graypdf: 12 }[
    op
  ] || 100;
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
const fields = () => Object.fromEntries(new FormData(form));
function clear() {
  version++;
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
  if (!source || !["photo", "fit"].includes(op) || !form.checkValidity())
    return;
  const a = fields(),
    scale = Math.min(1, 560 / Math.max(a.width, a.height));
  const c = canvas(
    Math.max(1, Math.round(a.width * scale)),
    Math.max(1, Math.round(a.height * scale)),
    true,
  );
  paint(c, source, op === "photo", +a.x, +a.y);
  preview(after, c);
}
function problem(e) {
  const key = e.message;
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
        await inspect([f], kind === "pdf" ? "PDF" : "Images", l).catch(() =>
          fail(invalid),
        );
    }
    if (stamp !== version) return;
    if (kind === "image") {
      const b = await bitmap(arr[0]);
      if (stamp !== version) {
        b.close();
        return;
      }
      if(op==="ai"&&Math.max(b.width,b.height)>256){b.close();fail("Image dimensions exceed the limit.")}
      source = b;
      preview(before, b);
    } else if (kind === "pdf") {
      const d = await openPdf(arr[0]);
      try {
        if (stamp !== version) return;
        if (d.numPages > pages) fail("Page limit exceeded.");
        const { c } = await render(d, 1, 560);
        if (stamp !== version) return;
        preview(before, c);
        if (op === "order")
          form.elements.order.value = Array.from(
            { length: d.numPages },
            (_, i) => i + 1,
          ).join(",");
      } finally {
        await d.destroy();
      }
    }
    if (stamp !== version) return;
    files = arr;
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
  if (e.target !== pick && files.length) {
    clear();
    crop();
  }
};
form.onreset = () => select([]);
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
    if(matchMedia("(max-width:780px)").matches) $(".viewer").scrollIntoView({block:"nearest"});
    const result = await processFiles(op, files, fields(), progress);
    if (stamp !== version) return;
    const { blob, ext } = result;
    if (blob.size > l.mb * blockBytes)
      fail("The result is too large for this device.");
    if (blob.type.startsWith("image/")) {
      const b = await bitmap(blob);
      if (stamp === version) preview(after, b);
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
    progress(100);
    const warning =
      blob.size < Number(min) * 1000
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
