import { samplePage } from "./document-quality.js";
import { uploadRule } from "./upload-rules.js";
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
  ranges,
  fail,
  pagesErr,
  verifyErr,
  signed,
  MB,
  large,
} from "./lab-core.js";
import { compression } from "./compress-lab.js";
import { render } from "./process.js";
function fixer({ pick, fields, note }) {
  pick.required = false;
  pick.parentNode.hidden = note.hidden = true;
  const message = input(fields, "Error message", "textarea"),
    type = choice(fields, "Select a tool", {
      none: "Select",
      pdf: "PDF",
      photo: "Photo",
    });
  message.required = true;
  message.placeholder = "PDF must be below 200 KB";
  return {
    async handle(_, { result }) {
      let kind = type.value;
      if (kind === "none") {
        const pdf = /\bpdf\b/i.test(message.value);
        const photo = /\b(photo|image|jpe?g)\b/i.test(message.value);
        if (pdf === photo) fail("Enter the expected file type and a clear limit.");
        kind = pdf ? "pdf" : "photo";
      }
      const rule = uploadRule(message.value, kind);
      if (!rule) fail("Use a single clear maximum size or width and height.");
      const { w, h, kb, confirm } = rule,
        isPDF = kind === "pdf";
      const next = () => {
        const a = el(
          result,
          "a",
          tr("Continue") +
            " · " +
            (isPDF ? "PDF" : w + " × " + h + " px · JPG") +
            (kb ? " · " + kb + " KB" : ""),
          "go15",
        );
        a.href = isPDF
          ? "../compress-pdf/?kb=" + kb
          : "../passport-photo/?w=" +
            w +
            "&h=" +
            h +
            (kb ? "&kb=" + kb : "&dimensions=1");
      };
      if (confirm) {
        button(result, tr("Apply") + " · " + kb + " KB", () => {
          result.replaceChildren();
          next();
        });
      } else next();
    },
  };
}
export function manager(api) {
  const { id, fields, reset, error } = api;
  if (id === "upload-error-fixer") return fixer(api);
  const ready = id === "upload-ready",
    order = input(fields, "Page order"),
    bar = row(fields),
    summary = el(fields, "small"),
    grid = el(fields, "div", "", "tiles15");
  order.placeholder = "2-4,7,1";
  let refs = [],
    docs = [],
    observer,
    serial = Promise.resolve();
  function set(a) {
    reset();
    order.value = a.map((i) => i + 1).join(",");
    draw();
  }
  for (const [k, v] of [
    ["All pages", 0],
    ["Odd pages", 1],
    ["Even pages", 2],
  ])
    button(bar, k, () => {
      const a = refs.map((_, i) => i).filter((i) => !v || i % 2 === v - 1);
      if (a.length) set(a);
    });
  function draw() {
    observer?.disconnect();
    grid.replaceChildren();
    let list;
    try {
      list = ranges(order.value, refs.length);
    } catch (e) {
      summary.textContent = tr(e.message);
      return;
    }
    summary.textContent =
      tr("Selected pages") + " · " + list.length + " / " + refs.length;
    const seen = new Map(), visible = new Set();
    observer = new IntersectionObserver(
      (items) => {
        for (const it of items) {
          const tile = it.target;
          if (!it.isIntersecting) {
            visible.delete(tile);
            tile.firstChild.width = tile.firstChild.height = 1;
          } else {
            visible.add(tile);
            serial = serial
              .then(async () => {
                if (!tile.isConnected || !visible.has(tile)) return;
                const i = +tile.dataset.i,
                  { d, n } = refs[i],
                  { c } = await render(d, n, 144);
                if (!tile.isConnected || !visible.has(tile)) { c.width = 1; return; }
                if (tile.dataset.checked) { tile.firstChild.replaceWith(c); return; }
                tile.dataset.checked = "true";
                const {key:hash, blank, flat} = samplePage(c);
                tile.firstChild.replaceWith(c);
                if (blank) el(tile, "small", "Possibly blank");
                else if(flat) el(tile,"small",tr("Review")+" · "+tr("Quality"));
                else if (seen.has(hash))
                  el(
                    tile,
                    "small",
                    tr("Possible duplicate") + " · " + seen.get(hash),
                  );
                else seen.set(hash, i + 1);
              })
              .catch(() => {
                if (tile.isConnected) el(tile, "small", "Review");
              });
          }
      }
      },
      { root: grid, rootMargin: small ? "40px" : "180px" },
    );
    list.forEach((i, j) => {
      const tile = el(grid, "div", "", "tile15");
      tile.dataset.i = i;
      const empty = el(tile, "canvas");
      empty.width = empty.height = 1;
      el(tile, "strong", "#" + (i + 1) + " · " + refs[i].src + "/" + refs[i].n);
      const b = row(tile);
      for (const [step, key, symbol] of [
        [-1, "Move up", "←"],
        [1, "Move down", "→"],
        [0, "Remove", "×"],
      ]) {
        const btn = button(b, symbol, () => {
          const [item] = list.splice(j, 1);
          if (step) list.splice(j + step, 0, item);
          set(list);
        });
        btn.setAttribute("aria-label", tr(key) + " " + (i + 1));
        btn.disabled = step
          ? j + step < 0 || j + step >= list.length
          : list.length === 1;
      }
      observer.observe(tile);
    });
  }
  order.onchange = draw;
  const rot = choice(fields, "Rotate", {
    0: "0°",
    90: "90°",
    180: "180°",
    270: "270°",
  });
  el(fields, "strong", tr("Crop margins") + " · pt");
  const b = row(fields),
    m = ["Left", "Top", "Right", "Bottom"].map((k) =>
      input(b, k, "number", 0, 0, 3000),
    );
  el(fields, "small", "This preview is not a secure redaction.");
  const zip = !ready && input(fields, "Separate files", "checkbox"),
    compress = ready && compression(fields, true);
  const report = el(fields,"div","","note15");
  report.hidden=true;
  report.setAttribute("role","status");
  const check = button(bar,"Check",async()=>{
    if (!refs.length) return;
    const current = refs;
    const flags = [], seen = new Map();
    check.disabled=true;
    report.hidden=false;
    try {
      for (const [i,{d,n}] of current.entries()) {
        if (refs!==current) return;
        const {c} = await render(d,n,240);
        if (refs!==current) { c.width=1; return; }
        const {key,blank,flat}=samplePage(c);
        c.width=1;
        if(blank) flags.push("#"+(i+1)+" · "+tr("Possibly blank"));
        else if(seen.has(key)) flags.push("#"+(i+1)+" · "+tr("Possible duplicate")+" #"+seen.get(key));
        else if(flat) flags.push("#"+(i+1)+" · "+tr("Review")+" · "+tr("Quality"));
        seen.set(key,i+1);
        report.textContent=tr("Check")+" · "+(i+1)+" / "+current.length;
        if(i%4===3) await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(refs===current) report.textContent=[tr("Pages")+" · "+current.length+"   /   "+tr("Review")+" · "+flags.length,...flags,tr("A visual check is still required.")].join("\n");
    } catch {
      if(refs===current) report.textContent=tr("This output could not be verified.");
    } finally { if(refs===current)check.disabled=false; }
  });
  const cleanup = () => {
    check.disabled=false;
    report.hidden=true;
    observer?.disconnect();
    docs.forEach((d) => d.destroy());
    docs = [];
    refs = [];
    grid.replaceChildren();
    summary.textContent = "";
    order.value = "";
  };
  return {
    cleanup,
    async load(files, signal) {
      const cap = ready ? (small ? 100 : 500) : small ? 150 : 1000;
      for (const [i, f] of files.entries()) {
        await guard(f, signal);
        signal.throwIfAborted();
        const d = await documentPDF(f, cap);
        if (signal.aborted || refs.length + d.numPages > cap) {
          await d.destroy();
          fail(pagesErr);
        }
        docs.push(d);
        for (let n = 1; n <= d.numPages; n++) refs.push({ d, n, src: i + 1 });
      }
      draw();
      if (refs.length <= (small ? 4 : 8)) check.click();
    },
    async handle(files, ctx) {
      const { signal, result, progress, download } = ctx;
      const indices = ranges(order.value, refs.length);
      if (ready && files.length===1 && !order.value.trim() && m.every(x=>!+x.value) && !+rot.value)
        return compress(files[0],ctx);
      if (
        !indices.length ||
        indices.length > (small ? 150 : 1000) ||
        (zip.checked && indices.length > (small ? 40 : 200))
      )
        fail(pagesErr);
      const { PDFDocument, degrees } = await import("pdf-lib"),
        src = [];
      for (const f of files) {
        signal.throwIfAborted();
        const doc = await PDFDocument.load(await f.arrayBuffer());
        if (doc.getForm().getFields().length)
          fail(tr("Fill fields") + " · " + tr("Keep all original pages"));
        src.push(doc);
      }
      const out = await PDFDocument.create(),
        parts = {};
      let total = 0;
      const [l, t, r, b] = m.map((x) => +x.value);
      const pages = [];
      for (const [i, doc] of src.entries()) {
        const group = indices
          .map((ind, j) => ({ ...refs[ind], j }))
          .filter((p) => p.src === i + 1);
        if (!zip.checked) {
          signal.throwIfAborted();
          const copied = await out.copyPages(
            doc,
            group.map((p) => p.n - 1),
          );
          group.forEach((p, j) => (pages[p.j] = copied[j]));
          src[i] = null;
        }
      }
      for (const [j, index] of indices.entries()) {
        // Yield between batches so cancellation and paint can run on slow phones.
        if (j && j % (small ? 8 : 32) === 0)
          await new Promise(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        const { src: s, n } = refs[index],
          dest = zip.checked ? await PDFDocument.create() : out;
        const p = zip.checked
          ? (await dest.copyPages(src[s - 1], [n - 1]))[0]
          : pages[j];
        const { x, y, width, height } = p.getCropBox();
        if (l + r >= width || t + b >= height) fail("Crop margins");
        p.setCropBox(x + l, y + b, width - l - r, height - t - b);
        p.setRotation(degrees((p.getRotation().angle + +rot.value) % 360));
        dest.addPage(p);
        if (zip.checked) {
          const buf = await dest.save();
          total += buf.length;
          if (total > (small ? 30 : 100) * MB) fail(large);
          await verify(pdf(buf), 1, signal);
          parts[
            String(j + 1).padStart(3, "0") + "-page-" + (index + 1) + ".pdf"
          ] = buf;
        }
        progress((70 * (j + 1)) / indices.length);
      }
      if (zip.checked) {
        const { zipSync } = await import("fflate");
        download(new Blob([zipSync(parts, { level: 0 })]), "pages.zip");
        return;
      }
      const file = pdf(await out.save());
      await verify(file, indices.length, signal);
      if (ready)
        return compress(file, {
          ...ctx,
          progress: (p) => progress(70 + 0.3 * p),
        });
      await preview(result, [["Output", file]], indices.length, signal);
      download(file, "pages.pdf");
    },
  };
}
