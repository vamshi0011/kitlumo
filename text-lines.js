import {
  PDFName,
  PDFArray,
  PDFRawStream,
  PDFRef,
  decodePDFRawStream,
  StandardFonts,
} from "pdf-lib";
import { el, input, tr, fail, verifyErr } from "./lab-core.js";
const key = PDFName.of;
// Only recognize self-contained simple text blocks. Never search binary image
// data for operators or apply a new encoding to a subset font.
const simple =
  /^q$|^Q$|^BT$|^ET$|^T\*$|^[-.\d ]+ (?:rg|g|k|TL|Tm|Td)$|^\/[\w-]+ [\d.]+ Tf$|^<([\da-fA-F]+)> Tj$|^\([^()\\]*\) Tj$/;
function streams(page) {
  const c = page.node.Contents();
  return c instanceof PDFArray ? c.asArray() : [page.node.get(key("Contents"))];
}
function parse(doc, page, ref) {
  const stream = doc.context.lookup(ref);
  if (!(stream instanceof PDFRawStream) || stream.getContents().length > 32768)
    return;
  const filter = stream.dict.get(key("Filter"));
  if (filter && String(filter) !== "/FlateDecode") return;
  const data = decodePDFRawStream(stream).decode();
  if (data.length > 250000 || data.some((b) => b > 126)) return;
  const lines = new TextDecoder().decode(data).split(/\r?\n/);
  if (!lines.every((l) => !l.trim() || simple.test(l.trim()))) return;
  const fonts = page.node.Resources()?.lookup(key("Font"));
  const found = [];
  let font;
  for (const [i, raw] of lines.entries()) {
    const op = raw.trim();
    if (op === "BT" || op === "ET" || op === "Q") font = null;
    if (op.endsWith(" Tf")) {
      const f = fonts?.lookup(key(op.split(" ")[0].slice(1)));
      const name = String(f?.get(key("BaseFont"))).slice(1);
      font =
        String(f?.get(key("Subtype"))) === "/Type1" &&
        String(f?.get(key("Encoding"))) === "/WinAnsiEncoding" &&
        !f.has(key("ToUnicode")) &&
        !f.has(key("FontDescriptor")) &&
        Object.values(StandardFonts).includes(name) &&
        /^(Helvetica|Times|Courier)/.test(name)
          ? name
          : null;
    }
    if (!font || !op.endsWith(" Tj")) continue;
    const value = op.slice(1, -4);
    if (op[0] === "<" && value.length % 2) continue;
    const text =
      op[0] === "<"
        ? value.replace(/../g, (p) => String.fromCharCode(parseInt(p, 16)))
        : value;
    if (/^[ -~]{1,256}$/.test(text) && text.trim())
      found.push({ i, font, text });
  }
  return { lines, found };
}
export function lineEditor(parent) {
  const panel = el(parent, "details"),
    summary = el(
      panel,
      "summary",
      tr("Replace") + " · " + tr("Page text") + " (Beta)",
    );
  const hint = el(panel, "small", "This preview is not a secure redaction.");
  el(panel, "p", tr("Run") + " → " + tr("Preview") + " · " + tr("Output"));
  const box = el(panel, "div", "", "stack");
  let source,
    counts,
    current,
    edits = new Map();
  function show(n) {
    current = n;
    box.replaceChildren();
    if (!panel.open || !source || n < 1 || n > source.getPageCount()) return;
    const page = source.getPage(n - 1);
    for (const [index, ref] of streams(page).entries()) {
      if (!(ref instanceof PDFRef) || counts.get(String(ref)) !== 1) continue;
      let parsed;
      try {
        parsed = parse(source, page, ref);
      } catch {
        continue;
      }
      for (const { i, font, text } of parsed?.found || []) {
        const id = n + "-" + index + "-" + i;
        const ctl = input(
          box,
          tr("Original") + " · " + text,
          "text",
          edits.get(id)?.next ?? text,
        );
        ctl.maxLength = 256;
        ctl.dir = "ltr";
        ctl.oninput = () => {
          if (ctl.value === text) edits.delete(id);
          else edits.set(id, { n, index, i, font, text, next: ctl.value });
          summary.textContent =
            tr("Replace") + " · " + tr("Page text") + " (Beta) · " + edits.size;
        };
      }
    }
    if (!box.children.length)
      el(box, "p", tr("Page text") + " · 0 — " + tr("Add text") + " / OCR");
  }
  panel.ontoggle = () => show(current);
  return {
    load(doc) {
      source = doc;
      edits.clear();
      counts = new Map();
      panel.open = false;
      panel.hidden = !doc;
      summary.textContent = tr("Replace") + " · " + tr("Page text") + " (Beta)";
      box.replaceChildren();
      if (doc)
        for (const page of doc.getPages())
          for (const ref of streams(page))
            counts.set(String(ref), (counts.get(String(ref)) || 0) + 1);
    },
    show,
    async apply(doc) {
      const fonts = new Map(),
        changes = new Map();
      for (const { n, index, i, font, text, next } of edits.values()) {
        if (!/^[ -~]+$/.test(next) || !next.trim())
          fail(tr("Replace") + " · A–Z a–z 0–9 · " + tr("Page") + " " + n);
        const page = doc.getPage(n - 1),
          ref = streams(page)[index];
        if (!changes.has(ref)) changes.set(ref, parse(doc, page, ref));
        const { lines, found } = changes.get(ref);
        if (!found.some((x) => x.i === i && x.text === text && x.font === font))
          fail(verifyErr);
        if (!fonts.has(font)) fonts.set(font, await doc.embedFont(font));
        const face = fonts.get(font);
        if (
          face.widthOfTextAtSize(next, 12) >
          face.widthOfTextAtSize(text, 12) + 0.01
        )
          fail(
            tr("Page") +
              " " +
              n +
              " · " +
              tr("Width") +
              " > " +
              tr("Original") +
              " · " +
              text,
          );
        lines[i] = face.encodeText(next).toString() + " Tj";
      }
      for (const [ref, change] of changes)
        doc.context.assign(
          ref,
          doc.context.flateStream(change.lines.join("\n")),
        );
    },
    async verify(doc) {
      for (const n of new Set([...edits.values()].map((v) => v.n))) {
        const p = await doc.getPage(n),
          txt = (await p.getTextContent()).items
            .map((t) => t.str)
            .join(" ")
            .replace(/\s/g, "");
        for (const edit of edits.values())
          if (edit.n === n && !txt.includes(edit.next.replace(/\s/g, "")))
            fail(verifyErr);
      }
    },
    get changed() {
      return edits.size > 0;
    },
  };
}
