import { inspect, limits } from "./safety.js";
const profiles = {
  us: [50.8, 50.8, "2 × 2 in"],
  uk: [35, 45, "35 × 45 mm"],
  canada: [50, 70, "50 × 70 mm"],
  australia: [35, 45, "35–40 × 45–50 mm"],
};
const units = [
  ["kg", "lb", 1 / 0.45359237],
  ["km", "mi", 1 / 1.609344],
  ["cm", "in", 1 / 2.54],
  ["m", "ft", 1 / 0.3048],
  ["°C", "°F", 1.8, 32],
  ["L", "US gal", 1 / 3.785411784],
  ["L", "UK gal", 1 / 4.54609],
  ["m²", "ft²", 1 / 0.3048 ** 2],
  ["km/h", "mph", 1 / 1.609344],
];
const locales = [
  "en-IN",
  "en-US",
  "en-GB",
  "en-CA",
  "en-AU",
  "fr-CA",
  "de-DE",
  "pt-BR",
  "es-MX",
  "es-ES",
  "fr-FR",
  "ar-AE",
  "ar-SA",
  "ja-JP",
  "ko-KR",
  "it-IT",
  "tr-TR",
  "vi-VN",
  "th-TH",
  "pl-PL",
  "nl-NL",
  "bn-BD",
  "zh-CN",
  "hi-IN",
  "te-IN",
  "ta-IN",
  "id-ID",
];
export function decimal(s) {
  return s
    .trim()
    .replace(/[٠-٩۰-۹০-৯०-९０-９]/g, (c) =>
      String(
        c.charCodeAt(0) -
          [1632, 1776, 2534, 2406, 65296].find(
            (n) => c.charCodeAt(0) >= n && c.charCodeAt(0) < n + 10,
          ),
      ),
    )
    .replace(/[٫,]/g, ".")
    .replace("−", "-");
}
function numeric(s) {
  const x = decimal(s);
  if (!/^[+-]?(?:\d{1,14}(?:\.\d{0,10})?|\.\d{1,10})$/.test(x))
    throw Error("Use a valid number without thousands separators.");
  return Number(x);
}
const fmt = (x, l) =>
  new Intl.NumberFormat(l, { maximumSignificantDigits: 12 }).format(x);
