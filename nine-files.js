import { inspect, limits } from "./safety.js";
import {
  canvas,
  bitmap,
  paint,
  openPdf,
  render,
  processFiles,
} from "./process.js";
const limit = limits();
export const invalid = "Choose matching files within the size limit.",
  pdfError = "Choose an unlocked PDF with fewer pages.",
  smaller = "Select a smaller image or increase the size limit.";
const fail = (msg) => {
  throw Error(msg);
};
const output = (blob, ext) => ({ blob, ext });
const encode = (c, type = "image/png") =>
  new Promise((yes, no) =>
    c.toBlob((b) => (b ? yes(b) : no(Error(smaller))), type, 0.94),
  );
export async function detect(files) {
  if (
    !files.length ||
    files.length > 10 ||
    files.reduce((s, f) => s + f.size, 0) > limit.mb * 1048576
  )
    fail(invalid);
  let kind;
  for (const f of files) {
    const head = new TextDecoder("latin1").decode(
      await f.slice(0, 32).arrayBuffer(),
    );
    const type = head.startsWith("%PDF-")
      ? "pdf"
      : /^.{4}ftyp(heic|heix|mif1|hevc|hevx|msf1)/s.test(head)
        ? "heic"
        : "img";
    if (kind && kind !== type) fail(invalid);
    if (type !== "heic")
      await inspect([f], type === "img" ? "Images" : "PDF").catch(() =>
        fail(invalid),
      );
    kind = type;
  }
  if (kind === "heic" && files.length > 1) fail(invalid);
  return kind;
}
async function heic(file) {
  const message = "Use a valid still HEIC file within the pixel limit.";
  const worker = new Worker(new URL("heic-worker.js", import.meta.url), {
    type: "module",
  });
  let timer;
  try {
    const buffer = await file.arrayBuffer();
    const { data, w, h } = await new Promise((resolve, reject) => {
      const stop = () => reject(Error(message));
      timer = setTimeout(stop, 35000);
      worker.onerror = (e) => {
        e.preventDefault();
        stop();
      };
      worker.onmessage = (e) => (e.data ? resolve(e.data) : stop());
      worker.postMessage({ buffer, limit }, [buffer]);
    });
    const c = canvas(w, h);
    c.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
    return output(await encode(c, "image/jpeg"), "jpg");
  } finally {
    worker.terminate();
    clearTimeout(timer);
  }
}
async function compare(files, view, progress, t) {
  if (files.length !== 2) fail("Choose two PDF files.");
  const docs = [];
  try {
    for (const f of files) docs.push(await openPdf(f));
    const total = Math.max(...docs.map((d) => d.numPages));
    if (total > 12) fail(pdfError);
    let changes = 0;
    for (let i = 1; i <= total; i++) {
      const row = document.createElement("div"),
        images = [];
      for (const d of docs)
        images.push(i <= d.numPages ? await render(d, i, 520) : null);
      const [a, b] = images.map((v) => v?.c || canvas(1, 1, true));
      const w = Math.max(a.width, b.width),
        h = Math.max(a.height, b.height);
      const data = [a, b].map((c) => {
        const tmp = canvas(w, h, true),
          ctx = tmp.getContext("2d");
        ctx.drawImage(c, 0, 0);
        return ctx.getImageData(0, 0, w, h);
      });
      const diff = canvas(w, h),
        ctx = diff.getContext("2d"),
        x = data[0].data,
        y = data[1].data;
      let changed =
        images.includes(null) ||
        ["width", "height"].some(
          (k) => Math.abs(images[0].v[k] - images[1].v[k]) > 0.01,
        );
      for (let j = 0; j < x.length; j += 4) {
        if (
          Math.max(...[0, 1, 2].map((k) => Math.abs(x[j + k] - y[j + k]))) > 18
        ) {
          changed = true;
          x[j] = 239;
          x[j + 1] = 45;
          x[j + 2] = 12;
        } else x[j] = x[j + 1] = x[j + 2] = 205 + x[j] * 0.19;
      }
      ctx.putImageData(data[0], 0, 0);
      if (changed) {
        changes++;
        ctx.strokeStyle = "#ef4112";
        ctx.lineWidth = 6;
        ctx.strokeRect(0, 0, w, h);
      }
      [a, b, diff].forEach((c, k) => {
        const label = document.createElement("span");
        label.textContent =
          t(["Original", "Revision", "Changes"][k]) +
          " " +
          i +
          (k < 2 && !images[k] ? " —" : "");
        label.append(c);
        row.append(label);
      });
      view.append(row);
      progress((i / total) * 100);
    }
    return { text: t("Changes") + " · " + changes + " / " + total };
  } catch (e) {
    fail(pdfError);
  } finally {
    for (const d of docs) await d.destroy();
  }
}
async function sheet(files, a, print) {
  const { PDFDocument } = await import("pdf-lib"),
    doc = await PDFDocument.create(),
    mm = 72 / 25.4,
    page = doc.addPage([210 * mm, 297 * mm]);
  for (const [i, f] of files.entries()) {
    const w = print ? +a.width : i ? 65 : 45,
      h = print ? +a.height : i ? 24 : 58;
    const c = canvas(
        Math.round((w * 300) / 25.4),
        Math.round((h * 300) / 25.4),
        true,
      ),
      b = await bitmap(f);
    paint(c, b, print);
    b.close();
    const img = await doc.embedJpg(
      await (await encode(c, "image/jpeg")).arrayBuffer(),
    );
    function put(x, y) {
      const box = {
        x: x * mm,
        y: (297 - y - h) * mm,
        width: w * mm,
        height: h * mm,
      };
      page.drawImage(img, box);
      if (print) page.drawRectangle({ ...box, borderWidth: 0.3 });
    }
    if (print) {
      for (let y = 10; y + h <= 287; y += h + 3)
        for (let x = 10; x + w <= 200; x += w + 3) put(x, y);
    } else put((210 - w) / 2, i ? 145 : 70);
  }
  return output(
    new Blob([await doc.save()], { type: "application/pdf" }),
    "pdf",
  );
}
export async function perform(id, files, a, view, progress, t) {
  const kind = await detect(files);
  if (id === "smart-file-tools") id = a.operation;
  if (id === "heic-to-jpg") {
    if (kind !== "heic") fail(invalid);
    return heic(files[0]);
  }
  if (id === "compare-pdf") {
    if (kind !== "pdf") fail(invalid);
    return compare(files, view, progress, t);
  }
  if (id === "merge") {
    if (kind !== "pdf" || files.length < 2) fail(invalid);
    const { PDFDocument } = await import("pdf-lib"),
      doc = await PDFDocument.create();
    for (const [i, f] of files.entries()) {
      const d = await PDFDocument.load(await f.arrayBuffer()).catch(() =>
        fail(pdfError),
      );
      if (doc.getPageCount() + d.getPageCount() > limit.pages) fail(pdfError);
      for (const page of await doc.copyPages(d, d.getPageIndices()))
        doc.addPage(page);
      progress(((i + 1) * 90) / files.length);
    }
    return output(
      new Blob([await doc.save()], { type: "application/pdf" }),
      "pdf",
    );
  }
  if (kind !== (id === "compact" ? "pdf" : "img")) fail(invalid);
  if (["compact", "images", "batch", "shrink"].includes(id))
    return processFiles(id, files, a, progress);
  if (id === "a4-passport-photos" || id === "photo-signature-pdf")
    return sheet(files, a, id === "a4-passport-photos");
  if (id === "declaration-resizer")
    return processFiles("fit", files, a, progress);
  if (id === "exam-application-kit") {
    const parts = {},
      sizes = [];
    for (const [i, f] of files.entries()) {
      const { blob } = await processFiles(
        i ? "fit" : "photo",
        [f],
        {
          width: a["w" + i],
          height: a["h" + i],
          cap: a["k" + i],
          x: 50,
          y: 50,
        },
        progress,
      );
      const name = ["photo.jpg", "signature.jpg", "declaration.jpg"][i];
      parts[name] = new Uint8Array(await blob.arrayBuffer());
      sizes.push(name + " · " + (blob.size / 1000).toFixed(2) + " KB");
      progress(((i + 1) * 95) / files.length);
    }
    const { zipSync } = await import("fflate");
    return {
      blob: new Blob([zipSync(parts, { level: 0 })], {
        type: "application/zip",
      }),
      ext: "zip",
      text: sizes.join("\n"),
    };
  }
  const b = await bitmap(files[0]),
    scan = id === "qr-scanner",
    clean = id === "signature-cleaner";
  const scale = scan ? Math.min(1, 2000 / Math.max(b.width, b.height)) : 1;
  const c = canvas(
      Math.max(1, Math.round(b.width * scale)),
      Math.max(1, Math.round(b.height * scale)),
      clean || scan,
    ),
    g = c.getContext("2d");
  g.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  if (scan || clean) {
    const frame = g.getImageData(0, 0, c.width, c.height),
      d = frame.data;
    if (scan) {
      const { default: read } = await import("jsqr");
      const result = read(d, c.width, c.height);
      if (!result?.data) fail("Use a clearer picture with one QR code.");
      return { text: result.data };
    }
    for (let i = 0; i < d.length; i += 4)
      if ((d[i] + d[i + 1] + d[i + 2]) / 3 >= +a.threshold)
        d[i] = d[i + 1] = d[i + 2] = 255;
    g.putImageData(frame, 0, 0);
  }
  return output(await encode(c), "png");
}
