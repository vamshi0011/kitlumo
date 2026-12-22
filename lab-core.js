import { limits } from "./safety.js";
import { openPdf, render } from "./process.js";
export const small = limits().mb === 20,
  MB = 1000000;
export const dict = JSON.parse(
    document.querySelector("#labText")?.textContent || "{}",
  ),
  tr = (k) => dict[k] || k;
export function el(parent, tag, text = "", cls = "") {
  const x = document.createElement(tag);
  x.className = cls;
  x.textContent = tr(text);
  parent?.append(x);
  if (tag === "button") x.type = "button";
  return x;
}
export const row = (p) => el(p, "div", "", "row15");
export function input(parent, name, type = "text", value = "", min, max) {
  const wrap = el(
    parent,
    "label",
    name,
    type === "checkbox" ? "confirm15" : "",
  );
  const s = el(wrap, type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") s.type = type;
  if (type === "checkbox") {
    s.checked = !!value;
    wrap.prepend(s);
  } else if (value !== "") s.value = value;
  if (min != null) s.min = min;
  if (max != null) s.max = max;
  return s;
}
export function choice(parent, name, items) {
  const s = el(el(parent, "label", name), "select");
  for (const [k, v] of Object.entries(items)) s.add(new Option(tr(v), k));
  return s;
}
export function button(p, k, fn) {
  const b = el(p, "button", k);
  b.onclick = fn;
  return b;
}
export const fail = (msg) => {
    throw Error(msg);
  },
  bad = "Choose an unlocked, readable PDF.",
  large = "File size exceeds the limit.",
  pagesErr = "Too many pages. Use a shorter range.",
  verifyErr = "This output could not be verified.",
  signed = "Signed or protected document. Keep the original.";
export const pdf = (buf) => new Blob([buf], { type: "application/pdf" });
export const bytes = (n) =>
  n.toLocaleString() +
  " B · " +
  (n / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 }) +
  " KB";
export async function documentPDF(f, max = 1000) {
  const d = await openPdf(f).catch(() => fail(bad));
  if (d.numPages > max || !d.numPages || d.isPureXfa) {
    await d.destroy();
    fail(d.isPureXfa ? bad : pagesErr);
  }
  return d;
}
export async function guard(f, signal) {
  const scan = async (start) => {
    signal?.throwIfAborted();
    return new TextDecoder("latin1").decode(
      await f.slice(start, start + 2 * MB + 100).arrayBuffer(),
    );
  };
  for (let i = 0; i < f.size; i += 2 * MB)
    if (
      /\/ByteRange\s*\[|\/FT\s*\/Sig\b|\/Encrypt\s+\d+\s+\d+\s+R/.test(
        await scan(i),
      )
    )
      fail(signed);
}
export async function inspectPdf(f, cap, signal, progress = () => {}) {
  const d = await documentPDF(f, cap);
  try {
    let chars = 0;
    const sizes = [],
      texts = [];
    for (let n = 1; n <= d.numPages; n++) {
      signal.throwIfAborted();
      const p = await d.getPage(n),
        v = p.getViewport({ scale: 1 });
      sizes.push([v.width, v.height].map((x) => Math.round(x * 100)).join("×"));
      const text = (await p.getTextContent()).items
        .map((x) => x.str || "")
        .join("");
      texts.push(text);
      chars += text.length;
      if (text.length > 2000000 || chars > (small ? 4000000 : 16000000)) fail(large);
      p.cleanup();
      progress(n / d.numPages);
    }
    return { count: d.numPages, sizes, texts };
  } finally {
    await d.destroy();
  }
}
export async function verify(f, n, signal) {
  const d = await documentPDF(f, n);
  try {
    if (d.numPages !== n) fail(verifyErr);
    for (let i = 1; i <= n; i++) {
      signal.throwIfAborted();
      const p = await d.getPage(i);
      if (!p.view?.length) fail(verifyErr);
      p.cleanup();
    }
  } finally {
    await d.destroy();
  }
}
export function structural(file, signal, repair = false, password) {
  return new Promise((res, rej) => {
    signal.throwIfAborted();
    const w = new Worker(new URL("structure-worker.js", import.meta.url));
    const stop = () => done(null),
      timer = setTimeout(stop, 150000);
    function done(data) {
      w.terminate();
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      if (data?.length) res(pdf(data));
      else rej(Error(repair ? bad : verifyErr));
    }
    signal.addEventListener("abort", stop, { once: true });
    w.onerror = stop;
    w.onmessage = (e) => done(e.data);
    w.postMessage({ file, repair, password });
  });
}
export async function preview(parent, docs, count, signal) {
  const toolbar = row(parent),
    idx = input(toolbar, "Page", "number", 1, 1, count),
    zoom = input(toolbar, "Zoom", "range", 100, 60, 300);
  const panels = el(parent, "div", "", "split15"),
    views = docs.map(([name]) => {
      const panel = el(panels, "div", "", "stack");
      el(panel, "strong", name);
      return el(panel, "div", "", "pane15");
    });
  let ticket = 0;
  async function draw(current, n) {
    if (n < 1 || n > count || !Number.isInteger(n)) return;
    for (const [i, [, file]] of docs.entries()) {
      if (signal.aborted || current !== ticket) return;
      const d = await documentPDF(file, Math.max(count, 2000));
      try {
        if (signal.aborted || current !== ticket) return;
        const { c } = await render(d, n, small ? 920 : 1450);
        if (!signal.aborted && current === ticket) {
          c.style.width = zoom.value + "%";
          views[i].replaceChildren(c);
        }
      } finally {
        await d.destroy();
      }
    }
  }
  for (const p of views)
    p.onscroll = () => {
      for (const b of views)
        if (b !== p) {
          b.scrollLeft = p.scrollLeft;
          b.scrollTop = p.scrollTop;
        }
    };
  zoom.oninput = () =>
    panels
      .querySelectorAll("canvas")
      .forEach((c) => (c.style.width = zoom.value + "%"));
  // Each preview opens the entire file. Serialize reads and skip stale requests.
  let pending = draw(++ticket, +idx.value);
  idx.onchange = () => {
    const current = ++ticket, n = +idx.value;
    pending = pending.then(() => draw(current, n)).catch(() => {
      if (!signal.aborted && current === ticket) el(parent, "p", verifyErr);
    });
  };
  await pending;
}
export function ranges(value, n) {
  if (!value.trim()) return Array.from({ length: n }, (_, i) => i);
  const arr = [];
  for (const part of value.split(",")) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const start = Number(m?.[1]),
      end = Number(m?.[2] || start);
    if (
      !m ||
      start < 1 ||
      start > n ||
      end < start ||
      end > n ||
      arr.length + end - start + 1 > 1000
    )
      fail("Enter one page number or a range such as 2-4,7.");
    for (let i = start; i <= end; i++) arr.push(i - 1);
  }
  return arr;
}
