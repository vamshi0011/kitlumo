import { hasRaster, recognizePage } from "./mixed-ocr.js";
import { readRows, blocks, wordPages } from "./word-layout.js";
import { limits } from "./safety.js";
const lowMemory = limits().mb === 20;
import { fileSize, pdfTaskCap } from "./sizes.js";
const extra = JSON.parse(
    document.querySelector("#labText")?.textContent || "{}",
  ),
  say = (k) => extra[k] || k;
const asset = (path) => new URL(path, import.meta.url).href;
const $ = (s) => document.querySelector(s),
  form = $("form"),
  i = +form.dataset.i,
  max = +form.dataset.max,
  w = JSON.parse(form.dataset.words),
  pick = $("#pick"),
  out = $("#status"),
  dl = $("#download"),
  stop = $("#stop"),
  btn = $("[type=submit]");
const inputCap = (lowMemory ? 20 : i < 2 ? 40 : 100) * 1000000;
const pageCap = (
  lowMemory
    ? [10, 10, 250, 60, 15, 60, 5, 12]
    : [24, 24, 1000, 250, 50, 250, 15, 40]
)[i];
const label = form.querySelector("small");
label.textContent =
  (i === 2 ? "2–10 PDF · " : "") +
  fileSize(inputCap) +
  " · " +
  w[19] +
  " ≤ " +
  pageCap;
if (i === 4 || i === 0 || i === 1) {
  const info = document.createElement("p");
  info.textContent = say(
    i === 4
      ? "Image based Word. Text is not editable."
      : "Check fine print, forms and links.",
  );
  form.before(info);
}
const consent = document.createElement("input");
if (i < 2) {
  consent.type = "checkbox";
  consent.id = "imageConsent";
  const wrap = document.createElement("label");
  wrap.className = "digitChoice";
  wrap.append(
    consent,
    say(
      "Allow image pages. Text selection, links, forms and signatures can be lost.",
    ),
  );
  form.querySelector(".row").before(wrap);
}
let files = [],
  link,
  job;
