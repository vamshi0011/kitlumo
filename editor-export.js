import { documentPDF, pdf, small, verifyErr, fail, large, MB, structural } from "./lab-core.js";
import { openPdf, render } from "./process.js";

// Rebuild every page from visible pixels. Never copy any source object,
// including metadata, alternate layers, annotations or embedded files.
export async function burnMasks(source, masks, signal, progress) {
  const { PDFDocument } = await import("pdf-lib");
  const dest = await PDFDocument.create();
  const src = await documentPDF(source, small ? 12 : 40);
  let total = 0;
  try {
    for (let n = 1; n <= src.numPages; n++) {
      signal.throwIfAborted();
      const { c, v } = await render(src, n, small ? 1650 : 2200);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#000";
      for (const a of masks.filter(x => x.n === n)) {
        const sx = c.width / v.width, sy = c.height / v.height;
        const x = Math.floor(Math.min(a.x, a.x+a.w)*sx);
        const y = Math.floor(Math.min(a.y, a.y+a.h)*sy);
        ctx.fillRect(x-1, y-1, Math.ceil(Math.abs(a.w)*sx)+3, Math.ceil(Math.abs(a.h)*sy)+3);
      }
      const png = await new Promise(resolve => c.toBlob(resolve,"image/png"));
      c.width = 1;
      if (!png) fail(verifyErr);
      total += png.size;
      if (total > (small ? 22 : 65)*MB) fail(large);
      const image = await dest.embedPng(await png.arrayBuffer());
      dest.addPage([v.width,v.height]).drawImage(image,{width:v.width,height:v.height});
      await dest.flush();
      progress(80+14*n/src.numPages);
    }
    return pdf(await dest.save());
  } finally { await src.destroy(); }
}

export async function protect(source, pass, count, signal) {
  const out = await structural(source, signal, false, pass);
  signal.throwIfAborted();
  let opened;
  try {
    opened = await openPdf(out);
    fail(verifyErr);
  } catch (e) {
    if (e.name !== "PasswordException") fail(verifyErr);
  } finally { await opened?.destroy(); }
  const check = await openPdf(out, pass);
  try {
    if (check.numPages !== count) fail(verifyErr);
    await check.getPage(count);
  } finally { await check.destroy(); }
  return out;
}
