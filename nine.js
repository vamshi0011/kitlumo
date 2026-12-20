import {setupWorld} from "./world.js"
import { calculate } from "./science.js";
import { limits } from "./safety.js";
const $ = (s) => document.querySelector(s),
  form = $("#nineForm"),
  view = $(".nPreview"),
  status = $("#nOut p"),
  dl = $("#download"),
  bar = $("progress"),
  id = document.body.dataset.page;
const dict = JSON.parse($("#extras")?.textContent || "{}"),
  t = (s) => dict[s] || s;
const el = (tag, text = "", cls = "", parent = form) => {
  const e = document.createElement(tag);
  e.textContent = t(text);
  e.className = cls;
  parent.append(e);
  return e;
};
function field(
  name,
  label,
  type = "text",
  value = "",
  opt = {},
  parent = form,
) {
  const wrap = el("label", label, "", parent);
  const x = el(
    ["select", "textarea"].includes(type) ? type : "input",
    "",
    "",
    wrap,
  );
  if (x.tagName === "INPUT") x.type = type;
  Object.assign(x, { required: true, name, autocomplete: "off" }, opt);
  if (value) x.value = value;
  return x;
}
const option = (x, key, text) => x.add(new Option(t(text), key));
const number = (
  name,
  label,
  value,
  min = 1,
  max = 3000,
  parent = form,
  step = 1,
) => field(name, label, "number", String(value), { min, max, step }, parent);
const image = "image/jpeg,image/webp,image/png";
const file = (name, label, accept = image, multiple = false, required = true) =>
  field(name, label, "file", "", { accept, multiple, required });
const group = (title = "") => {
  const box = el("fieldset");
  if (title) el("legend", title, "", box);
  return box;
};
const cap = () => number("cap", "Maximum KB", 100, 5, 5000);
let action = "Run tool",
  timer,
  start,
  typing,
  sample,
  mode,
  operation,
  target,
  selection = 0,
  ready = true,
  run = false,
  url,
  problem;
