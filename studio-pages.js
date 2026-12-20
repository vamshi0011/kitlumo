import { readFileSync } from "node:fs";
const sources = {
  ssc: [
    "SSC Stenographer 2026",
    "https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/steno_notice_06052026.pdf",
  ],
  ibps: [
    "IBPS CSA XVI · 2026",
    "https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf",
  ],
  rrb: [
    "RRB CEN 08/2025",
    "https://www.rrbcdg.gov.in/uploads/2025/08-ISOL/082025-ISOL_CEN.pdf",
  ],
  gate: ["GATE 2027", "https://gate2027.iitm.ac.in/photograph_and_signature"],
  upsc: [
    "UPSC · QPRep",
    "https://upsconline.nic.in/ngrp/assets/PDF/Instructions%20for%20Candidate%20Question%20Representation%20Portal.pdf",
  ],
};
export const studio = readFileSync("studio.txt", "utf8")
  .trim()
  .split("\n")
  .map((row) => {
    const [id, title, desc, help, op, group, values = "", source] =
      row.split("|");
    const icon =
      {
        images: "Images",
        jpg: "FileImage",
        word: "FileText",
        split: "Scissors",
        photo: "Crop",
        fit: "PenTool",
        remove: "Eraser",
        ai: "Sparkles",
        order: "PanelsTopLeft",
        ocr: "ScanText",
        stamp: "Stamp",
        number: "ListOrdered",
        rotate: "RotateCw",
        png: "FileImage",
        read: "Text",
        reverse: "ArrowUpDown",
        graypdf: "Contrast",
        sheet: "Grid2X2",
        compact: "Minimize2",
        shrink: "Minimize",
        turn: "RotateCw",
        flip: "FlipHorizontal",
        blur: "Droplets",
        encode: "CodeXml",
        info: "Info",
        grid: "LayoutGrid",
        batch: "Layers",
      }[op] || "Image";
    return {
      id,
      title,
      desc,
      help,
      op,
      group,
      icon,
      values: values.split(",").map(Number),
      source,
    };
  });
export function renderStudio({ page, save, badge, back, icon }) {
  for (const t of studio) {
    const { id, op, group, source, values: v } = t;
    const multiple = ["images", "grid", "batch"].includes(op);
    const type =
      op === "word"
        ? "docx"
        : (group === "PDF" && op !== "images") || op === "compact"
          ? "pdf"
          : "image";
    const accept =
      type === "image" ? "image/jpeg,image/png,image/webp" : "." + type;
    const num = (k, label, n, min = 1, max = 4096, r = false) =>
      "<label>" +
      label +
      '<input type="' +
      (r ? "range" : "number") +
      '" name="' +
      k +
      '" min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      n +
      '" required></label>';
    const select = (key, label, arr) =>
      "<label>" +
      label +
      '<select name="' +
      key +
      '">' +
      arr
        .map(
          ([val, text]) => '<option value="' + val + '">' + text + "</option>",
        )
        .join("") +
      "</select></label>";
    const fields = [
      ["photo", "fit"].includes(op)
        ? num("width", "Width in pixels", v[0]) +
          num("height", "Height in pixels", v[1]) +
          num("cap", "Maximum size in KB", v[2], v[3] || 1, 5000)
        : "",
      op === "photo"
        ? num("x", "Horizontal position", 50, 0, 100, true) +
          num("y", "Vertical position", 50, 0, 100, true)
        : "",
      ["compact", "shrink", "batch"].includes(op)
        ? num("cap", "Maximum size in KB", v[0], 1, 5000)
        : "",
      op === "stamp"
        ? '<label>Watermark text<input name="stamp" maxlength="48" required value="DRAFT"></label>'
        : "",
      op === "order"
        ? '<label>Page order<input name="order" maxlength="600" required value="1"></label>'
        : "",
      op === "number" ? num("start", "First number", 1, 1, 9999) : "",
      op === "remove" ? num("tolerance", "Tolerance", 35, 0, 255) : "",
      op === "blur" ? num("radius", "Blur radius", 8, 1, 60) : "",
      ["rotate", "turn"].includes(op)
        ? select(
            "angle",
            "Angle",
            [90, 180, 270].map((n) => [n, n + "°"]),
          )
        : "",
      op === "flip"
        ? select("axis", "Direction", [
            ["x", "Horizontal"],
            ["y", "Vertical"],
          ])
        : "",
      op === "ocr"
        ? select("lang", "Text language", [
            ["eng", "English"],
            ["hin", "हिन्दी"],
            ["fra", "Français"],
            ["deu", "Deutsch"],
            ["spa", "Español"],
            ["por", "Português"],
          ])
        : "",
    ].join("");
    const related = studio.filter((q) => q.group === group);
    const index = related.indexOf(t);
    const links = [1, 2, 3]
      .map((i) => related[(i + index) % related.length])
      .map(
        (q) => '<a class="guideLink" href="/' + q.id + '/">' + q.title + "</a>",
      )
      .join("");
    const notice = source
      ? '<aside class="notice"><p>'+t.help+'</p><b>Check the size and dimensions against the current notice before uploading.</b> <a href="' +
        sources[source][1] +
        '">Official instructions<span> · ' +
        sources[source][0] +
        " ↗</span></a></aside>"
      : "";
    const caption = type === "image" ? "JPG · PNG · WebP" : type.toUpperCase();
    page(
      id,
      t.title,
      t.desc,
      back +
        '<div class="row title">' +
        badge(t) +
        "<h1>" +
        t.title +
        "</h1>" +
        save(t) +
        '</div><p class="intro">' +
        t.desc +
        "</p>" +
        notice +
        '<section class="bench"><form class="desk" data-op="' +
        op +
        '" data-kind="' +
        type +
        '" data-min="' +
        (v[3] || 0) +
        '"><label class="vzone"><input id="pick" type="file" required aria-label="Choose files" accept="' +
        accept +
        '" ' +
        (multiple ? "multiple" : "") +
        ">" +
        icon("CloudUpload", 38) +
        '<strong>Drop files here</strong><span class="action">Choose files</span><small>' +
        caption +
        "</small><small>" +
        (multiple ? "Up to ten files" : "One file at a time") +
        '</small><small id="cap"></small></label><div id="queue"></div><div class="params">' +
        fields +
        "</div>" +
        (v[3] ? "<small>Minimum<span> · " + v[3] + " KB</span></small>" : "") +
        '<div class="commands"><button type="submit" class="action">Create file</button><button type="reset">Start again</button></div><small class="local">' +
        icon("ShieldCheck", 16) +
        "Files stay on this device.</small></form>" +
        '<section class="desk viewer"><h2>Preview</h2><div class="canvases"><figure hidden><figcaption>Original</figcaption><canvas id="before"></canvas></figure><figure hidden><figcaption>Result</figcaption><canvas id="after"></canvas></figure></div><p role="status" id="status">Choose a file to see a preview.</p><progress hidden aria-label="Processing" max="100"></progress><pre hidden></pre><div class="commands"><a id="download" class="action" hidden>Download</a><button id="copyText" hidden>Copy text</button></div></section></section>' +
        '<section class="vhelp"><h2>How to use this tool</h2><p>' +
        (source?'Automated suggestions do not guarantee acceptance.':t.help) +
        '</p></section><section class="more"><h2>Related tools</h2><div class="shelf">' +
        links +
        '</div></section><script type="module" src="/studio.js"></script>',
    );
  }
}
