import {polish} from "./chrome.js"
const $ = (s) => document.querySelector(s),
  lang = document.documentElement.lang,
  data = JSON.parse($("#extras")?.textContent || "{}"),
  t = (k) => data[k] || k;
const root = new URL("./", import.meta.url);
function el(tag, text, cls) {
  const n = document.createElement(tag);
  n.textContent = text || "";
  if (cls) n.className = cls;
  if (tag === "button") n.type = "button";
  return n;
}
const id = location.pathname.split("/").filter(Boolean).at(-1),
  recentKey = "kitlumo-recent";
const rememberKey = "kitlumo-optional-history";
function historyOn() {
  try {
    return localStorage.getItem(rememberKey) === "yes";
  } catch {
    return false;
  }
}
function recent() {
  if (!historyOn()) return;
  try {
    const items = JSON.parse(localStorage.getItem(recentKey) || "[]");
    if ($("form") && id && !$("#search"))
      localStorage.setItem(
        recentKey,
        JSON.stringify([id, ...items.filter((x) => x !== id)].slice(0, 4)),
      );
    if (!$("#search")) return;
    $(".recent")?.remove();
    const box = el("section", "", "recent");
    box.append(el("strong", t("Recently used")));
    for (const key of items) {
      const found = [
        ...document.querySelectorAll("article a,#pdf-tools a"),
      ].find((a) => a.pathname.split("/").filter(Boolean).at(-1) === key);
      if (found) {
        const a = el("a", (found.querySelector("h3") || found).textContent);
        a.href = found.href;
        box.append(a);
      }
    }
    if (box.children.length > 1) {
      const clear = el("button", t("Clear history"));
      clear.onclick = () => {
        box.remove();
        localStorage.removeItem(recentKey);
      };
      box.append(clear);
      $("#tools").before(box);
    }
  } catch {}
}
recent();
window.addEventListener("pageshow", (e) => {
  if (e.persisted) recent();
});
const dl = $("#download");
if (dl) {
  const share = el("button", t("Share file"), "shareFile");
  share.hidden = true;
  dl.after(share);
  new MutationObserver(() => {
    share.hidden = dl.hidden || !dl.hasAttribute("href");
    share.textContent = t("Share file");
  }).observe(dl, { attributes: true, attributeFilter: ["href", "hidden"] });
  share.onclick = async () => {
    try {
      if (!navigator.share || !dl.file) throw Error();
      const files = [new File([dl.file], dl.download, { type: dl.file.type })];
      if (!navigator.canShare?.({ files })) throw Error();
      await navigator.share({ files });
    } catch (e) {
      if (e.name !== "AbortError")
        share.textContent = t(
          "Share unavailable. Download the file and attach it in WhatsApp.",
        );
    }
  };
}
if ("serviceWorker" in navigator && isSecureContext) {
  const registration = navigator.serviceWorker
    .register(new URL("sw.js", root))
    .catch(() => null);
  let prompt;
  window.addEventListener("beforeinstallprompt", (e) => {
    if ($("#search")) {
      e.preventDefault();
      prompt = e;
    }
  });
  if ($("#search")) {
    const box = el("div", "", "utility"),
      install = el("button", t("Install app")),
      offline = el("button", t("Save for offline use") + " · ~60 MB"),
      message = el("p");
    message.setAttribute("role", "status");
    install.onclick = async () => {
      if (prompt) {
        await prompt.prompt();
        prompt = null;
      } else
        message.textContent = t(
          "On iPhone, open Share and choose Add to Home Screen. On Android, use Install app in the browser menu.",
        );
    };
    offline.onclick = async () => {
      offline.disabled = true;
      try {
        if (!(await registration)) throw Error();
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller)
          await new Promise((resolve, reject) => {
            navigator.serviceWorker.addEventListener(
              "controllerchange",
              resolve,
              { once: true },
            );
            setTimeout(reject, 5000);
          });
        const entries = await (
          await fetch(new URL("offline.json", root))
        ).json();
        const paths = [
          ...new Set(["./", ...entries.assets, ...entries.pages[lang]]),
        ];
        let finished = 0;
        const save = async () => {
          while (paths.length) {
            const res = await fetch(new URL(paths.pop(), root));
            if (!res.ok) throw Error();
            await res.arrayBuffer();
            message.textContent =
              Math.floor((++finished / (finished + paths.length)) * 100) + "%";
          }
        };
        await Promise.all(Array.from({ length: 4 }, save));
        const cached = await Promise.all(
          [...entries.assets, ...entries.pages[lang]].map((file) =>
            caches.match(new URL(file, root)),
          ),
        );
        if (cached.includes(undefined)) throw Error();
        message.textContent = t("Available offline");
      } catch {
        message.textContent = t("Offline storage unavailable");
      } finally {
        offline.disabled = false;
      }
    };
    box.append(install, offline, message);
    $("#main").append(box);
  }
}

