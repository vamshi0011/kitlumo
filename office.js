import { hasRaster, recognizePage } from "./mixed-ocr.js";
import { readRows, blocks, wordPages } from "./word-layout.js";
import {
  small,
  el,
  choice,
  tr,
  documentPDF,
  verify,
  preview,
  pdf,
  fail,
  guard,
  MB,
  large,
  verifyErr,
} from "./lab-core.js";
import { render } from "./process.js";
const languages = {
  eng: "English",
  deu: "Deutsch",
  fra: "Français",
  spa: "Español",
  por: "Português",
  ita: "Italiano",
  nld: "Nederlands",
  ind: "Indonesia",
};
const others = {
  ara: "العربية",
  ben: "বাংলা",
  chi_sim: "中文",
  hin: "हिन्दी",
  jpn: "日本語",
  kor: "한국어",
  pol: "Polski",
  tam: "தமிழ்",
  tel: "తెలుగు",
  tha: "ไทย",
  tur: "Türkçe",
  vie: "Tiếng Việt",
};
const asset = (name) => new URL(name, import.meta.url).href;
function pageLimit(mode) {
  if (mode === "xlsx") return small ? 50 : 250;
  return small ? 12 : 45;
}
export function office({ fields, id, showLimit }) {
  const search = id === "searchable-pdf",
    format = search
      ? null
      : choice(fields, "Format", {
          xlsx: "Spreadsheet",
          pptx: "Presentation",
          docx: "Editable Word",
          csv: "CSV",
          odt: "ODT",
          rtf: "RTF",
          epub: "EPUB",
          svg: "SVG (PNG)",
        });
  const lang = choice(
    fields,
    "Language",
    search ? languages : { ...languages, ...others },
  );
  if (format) {
    const hint = el(fields, "small");
    format.onchange = () => {
      showLimit(pageLimit(format.value));
      lang.parentNode.hidden = format.value !== "docx";
      hint.hidden = !["csv", "odt", "rtf", "epub", "svg"].includes(
        format.value,
      );
      hint.textContent =
        format.value === "svg"
          ? "PNG → SVG · " + tr("Page") + " × 2+ → ZIP"
          : tr("Text only. Pictures, headers and table layout are omitted.") +
            (format.value === "csv" ? " · " + tr("Page") + " × 2+ → ZIP" : "");
    };
    format.onchange();
  }
  el(fields, "small", "Review names and numbers.");
  return {
    async handle([f], { result, progress, signal, download }) {
      const mode = format?.value || "pdf";
      if (search) await guard(f, signal);
      const doc = await documentPDF(f, pageLimit(mode));
      if (["csv", "odt", "rtf", "epub", "svg"].includes(mode)) {
        try {
          const { convert } = await import("./export-formats.js");
          return await convert(doc, mode, {
            result,
            progress,
            signal,
            download,
          });
        } finally {
          await doc.destroy();
        }
      }
      let book,
        slides,
        worker,
        lib,
        dest,
        font,
        content = [], confidence = [],
        total = 0,
        recognized = 0,
        chars = 0;
      const stop = () => worker?.terminate();
      signal.addEventListener("abort", stop, { once: true });
      try {
        if (mode === "xlsx")
          book = new (await import("exceljs")).default.Workbook();
        if (mode === "pptx") {
          const P = (await import("pptxgenjs")).default;
          slides = new P();
          slides.layout = "LAYOUT_WIDE";
        }
        if (search) {
          lib = await import("pdf-lib");
          dest = await lib.PDFDocument.load(await f.arrayBuffer());
        }
        for (let i = 1; i <= doc.numPages; i++) {
          signal.throwIfAborted();
          const p = await doc.getPage(i);
          if (slides) {
            const { c } = await render(doc, i, small ? 1300 : 1900);
            const ratio = Math.min(13.333 / c.width, 7.5 / c.height),
              w = c.width * ratio,
              h = c.height * ratio;
            const data = c.toDataURL("image/jpeg", 0.95);
            if (i === 1) el(result, "img", "", "exportSample").src = data;
            c.width = 1;
            total += data.length;
            if (total > (small ? 18 : 65) * MB) fail(large);
            slides
              .addSlide()
              .addImage({ data, x: (13.333 - w) / 2, y: (7.5 - h) / 2, w, h });
          } else {
            const native = (await p.getTextContent()).items,
              cells = readRows(native),
              lines = cells.map((row) => row.map((c) => c.text));
            let text = lines.map((row) => row.join("\t")).join("\n");
            if (book) {
              const sheet = book.addWorksheet("Page " + i);
              if (!lines.length)
                el(
                  result,
                  "p",
                  "#" + i + " · " + tr("No readable text on this page."),
                );
              for (const line of lines) sheet.addRow(line);
              sheet.columns?.forEach((col) => (col.width = 28));
            } else if (!text.trim() || (await hasRaster(p))) {
              if (!worker) {
                const { createWorker } = (await import("tesseract.js")).default;
                worker = await createWorker(lang.value, 1, {
                  workerPath: asset("ocr-worker.js"),
                  workerBlobURL: false,
                  corePath: asset("ocr-core.js"),
                  langPath: asset(".").slice(0, -1),
                  cacheMethod: "none",
                  errorHandler: () => {},
                });
              }
              signal.throwIfAborted();
              const { c, v } = await render(doc, i, small ? 1550 : 2200);
              const {
                data,
                words,
                text: combined,
              } = await recognizePage(worker, p, c, native);
              signal.throwIfAborted();
              const scan = data.text.trim();
              if (scan) confidence[i-1] = Math.round(data.confidence || 0);
              if (scan && search && !words.length) fail(verifyErr);
              text = combined;
              if (scan) cells.length = 0;
              if (scan || !text.trim())
                el(
                  result,
                  "p",
                  "#" +
                    i +
                    " · " +
                    tr("Recognition confidence") +
                    " " +
                    Math.round(data.confidence || 0) +
                    "% · " +
                    tr(
                      scan
                        ? "Review names and numbers."
                        : "No readable text on this page.",
                    ),
                );
              if (search && scan) {
                const page = dest.getPage(i - 1);
                if (page.getRotation().angle % 360)
                  fail(tr("Rotate") + " · 0°");
                font ??= await dest.embedFont(lib.StandardFonts.Helvetica);
                const key = page.node.newFontDictionary(font.name, font.ref);
                const { x, y, width, height } = page.getCropBox(),
                  sx = width / c.width,
                  sy = height / c.height;
                for (const { word, left, top, w, h } of words) {
                  const size = Math.max(1, h * sy),
                    scale = (w * sx) / font.widthOfTextAtSize(word, size);
                  if (!Number.isFinite(scale) || scale <= 0) continue;
                  page.pushOperators(
                    lib.pushGraphicsState(),
                    lib.beginText(),
                    lib.setTextRenderingMode(lib.TextRenderingMode.Invisible),
                    lib.setFontAndSize(key, size),
                    lib.setTextMatrix(
                      scale,
                      0,
                      0,
                      1,
                      x + left * sx,
                      y + height - (top + h) * sy,
                    ),
                    lib.showText(font.encodeText(word)),
                    lib.endText(),
                    lib.popGraphicsState(),
                  );
                  recognized++;
                }
              }
              c.width = 1;
            } else
              el(
                result,
                "small",
                "#" + i + " · " + tr("Page text") + " · " + text.length,
              );
            if (book && i === 1 && text.trim())
              el(result, "pre", "", "exportSample").textContent = text.slice(
                0,
                600,
              );
            chars += text.length;
            if (mode === "docx")
              content.push(
                cells.length
                  ? blocks(cells)
                  : text.split("\n").map((line) => ({ line })),
              );
          }
          p.cleanup();
          progress((85 * i) / doc.numPages);
        }
        if (search) {
          if (!chars || (!recognized && !(await hasText(doc))))
            fail("No readable text on this page.");
          const out = recognized ? pdf(await dest.save()) : f;
          await verify(out, doc.numPages, signal);
          await preview(result, [["Original", f], ["Output", out]], doc.numPages, signal);
          download(out, "searchable.pdf");
          return;
        }
        let blob;
        if (slides) blob = await slides.write({ outputType: "blob" });
        else if (!chars) fail("No readable text on this page.");
        else if (book) blob = new Blob([await book.xlsx.writeBuffer()]);
        else {
          const { Document, Packer } = await import("docx");
          blob = await Packer.toBlob(
            new Document({
              sections: [{ children: await wordPages(content) }],
            }),
          );
        }
        const { unzipSync } = await import("fflate"),
          main = {
            xlsx: "xl/workbook.xml",
            pptx: "ppt/presentation.xml",
            docx: "word/document.xml",
          }[mode];
        const parts = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
          filter: (f) => f.name === main,
        });
        if (!parts[main]?.length) fail(verifyErr);
        const saved = download(blob, "kitlumo." + mode);
        if (mode === "docx") {
          const {reviewWord} = await import("./word-review.js");
          signal.throwIfAborted();
          reviewWord(result, f, content, content.map((_,i)=>i+1), confidence, tr, saved.link, saved.replace);
        }
      } finally {
        signal.removeEventListener("abort", stop);
        stop();
        await doc.destroy();
      }
    },
  };
}
async function hasText(doc) {
  for (let i = 1; i <= doc.numPages; i++)
    if (
      (await (await doc.getPage(i)).getTextContent()).items.some((x) =>
        x.str?.trim(),
      )
    )
      return true;
  return false;
}
