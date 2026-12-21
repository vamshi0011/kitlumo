import { small, el, fail, tr, large, verifyErr, MB } from "./lab-core.js";
import { render } from "./process.js";
import { readRows } from "./word-layout.js";
import { zipSync, strToU8, unzipSync } from "fflate";

const xml = (s) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function quote(s) {
  // Avoid executing spreadsheet formulas when a CSV is opened.
  if (/^[\s\p{Cf}]*[=+@\-＝＋－＠]/u.test(s) && !/^-\d+(\.\d+)?$/.test(s))
    s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
function rtf(s) {
  return s.replace(/[^\x20-\x7e]|[{}\\]/g, (c) =>
    "{}\\".includes(c)
      ? "\\" + c
      : "\\u" + ((c.charCodeAt(0) << 16) >> 16) + "?",
  );
}
function pack(parts, mime) {
  const entries = mime ? { mimetype: [strToU8(mime), { level: 0 }] } : {};
  for (const [name, body] of Object.entries(parts)) {
    if (name.endsWith("xml") || name.endsWith(".opf")) {
      const tree = new DOMParser().parseFromString(body, "application/xml");
      if (tree.querySelector("parsererror")) fail(verifyErr);
    }
    entries[name] = strToU8(body);
  }
  const bytes = zipSync(entries, { level: 2 });
  const check = unzipSync(bytes);
  for (const k of Object.keys(parts))
    if (check[k]?.length !== entries[k].length) fail(verifyErr);
  return new Blob([bytes], { type: mime || "application/zip" });
}
function odt(pages) {
  const mime = "application/vnd.oasis.opendocument.text";
  return pack(
    {
      "META-INF/manifest.xml":
        '<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="' +
        mime +
        '"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>',
      "content.xml":
        '<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" office:version="1.2"><office:body><office:text>' +
        pages
          .map((rows) =>
            rows.map((s) => "<text:p>" + xml(s) + "</text:p>").join(""),
          )
          .join("<text:p/>") +
        "</office:text></office:body></office:document-content>",
    },
    mime,
  );
}
function ebook(pages) {
  const xhtml =
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="und" xml:lang="und"><head><title>Kitlumo</title></head><body>';
  return pack(
    {
      "META-INF/container.xml":
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
      "book.opf":
        '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="id" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:' +
        crypto.randomUUID() +
        '</dc:identifier><dc:title>Kitlumo</dc:title><dc:language>und</dc:language><meta property="dcterms:modified">' +
        new Date().toISOString().slice(0, 19) +
        'Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/><item id="body" href="content.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="body"/></spine></package>',
      "nav.xhtml":
        xhtml +
        '<nav epub:type="toc"><h1>Kitlumo</h1><ol>' +
        pages
          .map(
            (_, i) =>
              '<li><a href="content.xhtml#p' + i + '">' + (i + 1) + "</a></li>",
          )
          .join("") +
        "</ol></nav></body></html>",
      "content.xhtml":
        xhtml +
        pages
          .map(
            (rows, i) =>
              '<div id="p' +
              i +
              '">' +
              rows.map((s) => "<p>" + xml(s) + "</p>").join("") +
              "</div>",
          )
          .join("") +
        "</body></html>",
    },
    "application/epub+zip",
  );
}
export async function convert(
  doc,
  mode,
  { result, progress, signal, download },
) {
  const pages = [],
    parts = {};
  let total = 0,
    sample = "";
  for (let i = 1; i <= doc.numPages; i++) {
    signal.throwIfAborted();
    const p = await doc.getPage(i);
    const name = "page-" + String(i).padStart(2, "0") + "." + mode;
    if (mode === "svg") {
      const { c } = await render(doc, i, small ? 1400 : 2000);
      try {
        const dims = 'width="' + c.width + '" height="' + c.height + '"';
        const data = c.toDataURL("image/png");
        if (!data.startsWith("data:image/png;base64,")) fail(verifyErr);
        if (i === 1) sample = data;
        parts[name] =
          '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
          dims +
          ' viewBox="0 0 ' +
          c.width +
          " " +
          c.height +
          '"><image ' +
          dims +
          ' xlink:href="' +
          data +
          '"/></svg>';
        total += parts[name].length;
        if (total > (small ? 9 : 26) * MB) fail(large);
      } finally {
        c.width = 1;
      }
    } else {
      const rows = readRows((await p.getTextContent()).items).map((row) =>
        row.map((cell) => cell.text),
      );
      const lines = rows.map((r) => r.join("  "));
      if (!lines.some((s) => s.trim()))
        fail("#" + i + " · " + tr("No readable text on this page.") + " · OCR");
      total += lines.reduce((sum, s) => sum + s.length + 12, 0);
      if (total > (small ? 250000 : 1000000)) fail(large);
      if (mode === "csv")
        parts[name] =
          "\ufeff" +
          rows.map((r) => r.map(quote).join(",")).join("\r\n") +
          "\r\n";
      else pages.push(lines);
      if (i === 1)
        sample = (parts[name] || lines.slice(0, 6).join("\n")).slice(0, 600);
    }
    p.cleanup();
    progress((i * 90) / doc.numPages);
  }
  signal.throwIfAborted();
  let blob,
    ext = mode;
  if (mode === "odt") blob = odt(pages);
  else if (mode === "epub") blob = ebook(pages);
  else if (mode === "rtf")
    blob = new Blob(
      [
        "{\\rtf1\\ansi\\uc1 " +
          pages.map((rows) => rows.map(rtf).join("\\par\n")).join("\\page\n") +
          "}",
      ],
      { type: "application/rtf" },
    );
  else if (doc.numPages > 1) {
    ext = "zip";
    blob = pack(parts);
  } else
    blob = new Blob(Object.values(parts), {
      type: mode === "csv" ? "text/csv;charset=utf-8" : "image/svg+xml",
    });
  if (mode === "svg") el(result, "img", "", "exportSample").src = sample;
  else el(result, "pre", "", "exportSample").textContent = sample;
  download(blob, "kitlumo." + ext);
}
