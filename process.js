import { fileSize } from "./sizes.js";
import { t } from "./messages.js";
import { dimensions, limits } from "./safety.js";
const asset = (p) => new URL(p, import.meta.url).href;
export const bad =
  "Processing failed. Try a smaller, unlocked file or a different format.";
const big = "The result is too large for this device.";
const limit = limits().mb * 1048576;
export const fail = (k) => {
  throw new Error(k);
};
export function canvas(w, h, white = false) {
  dimensions(w, h, limits());
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (white) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
  }
  return c;
}
export function paint(c, img, crop = false, x = 50, y = 50, zoom = 100) {
  const scale =
    (zoom / 100) *
    (crop ? Math.max : Math.min)(c.width / img.width, c.height / img.height);
  const w = img.width * scale,
    h = img.height * scale,
    g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, ((c.width - w) * x) / 100, ((c.height - h) * y) / 100, w, h);
}
export function preview(c, img) {
  c.closest("figure")?.removeAttribute("hidden");
  let ratio = Math.min(1, 640 / Math.max(img.width, img.height));
  c.width = Math.max(1, img.width * ratio);
  c.height = Math.max(1, img.height * ratio);
  paint(c, img);
}
const encode = (c, type = "image/png", q = 0.91) =>
  new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b && b.type === type ? resolve(b) : reject(Error(bad))),
      type,
      q,
    ),
  );