const generic = "Check file type and size, then try again.";
const limited = "Choose matching files within the size limit.";
const smart = id === "smart-file-tools";
function reset() {
  if (url) URL.revokeObjectURL(url);
  url = null;
  dl.hidden = true;
  dl.removeAttribute("href");
  dl.file = null;
  view.replaceChildren();
  status.textContent = "";
  bar.hidden = true;
}
function progress(n) {
  bar.hidden = false;
  bar.value = Math.round(n);
}
function result({ blob, ext, text }) {
  if (blob) {
    if (blob.size > limits().mb * 1048576) throw Error(limited);
    url = URL.createObjectURL(blob);
    dl.href = url;
    dl.file = blob;
    dl.download = "kitlumo-" + id + "." + ext;
    dl.hidden = false;
    dl.textContent = t(ext === "zip" ? "Download ZIP" : "Download");
    if (["png", "jpg"].includes(ext)) {
      const img = el("img", "", "", view);
      img.src = url;
      img.alt = t("Converted files");
    }
  }
  status.textContent = [
    text,
    blob
      ? ext.toUpperCase() + " · " + (blob.size / 1000).toFixed(2) + " KB"
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
function getFiles() {
  return [...form.querySelectorAll("input[type=file]")].flatMap((x) => [
    ...x.files,
  ]);
}
const world=setupWorld({id,el,field,file,group,number,option,form,view,t,progress})
if(!world)switch (id) {
  case "smart-file-tools": {
    const pick = file(
      "files",
      "Choose files",
      image + ",application/pdf,.heic,.heif",
      true,
    );
    operation = field("operation", "Next step", "select");
    target = cap();
    const note = el(
      "small",
      "Keep a copy. Compressing a PDF turns text into images.",
    );
    function update() {
      operation.disabled = operation.parentElement.hidden =
        !operation.options.length;
      target.disabled = target.parentElement.hidden = ![
        "compact",
        "shrink",
        "batch",
      ].includes(operation.value);
      note.hidden = operation.value !== "compact";
      if (!target.disabled) target.value = note.hidden ? 100 : 500;
    }
    operation.onchange = update;
    pick.onchange = async () => {
      const key = ++selection,
        files = getFiles();
      ready = false;
      submit.disabled = true;
      operation.replaceChildren();
      update();
      if (!files.length) return;
      try {
        const kind = await (await import("./nine-files.js")).detect(files);
        if (key !== selection) return;
        const actions =
          kind === "pdf"
            ? files.length === 1
              ? { compact: "Compress PDF" }
              : { merge: "Merge files" }
            : kind === "img"
              ? {
                  [files.length > 1 ? "batch" : "shrink"]: "Compress images",
                  images: "Create PDF",
                  "remove-image-metadata": "Image Metadata Remover",
                }
              : { "heic-to-jpg": "HEIC to JPG Converter" };
        if (files.length > 1) delete actions["remove-image-metadata"];
        for (const [k, v] of Object.entries(actions)) option(operation, k, v);
        ready = true;
        submit.disabled = false;
        update();
        status.textContent = files.map((f) => f.name).join(" · ");
      } catch {
        if (key === selection) status.textContent = t(limited);
      }
    };
    update();
    ready = false;
    break;
  }
  case "compare-pdf":
    file("first", "Original", "application/pdf");
    file("second", "Revision", "application/pdf");
    break;
  case "photo-signature-pdf":
    file("photo", "Photo");
    file("signature", "Signature");
    break;
  case "exam-application-kit":
    for (const [i, name] of ["Photo", "Signature", "Declaration"].entries()) {
      file(
        "file" + i,
        t(name) + (i === 2 ? " · " + t("Optional") : ""),
        image,
        false,
        i !== 2,
      );
      const box = group();
      number("w" + i, "Width", [200, 140, 800][i], 10, 2500, box);
      number("h" + i, "Height", [230, 60, 400][i], 10, 2500, box);
      number("k" + i, "Maximum KB", [50, 20, 100][i], 5, 2000, box);
    }
    el("small", "Review every file before submitting.");
    break;
  case "heic-to-jpg":
    file("source", "Choose files", ".heic,.heif,image/heic,image/heif");
    break;
  case "signature-cleaner":
    file("source", "Signature");
    number("threshold", "Threshold", 185, 50, 255);
    break;
  case "declaration-resizer":
    file("source", "Declaration");
    number("width", "Width", 800);
    number("height", "Height", 400);
    cap();
    break;
  case "a4-passport-photos":
    file("source", "Photo");
    number("width", t("Width") + " (mm)", 35, 15, 90);
    number("height", t("Height") + " (mm)", 45, 15, 120);
    break;
  case "barcode-generator":
    field("code", "Code 128", "text", "KIT-2026", { maxLength: 72 });
    break;
  case "cgpa-percentage": {
    mode = field("scheme", "Formula", "select");
    option(mode, "", "Select your university scheme.");
    option(mode, "vtu", "VTU · 2015 / 2017 / 2018");
    option(mode, "du", "DU · UG CBCS · 2017");
    option(mode, "custom", "Custom");
    number("cgpa", "CGPA", "", 0, 10, form, 0.001);
    const box = group();
    box.hidden = box.disabled = true;
    number("offset", "Deduction", 0, -10, 10, box, 0.001);
    number("factor", "Multiplier", 10, 0.001, 100, box, 0.001);
    mode.onchange = () => (box.hidden = box.disabled = mode.value !== "custom");
    break;
  }
  case "time-zone-converter": {
    const d = new Date();
    field(
      "date",
      "Date and time",
      "datetime-local",
      new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
    );
    const zones = [
      ...new Set([
        "UTC",
        "Asia/Kolkata",
        "Europe/London",
        "America/New_York",
        "Asia/Dubai",
        "Australia/Sydney",
        Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...(Intl.supportedValuesOf?.("timeZone") || []),
      ]),
    ];
    for (const [name, label] of [
      ["from", "Source"],
      ["to", "Destination"],
    ]) {
      const select = field(name, label, "select");
      for (const z of zones) option(select, z, z.replaceAll("_", " "));
      select.value = name === "from" ? "Asia/Kolkata" : "America/New_York";
      select.selectedOptions[0].defaultSelected = true;
    }
    break;
  }
  case "scientific-calculator": {
    mode = field("angle", "Formula", "select");
    option(mode, "deg", "Degrees");
    option(mode, "rad", "Radians");
    const x = field("expression", "Expression", "text", "", {
      placeholder: "sqrt(81) + sin(30)",
      maxLength: 128,
      dir: "ltr",
    });
    const keys = el("div", "", "nTabs");
    keys.dir = "ltr";
    for (const sym of [
      "sin",
      "cos",
      "tan",
      "ln",
      "log",
      "sqrt",
      "abs",
      "exp",
      "π",
      "e",
      "^",
      "(",
      ")",
      "×",
      "÷",
      "+",
      "-",
      "⌫",
    ]) {
      const btn = el("button", sym, "", keys);
      btn.type = "button";
      btn.onclick = () => {
        reset();
        const a = x.selectionStart,
          b = x.selectionEnd;
        x.setRangeText(
          sym === "⌫" ? "" : sym.length > 1 ? sym + "(" : sym,
          sym === "⌫" && a === b ? Math.max(0, a - 1) : a,
          b,
          "end",
        );
        x.focus();
      };
    }
    break;
  }
  case "typing-test":
    sample = t(
      "The first light of morning fell across the little garden. A bicycle rolled past the gate and a bird landed on the wall. I opened my notebook and began to write about the quiet street.",
    );
    el("div", sample, "nNote");
    typing = field("passage", "Type the passage here", "textarea", "", {
      rows: 5,
      spellcheck: false,
      maxLength: sample.length,
    });
    typing.onpaste = typing.ondrop = (e) => e.preventDefault();
    typing.oninput = () => {
      if (!start && typing.value) {
        start = performance.now();
        timer = setInterval(
          () =>
            (status.textContent =
              Math.floor((performance.now() - start) / 1000) +
              " " +
              t("Seconds")),
          250,
        );
      }
      if (typing.value.length === sample.length) form.requestSubmit();
    };
    action = "Finish";
    break;
  default:
    file("source", "Choose files");
}
if (form.querySelector("[type=file]"))
  el(
    "small",
    "≤ " +
      (limits().mb * 1.048576).toFixed(2) +
      " MB · " +
      limits().mp +
      " MP" +
      (id === "compare-pdf" ? " · ≤ 12 PDF pages" : ""),
  );
const actions = el("div", "", "nActions"),
  submit = el("button", action, "nBtn", actions),
  clear = el("button", typing ? "Start over" : "Clear", "nBtn", actions);
submit.type = "submit";
submit.disabled = !ready;
clear.type = "reset";
form.oninput = () => {
  if (!run) reset();
};
form.onreset = () => {
  reset();
  selection++;
  if (typing) {
    clearInterval(timer);
    start = 0;
    typing.readOnly = false;
    submit.disabled = false;
  }
  if (smart) {
    operation.replaceChildren();
    ready = false;
    submit.disabled = true;
    operation.onchange();
  }
  if (id === "cgpa-percentage") queueMicrotask(mode.onchange);
};
async function execute(a, files) {
 if(world)return world(a,files)
  switch (id) {
    case "typing-test": {
      if (!start) throw Error();
      clearInterval(timer);
      const sec = Math.max(0.01, (performance.now() - start) / 1000),
        chars = Array.from(typing.value),
        ref = Array.from(sample),
        right = chars.filter((x, i) => x === ref[i]).length;
      typing.readOnly = true;
      return {
        text:
          t("Words per minute") +
          " · " +
          ((right * 12) / sec).toFixed(1) +
          "\n" +
          t("Accuracy") +
          " · " +
          ((100 * right) / chars.length).toFixed(1) +
          "%\n" +
          t("Correct characters") +
          " · " +
          right +
          " / " +
          chars.length +
          "\n" +
          t("Seconds") +
          " · " +
          sec.toFixed(1),
      };
    }
    case "scientific-calculator":
      problem = "Check the expression, angle mode or number range.";
      return { text: "= " + calculate(a.expression, a.angle === "deg") };
    case "cgpa-percentage": {
      const m = a.scheme === "vtu" ? 0.75 : a.scheme === "du" ? 0 : +a.offset,
        k = a.scheme === "du" ? 9.5 : a.scheme === "vtu" ? 10 : +a.factor;
      const total = (+a.cgpa - m) * k;
      problem = "Choose a result between zero and one hundred.";
      if (!Number.isFinite(total) || total < 0 || total > 100) throw Error();
      return {
        text:
          "(" +
          a.cgpa +
          " − " +
          m +
          ") × " +
          k +
          " = " +
          (Math.round((total + 1e-10) * 100) / 100).toFixed(2) +
          "%",
      };
    }
    case "time-zone-converter": {
      problem = "Choose a different time outside a clock change.";
      const { Temporal } = await import("@js-temporal/polyfill");
      const date = Temporal.PlainDateTime.from(a.date)
        .toZonedDateTime(a.from, { disambiguation: "reject" })
        .withTimeZone(a.to);
      return {
        text:
          date
            .toPlainDateTime()
            .toString({ smallestUnit: "minute" })
            .replace("T", " ") +
          " · " +
          a.to +
          " (UTC" +
          date.offset +
          ")",
      };
    }
    case "barcode-generator": {
      problem = "Enter printable English letters, digits or punctuation.";
      if (!/^[ -~]{1,72}$/.test(a.code) || !a.code.trim()) throw Error();
      const { default: barcode } = await import("jsbarcode"),
        c = document.createElement("canvas");
      barcode(c, a.code, {
        format: "CODE128",
        width: 3,
        height: 140,
        margin: 36,
        fontSize: 24,
      });
      return { blob: await new Promise((r) => c.toBlob(r)), ext: "png" };
    }
    default: {
      const lib = await import("./nine-files.js");
      problem =
        id === "compare-pdf"
          ? lib.pdfError
          : id === "qr-scanner"
            ? "Use a clearer picture with one QR code."
            : id === "heic-to-jpg"
              ? "Use a valid still HEIC file within the pixel limit."
              : generic;
      return lib.perform(id, files, a, view, progress, t);
    }
  }
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (run || !ready) return;
  reset();
  problem = generic;
  run = true;
  const a = Object.fromEntries(new FormData(form)),
    files = getFiles();
  form.inert = true;
  progress(0);
  status.textContent = t("Processing");
  try {
    result(await execute(a, files));
    progress(100);
  } catch (err) {
    view.replaceChildren();
    status.textContent = t(
      [
        "Use a valid number without thousands separators.",
        "Choose up to ten documents within the device limit.",
        limited,
        "Choose an unlocked PDF with fewer pages.",
        "Select a smaller image or increase the size limit.",
        "Use a valid still HEIC file within the pixel limit.",
      ].includes(err.message)
        ? err.message
        : /size cannot/.test(err.message)
          ? "Select a smaller image or increase the size limit."
          : problem,
    );
  } finally {
    run = false;
    form.inert = false;
    bar.hidden = true;
    if (typing?.readOnly) submit.disabled = true;
  }
};