const home = new URL(lang === "en" ? "./" : lang + "/", root);
const nav = el("nav", "", "nNav");
nav.setAttribute("aria-label", "Kitlumo");
for (const [label, href, path] of [
  ["Home", "", "M3 10 12 3l9 7v11h-6v-7H9v7H3Z"],
  ["Tools", "#tools", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ["Saved", "#saved", "M5 3h14v18l-7-5-7 5Z"],
]) {
  const link = el("a", t(label));
  link.href = new URL(href, home);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    shape = document.createElementNS(svg.namespaceURI, "path");
  for (const [k, v] of Object.entries({
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.8,
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v);
  shape.setAttribute("d", path);
  svg.append(shape);
  link.prepend(svg);
  nav.append(link);
  if ($("#search") && href)
    link.onclick = (e) => {
      e.preventDefault();
      $(href === "#saved" ? "#savedLink" : "#all").click();
    };
}
document.body.append(nav);
const statsKey = "kitlumo-download-count";
function count() {
  try {
    return Number(localStorage.getItem(statsKey)) || 0;
  } catch {
    return 0;
  }
}
const syncCounts=polish({home,historyOn,count,t,el})
document.addEventListener("click", (e) => {
  if (historyOn() && e.target.closest("a[download][href]"))
    try {
      localStorage.setItem(statsKey, count() + 1);syncCounts()
    } catch {}
});
if ($("#search")) {
  const box = el("div", "", "nFast"),
    start = el("a", t("Start with a file") + " →"),
    summary = el("details"),
    value = el("p"),
    clear = el("button", t("Clear usage data"));
  start.href = new URL("smart-file-tools/", home);
  const update = () => {syncCounts();value.textContent = t("Download") + " · " + count()};
  summary.ontoggle = update;
  clear.onclick = () => {
    try {
      localStorage.removeItem(statsKey);
    } catch {}
    update();
  };
  const choice = el("input"),
    label = el("label"),
    remove = el(
      "button",
      t("Remove offline copies and clear site preferences"),
    );
  choice.type = "checkbox";
  choice.id = "rememberTools";
  choice.checked = historyOn();
  label.append(
    choice,
    document.createTextNode(
      " " +
        t("Remember recent tools and count download clicks on this browser"),
    ),
  );
  choice.onchange = () => {
    try {
      if (choice.checked) localStorage.setItem(rememberKey, "yes");
      else {
        for (const k of [rememberKey, recentKey, statsKey])
          localStorage.removeItem(k);
        $(".recent")?.remove();
      }
      update();
    } catch {
      choice.checked = false;
    }
  };
  remove.onclick = async () => {
    try {
      for (const id of ["compress-pdf","upload-ready","office-export","searchable-pdf"]) localStorage.removeItem("kitlumo-preset-"+id);
      for (const k of [rememberKey, recentKey, statsKey, "saved", "theme"])
        localStorage.removeItem(k);
      if ("serviceWorker" in navigator) {
        const r = await navigator.serviceWorker.getRegistration(root.href);
        if (r?.scope === root.href) await r.unregister();
      }
      if ("caches" in window)
        for (const key of await caches.keys())
          if (key.startsWith("kitlumo-" + root.href + "-"))
            await caches.delete(key);
      choice.checked = false;
      $(".recent")?.remove();
      value.textContent = t("Data cleared");
      document
        .querySelectorAll("[data-save]")
        .forEach((b) => b.setAttribute("aria-pressed", "false"));
      setTimeout(() => location.reload(), 800);
    } catch {
      value.textContent = t("Offline storage unavailable");
    }
  };
  summary.append(
    el("summary", t("Local usage summary")),
    label,
    el(
      "p",
      t(
        "Optional history is off by default. Files and text are never saved in this history.",
      ),
    ),
    value,
    clear,
    remove,
  );
  box.append(start);
  $("#tools").before(box);
  summary.className = "nSummary";
  $("#main").append(summary);
}
function timer(progress) {
  const hint = el("span", "", "nEta");
  progress.after(hint);
  let started = 0;
  new MutationObserver(() => {
    const n = progress.value / progress.max;
    if (progress.hidden || !n || n >= 1) {
      started = progress.hidden ? 0 : performance.now();
      hint.textContent = "";
      return;
    }
    if (!started) started = performance.now();
    const elapsed = (performance.now() - started) / 1000;
    hint.textContent =
      Math.floor(n * 100) +
      "%" +
      (elapsed > 0.7
        ? " · " +
          t("Time remaining") +
          " ≈ " +
          Math.ceil((elapsed * (1 - n)) / n) +
          " " +
          t("Seconds")
        : "");
  }).observe(progress, {
    attributes: true,
    attributeFilter: ["value", "hidden"],
  });
}
document.querySelectorAll("progress").forEach(timer);
if (dl) {
  let serial = 0,
    url;
  const box = el("div", "", "flow");
  box.hidden = true;
  const holder = dl.closest("#nOut,#result,.bench") || dl.parentElement;
  holder.after(box);
  function next() {
    const file = dl.file,
      stamp = ++serial;
    if (url) URL.revokeObjectURL(url);
    box.replaceChildren();
    box.hidden = true;
    const pdf = /\.pdf$/i.test(dl.download);
    if (
      !file ||
      dl.hidden ||
      (!pdf && !/\.(png|jpe?g|webp)$/i.test(dl.download))
    )
      return;
    const label = el("label", t("Maximum KB")),
      size = el("input"),
      status = el("p"),
      meter = el("progress"),
      link = el("a");
    Object.assign(size, {
      type: "number",
      min: 5,
      max: 5000,
      value: pdf ? 500 : 100,
      required: true,
    });
    label.append(size);
    box.hidden = false;
    box.append(el("strong", t("Continue with this result")), label);
    const buttons = [];
    for (const [op, name] of pdf
      ? [["compact", "Compress PDF"]]
      : [
          ["shrink", "Compress images"],
          ["images", "Create PDF"],
        ]) {
      const btn = el("button", t(name));
      box.append(btn);
      buttons.push(btn);
      btn.onclick = async () => {
        if (op !== "images" && !size.reportValidity()) return;
        buttons.forEach((x) => (x.disabled = true));
        size.disabled = true;
        link.hidden = true;
        meter.value = 0;
        meter.hidden = false;
        status.textContent = t("Processing");
        try {
          const { processFiles } = await import("./process.js");
          const { blob, ext } = await processFiles(
            op,
            [file],
            { cap: +size.value },
            (n) => (meter.value = n),
          );
          if (stamp !== serial) return;
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
          link.href = url;
          link.download = "kitlumo-" + op + "." + ext;
          link.textContent =
            t("Download") +
            " " +
            ext.toUpperCase() +
            " · " +
            (blob.size / 1000).toFixed(2) +
            " KB";
          link.hidden = false;
          status.textContent = "";
        } catch (e) {
          status.textContent = t(
            /Page limit/.test(e.message)
              ? "Choose an unlocked PDF with fewer pages."
              : /size cannot/.test(e.message)
                ? "Select a smaller image or increase the size limit."
                : "Check file type and size, then try again.",
          );
        } finally {
          buttons.forEach((x) => (x.disabled = false));
          meter.hidden = true;
          size.disabled = false;
        }
      };
    }
    size.oninput = () => {
      link.hidden = true;
      status.textContent = "";
    };
    if (pdf)
      box.append(
        el(
          "small",
          t("Keep a copy. Compressing a PDF turns text into images."),
        ),
      );
    meter.setAttribute("aria-label", t("Processing"));
    meter.max = 100;
    meter.hidden = link.hidden = true;
    status.setAttribute("role", "status");
    box.append(meter, status, link);
    timer(meter);
  }
  new MutationObserver(next).observe(dl, {
    attributes: true,
    attributeFilter: ["href", "hidden", "download"],
  });
}

// Suggest a supported browser language. Never redirect a shared link.
const choices = [
  ...document.querySelectorAll(".language a[hreflang],.langs a[hreflang]"),
];
const preferred = (navigator.languages || [navigator.language])
  .map((code) => code.split("-")[0].toLowerCase())
  .find((code) => choices.some((a) => a.hreflang === code));
if (preferred && preferred !== lang) {
  const target = choices.find((a) => a.hreflang === preferred);
  const switcher = el(
    "a",
    t("Use browser language") + " · " + target.textContent + " →",
    "localHint",
  );
  switcher.href = target.href;
  switcher.hreflang = preferred;
  if ($("#search")) $(".nFast").append(switcher);
  else if ($(".language>div")) {
    target.classList.add("preferred");
    target.title = t("Use browser language");
    $(".language>div").prepend(target);
  } else $(".langs")?.before(switcher);
}
const chosen = $(".langs a[aria-current]");
if (chosen) chosen.parentNode.prepend(chosen);
