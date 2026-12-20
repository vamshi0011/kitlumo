// OCR a separate rendering. Leave the original PDF and its selectable text intact.
export async function hasRaster(page) {
  const url = new URL("reader.js", import.meta.url).href;
  const { OPS } = await import(url);
  const images = new Set(
    [
      OPS.paintImageXObject,
      OPS.paintInlineImageXObject,
      OPS.paintImageXObjectRepeat,
      OPS.paintInlineImageXObjectGroup,
      OPS.paintImageMaskXObject,
    ].filter(Number.isInteger),
  );
  return (await page.getOperatorList()).fnArray.some((id) => images.has(id));
}
export async function recognizePage(worker, page, canvas, items) {
  const native = items.filter((t) => t.str?.trim());
  const view = page.getViewport({ scale: 1 }),
    sx = canvas.width / view.width,
    sy = canvas.height / view.height;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.fillStyle = "#fff";
  const rows = [];
  for (const t of native) {
    const [a, b, , , x, y] = t.transform;
    const [px, py] = view.convertToViewportPoint(x, y);
    const h = Math.max(1, t.height || Math.hypot(a, b));
    ctx.save();
    ctx.scale(sx, sy);
    ctx.translate(px, py);
    ctx.rotate((view.rotation * Math.PI) / 180 - Math.atan2(b, a));
    ctx.fillRect(-1, -h * 1.05, t.width + 2, h * 1.4);
    ctx.restore();
    rows.push({ x: px * sx, y: py * sy, text: t.str, height: h * sy });
  }
  ctx.restore();
  const { data } = await worker.recognize(
    canvas,
    {},
    { text: true, tsv: true },
  );
  const words = [];
  for (const line of (data.tsv || "").split("\n")) {
    const cols = line.split("\t");
    if (cols[0] !== "5" || !cols[11]?.trim()) continue;
    const [left, top, w, h] = cols.slice(6, 10).map(Number);
    if (!(w > 0 && h > 0)) continue;
    words.push({ left, top, w, h, word: cols[11].trim() });
  }
  const scan = data.text.trim();
  if (!rows.length) return { data, words, text: scan };
  if (!words.length)
    return {
      data,
      words,
      text: [...rows.map((r) => r.text), scan].filter(Boolean).join("\n"),
    };
  for (const { left, top, h, word } of words)
    rows.push({ x: left, y: top + h, height: h, text: word });
  const lines = [];
  for (const r of rows.sort((a, b) => a.y - b.y)) {
    let last = lines.at(-1);
    if (
      !last ||
      Math.abs(r.y - last[0].y) >
        Math.max(3, Math.min(r.height, last[0].height) * 0.55)
    )
      lines.push((last = []));
    last.push(r);
  }
  const text = lines
    .map((parts) =>
      parts
        .sort((a, b) => a.x - b.x)
        .map((t) => t.text)
        .join(" "),
    )
    .join("\n");
  return { data, words, text };
}