function theme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").setAttribute("aria-pressed", dark);
}
try {
  theme(localStorage.getItem("theme") === "true");
} catch {}
$("#theme").onclick = () => {
  let d = !document.documentElement.classList.contains("dark");
  theme(d);
  try {
    localStorage.setItem("theme", JSON.stringify(d));
  } catch {}
};
const meter = document.createElement("progress");
meter.setAttribute("aria-label", w[6]);
meter.max = 100;
meter.hidden = true;
out.before(meter);
let proof;
function reset() {
  proof?.remove();
  proof = null;
  meter.hidden = true;
  if (job) {
    job.cancelled = true;
    job.task?.destroy()?.catch(() => {});
    job.ocr?.terminate();
    job = null;
  }
  if (link) URL.revokeObjectURL(link);
  link = null;
  dl.hidden = true;
  dl.file = null;
  dl.removeAttribute("href");
  out.textContent = "";
  stop.hidden = true;
  btn.disabled = false;
}
stop.onclick = reset;
window.addEventListener("pagehide", reset);
function show() {
  $("#queue").replaceChildren();
  files.forEach((f, j) => {
    let row = document.createElement("div"),
      span = document.createElement("span");
    span.textContent = f.name + " · " + fileSize(f.size);
    row.append(span);
    if (i === 2)
      for (const s of [-1, 1]) {
        let a = document.createElement("button");
        a.type = "button";
        a.textContent = s < 0 ? "↑" : "↓";
        a.disabled = !files[j + s];
        a.setAttribute("aria-label", w[s < 0 ? 17 : 18] + " " + (j + 1));
        a.onclick = () => {
          reset();
          [files[j], files[j + s]] = [files[j + s], files[j]];
          show();
        };
        row.append(a);
      }
    $("#queue").append(row);
  });
}
form.onchange = (e) => {
  if (e.target === pick) consent.checked = false;
  reset();
  if ($("#number")) $("#number").hidden = $("#range").value === "all";
  files = [...pick.files];
  if (files.length > 10 || files.reduce((s, x) => s + x.size, 0) > inputCap) {
    files = [];
    pick.value = "";
    out.textContent =
      say("File size exceeds the limit.") + " · " + fileSize(inputCap);
  }
  if (files.reduce((s, f) => s + f.size, 0) >= (lowMemory ? 10 : 25) * 1000000)
    out.textContent = say("This operation needs more memory. Try fewer pages.");
  if (i < 2) {
    consent.required = (files[0]?.size || 0) >= (i + 1) * 100000;
    consent.parentNode.hidden = !consent.required;
  }
  show();
};
function check(j) {
  if (j.cancelled) throw Error();
}
const fail = (n) => {
  throw Object.assign(Error(), { reason: n });
};
async function draw(p, edge, j) {
  const v = p.getViewport({ scale: 1 }),
    viewport = p.getViewport({ scale: edge / Math.max(v.width, v.height) });
  const c = document.createElement("canvas");
  c.width = Math.ceil(viewport.width);
  c.height = Math.ceil(viewport.height);
  await p.render({ canvasContext: c.getContext("2d"), viewport }).promise;
  check(j);
  return { c, v };
}
async function compress(j, doc, cap) {
  const { PDFDocument } = await import("pdf-lib");
  const original = files[0];
  if (original.size < cap) return original;
  if (!consent.checked) fail(9);
  const trials = [
    [lowMemory ? 1250 : 1650, 0.88],
    [1250, 0.67],
    [1020, 0.49],
    [850, 0.35],
    [650, 0.23],
  ];
  for (const [round, [side, q]] of trials.entries()) {
    const dest = await PDFDocument.create();
    let complete = true,
      total = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      check(j);
      meter.value = (round + (n - 1) / doc.numPages) * 20;
      out.textContent = w[20] + " " + n + " / " + doc.numPages;
      const p = await doc.getPage(n);
      const { c, v } = await draw(p, side, j);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
      c.width = 1;
      p.cleanup();
      check(j);
      total += blob.size;
      if (total >= cap) {
        complete = false;
        break;
      }
      dest
        .addPage([v.width, v.height])
        .drawImage(await dest.embedJpg(await blob.arrayBuffer()), {
          width: v.width,
          height: v.height,
        });
    }
    if (complete) {
      const data = await dest.save();
      if (data.length < cap) {
        if ((await PDFDocument.load(data)).getPageCount() !== doc.numPages)
          fail(7);
        return new Blob([data], { type: "application/pdf" });
      }
    }
  }
  fail(9);
}
async function convert(j, doc, ids) {
  const { Document, Paragraph, ImageRun, Packer } = await import("docx");
  const children = [],
    pages = [];
  j.skipped = [];
  j.confidence = [];
  async function startOCR() {
    const { createWorker } = (await import("tesseract.js")).default;
    check(j);
    const numeric = $("#digits").checked;
    const ocr = await createWorker(numeric ? "eng" : $("#language").value, 1, {
      workerPath: asset("ocr-worker.js"),
      workerBlobURL: false,
      corePath: asset("ocr-core.js"),
      langPath: asset(".").slice(0, -1),
      cacheMethod: "none",
      errorHandler: () => {},
    });
    if (j.cancelled) {
      ocr.terminate();
      check(j);
    }
    j.ocr = ocr;
    if (numeric)
      await ocr.setParameters({ tessedit_char_whitelist: "0123456789 " });
  }
  for (const n of ids) {
    check(j);
    out.textContent = w[20] + " " + n + " / " + doc.numPages;
    meter.value = (90 * ids.indexOf(n)) / ids.length;
    const p = await doc.getPage(n);
    let lines = [],
      parts;
    const items = i === 4 ? [] : (await p.getTextContent()).items;
    const digits = i === 6 && $("#digits").checked;
    const mixed =
      i === 6 &&
      !digits &&
      items.some((t) => t.str?.trim()) &&
      (await hasRaster(p));
    if (
      i === 4 ||
      (i === 6 && (mixed || digits || !items.some((t) => t.str?.trim())))
    ) {
      if (i === 6 && !j.ocr) await startOCR();
      const { c } = await draw(
        p,
        i === 4 ? (lowMemory ? 1250 : 1600) : lowMemory ? 1550 : 2000,
        j,
      );
      if (i === 4) {
        const s = Math.min(590 / c.width, 850 / c.height);
        const data = await (
          await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9))
        ).arrayBuffer();
        children.push(
          new Paragraph({
            pageBreakBefore: !!children.length,
            children: [
              new ImageRun({
                data: new Uint8Array(data),
                type: "jpg",
                transformation: {
                  width: Math.round(c.width * s),
                  height: Math.round(c.height * s),
                },
              }),
            ],
          }),
        );
      } else {
        const { text, data } = await recognizePage(j.ocr, p, c, mixed ? items : []);

        j.confidence[pages.length] = Math.round(data.confidence || 0);
        lines = text.split("\n");
      }
      c.width = 1;
    } else {
      if (i !== 4) parts = blocks(readRows(items));
      let row = "",
        last,
        base;
      for (const item of items) {
        if (item.str == null) continue;
        const x = item.transform[4],
          y = item.transform[5];
        if (row && Math.abs(y - base) > Math.max(2, item.height * 0.5)) {
          lines.push(row.trim());
          row = "";
          last = null;
        }
        if (item.str.trim()) {
          if (row && last != null && x - last > 2)
            row +=
              i === 3 && x - last > 12
                ? "\t"
                : /[\u3040-\u30ff\u3400-\u9fff]$/u.test(row) &&
                    /^[\u3040-\u30ff\u3400-\u9fff]/u.test(item.str)
                  ? ""
                  : " ";
          row += item.str;
          last = x + item.width;
          base = y;
        }
        if (item.hasEOL && row) {
          lines.push(row.trim());
          row = "";
          last = null;
        }
      }
      if (row) lines.push(row);
    }
    if (i !== 4) {
      if (!lines.join("").trim()) {
        j.skipped.push(n);
        const ops = await p.getOperatorList();
        if (ops.fnArray.length && i !== 6) {
          j.unreadable = n;
          fail(8);
        }
      }
      pages.push(parts || lines.map((line) => ({ line })));
    }
    p.cleanup();
  }
  if (i !== 4) {
    if (
      !pages.some((parts) =>
        parts.some((part) => part.table || part.line?.trim()),
      )
    )
      fail(8);
    j.pages = pages;
    j.ids = ids;
    children.push(...(await wordPages(pages)));
  }
  return Packer.toBlob(
    new Document({
      sections: [
        {
          properties: {
            page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } },
          },
          children,
        },
      ],
    }),
  );
}
async function run(j) {
  if (i === 2) {
    if (files.length < 2) fail(14);
    const { PDFDocument } = await import("pdf-lib"),
      d = await PDFDocument.create();
    for (const f of files) {
      check(j);
      const input = await PDFDocument.load(await f.arrayBuffer());
      if (input.getPageCount() + d.getPageCount() > pageCap) fail(23);
      for (const p of await d.copyPages(input, input.getPageIndices()))
        d.addPage(p);
    }
    return new Blob([await d.save()], { type: "application/pdf" });
  }
  const reader = asset("reader.js");
  const pdf = await import(reader);
  pdf.GlobalWorkerOptions.workerSrc = asset("reader-worker.js");
  check(j);
  j.task = pdf.getDocument({
    data: await files[0].arrayBuffer(),
    isEvalSupported: false,
    standardFontDataUrl: asset("standard_fonts/"),
    cMapUrl: asset("cmaps/"),
    cMapPacked: true,
    wasmUrl: asset("wasm/"),
    maxImageSize: lowMemory ? 12000000 : 16000000,
    stopAtErrors: true,
  });
  const doc = await j.task.promise;
  check(j);
  const single = $("#range")?.value === "one";
  if (doc.isPureXfa) fail(7);
  if (
    !doc.numPages ||
    doc.numPages > 1000 ||
    (!single && doc.numPages > pageCap)
  )
    fail(23);
  if (i < 2) return compress(j, doc, i === 0 ? 100000 : 200000);
  const ids = single
    ? [+$("#page").value]
    : Array.from({ length: doc.numPages }, (_, k) => k + 1);
  if (ids[0] > doc.numPages) fail(7);
  return convert(j, doc, ids);
}
form.onsubmit = async (e) => {
  e.preventDefault();
  reset();
  if (!files.length) {
    out.textContent = w[7];
    return;
  }
  const j = (job = {});
  meter.value = 0;
  meter.hidden = false;
  btn.disabled = true;
  stop.hidden = false;
  out.textContent = w[6] + "…";
  const timer = setTimeout(() => {
    if (job === j) {
      reset();
      out.textContent = w[15];
    }
  }, 360000);
  try {
    const result = await run(j);
    check(j);
    if (j.pages) {
      const {reviewWord} = await import("./word-review.js");
      check(j);
      proof = document.createElement("div");
      dl.before(proof);
      reviewWord(proof,files[0],j.pages,j.ids,j.confidence,say,dl,blob=>{
        URL.revokeObjectURL(link);
        dl.href = link = URL.createObjectURL(blob);
        dl.file = blob;
        out.textContent = fileSize(blob.size);
      });
    }
    const ext = i < 3 ? "pdf" : "docx";
    dl.file = result;
    dl.href = link = URL.createObjectURL(result);
    dl.download =
      "kitlumo-" +
      location.pathname.split("/").filter(Boolean).at(-1) +
      "." +
      ext;
    dl.textContent = w[4] + " · " + ext.toUpperCase();
    dl.hidden = false;
    out.textContent =
      fileSize(result.size) +
      (j.skipped?.length
        ? " · " +
          say("No readable text on this page.") +
          " " +
          j.skipped.join(", ")
        : "");
  } catch (err) {
    if (!j.cancelled)
      out.textContent = j.unreadable
        ? say("No readable text on this page.") + " " + j.unreadable + " · OCR"
        : err.reason === 23
          ? say("Too many pages. Use a shorter range.") + " · " + pageCap
          : w[err.reason || 7];
  } finally {
    clearTimeout(timer);
    if (job === j) meter.hidden = true;
    if (job === j) {
      j.task?.destroy()?.catch(() => {});
      j.ocr?.terminate();
      job = null;
      btn.disabled = false;
      stop.hidden = true;
    }
  }
};

const zone = $(".zone");
zone.ondragover = (e) => {
  e.preventDefault();
  zone.classList.add("over");
};
zone.ondragleave = () => zone.classList.remove("over");
zone.ondrop = (e) => {
  e.preventDefault();
  zone.ondragleave();
  if (i !== 2 && e.dataTransfer.files.length > 1) {
    reset();
    files = [];
    pick.value = "";
    show();
    out.textContent = w[7];
    return;
  }
  pick.files = e.dataTransfer.files;
  pick.dispatchEvent(new Event("change", { bubbles: true }));
};
