import { workspace } from "./workspace-tools.js";
import { fileCountError } from "./upload-rules.js";
import {
  el,
  row,
  input,
  choice,
  button,
  tr,
  small,
  MB,
  large,
  bad,
  verifyErr,
  fail,
  bytes,
} from "./lab-core.js";
import { compression } from "./compress-lab.js";
const id = document.body.dataset.page,
  form = document.querySelector("#workbench form"),
  result = document.querySelector("#results"),
  status = document.querySelector("#diagnosis");
const multi = ["upload-ready","pdf-page-manager", "batch-images", "scan-to-pdf"].includes(id);
const image = ["batch-images", "scan-to-pdf"].includes(id);
const max = small ? 20 : id === "compress-pdf" ? 110 : image ? 40 : 60;
const pick = input(form, "Choose files", "file");
pick.multiple = multi;
pick.required = true;
pick.accept = image ? "image/png,image/jpeg,image/webp" : "application/pdf";
const pagesByTool = {
  "compress-pdf": [100, 500],
  "pdf-page-manager": [150, 1000],
  "upload-ready": [100, 500],
  "edit-pdf": [40, 160],
  "repair-pdf": [40, 160],
  "office-export": [12, 45],
  "searchable-pdf": [12, 45],
};
const pages = pagesByTool[id]?.[small ? 0 : 1];
const note = el(form, "small");
function showLimit(pageCap = pages) {
  note.textContent =
    tr("Limit") +
    " · " +
    max +
    " MB" +
    (multi ? " · 10 " + tr("Choose files") : "") +
    (pageCap ? " · " + tr("Pages") + " ≤ " + pageCap : "");
}
showLimit();
note.setAttribute("aria-live", "polite");
status.setAttribute("role", "status");
status.tabIndex=-1;
note.id="limit25";
pick.setAttribute("aria-describedby",note.id);
status.setAttribute("aria-atomic", "true");
const notice = el(form, "small", "", "note15");
const fields = el(form, "div", "", "stack");
let sourceJob,
  job,
  urls = [],
  handle,
  load,
  cleanup;
const reset = () => {
  job?.abort();
  job = null;
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  result.replaceChildren();
  result.removeAttribute("aria-busy");
  run.textContent = tr("Run");
  status.replaceChildren();
};
function error(e) {
  const internal =
    /Cannot read|is not a function|undefined|Invalid object|Unexpected token|Failed to parse|Expected instance|PDFDocument|WinAnsi cannot encode|^\x60index/.test(
      e.message,
    );
  status.textContent = tr(
    internal
      ? image || /WinAnsi/.test(e.message)
        ? verifyErr
        : bad
      : e.message || bad,
  );
  status.classList.add("warning15");
  status.focus({preventScroll:true});
}
const buttons = row(form),
  run = el(buttons, "button", "Run"),
  stop = button(buttons, "Cancel", () => {
    reset();
    busy(false);
  });