async function jpg(c, cap, shrink) {
  for (let n = 0; n < 14; n++) {
    for (const q of [1, 0.96, 0.92, 0.86, 0.79, 0.7, 0.58, 0.45, 0.32, 0.2]) {
      let b = await encode(c, "image/jpeg", q);
      if (b.size <= cap * 1000) return b;
    }
    if (!shrink || Math.min(c.width, c.height) < 24) break;
    let smaller = canvas(
      Math.floor(c.width * 0.78),
      Math.floor(c.height * 0.78),
      true,
    );
    paint(smaller, c);
    c = smaller;
  }
  fail("This size cannot be reached. Try a different image or a larger limit.");
}
export async function openPdf(f) {
  const lib = await import(asset("reader.js"));
  lib.GlobalWorkerOptions.workerSrc = asset("reader-worker.js");
  const task = lib.getDocument({
    data: await f.arrayBuffer(),
    isEvalSupported: false,
    maxImageSize: limits().mb === 20 ? 12000000 : 32000000,
    stopAtErrors: true,
    standardFontDataUrl: asset("standard_fonts/"),
    wasmUrl: asset("wasm/"),
    cMapUrl: asset("cmaps/"),
    cMapPacked: true,
  });
  try {
    return await task.promise;
  } catch (err) {
    await task.destroy();
    throw err;
  }
}
export async function render(d, n, side) {
  const p = await d.getPage(n),
    v = p.getViewport({ scale: 1 }),
    view = p.getViewport({ scale: side / Math.max(v.width, v.height) });
  const c = canvas(
    Math.max(1, Math.round(view.width)),
    Math.max(1, Math.round(view.height)),
    true,
  );
  await p.render({ canvasContext: c.getContext("2d"), viewport: view }).promise;
  p.cleanup();
  return { c, v };
}
export async function bitmap(f) {
  const b = await createImageBitmap(f);
  dimensions(b.width, b.height, limits());
  return b;
}
const output = (blob, ext, text = "") => ({ blob, ext, text });
function txt(s) {
  if (!s.trim()) fail("No readable text was found.");
  return output(new Blob([s], { type: "text/plain" }), "txt", s);
}
async function archive(list, ext) {
  if (list.length === 1) return output(list[0], ext);
  const { zipSync } = await import("fflate"),
    files = {};
  for (let [i, b] of list.entries())
    files["kitlumo-" + String(i + 1).padStart(3, "0") + "." + ext] =
      new Uint8Array(await b.arrayBuffer());
  return {
    ...output(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      "zip",
    ),
    entries: list,
    partExt: ext,
  };
}
function append(list, b) {
  list.push(b);
  if (
    list.reduce((a, x) => a + x.size, 0) >
    (limits().mb === 20 ? 25 : 100) * 1000000
  )
    fail(big);
}
async function recognize(b, lang, progress, digits) {
  const { createWorker } = (await import("tesseract.js")).default;
  const worker = await createWorker(digits ? "eng" : lang, 1, {
    workerPath: asset("ocr-worker.js"),
    workerBlobURL: false,
    corePath: asset("ocr-core.js"),
    langPath: asset(".").slice(0, -1),
    cacheMethod: "none",
    logger: (e) => {
      if (e.status === "recognizing text") progress(e.progress * 95);
    },
    errorHandler: () => {},
  });
  try {
    if (digits)
      await worker.setParameters({ tessedit_char_whitelist: "0123456789 " });
    return txt((await worker.recognize(b)).data.text);
  } finally {
    await worker.terminate();
  }
}
async function image(op, f, a, progress) {
  if (op === "encode") {
    if (f.size > 1e6) fail(big);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const mime = bytes[0] === 137 ? "png" : bytes[0] === 255 ? "jpeg" : "webp";
    let s = "";
    for (let i = 0; i < bytes.length; i += 16384)
      s += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return txt("data:image/" + mime + ";base64," + btoa(s));
  }
  if (op === "ocr") return recognize(f, a.lang, progress, a.digits);
  const b = a.bitmap || (await bitmap(f));
  try {
    const { width: w, height: h } = b;
    if (op === "info") {
      const gcd = (x, y) => (y ? gcd(y, x % y) : x),
        k = gcd(w, h);
      return txt(
        [
          t("Dimensions") + "  " + w + " × " + h + " px",
          t("Aspect ratio") + "  " + w / k + ":" + h / k,
          t("File size") + "  " + fileSize(f.size),
          t("File type") + "  " + f.type,
          ((w * h) / 1e6).toFixed(3) + " MP",
        ].join("\n"),
      );
    }
    if (op === "ai") {
      if (Math.max(w, h) > 256) fail("Image dimensions exceed the limit.");
      const { upscale } = await import("./upscale.js");
      return output(await encode(await upscale(b, progress)), "png");
    }
    if (op === "photo" || op === "fit") {
      const c = canvas(+a.width, +a.height, true);
      paint(c, b, op === "photo", +a.x || 0, +a.y || 0, +a.zoom || 100);
      return output(await jpg(c, a.cap, false), "jpg");
    }
    const turn = op === "turn" && +a.angle !== 180,
      c = canvas(
        turn ? h : w,
        turn ? w : h,
        ["jpeg", "batch", "shrink"].includes(op),
      ),
      g = c.getContext("2d");
    if (op === "turn") {
      g.translate(c.width / 2, c.height / 2);
      g.rotate((+a.angle * Math.PI) / 180);
      g.translate(-w / 2, -h / 2);
    }
    if (op === "flip") {
      g.translate(a.axis === "x" ? w : 0, a.axis === "y" ? h : 0);
      g.scale(a.axis === "x" ? -1 : 1, a.axis === "y" ? -1 : 1);
    }
    if (op === "blur") {
      if (!("filter" in g)) fail(bad);
      g.filter = "blur(" + a.radius + "px)";
    }
    g.drawImage(b, 0, 0);
    if (op === "remove" || op === "gray") {
      const pixels = g.getImageData(0, 0, w, h),
        d = pixels.data;
      for (let i = 0; i < d.length; i += 4) {
        if (op === "gray")
          d[i] =
            d[i + 1] =
            d[i + 2] =
              0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        else if (
          Math.max(
            Math.abs(d[i] - d[0]),
            Math.abs(d[i + 1] - d[1]),
            Math.abs(d[i + 2] - d[2]),
          ) <= +a.tolerance
        )
          d[i + 3] = 0;
      }
      g.putImageData(pixels, 0, 0);
    }
    if (op === "shrink" || op === "batch")
      return output(await jpg(c, a.cap, true), "jpg");
    if (op === "jpeg") return output(await encode(c, "image/jpeg"), "jpg");
    if (op === "webp") return output(await encode(c, "image/webp"), "webp");
    return output(await encode(c), "png");
  } finally {
    if (!a.bitmap) b.close();
  }
}
async function pdfImage(d, c, w = 595, h = 842) {
  const b = await encode(c, "image/jpeg", 0.88),
    im = await d.embedJpg(await b.arrayBuffer());
  const page = d.addPage([w, h]);
  page.drawImage(im, { width: w, height: h });
}
async function word(d, f) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let count = 0;
  const xml = unzipSync(new Uint8Array(await f.arrayBuffer()), {
    filter: (e) =>
      e.name === "word/document.xml" &&
      e.originalSize < 3000000 &&
      ++count === 1,
  })["word/document.xml"];
  if (!xml)
    fail(
      "Use a DOCX file with plain paragraphs. Older DOC files are unsupported.",
    );
  const data = strFromU8(xml);
  if (/<!DOCTYPE/i.test(data)) fail(bad);
  const doc = new DOMParser().parseFromString(data, "application/xml");
  if (doc.querySelector("parsererror")) fail(bad);
  const lines = [...doc.getElementsByTagNameNS("*", "p")].map((p) =>
    [...p.getElementsByTagNameNS("*", "t")].map((x) => x.textContent).join(""),
  );
  if (!lines.join("").trim()) fail("No readable text was found.");
  let c = canvas(1190, 1684, true),
    g = c.getContext("2d"),
    y = 110;
  g.font = "28px sans-serif";
  async function print(s) {
    if (y > 1580) {
      await pdfImage(d, c);
      if (d.getPageCount() >= 20) fail("Page limit exceeded.");
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
      y = 110;
    }
    g.fillStyle = "black";
    g.fillText(s, 88, y);
    y += 40;
  }
  for (const line of lines) {
    let s = "";
    for (const part of line.split(/(\s+)/)) {
      if (s && g.measureText(s + part).width > 1010) {
        await print(s);
        s = "";
      }
      if (g.measureText(part).width > 1010) {
        for (const ch of part) {
          if (g.measureText(s + ch).width > 1010) {
            await print(s);
            s = "";
          }
          s += ch;
        }
      } else s += part;
    }
    await print(s);
    y += 10;
  }
  await pdfImage(d, c);
}
async function finish(d) {
  const bytes = await d.save();
  if (bytes.length > limit) fail(big);
  return output(new Blob([bytes], { type: "application/pdf" }), "pdf");
}
async function compress(d, cap, PDFDocument, progress) {
  const options = [
    [1500, 0.88],
    [1200, 0.65],
    [960, 0.49],
    [740, 0.37],
    [580, 0.29],
  ];
  for (const [j, [side, q]] of options.entries()) {
    const dest = await PDFDocument.create();
    for (let n = 1; n <= d.numPages; n++) {
      const { c, v } = await render(d, n, side);
      const im = await dest.embedJpg(
        await (await encode(c, "image/jpeg", q)).arrayBuffer(),
      );
      dest
        .addPage([v.width, v.height])
        .drawImage(im, { width: v.width, height: v.height });
      progress((j + n / d.numPages) * 19);
      c.width = 1;
    }
    const result = await finish(dest);
    if (result.blob.size <= cap * 1000) return result;
  }
  fail("This size cannot be reached. Try a different image or a larger limit.");
}
export async function processFiles(op, files, a, progress) {
  const f = files[0],
    list = [];
  if (op === "batch" || op === "grid" || op === "images") {
    const sheet = op === "grid" ? canvas(1240, 1754, true) : null;
    const doc =
      op === "images"
        ? await (await import("pdf-lib")).PDFDocument.create()
        : null;
    for (const [i, item] of files.entries()) {
      if (op === "batch")
        append(list, (await image(op, item, a, progress)).blob);
      else {
        const b = await bitmap(item);
        const c = sheet ? canvas(580, 315, true) : canvas(1180, 1670, true);
        paint(c, b);
        b.close();
        if (sheet)
          sheet
            .getContext("2d")
            .drawImage(c, 25 + (i % 2) * 610, 30 + Math.floor(i / 2) * 342);
        else await pdfImage(doc, c);
        c.width = 1;
      }
      progress(((i + 1) / files.length) * 95);
    }
    return doc
      ? finish(doc)
      : sheet
        ? output(await encode(sheet), "png")
        : archive(list, "jpg");
  }
  if (
    ![
      "word",
      "jpg",
      "png",
      "order",
      "split",
      "stamp",
      "number",
      "reverse",
      "rotate",
      "graypdf",
      "compact",
      "read",
      "sheet",
    ].includes(op)
  )
    return image(op, f, a, progress);
  const { PDFDocument, degrees, rgb } = await import("pdf-lib");
  const dest = await PDFDocument.create();
  if (op === "word") {
    await word(dest, f);
    return finish(dest);
  }
  if (["read", "jpg", "png", "graypdf", "sheet", "compact"].includes(op)) {
    const d = await openPdf(f);
    try {
      if (op === "compact" && f.size <= a.cap * 1000) return output(f, "pdf");
      if (
        !["jpg", "png"].includes(op) &&
        d.numPages > (op === "read" ? 300 : op === "compact" ? 24 : 12)
      )
        fail("Page limit exceeded.");
      if (op === "compact")
        return await compress(d, a.cap, PDFDocument, progress);
      let sheet,
        lines = [];
      const exportImage = ["jpg", "png"].includes(op);
      const indices = exportImage
        ? (await import("./lab-core.js")).ranges(a.range || "", d.numPages)
        : Array.from({ length: d.numPages }, (_, i) => i);
      if (exportImage && indices.length > (limits().mb === 20 ? 25 : 100))
        fail("Page limit exceeded.");
      for (const [pos, index] of indices.entries()) {
        const n = index + 1;
        if (op === "read") {
          const p = await d.getPage(n);
          lines.push(
            (await p.getTextContent()).items
              .map((i) => i.str + (i.hasEOL ? "\n" : " "))
              .join(""),
          );
          p.cleanup();
        } else {
          let side = op === "sheet" ? 820 : 1600;
          if (exportImage) {
            const v = (await d.getPage(n)).getViewport({
              scale: (+a.dpi || 150) / 72,
            });
            try {
              dimensions(Math.ceil(v.width), Math.ceil(v.height), limits());
            } catch {
              fail("dpi");
            }
            side = Math.max(v.width, v.height);
          }
          const { c, v } = await render(d, n, side);
          if (op === "graypdf") {
            const copy = canvas(c.width, c.height),
              ctx = copy.getContext("2d");
            if (!("filter" in ctx)) fail(bad);
            ctx.filter = "grayscale(1)";
            ctx.drawImage(c, 0, 0);
            await pdfImage(dest, copy, v.width, v.height);
            copy.width = 1;
          } else if (op === "sheet") {
            const idx = (n - 1) % 4;
            if (!idx) sheet = canvas(1240, 1754, true);
            const cell = canvas(580, 830, true);
            paint(cell, c);
            sheet
              .getContext("2d")
              .drawImage(
                cell,
                20 + (idx % 2) * 620,
                20 + Math.floor(idx / 2) * 877,
              );
            if (idx === 3 || n === d.numPages) await pdfImage(dest, sheet);
          } else
            append(
              list,
              await encode(
                c,
                op === "jpg" ? "image/jpeg" : "image/png",
                (+a.quality || 95) / 100,
              ),
            );
          c.width = 1;
        }
        progress(((pos + 1) / indices.length) * 95);
      }
      if (op === "read") return txt(lines.join("\n\n"));
      return list.length ? archive(list, op) : finish(dest);
    } finally {
      await d.destroy();
    }
  }
  const src = await PDFDocument.load(await f.arrayBuffer()),
    ids = src.getPageIndices();
  if (ids.length > (op === "split" ? 200 : 100)) fail("Page limit exceeded.");
  if (op === "split") {
    for (const i of ids) {
      const d = await PDFDocument.create();
      d.addPage((await d.copyPages(src, [i]))[0]);
      append(list, (await finish(d)).blob);
      progress(((i + 1) / ids.length) * 95);
    }
    return archive(list, "pdf");
  }
  if (op === "order" || op === "reverse") {
    const seq =
      op === "reverse"
        ? ids.reverse()
        : a.order
            .split(",")
            .map((s) => (/^\s*\d+\s*$/.test(s) ? Number(s) - 1 : -1));
    if (seq.length > 100 || seq.some((i) => i < 0 || i >= ids.length))
      fail("Choose a valid page order.");
    if (seq.length > ids.length && (f.size * seq.length) / ids.length > limit)
      fail(big);
    const unique = [...new Set(seq)];
    const copies = await dest.copyPages(src, unique);
    const pool = new Map(unique.map((id, i) => [id, copies[i]]));
    const seen = new Set();
    for (const id of seq) {
      const page = pool.get(id);
      dest.addPage(seen.has(id) ? (await dest.copyPages(src, [id]))[0] : page);
      seen.add(id);
    }
    return finish(dest);
  }
  const font = await src.embedFont("Helvetica");
  for (const [i, p] of src.getPages().entries()) {
    const { width: w, height: h } = p.getSize();
    if (op === "rotate")
      p.setRotation(degrees((p.getRotation().angle + Number(a.angle)) % 360));
    else if (op === "stamp") {
      if (!a.stamp.trim()) fail(bad);
      const size = Math.min(
          66,
          (w * 0.75) / font.widthOfTextAtSize(a.stamp, 1),
        ),
        len = font.widthOfTextAtSize(a.stamp, size);
      p.drawText(a.stamp, {
        x: w / 2 - len * 0.43,
        y: h / 2 - len * 0.25,
        size,
        font,
        color: rgb(0.45, 0.45, 0.45),
        opacity: 0.35,
        rotate: degrees(30),
      });
    } else {
      const s = String(+a.start + i);
      p.drawText(s, {
        x: (w - font.widthOfTextAtSize(s, 12)) / 2,
        y: 12,
        font,
        size: 12,
      });
    }
  }
  return finish(src);
}
