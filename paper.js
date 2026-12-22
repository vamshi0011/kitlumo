import { autoLight } from "./document-quality.js";
import { lineEditor } from "./text-lines.js";
import {
  small,
  el,
  input,
  row,
  button,
  choice,
  tr,
  guard,
  documentPDF,
  verify,
  preview,
  pdf,
  fail,
  bad,
  structural,
  verifyErr,
  MB,
  large,
} from "./lab-core.js";
import { inspect } from "./safety.js";
import { render, bitmap, canvas } from "./process.js";
export function paper(api) {
  if (api.id === "scan-to-pdf") return scanner(api);
  const limit = small ? 40 : 160;
  if (api.id === "repair-pdf")
    return {
      async handle([f], { result, progress, download, signal }) {
        await guard(f, signal);
        const out = await structural(f, signal, true);
        const doc = await documentPDF(out, limit);
        try {
          for (let n = 1; n <= doc.numPages; n++) {
            signal.throwIfAborted();
            const { c } = await render(doc, n, 480);
            c.width = 1;
            progress((95 * n) / doc.numPages);
          }
        } finally {
          await doc.destroy();
        }
        el(
          result,
          "p",
          tr("Reopened") +
            " · " +
            doc.numPages +
            " · " +
            tr("A visual check is still required."),
        );
        await preview(result, [["Output", out]], doc.numPages, signal);
        download(out, "recovered.pdf");
      },
    };
  const { fields, error, reset } = api;
  const top = row(fields),
    page = input(top, "Page", "number", 1, 1, 1),
    zoom = input(top, "Zoom", "range", 100, 50, 300);
  const bar = row(fields),
    mode = choice(bar, "Mode", {
      text: "Add text",
      mark: "Highlight",
      draw: "Signature",
      pic: "Picture",
      pen: "Draw",
      field: "Text field",
      check: "Checkbox",
      redact: "Redact",
    }),
    size = input(bar, "Size", "number", 16, 1, 200),
    colour = input(bar, "Colour", "color", "#1842ad");
  const face = choice(bar,"Font",{Helvetica:"Helvetica",TimesRoman:"Times",Courier:"Courier",HelveticaBold:"Helvetica Bold"});
  const warning = el(fields,"p","Redacted exports are image-only. All pages lose selectable text, links and form fields. Check every page before sharing.","note15");
  const text = input(fields, "Note"),
    pic = input(fields, "Picture", "file");
  text.placeholder = "ABC 123";
  pic.accept = "image/png,image/jpeg";
  let paneMasks = false;
  function update() {
    text.parentNode.hidden = !["text","field","check"].includes(mode.value);
    text.placeholder = ["field","check"].includes(mode.value) ? "Field name" : "ABC 123";
    face.parentNode.hidden = mode.value !== "text";
    warning.hidden = mode.value !== "redact" && !paneMasks;
    pic.parentNode.hidden = mode.value !== "pic";
    size.value = { text: 16, draw: 2, pen: 2, field: 150, check: 18, redact: 20, mark: 18, pic: 100 }[mode.value];
    colour.value = mode.value === "mark" ? "#ffe100" : "#1842ad";
  }
  mode.onchange = update;
  update();
  const lines = lineEditor(fields);
  lines.load(null);
  const security = el(fields,"details");
  el(security,"summary","Password protection");
  const pass = input(security,"Password","password"), confirm = input(security,"Confirm password","password");
  for (const box of [pass,confirm]) {
    box.autocomplete = "new-password";
    box.maxLength = 100;
  }
  el(security,"small","Use 12–100 printable ASCII characters. Leave both blank for an unprotected file.");
  const actions = row(fields),
    pane = el(fields, "div", "", "pane15"),
    c = el(pane, "canvas", "", "draw15"),
    g = c.getContext("2d"),
    form = el(fields, "div", "", "stack");
  let doc,
    base,
    items = [],
    redo = [],
    controls = [],
    active,
    ticket = 0;
  pane.hidden = true;
  c.setAttribute("aria-label",tr("Preview")+" · "+tr("Page"));
  const coordinates=el(fields,"details");
  el(coordinates,"summary",tr("Add to page")+" · X / Y (%)");
  const pos=el(coordinates,"div","","position25");
  const xPos=input(pos,"X %","number",10,0,100),
    yPos=input(pos,"Y %","number",10,0,100),
    wPos=input(pos,tr("Width")+" %","number",30,1,100),
    hPos=input(pos,tr("Height")+" %","number",10,1,100);
  button(pos,"Add to page",()=>{
    if(!base || !["text","mark","redact"].includes(mode.value) ||
      ![xPos,yPos,wPos,hPos,size].every(n=>n.value && n.checkValidity()))
      return error(Error(tr("Mode")+" · "+tr("Add text")+" / "+tr("Highlight")+" / Redact"));
    if(mode.value==="text"&&!text.value.trim())return error(Error("Add text"));
    if(mode.value!=="text" && (+xPos.value + +wPos.value>100 || +yPos.value + +hPos.value>100))
      return error(Error(tr("Width")+" / "+tr("Height")+" ≤ 100%"));
    reset();
    items.push({kind:mode.value,n:+page.value,font:face.value,size:+size.value,col:colour.value,
      text:text.value,x:base.v.width*xPos.value/100,y:base.v.height*yPos.value/100,
      w:base.v.width*wPos.value/100,h:base.v.height*hPos.value/100});
    redo.forEach(a=>a.img?.close());
    redo=[];
    paint();
  });
  addEventListener("pagehide",()=>{pass.value=confirm.value="";reset()});
  const undo = button(actions, "Undo", () => {
    if (items.length) {
      reset();
      redo.push(items.pop());
      paint();
    }
  });
  const again = button(actions, "Redo", () => {
    if (redo.length) {
      reset();
      items.push(redo.pop());
      paint();
    }
  });
  function paint() {
    paneMasks = items.some(x => x.kind === "redact");
    warning.hidden = mode.value !== "redact" && !paneMasks;
    undo.disabled = !items.length;
    again.disabled = !redo.length;
    if (!base) return;
    g.drawImage(base.c, 0, 0);
    const s = c.width / base.v.width;
    g.save();
    g.scale(s, s);
    for (const a of active ? [...items, active] : items) {
      if (a.n !== +page.value) continue;
      g.fillStyle = g.strokeStyle = a.col;
      g.lineWidth = a.size;
      g.lineCap = "round";
      if (a.kind === "text") {
        g.font = (a.font === "HelveticaBold" ? "bold " : "") + a.size + "px " +
          ({TimesRoman:"Times New Roman",Courier:"monospace"}[a.font] || "Arial");
        g.fillText(a.text, a.x, a.y);
      }
      if (a.kind === "redact") {
        g.fillStyle = "#000";
        g.fillRect(a.x,a.y,a.w,a.h);
      }
      if (a.kind === "field" || a.kind === "check") {
        g.lineWidth = 1;
        g.strokeRect(a.x,a.y,a.size,a.kind === "field" ? 24 : a.size);
      }
      if (a.kind === "pic" && a.img) g.drawImage(a.img, a.x, a.y, a.size, a.h);
      if (a.kind === "mark") {
        g.globalAlpha = 0.36;
        g.fillRect(a.x, a.y, a.w, a.h);
        g.globalAlpha = 1;
      }
      if (a.kind === "draw") {
        g.beginPath();
        g.moveTo(a.x, a.y);
        for (const p of a.path) g.lineTo(p.x, p.y);
        g.stroke();
      }
    }
    // Masks are always the final layer, as in the exported copy.
    g.fillStyle="#000";
    for(const a of items) if(a.kind==="redact" && a.n===+page.value)
      g.fillRect(a.x,a.y,a.w,a.h);
    g.restore();
  }
  async function draw() {
    if (!doc || !page.checkValidity() || !page.value) return;
    const k = ++ticket;
    pane.hidden = true;
    active = null;
    base = null;
    lines.show(+page.value);
    const view = await render(doc, +page.value, small ? 1152 : 1700);
    if (k !== ticket) return;
    base = view;
    c.width = view.c.width;
    c.height = view.c.height;
    pane.hidden = false;
    paint();
  }
  page.required = true;
  page.onchange = () => draw().catch(error);
  zoom.oninput = () => (c.style.width = zoom.value + "%");
  function point(e) {
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * base.v.width) / r.width,
      y: ((e.clientY - r.top) * base.v.height) / r.height,
    };
  }
  c.onpointerdown = (e) => {
    if (!base || active || !e.isPrimary || !size.checkValidity() || !size.value) return;
    reset();
    c.setPointerCapture(e.pointerId);
    active = {
      ...point(e),
      n: +page.value,
      kind: mode.value === "pen" ? "draw" : mode.value,
      font: face.value,
      size: +size.value,
      col: colour.value,
      text: text.value,
      path: [],
      w: 0,
      h: 0,
    };
  };
  c.onpointermove = (e) => {
    if (!active || !base || !e.isPrimary) return;
    const p = point(e);
    if (active.kind === "draw") active.path.push(p);
    if (["mark","redact"].includes(active.kind)) {
      active.w = p.x - active.x;
      active.h = p.y - active.y;
    }
    paint();
  };
  c.onpointercancel = () => {
    active = null;
    paint();
  };
  c.onpointerup = async (e) => {
    if (!active || !e.isPrimary) return;
    const a = active,
      k = ticket;
    active = null;
    try {
      if (a.kind === "text" && !a.text.trim()) fail("Add text");
      if (a.kind === "pic") {
        const f = pic.files[0];
        if (
          !f ||
          f.size > 5 * MB ||
          !["image/jpeg", "image/png"].includes(f.type)
        )
          fail("Only PNG and JPEG signatures or pictures are supported.");
        await inspect([f], "Images");
        a.img = await bitmap(f);
        a.file = f;
        a.h = (a.size * a.img.height) / a.img.width;
        if (k !== ticket) {
          a.img.close();
          return;
        }
      }
      if (a.kind === "mark" && !a.w) {
        a.w = 90;
        a.h = a.size;
      }
      if (a.kind === "redact" && (Math.abs(a.w)<2 || Math.abs(a.h)<2))
        fail("Drag a rectangle over the entire area to remove.");
      if (["field","check"].includes(a.kind)) {
        a.text = a.text.trim() || "Field-" + (items.length+1);
        if (/[.\x00-\x1f]/.test(a.text) || a.text.length>80 ||
          a.x+a.size>base.v.width || a.y+(a.kind==="field"?24:a.size)>base.v.height ||
          items.some(x=>["field","check"].includes(x.kind) && x.text===a.text))
          fail("Use a unique field name and place the field inside the page.");
      }
      if (a.kind === "draw" && !a.path.length) return;
      reset();
      items.push(a);
      redo.forEach((x) => x.img?.close());
      redo = [];
      paint();
    } catch (e) {
      error(e);
    }
  };
  return {
    cleanup() {
      lines.load(null);
      ticket++;
      doc?.destroy();
      doc = base = active = null;
      pane.hidden = true;
      for (const x of [...items, ...redo]) x.img?.close();
      items = [];
      redo = [];
      controls = [];
      form.replaceChildren();
      page.value = 1;
      paneMasks = false;
      pass.value = confirm.value = "";
      warning.hidden = mode.value !== "redact" && !paneMasks;
      pic.value = "";
      text.value = "";
    },
    async load([f], signal) {
      await guard(f, signal);
      const { PDFDocument } = await import("pdf-lib"),
        src = await PDFDocument.load(await f.arrayBuffer())
          .then((d) => {
            d.getPageCount();
            return d;
          })
          .catch(() => fail(bad));
      signal.throwIfAborted();
      if (
        src
          .getPages()
          .some(
            (p) =>
              p.getRotation().angle % 360 ||
              p.getCropBox().x ||
              p.getCropBox().y,
          )
      )
        fail(tr("Rotate") + " · 0° / " + tr("Crop margins") + " · 0");
      const d = await documentPDF(f, limit);
      if (signal.aborted) {
        await d.destroy();
        return;
      }
      doc = d;
      lines.load(src);
      page.max = doc.numPages;
      for (const field of src.getForm().getFields()) {
        if (field.isReadOnly()) continue;
        let ctl;
        if (field.getText)
          ctl = input(form, field.getName(), "text", field.getText() || "");
        else if (field.isChecked)
          ctl = input(form, field.getName(), "checkbox", field.isChecked());
        else if (field.getOptions && field.select) {
          ctl = choice(
            form,
            field.getName(),
            Object.fromEntries(field.getOptions().map((x) => [x, x])),
          );
          ctl.value = field.getSelected() || "";
        }
        if (ctl)
          controls.push({
            name: field.getName(),
            ctl,
            init: ctl.type === "checkbox" ? ctl.checked : ctl.value,
          });
      }
      await draw();
    },
    async handle([f], { result, signal, progress, download }) {
      if (active) fail("Finish drawing before exporting.");
      const password = pass.value;
      if (password !== confirm.value || (password && (!/^[ -~]{12,100}$/.test(password) || !password.trim() || password.startsWith("--"))))
        fail("Check both passwords and use 12–100 printable ASCII characters.");
      const masks = items.filter(x=>x.kind === "redact");
      if (masks.length && items.some(x=>["field","check"].includes(x.kind)))
        fail("Export new form fields separately from redactions.");
      const { PDFDocument, rgb, StandardFonts, LineCapStyle } =
          await import("pdf-lib"),
        dst = await PDFDocument.load(await f.arrayBuffer()),
        fonts = new Map();
      await lines.apply(dst);
      for (const { name, ctl, init } of controls) {
        const field = dst.getForm().getField(name);
        if (ctl.type === "checkbox") {
          if (init !== ctl.checked)
            ctl.checked ? field.check() : field.uncheck();
        } else if (init !== ctl.value) {
          if (field.setText) field.setText(ctl.value);
          else field.select(ctl.value);
        }
      }
      for (const [j, a] of items.entries()) {
        signal.throwIfAborted();
        const p = dst.getPage(a.n - 1),
          H = p.getCropBox().height,
          color = rgb(
            ...a.col
              .slice(1)
              .match(/../g)
              .map((v) => parseInt(v, 16) / 255),
          ),
          x = a.x,
          y = H - a.y;
        if (a.kind === "text") {
          if (!fonts.has(a.font)) fonts.set(a.font,await dst.embedFont(StandardFonts[a.font]));
          p.drawText(a.text, { x, y, size: a.size, font:fonts.get(a.font), color });
        }
        if (a.kind === "field" || a.kind === "check") {
          const form = dst.getForm();
          if (form.getFieldMaybe(a.text)) fail("Use a unique field name and place the field inside the page.");
          const field = a.kind === "field" ? form.createTextField(a.text) : form.createCheckBox(a.text);
          const height = a.kind === "field" ? 24 : a.size;
          field.addToPage(p,{x,y:y-height,width:a.size,height,borderWidth:1,borderColor:color});
        }
        if (a.kind === "mark")
          p.drawRectangle({
            x: x + Math.min(0, a.w),
            y: y - Math.max(0, a.h),
            width: Math.abs(a.w),
            height: Math.abs(a.h),
            color,
            opacity: 0.36,
          });
        if (a.kind === "pic") {
          const data = await a.file.arrayBuffer(),
            image = await (a.file.type === "image/png"
              ? dst.embedPng(data)
              : dst.embedJpg(data));
          p.drawImage(image, { x, y: y - a.h, width: a.size, height: a.h });
        }
        if (a.kind === "draw") {
          let start = { x, y };
          for (const pt of a.path) {
            const end = { x: pt.x, y: H - pt.y };
            p.drawLine({
              start,
              end,
              color,
              thickness: a.size,
              lineCap: LineCapStyle.Round,
            });
            start = end;
          }
        }
        progress((80 * (j + 1)) / items.length);
      }
      const out = pdf(await dst.save());
      await verify(out, dst.getPageCount(), signal);
      if (lines.changed) {
        const check = await documentPDF(out, limit);
        try {
          await lines.verify(check);
        } finally {
          await check.destroy();
        }
      }
      let final = out;
      if (masks.length) {
        const {burnMasks} = await import("./editor-export.js");
        final = await burnMasks(out,masks,signal,progress);
        await verify(final,dst.getPageCount(),signal);
        el(result,"p",warning.textContent,"note15");
      }
      await preview(result, [["Original", f],["Output", final]], dst.getPageCount(), signal);
      if (password) {
        const {protect} = await import("./editor-export.js");
        final = await protect(final,password,dst.getPageCount(),signal);
      }
      download(final, password ? "protected.pdf" : masks.length ? "redacted.pdf" : "annotated.pdf");
    },
  };
}
function scanner({ fields, pick, reset, error }) {
  const camera = input(fields, "Camera", "file");
  camera.accept = "image/jpeg,image/png,image/webp";
  camera.setAttribute("capture", "environment");
  const bar = row(fields),
    page = input(bar, "Page", "number", 1, 1, 1),
    shadow = input(bar, "Shadow reduction", "range", 20, 0, 100);
  const auto = input(bar,"Automatic","checkbox",false);
  auto.onchange=()=>{shadow.disabled=auto.checked};
  const c = el(fields, "canvas", "", "draw15"),
    g = c.getContext("2d");
  const corners = () => [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  let points = [],
    base,
    sel = -1,
    ticket = 0,
    files = [];
  camera.onchange = async () => {
    if (!camera.files.length) return;
    const dt = new DataTransfer();
    for (const f of [...files, ...camera.files]) dt.items.add(f);
    const old = points.slice();
    pick.files = dt.files;
    camera.value = "";
    await pick.onchange();
    old.forEach((a, i) => {
      if (points[i]) points[i] = a;
    });
    if (files.length) {
      page.value = files.length;
      draw().catch(error);
    }
  };
  c.hidden = true;
  button(bar, "Reset", () => {
    if (base) {
      points[+page.value - 1] = corners();
      reset();
      paint();
    }
  });
  function paint() {
    if (!base) return;
    g.drawImage(base, 0, 0);
    g.lineWidth = c.width / 180;
    g.strokeStyle = "#04aa87";
    g.fillStyle = "#00c7a1";
    const pts = points[+page.value - 1];
    if (!pts) return;
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x * c.width, y * c.height);
    g.closePath();
    g.stroke();
    for (const [x, y] of pts) {
      g.beginPath();
      g.arc(x * c.width, y * c.height, c.width / 40, 0, 7);
      g.fill();
    }
  }
  async function draw() {
    if (!page.checkValidity() || !files.length) return;
    const k = ++ticket;
    sel = -1;
    base = null;
    const img = await bitmap(files[+page.value - 1]);
    try {
      if (k !== ticket) return;
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * s));
      c.height = Math.max(1, Math.round(img.height * s));
      base = canvas(c.width, c.height, true);
      base.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.hidden = false;
      paint();
    } finally {
      img.close();
    }
  }
  page.required = true;
  page.onchange = () => draw().catch(error);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function pos(e) {
    const r = c.getBoundingClientRect();
    return [
      clamp((e.clientX - r.left) / r.width),
      clamp((e.clientY - r.top) / r.height),
    ];
  }
  c.onpointerdown = (e) => {
    if (!base || !page.checkValidity()) return;
    const [x, y] = pos(e),
      ds = points[+page.value - 1].map(([u, v]) => Math.hypot(x - u, y - v));
    sel = ds.indexOf(Math.min(...ds));
    c.setPointerCapture(e.pointerId);
    reset();
  };
  c.onpointermove = (e) => {
    if (sel >= 0) {
      points[+page.value - 1][sel] = pos(e);
      paint();
    }
  };
  c.onpointercancel = c.onpointerup = () => (sel = -1);
  return {
    cleanup() {
      ticket++;
      points = [];
      files = [];
      page.value = 1;
      base = null;
      c.hidden = true;
    },
    async load(fs, signal) {
      for (const f of fs) {
        await inspect([f], "Images");
        signal.throwIfAborted();
      }
      files = fs;
      points = files.map(corners);
      page.max = files.length;
      await draw();
    },
    async handle(fs, { result, signal, progress, download }) {
      const { PDFDocument } = await import("pdf-lib"),
        dest = await PDFDocument.create();
      for (const [i, f] of fs.entries()) {
        signal.throwIfAborted();
        const img = await bitmap(f),
          scale = Math.min(
            1,
            (small ? 1900 : 2900) / Math.max(img.width, img.height),
          ),
          w = Math.round(img.width * scale),
          h = Math.round(img.height * scale);
        const src = canvas(w, h, true),
          ctx = src.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        img.close();
        const a = ctx.getImageData(0, 0, w, h).data;
        src.width = 1;
        const pts = points[i].map(([x, y]) => [x * (w - 1), y * (h - 1)]);
        const len = (i, j) =>
          Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        for (let k = 0; k < 4; k++) {
          const [x, y] = pts[k],
            [u, v] = pts[(k + 1) % 4],
            [r, s] = pts[(k + 2) % 4];
          if ((u - x) * (s - y) - (v - y) * (r - x) <= 0) fail("Crop");
        }
        const W = Math.round(Math.max(len(0, 1), len(2, 3))) + 1,
          H = Math.round(Math.max(len(0, 3), len(1, 2))) + 1,
          dst = canvas(W, H),
          out = dst.getContext("2d"),
          data = out.createImageData(W, H);
        const gain = auto.checked ? autoLight(a) : +shadow.value / 100;
        for (let y = 0; y < H; y++) {
          const v = y / (H - 1);
          for (let x = 0; x < W; x++) {
            const u = x / (W - 1),
              coord = (k) =>
                ((1 - u) * pts[0][k] + u * pts[1][k]) * (1 - v) +
                ((1 - u) * pts[3][k] + u * pts[2][k]) * v;
            const at = 4 * (Math.round(coord(1)) * w + Math.round(coord(0))),
              to = 4 * (y * W + x);
            for (let j = 0; j < 3; j++) {
              const t = a[at + j] / 255;
              data.data[to + j] = 255 * (t + gain * t * (1 - t));
            }
            data.data[to + 3] = 255;
          }
          if (!(y % 160)) {
            await new Promise((r) => setTimeout(r, 0));
            signal.throwIfAborted();
          }
        }
        out.putImageData(data, 0, 0);
        const jpeg = await new Promise((r) =>
          dst.toBlob(r, "image/jpeg", 0.95),
        );
        dst.width = 1;
        const picture = await dest.embedJpg(await jpeg.arrayBuffer()),
          width = W * 0.4,
          height = H * 0.4;
        dest.addPage([width, height]).drawImage(picture, { width, height });
        progress((90 * (i + 1)) / fs.length);
      }
      const out = pdf(await dest.save());
      await verify(out, fs.length, signal);
      await preview(result, [["Output", out]], fs.length, signal);
      download(out, "scan.pdf");
    },
  };
}