run.type = "submit";
stop.hidden = true;
function busy(yes) {
  run.disabled = yes;
  form.setAttribute("aria-busy",String(yes));
  stop.hidden = !yes;
  fields.inert = yes;
  pick.disabled = yes;
}
const api = {
  id,
  pick,
  fields,
  result,
  form,
  run,
  note,
  showLimit,
  reset,
  error,
  buttons,
};
async function init() {
  if (id === "compress-pdf") {
    const compress = compression(fields);
    handle = async (files, ctx) => compress(files[0], ctx);
  } else if (
    ["pdf-page-manager", "upload-ready", "upload-error-fixer"].includes(id)
  )
    ({ handle, load, cleanup } = (await import("./manager.js")).manager(api));
  else if (["edit-pdf", "repair-pdf", "scan-to-pdf"].includes(id))
    ({ handle, load, cleanup } = (await import("./paper.js")).paper(api));
  else if (["office-export", "searchable-pdf"].includes(id))
    ({ handle, load, cleanup } = (await import("./office.js")).office(api));
  else if (["batch-images"].includes(id))
    ({ handle, load, cleanup } = (await import("./batch.js")).batch(api));
  else throw Error("Unsupported");
}
form.oninput = (e) => {
  if (e.target !== pick && !job?.running) reset();
};
pick.onchange = async () => {
  if (!handle) return;
  reset();
  sourceJob?.abort();
  cleanup?.();
  run.textContent = tr("Run");
  run.disabled = false;
  const files = [...pick.files];
  const bytesIn = files.reduce((s, f) => s + f.size, 0);
  notice.textContent =
    bytesIn >= (small ? 10 : 25) * MB
      ? bytes(bytesIn) +
        " · " +
        tr("This operation needs more memory. Try fewer pages.")
      : "";
  if (files.length > 10) {
    pick.value = "";
    notice.textContent = "";
    error(Error(fileCountError(files.length)));
    return;
  }
  if (bytesIn > max * MB) {
    pick.value = "";
    error(Error(large));
    return;
  }
  if (load && files.length) {
    const key = (sourceJob = new AbortController());
    run.disabled = true;
    try {
      await load(files, key.signal);
    } catch (e) {
      if (sourceJob === key) {
        cleanup?.();
        pick.value = "";
        error(e);
      }
    } finally {
      if (sourceJob === key) run.disabled = false;
    }
  }
};
form.onsubmit = async (e) => {
  e.preventDefault();
  const files = [...pick.files];
  if (run.disabled || !handle) return;
  reset();
  const key = (job = new AbortController());
  key.running = true;
  const { signal } = key;
  busy(true);
  status.className = "";
  const bar = el(status, "progress"),
    msg = el(status, "span");
  bar.max = 100;
  bar.setAttribute("aria-label", tr("Processing"));
  const progress = (n) => {
    signal.throwIfAborted();
    bar.value = n;
    msg.textContent = tr("Processing") + " · " + Math.round(n) + "%";
  };
  // Each attempt owns its own DOM. Late callbacks can only write to
  // a detached node after cancellation or a file change.
  result.setAttribute("aria-busy", "true");
  const output = el(result, "div", "", "stack");
  const download = (blob, name, parent = output) => {
    signal.throwIfAborted();
    if (!blob?.size) fail(verifyErr);
    const a = el(
      parent,
      "a",
      tr("Download") + " · " + name + " · " + bytes(blob.size),
    );
    a.download = name;
    a.href = URL.createObjectURL(blob);
    const slot = urls.push(a.href) - 1;
    return {link:a, replace(blob) {
      signal.throwIfAborted();
      URL.revokeObjectURL(urls[slot]);
      a.href = urls[slot] = URL.createObjectURL(blob);
      a.textContent = tr("Download") + " · " + name + " · " + bytes(blob.size);
    }};
    return a;
  };
  try {
    progress(0);
    await handle(files, { ...api, result: output, signal, progress, download });
    if (!signal.aborted) {
      progress(100);
      msg.textContent = tr("Ready");
    }
  } catch (e) {
    if (!signal.aborted) {
      output.remove();
      for (const url of urls) URL.revokeObjectURL(url);
      urls = [];
      error(e);
      run.textContent = tr("Retry");
    }
  } finally {
    if (job === key) {
      result.removeAttribute("aria-busy");
      key.running = false;
      busy(false);
    }
  }
};
pick.disabled = run.disabled = true;
init()
  .then(() => {
    workspace(api);
    pick.disabled = run.disabled = false;
    if (pick.files.length) return pick.onchange();
  })
  .catch(() => {
    // Initialization failed before file selection. Retry with a fresh document
    // instead of reusing a failed import from the current module map.
    run.hidden = true;
    pick.parentNode.hidden = true;
    status.className = "warning15";
    status.textContent = document.querySelector("h1").textContent + " · ⚠";
    button(buttons, "Retry", () => location.reload());
  });
