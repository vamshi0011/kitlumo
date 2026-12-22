import {
  small,
  row,
  input,
  choice,
  el,
  tr,
  bytes,
  inspectPdf,
  guard,
  structural,
  fail,
  verifyErr,
  preview,
  MB,
  pagesErr,
} from "./lab-core.js";
import { openPdf, render } from "./process.js";
export function compression(parent, strict = false) {
  const opts = row(parent);
  const mode = choice(opts, "Mode", {
    lossless: "Lossless",
    fast: "Fast",
    high: "High quality",
    balanced: "Balanced",
    strong: "Strong",
    extreme: "Extreme",
    exact: "Exact size",
    smart: "Smart",
  });
  if (strict) mode.value = "exact";
  const cap = input(opts, "Target KB", "number", 200, 5, 200000);
  const goal = Number(new URLSearchParams(location.search).get("kb"));
  if (Number.isInteger(goal) && goal >= 5 && goal <= 200000) {
    mode.value = "exact";
    cap.value = goal;
  }
  const allow = input(
    parent,
    "Allow image pages. Text selection, links, forms and signatures can be lost.",
    "checkbox",
    false,
  );
  const update = () => {
    cap.parentNode.hidden = mode.value !== "exact";
    cap.disabled = cap.parentNode.hidden;
    cap.required = !cap.disabled;
    allow.parentNode.hidden = ["lossless", "smart"].includes(mode.value);
    allow.checked = false;
  };
  mode.onchange = update;
  update();
  return async (f, api) => {
    const { signal, progress, result, download } = api,
      limit = small ? 100 : 500;
    await guard(f, signal);
    const before = await inspectPdf(f, limit, signal, (p) => progress(15 * p));
    const textCount = before.texts.filter((x) => x.trim()).length;
    el(
      result,
      "div",
      tr("Pages") +
        " · " +
        before.count +
        "   |   " +
        tr("Editable text") +
        " · " +
        textCount +
        "   |   " +
        tr("Image pages") +
        " · " +
        (before.count - textCount),
      "note15",
    );
    const target = mode.value === "exact" ? +cap.value * 1000 : Infinity;
    let checked = before, best = f,
      converted = false,
      optimized = false;
    if (target === Infinity || f.size >= target) {
      const candidate = await structural(f, signal);
      if (candidate.size < f.size) {
        const test = await inspectPdf(candidate, limit, signal);
        if (
          test.count !== before.count ||
          test.texts.some(
            (v, i) =>
              v !== before.texts[i] || test.sizes[i] !== before.sizes[i],
          )
        )
          fail(verifyErr);
        checked = test;
        best = candidate;
        optimized = true;
      }
    }
    progress(35);
    if (
      (best.size >= target || target === Infinity) &&
      allow.checked &&
      !allow.parentNode.hidden
    ) {
      if (before.count > (small ? 18 : 80)) fail(pagesErr);
      const { PDFDocument } = await import("pdf-lib");
      const d = await openPdf(f);
      try {
        const levels = {
          fast: [1100, 0.72],
          high: [2100, 0.93],
          balanced: [1650, 0.83],
          strong: [1200, 0.64],
          extreme: [800, 0.48],
        };
        const trials =
          mode.value === "exact"
            ? [
                levels.high,
                levels.balanced,
                levels.strong,
                levels.extreme,
                [650, 0.31],
              ]
            : [levels[mode.value]];
        for (const [j, [side, q]] of trials.entries()) {
          const dest = await PDFDocument.create();
          let total = 0,
            complete = true;
          for (let n = 1; n <= d.numPages; n++) {
            signal.throwIfAborted();
            const { c, v } = await render(d, n, side);
            const image = await new Promise((r) =>
              c.toBlob(r, "image/jpeg", q),
            );
            c.width = 1;
            if (!image) fail(verifyErr);
            total += image.size;
            if (total >= Math.min(best.size, target)) {
              complete = false;
              break;
            }
            const jpeg = await dest.embedJpg(await image.arrayBuffer());
            dest
              .addPage([v.width, v.height])
              .drawImage(jpeg, { width: v.width, height: v.height });
            progress(35 + (50 * (j + n / d.numPages)) / trials.length);
          }
          if (complete) {
            const b = new Blob([await dest.save()], {
              type: "application/pdf",
            });
            if (b.size < best.size && b.size < target) {
              best = b;
              converted = true;
              break;
            }
          }
        }
      } finally {
        await d.destroy();
      }
    }
    if (best.size >= target)
      fail(
        allow.checked
          ? "Cannot reach this target within the quality limit."
          : "The target needs a quality change. Allow image pages or increase the limit.",
      );
    const after = !converted ? checked : await inspectPdf(best, limit, signal, (p) =>
      progress(85 + p * 12),
    );
    if (
      after.count !== before.count ||
      after.sizes.some((v, i) => v !== before.sizes[i])
    )
      fail(verifyErr);
    const msg = converted
      ? "Check fine print, forms and links."
      : optimized
        ? "Lossless"
        : "No smaller lossless copy found. Original retained.";
    el(
      result,
      "div",
      tr(msg) +
        "\n" +
        tr("Original") +
        " · " +
        bytes(f.size) +
        "\n" +
        tr("Output") +
        " · " +
        bytes(best.size) +
        "   (−" +
        (100 - (100 * best.size) / f.size).toFixed(1) +
        "%)\n" +
        tr("Reopened") +
        " · " +
        after.count +
        " / " +
        before.count +
        "   ·   " +
        tr("Editable text") +
        " " +
        after.texts.filter((x) => x.trim()).length,
      "note15",
    );
    await preview(
      result,
      [
        ["Original", f],
        ["Output", best],
      ],
      after.count,
      signal,
    );
    download(best, "kitlumo-compressed.pdf");
  };
}