export function setupWorld({
  id,
  el,
  field,
  file,
  group,
  number,
  option,
  form,
  view,
  t,
  progress,
}) {
  const lang = document.documentElement.lang;
  const local =
    navigator.language?.split("-")[0] === lang ? navigator.language : lang;
  const choose = (key, label, opts) => {
    const s = field(key, label, "select");
    for (const [k, v] of opts) option(s, k, v);
    return s;
  };
  const input = () =>
    field("amount", "Decimal value", "text", "", {
      inputMode: "decimal",
      maxLength: 26,
      placeholder: "1234.56",
    });
  if (id === "regional-formats") {
    const s = choose(
      "region",
      "Region",
      [...new Set([local, ...locales])].map((k) => [
        k,
        k + " · " + new Intl.NumberFormat(k).format(1234.5),
      ]),
    );
    const now = new Date();
    field(
      "day",
      "Date",
      "date",
      new Date(now - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10),
    );
    input();
    return (a) => {
      const date = new Date(a.day + "T12:00:00Z");
      const formatted = new Intl.DateTimeFormat(a.region, {
        dateStyle: "full",
        timeZone: "UTC",
        calendar: "gregory",
      }).format(date);
      return {
        text:
          formatted +
          "\nISO · " +
          a.day +
          "\n" +
          new Intl.NumberFormat(a.region, { maximumFractionDigits: 10 }).format(
            check(a.amount),
          ),
      };
      function check(x) {
        numeric(x);
        return decimal(x);
      }
    };
  }
  if (id === "metric-imperial") {
    input();
    const s = choose(
      "pair",
      "Formula",
      units.flatMap(([u, v], i) => [
        [2 * i, u + " → " + v],
        [2 * i + 1, v + " → " + u],
      ]),
    );
    const reverse = el("button", "Reverse direction", "nBtn");
    reverse.type = "button";
    reverse.onclick = () => {
      s.selectedIndex ^= 1;
      s.dispatchEvent(new Event("input", { bubbles: true }));
    };
    return (a) => {
      const x = numeric(a.amount),
        idx = +a.pair,
        [u, v, k, b = 0] = units[idx >> 1];
      const answer = idx % 2 ? (x - b) / k : x * k + b;
      return {
        text:
          fmt(x, local) +
          " " +
          (idx % 2 ? v : u) +
          " = " +
          fmt(answer, local) +
          " " +
          (idx % 2 ? u : v),
      };
    };
  }
  if (id === "credit-gpa") {
    const scale = choose(
      "scale",
      "Scale",
      [4, 4.33, 5, 10, 100].map((v) => [v, v]),
    );
    const rows = el("div", "", "courseRows");
    const buttons = el("div", "", "nTabs"),
      add = el("button", "Add course", "", buttons),
      remove = el("button", "Remove course", "", buttons);
    add.type = remove.type = "button";
    function update() {
      add.disabled = rows.children.length >= 30;
      remove.disabled = rows.children.length <= 1;
      for (const n of rows.querySelectorAll("[name^=grade]"))
        n.max = scale.value;
      rows.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function more() {
      const i = rows.children.length;
      const box = group(t("Course") + " " + (i + 1));
      rows.append(box);
      number("grade" + i, "Grade points", "", 0, +scale.value, box, 0.001);
      number("weight" + i, "Credits", "", 0.01, 999, box, 0.01);
      update();
    }
    add.onclick = more;
    remove.onclick = () => {
      rows.lastChild.remove();
      update();
    };
    scale.onchange = update;
    form.addEventListener("reset", () =>
      queueMicrotask(() => {
        rows.replaceChildren();
        more();
        more();
      }),
    );
    more();
    more();
    return (a) => {
      let sum = 0,
        credits = 0;
      for (let i = 0; i < rows.children.length; i++) {
        const c = +a["weight" + i];
        sum += c * +a["grade" + i];
        credits += c;
      }
      return {
        text:
          "GPA · " +
          new Intl.NumberFormat(local, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 3,
          }).format(sum / credits) +
          " / " +
          a.scale +
          "\n" +
          t("Credits") +
          " · " +
          fmt(credits, local),
      };
    };
  }
  if (id.endsWith("-passport-photo")) {
    const [w, h, size] = profiles[id.split("-")[0]];
    file("source", "Photo");
    el("strong", t("Print dimensions") + " · " + size);
    el("small", "Preview only");
    return async (a, [f]) => {
      await inspect([f], "Images");
      const { bitmap, canvas, paint } = await import("./process.js");
      const img = await bitmap(f);
      try {
        const c = canvas(360, Math.round((360 * h) / w), true);
        paint(c, img, true);
        const g = c.getContext("2d");
        g.setLineDash([6, 4]);
        g.strokeStyle = "#e44c19";
        g.lineWidth = 2;
        g.strokeRect(1, 1, c.width - 2, c.height - 2);
        c.setAttribute("aria-label", t("Preview only"));
        view.append(c);
        return {
          text:
            img.width +
            " × " +
            img.height +
            " px\n" +
            size +
            " · " +
            t("Review the preview against the official instructions."),
        };
      } finally {
        img.close();
      }
    };
  }
  if (id === "canada-document-check") {
    file(
      "docs",
      "Choose files",
      "application/pdf,image/png,image/jpeg,image/webp",
      true,
    );
    number("cap", "Maximum KB", "", 1, 100000);
    return async (a, files) => {
      const total = files.reduce((s, f) => s + f.size, 0);
      if (files.length > 10 || total > limits().mb * 1048576)
        throw Error("Choose up to ten documents within the device limit.");
      const line = (name, n) =>
        name +
        " · " +
        fmt(n / 1000, local) +
        " KB · " +
        t(n <= a.cap * 1000 ? "Within limit" : "Over limit");
      return {
        text: [
          ...files.map((f) => line(f.name, f.size)),
          line(t("Total size"), total),
        ].join("\n"),
      };
    };
  }
  if (id === "uk-cv-check" || id === "pdf-paper-size") {
    file("doc", "Choose files", "application/pdf");
    const cv = id === "uk-cv-check";
    if (cv) number("cap", "Maximum KB", "", 1, 100000);
    else
      choose("paper", "Paper size", [
        ["a4", "A4 · 210 × 297 mm"],
        ["letter", "US Letter · 8.5 × 11 in"],
      ]);
    return async (a, [f]) => {
      await inspect([f], "PDF");
      const bad = "Choose an unlocked PDF with fewer pages.";
      if (cv) {
        const { openPdf } = await import("./process.js");
        const d = await openPdf(f).catch(() => {
          throw Error(bad);
        });
        try {
          if (d.numPages > 20) throw Error(bad);
          const lines = [
            fmt(f.size / 1000, local) +
              " KB · " +
              t(f.size <= a.cap * 1000 ? "Within limit" : "Over limit"),
          ];
          for (let n = 1; n <= d.numPages; n++) {
            const p = await d.getPage(n),
              v = p.getViewport({ scale: 1 }),
              w = Math.round((v.width * 25.4) / 72),
              h = Math.round((v.height * 25.4) / 72);
            const yes = (await p.getTextContent()).items.some((i) =>
              i.str?.trim(),
            );
            lines.push(
              t("Page") +
                " " +
                n +
                " · " +
                w +
                " × " +
                h +
                " mm " +
                (Math.abs(Math.min(w, h) - 210) <= 1 &&
                Math.abs(Math.max(w, h) - 297) <= 1
                  ? "A4"
                  : "") +
                " · " +
                t(yes ? "Selectable text" : "No text detected"),
            );
            p.cleanup();
            progress((n * 100) / d.numPages);
          }
          return { text: lines.join("\n") };
        } finally {
          await d.destroy();
        }
      }
      const { PDFDocument, PageSizes } = await import("pdf-lib");
      const src = await PDFDocument.load(await f.arrayBuffer()).catch(() => {
        throw Error(bad);
      });
      if (src.getPageCount() > 100 || !src.getPageCount()) throw Error(bad);
      const dest = await PDFDocument.create(),
        size = a.paper === "letter" ? PageSizes.Letter : PageSizes.A4;
      for (const [i, p] of src.getPages().entries()) {
        const box = p.getCropBox();
        const [w, h] = box.width > box.height ? [size[1], size[0]] : size;
        const page = dest.addPage([w, h]);
        page.setRotation(p.getRotation());
        if (p.node.Contents()) {
          const im = await dest.embedPage(p, {
            left: box.x,
            bottom: box.y,
            right: box.x + box.width,
            top: box.y + box.height,
          });
          const scale = Math.min(w / im.width, h / im.height),
            width = im.width * scale,
            height = im.height * scale;
          page.drawPage(im, {
            width,
            height,
            x: (w - width) / 2,
            y: (h - height) / 2,
          });
        }
        progress(((i + 1) * 95) / src.getPageCount());
      }
      return {
        blob: new Blob([await dest.save()], { type: "application/pdf" }),
        ext: "pdf",
      };
    };
  }
}
