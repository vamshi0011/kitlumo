import { fileSize } from "./sizes.js";
import { limits, inspect, dimensions } from "./safety.js";
const stage = (stage, percent) => postMessage({ stage, percent });
import { check, pages, validate, run } from "./engine.js";
self.onmessage = async ({ data: { tool, args, files, compact, target } }) => {
  try {
    const { id, group, fields } = tool;
    let vals = fields.map((f, i) => validate(f, args[i]));
    if (group === "PDF" || group === "Images") {
      check(
        files.length >= (id === "merge-pdf" ? 2 : 1),
        "Select " + (id === "merge-pdf" ? "at least two PDFs." : "a file."),
      );
      const l = limits(compact ? { maxTouchPoints: 2 } : navigator);
      stage("Checking file headers…", 5);
      await inspect(files, group, l);
      if (group === "PDF") {
        const { PDFDocument } = await import("pdf-lib");
        const result = await PDFDocument.create();
        for (const [i, f] of files.entries()) {
          stage(
            "Reading PDF " + (i + 1) + " of " + files.length + "…",
            Math.round(10 + (80 * i) / files.length),
          );
          let src;
          try {
            src = await PDFDocument.load(await f.arrayBuffer(), {
              throwOnInvalidObject: true,
            });
          } catch {
            throw Error(
              "Cannot read this PDF. Check for encryption or file damage.",
            );
          }
          let count = src.getPageCount();
          check(
            count > 0 && count <= l.pages,
            "Choose a PDF with 1 to " + l.pages + " pages on this device.",
          );
          const indices =
            id === "merge-pdf" ? src.getPageIndices() : pages(vals[1], count);
          check(
            result.getPageCount() + indices.length <= l.pages,
            "Choose up to " + l.pages + " output pages on this device.",
          );
          stage("Copying " + indices.length + " pages…");
          for (let p of await result.copyPages(src, indices)) result.addPage(p);
        }
        stage("Saving the new PDF…", 95);
        postMessage({
          blob: new Blob([await result.save()], { type: "application/pdf" }),
          text: result.getPageCount() + " pages",
          ext: "pdf",
        });
        return;
      }
      stage("Decoding image…");
      let img;
      try {
        img = await createImageBitmap(files[0]);
      } catch {
        throw Error("Select a readable PNG, JPEG or WebP image.");
      }
      dimensions(img.width, img.height, l);
      stage("Drawing output…", 35);
      const compress = id === "compress-image",
        w = compress ? img.width : Math.min(+vals[1], img.width),
        h = Math.max(1, Math.round((img.height * w) / img.width));
      let canvas = new OffscreenCanvas(w, h),
        ctx = canvas.getContext("2d"),
        ext = compress ? "jpeg" : vals[2].toLowerCase();
      if (ext === "jpeg") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      img.close();
      stage("Encoding " + ext.toUpperCase() + "…");
      const encode = (quality) =>
        canvas.convertToBlob({ type: "image/" + ext, quality });
      let blob;
      if (compress && target) {
        check(
          Number.isInteger(target) && target >= 10 && target <= 5000,
          "Choose a target from 10 to 5,000 KB.",
        );
        const max = target * 1000;
        let low = 1,
          high = 100;
        while (low <= high) {
          const mid = (low + high) >> 1;
          stage("Checking JPEG quality " + mid + "%…");
          const candidate = await encode(mid / 100);
          if (candidate.size <= max) {
            blob = candidate;
            low = mid + 1;
          } else high = mid - 1;
        }
        check(
          blob,
          "This target needs fewer pixels. Try Resize Image first or choose a larger size.",
        );
      } else blob = await encode(compress ? +vals[1] / 100 : 0.92);
      canvas.width = canvas.height = 1;
      check(
        blob.type === "image/" + ext,
        "This format is unavailable in your browser. Try PNG.",
      );
      postMessage({
        blob,
        ext,
        text:
          w +
          " × " +
          h +
          " px · " +
          fileSize(files[0].size) +
          " original" +
          (blob.size >= files[0].size
            ? " · No size reduction"
            : " · " +
              Math.floor(100 * (1 - blob.size / files[0].size)) +
              "% smaller"),
      });
      return;
    }
    if (id === "qr-code") {
      const qr = (await import("qrcode")).default;
      check(
        vals[0].trim() && new TextEncoder().encode(vals[0]).length <= 1500,
        "Enter up to 1,500 bytes of text.",
      );
      let { modules } = qr.create(vals[0]),
        n = modules.size,
        scale = Math.ceil(640 / (n + 8)),
        size = scale * (n + 8);
      let canvas = new OffscreenCanvas(size, size),
        ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "black";
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (modules.get(i, j))
            ctx.fillRect((j + 4) * scale, (i + 4) * scale, scale, scale);
      postMessage({
        blob: await canvas.convertToBlob(),
        ext: "png",
        text: "Scan to verify before sharing.",
      });
      return;
    }
    postMessage({ text: run(id, vals) });
  } catch (e) {
    postMessage({ error: e.message || "Unable to process input." });
  }
};
