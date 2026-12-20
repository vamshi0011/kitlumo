import {decimal} from "./world.js"
import { blockBytes, fileSize, limitLabel } from "./sizes.js";
import { t, status, failure } from "./messages.js";
import { inspect, limits } from "./safety.js";
const $ = (s) => document.querySelector(s);
const tool = JSON.parse($("form").dataset.tool);
setup(tool);
function setup(tool) {
  const form = $("form"),
    submit = $("[type=submit]"),
    result = $("#result"),
    dl = $("#download"),
    img = $("#result img"),
    pre = $("pre"),
    copy = $("#copy");
  let worker,
    url,
    timer,
    files = [];
  if (tool.id === "age-calculator") {
    const d = new Date();
    $("#f1").defaultValue = new Date(+d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }
  const cancel = $("#cancel"),
    progress = $("progress"),
    target = $("#target"),
    l = limits();
  cancel.onclick = () => {
    clear();
    show({ error: "Cancelled. You can adjust your selection and try again." });
  };
  if (target)
    target.onchange = () => {
      $("#customWrap").hidden=$("#customKB").disabled=target.value!=="custom"
      const q = $("#f1");
      q.closest("label").hidden = !!target.value;
      if (target.value) q.value = "75";
    };
  function stop() {
    progress.hidden = cancel.hidden = true;
    if (worker) worker.onmessage = worker.onerror = null;
    worker?.terminate();
    worker = null;
    clearTimeout(timer);
    submit.disabled = false;
    form.removeAttribute("aria-busy");
  }
  function clear() {
    stop();
    if (url) {
      URL.revokeObjectURL(url);
      url = null;
    }
    result.hidden = img.hidden = dl.hidden = copy.hidden = true;
    img.removeAttribute("src");
    dl.file = null;
    dl.removeAttribute("href");
    pre.textContent = "";
    copy.textContent = t("Copy result");
    result.className = "";
  }
  function show({ error, text, blob, ext }) {
    stop();
    result.hidden = false;
    pre.textContent = error
      ? failure(error)
      : blob || tool.group === "Calculators" || tool.id === "word-counter"
        ? status(text)
        : text;
    if (error) {
      result.className = "error";
      return;
    }
    if (blob) {
      url = URL.createObjectURL(blob);
      dl.file = blob;
      dl.href = url;
      dl.download = "kitlumo-" + tool.id + "." + ext;
      dl.hidden = false;
      dl.textContent =
        t("Download") + " " + ext.toUpperCase() + " · " + fileSize(blob.size);
      if (ext !== "pdf") {
        img.src = url;
        img.hidden = false;
      }
    } else copy.hidden = false;
  }
  function execute() {
    if (picker && (!files.length || checking)) {
      if (!checking && result.hidden) warn("Choose a file to continue.", true);
      return;
    }
    clear();
    progress.removeAttribute("value");
    progress.hidden = cancel.hidden = false;
    submit.disabled = true;
    result.hidden = false;
    form.setAttribute("aria-busy", "true");
    pre.textContent = t("Processing…");
    try {
      worker = new Worker(new URL("./worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (e) => {
        if (e.data.stage) {
          const pct = e.data.percent;
          if (pct != null) {
            progress.max = 100;
            progress.value = pct;
          }
          pre.textContent =
            status(e.data.stage) + (pct != null ? " · " + pct + "%" : "");
        } else show(e.data);
      };
      worker.onerror = () =>
        show({
          error:
            "Unable to start processing. Reload the page in an up-to-date browser.",
        });
      worker.postMessage({
        tool,
        compact: l.mb === 20,
        target: Number(target?.value==="custom"?$("#customKB").value:target?.value || 0),
        files,
        args: tool.fields.map(([, type], i) => {
          const value = $("#f" + i).value;
          return document.documentElement.lang !== "en" &&
            Number.isFinite(Number(type))
            ? decimal(value)
            : value;
        }),
      });
      timer = setTimeout(
        () => show({ error: "Processing timed out. Try a smaller input." }),
        45000,
      );
    } catch {
      show({ error: "This operation requires a recent browser." });
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    execute();
  };
  form.oninput = () => {
    clear();
    if (tool.id === "word-counter" && $("#f0").value)
      timer = setTimeout(execute, 160);
  };
  form.onreset = () => {
    clear();
    files = [];
    generation++;
    checking = false;
    if(target){ $("#f1").closest("label").hidden=false;$("#customWrap").hidden=$("#customKB").disabled=true;}
    if (picker) {
      picker.value = "";
      warn("");
      list();
    }
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.textContent = t("Copied");
    } catch {
      copy.textContent = t("Select and copy the result manually");
    }
  };
  const picker = $("[type=file]"),
    multi = tool.id === "merge-pdf",
    pics = tool.group === "Images",
    zone = $("#zone");
  let generation = 0,
    checking = false;
  function warn(msg, bad = false) {
    const n = $("#notice");
    n.hidden = !msg;
    n.textContent = bad ? failure(msg) : status(msg);
    n.className = bad ? "error" : "";
  }
  let previewSeq = 0;
  function list() {
    const seq = ++previewSeq;
    document.querySelector(".oldPreview")?.remove();
    if (files.length) {
      const file = files[0];
      import("./process.js")
        .then(async ({ openPdf, render, bitmap, preview }) => {
          const c = document.createElement("canvas");
          c.className = "oldPreview";
          c.setAttribute("aria-label", tool.title);
          if (seq !== previewSeq) return;
          if (pics) {
            const b = await bitmap(file);
            if (seq === previewSeq) {
              zone.after(c);
              preview(c, b);
            }
            b.close();
          } else {
            const d = await openPdf(file);
            try {
              if (seq !== previewSeq) return;
              const { c: img } = await render(d, 1, 420);
              if (seq === previewSeq) {
                zone.after(c);
                preview(c, img);
              }
            } finally {
              await d.destroy();
            }
          }
        })
        .catch(() => {});
    }
    const root = $("#files");
    root.replaceChildren();
    zone.classList.toggle("ready", !!files.length);
    $("#choose").textContent = files.length
      ? multi
        ? t("Add PDFs")
        : t("Replace file")
      : pics
        ? t("Choose image")
        : multi
          ? t("Choose PDFs")
          : t("Choose PDF");
    files.forEach((f, i) => {
      const row = document.createElement("div"),
        name = document.createElement("span");
      name.textContent = (multi ? i + 1 + ". " : "") + f.name;
      name.title = f.name;
      const detail = document.createElement("small");
      detail.textContent = fileSize(f.size);
      name.append(detail);
      row.append(name);
      for (const step of multi ? [-1, 1, 0] : [0]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = step === -1 ? "↑" : step ? "↓" : "×";
        btn.setAttribute(
          "aria-label",
          (step === 0 ? t("Remove file") + " " : t("Move file") + " ") +
            (i + 1) +
            (step === 0 ? "" : step === -1 ? " " + t("Up") : " " + t("Down")),
        );
        btn.disabled = step !== 0 && !files[i + step];
        btn.onclick = () => {
          const next = files.slice();
          if (step) [next[i], next[i + step]] = [next[i + step], next[i]];
          else next.splice(i, 1);
          select(next);
        };
        row.append(btn);
      }
      root.append(row);
    });
  }
  async function select(next) {
    const stamp = ++generation;
    clear();
    checking = false;
    const prior = files;
    files = [];
    list();
    warn("");
    if (!next.length) return;
    checking = true;
    submit.disabled = true;
    warn("Checking selection…");
    try {
      const { size, bytes, warning } = await inspect(next, tool.group, l);
      if (stamp !== generation) return;
      files = next;
      list();
      warn(
        [
          size
            ? size.join(" × ") + " px"
            : multi
              ? files.length + " PDFs · " + fileSize(bytes)
              : "",
          multi && files.length < 2 ? "Add another PDF to merge." : warning,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    } catch (e) {
      if (stamp === generation) {
        if (multi && prior.length) {
          files = prior;
          list();
          warn(e.message + " Your previous files are still selected.", true);
        } else show({ error: e.message });
      }
    } finally {
      if (stamp === generation) {
        checking = false;
        submit.disabled = false;
      }
    }
  }
  if (picker) {
    $("#limits").textContent =
      limitLabel(l.mb * blockBytes) +
      " · " +
      (pics
        ? "JPEG, PNG, WebP · " + l.mp + " MP"
        : (multi ? l.files + " " + t("files") + " · " : "") +
          l.pages +
          " " +
          t("pages"));
    const add = (arr) => select(multi ? [...files, ...arr] : arr);
    picker.onchange = () => {
      const incoming = Array.from(picker.files);
      picker.value = "";
      if (incoming.length) add(incoming);
    };
    zone.ondragover = (e) => {
      e.preventDefault();
      zone.classList.add("over");
    };
    zone.ondragleave = () => zone.classList.remove("over");
    zone.ondrop = (e) => {
      e.preventDefault();
      zone.classList.remove("over");
      if (e.dataTransfer.files.length) add([...e.dataTransfer.files]);
    };
  }
  window.addEventListener("pagehide", () => {
    clear();
    if (picker) form.reset();
  });
}
