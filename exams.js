import { element } from "./editor.js";
import { t } from "./messages.js";
import { fileSize } from "./sizes.js";
export const profiles = {
  "ibps-photo": [200, 230, 20, 50, "photo", "preferred"],
  "ibps-signature": [140, 60, 10, 20, "fit", "preferred"],
  "ssc-signature": [720, 240, 10, 20, "fit", "wide"],
  "rrb-signature": [700, 400, 30, 49, "fit", "minimum"],
  "gate-photo": [530, 690, 5, 600, "photo", "gate"],
  "gate-signature": [580, 180, 3, 300, "fit", "gate"],
  "ssc-photo": [400, 500, 0, 100, "photo", "live"],
  "rrb-photo": [400, 500, 0, 150, "photo", "live"],
};
export function evaluate(key, w, h, size, jpeg) {
  const [width, height, low, high, op, policy] = profiles[key];
  const ratio = w / h;
  let dims = w === width && h === height,
    range = width + " × " + height + " px";
  if (policy === "wide") {
    dims = Math.abs(ratio - 3) < 0.05;
    range = "≈ 3:1";
  }
  if (policy === "minimum") {
    dims = w >= 140 && h >= 60;
    range = "≥ 140 × 60 px";
  }
  if (policy === "gate") {
    const photo = op === "photo",
      minW = photo ? 200 : 250,
      minH = photo ? 260 : 80;
    const [lo, hi] = photo ? [0.66, 0.89] : [2.75, 3.75];
    dims =
      w >= minW &&
      h >= minH &&
      w <= width &&
      h <= height &&
      ratio >= lo &&
      ratio <= hi;
    range =
      minW +
      "–" +
      width +
      " × " +
      minH +
      "–" +
      height +
      " px · " +
      lo +
      "–" +
      hi;
  }
  return {
    dims,
    range,
    jpeg,
    bytes: size >= low * 1000 && size <= high * 1000,
    low,
    high,
    policy,
  };
}
export async function report(container, key, blob, w, h, output = false) {
  const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
  const info = evaluate(
    key,
    w,
    h,
    blob.size,
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
  );
  const card = element("div", "", "report");
  card.append(
    element("strong", t(output ? "Check your result" : "Check your original")),
  );
  if (info.policy === "live")
    card.append(
      element(
        "p",
        t("Live photo required. Use the official portal camera for this step."),
      ),
    );
  else {
    for (const [ok, label, advisory] of [
      [info.jpeg, "JPEG / JPG"],
      [
        info.bytes,
        fileSize(blob.size) + " · " + info.low + "–" + info.high + " KB",
      ],
      [
        info.dims,
        (info.policy === "preferred" ? t("Preferred dimensions") + " · " : "") +
          w +
          " × " +
          h +
          " px · " +
          info.range,
        ["preferred", "wide"].includes(info.policy),
      ],
    ]) {
      const line = element(
        "div",
        (ok ? "✓ " : advisory ? "ⓘ " : "! ") + label,
        ok ? "pass" : "review",
      );
      line.setAttribute(
        "aria-label",
        t(
          ok ? "Within range" : advisory ? "Manual review" : "Needs attention",
        ) +
          " " +
          label,
      );
      card.append(line);
    }
  }
  card.append(
    element(
      "small",
      t("Manual review") +
        " · " +
        t(
          "Background, lighting, face position, ink and clarity need a visual check. The portal decides acceptance.",
        ),
    ),
  );
  container.replaceChildren(card);
  return info.policy !== "live" && info.bytes && info.jpeg && info.dims;
}
