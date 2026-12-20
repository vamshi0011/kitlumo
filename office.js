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
function rows(items) {
  const lines = [];
  for (const t of items
    .filter((t) => t.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const y = t.transform[5];
    let last = lines.at(-1);
    if (!last || Math.abs(last.y - y) > Math.max(2, t.height * 0.4)) {
      last = { y, cells: [] };
      lines.push(last);
    }
    last.cells.push(t);
  }
  return lines.map((l) =>
    l.cells
      .sort((a, b) => a.transform[4] - b.transform[4])
      .map((c) => c.str.trim()),
  );
}
const asset = (name) => new URL(name, import.meta.url).href;
export function office({ fields, id }) {
  const search = id === "searchable-pdf",
    format = search
      ? null
      : choice(fields, "Format", {
          xlsx: "Spreadsheet",
          pptx: "Presentation",
          docx: "Editable Word",
        });
  const lang = choice(
    fields,
    "Language",
    search ? languages : { ...languages, ...others },
  );
  if (format) {
    format.onchange = () => (lang.parentNode.hidden = format.value !== "docx");
    format.onchange();
  }
  el(fields, "small", "Review names and numbers.");
  return {
    async handle([f], { result, progress, signal, download }) {
      const mode = format?.value || "pdf";
      if (search) await guard(f);
      const doc = await documentPDF(
        f,
        mode === "xlsx" ? (small ? 50 : 250) : small ? 12 : 45,
      );
      let book,
        slides,
        worker,
        lib,
        dest,
        font,
        content = [],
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
            c.width = 1;
            total += data.length;
            if (total > (small ? 18 : 65) * MB) fail(large);
            slides
              .addSlide()
              .addImage({ data, x: (13.333 - w) / 2, y: (7.5 - h) / 2, w, h });
          } else {
            const lines = rows((await p.getTextContent()).items);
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
            } else if (!text.trim()) {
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
              const { data } = await worker.recognize(
                c,
                {},
                { text: true, tsv: true },
              );
              text = data.text.trim();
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
                    text
                      ? "Review names and numbers."
                      : "No readable text on this page.",
                  ),
              );
              if (search && text) {
                const page = dest.getPage(i - 1);
                if (page.getRotation().angle % 360)
                  fail(tr("Rotate") + " · 0°");
                font ??= await dest.embedFont(lib.StandardFonts.Helvetica);
                const key = page.node.newFontDictionary(font.name, font.ref);
                const { x, y, width, height } = page.getCropBox(),
                  sx = width / c.width,
                  sy = height / c.height;
                for (const line of data.tsv.split("\n")) {
                  const cols = line.split("\t"),
                    word = cols[11]?.trim();
                  if (cols[0] !== "5" || !word) continue;
                  const [left, top, w, h] = cols.slice(6, 10).map(Number);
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
            chars += text.length;
            if (mode === "docx") content.push(text);
          }
          p.cleanup();
          progress((85 * i) / doc.numPages);
        }
        if (search) {
          if (!chars || (!recognized && !(await hasText(doc))))
            fail("No readable text on this page.");
          const out = recognized ? pdf(await dest.save()) : f;
          await verify(out, doc.numPages, signal);
          await preview(result, [["Output", out]], doc.numPages, signal);
          download(out, "searchable.pdf");
          return;
        }
        let blob;
        if (slides) blob = await slides.write({ outputType: "blob" });
        else if (!chars) fail("No readable text on this page.");
        else if (book) blob = new Blob([await book.xlsx.writeBuffer()]);
        else {
          const { Document, Paragraph, Packer } = await import("docx");
          blob = await Packer.toBlob(
            new Document({
              sections: [
                {
                  children: content.flatMap((v, i) =>
                    v
                      .split("\n")
                      .map(
                        (text, j) =>
                          new Paragraph({ text, pageBreakBefore: i > 0 && !j }),
                      ),
                  ),
                },
              ],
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
        download(blob, "kitlumo." + mode);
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
