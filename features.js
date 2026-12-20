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
function recent() {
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
      offline = el("button", t("Save for offline use") + " · ~25 MB"),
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
