import {
  small,
  row,
  el,
  input,
  button,
  choice,
  tr,
  fail,
  MB,
  verifyErr,
  large,
} from "./lab-core.js";
import { bitmap, canvas } from "./process.js";
import { inspect } from "./safety.js";
function avif(c, quality, signal) {
  signal.throwIfAborted();
  const { width, height } = c,
    buffer = c.getContext("2d").getImageData(0, 0, width, height).data.buffer;
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("avif-worker.js", import.meta.url), {
      type: "module",
    });
    const stop = () => finish(null),
      timer = setTimeout(stop, 120000);
    function finish(data) {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      worker.terminate();
      if (!data?.length) reject(Error(verifyErr));
      else resolve(new Blob([data], { type: "image/avif" }));
    }
    worker.onmessage = (e) => finish(e.data);
    worker.onerror = stop;
    signal.addEventListener("abort", stop, { once: true });
    worker.postMessage({ buffer, width, height, quality }, [buffer]);
  });
}
export function batch({ fields, error, reset }) {
  const options = row(fields),
    format = choice(options, "Format", {
      png: "PNG",
      jpeg: "JPEG",
      webp: "WebP",
      avif: "AVIF",
    }),
    quality = input(options, "Quality", "number", 95, 10, 100);
  const sz = row(fields),
    width = input(sz, "Width", "number", "", 1, 16384),
    height = input(sz, "Height", "number", "", 1, 16384);
  width.placeholder = height.placeholder = tr("Maximum") + " px";
  const filter = choice(fields, "Mode", {
    none: "Original",
    sharp: "Sharpen",
    denoise: "Noise reduction",
  });
  const preferences = [format, quality, width, height, filter],
    key = "kitlumo.batch.v15";
  function update() {
    quality.disabled = format.value === "png";
    quality.required = !quality.disabled;
  }
  format.onchange = update;
  update();
  const settings = row(fields),
    status = el(fields, "small");
  for (const [k, title] of [
    "Save settings",
    "Load settings",
    "Forget settings",
  ].entries())
    button(settings, title, () => {
      try {
        reset();
        if (!k)
          localStorage.setItem(
            key,
            JSON.stringify(preferences.map((f) => f.value)),
          );
        if (k === 1) {
          const a = JSON.parse(localStorage.getItem(key));
          if (!Array.isArray(a)) fail("Save settings");
          preferences.forEach((f, i) => (f.value = a[i]));
          update();
        }
        if (k === 2) localStorage.removeItem(key);
        status.textContent = tr(!k ? "Saved" : title);
      } catch (e) {
        error(e);
      }
    });
  const notify = input(fields, "Enable completion notifications", "checkbox");
  notify.parentNode.hidden = !("Notification" in window);
  notify.onchange = async () => {
    if (notify.checked)
      try {
        notify.checked = (await Notification.requestPermission()) === "granted";
      } catch {
        notify.checked = false;
      }
  };
  return {
    async handle(files, { signal, progress, download, result }) {
      const parts = {},
        ext = format.value === "jpeg" ? "jpg" : format.value;
      const list = el(result, "div", "", "stack"),
        bundle = el(result, "div", "", "stack");
      const countLabel = el(result, "strong");
      let total = 0,
        active = 0;
      async function pack() {
        countLabel.textContent =
          tr("Ready") +
          " · " +
          Object.keys(parts).length +
          " / " +
          files.length;
        bundle.replaceChildren();
        if (active || !Object.keys(parts).length) return;
        const { zipSync } = await import("fflate");
        signal.throwIfAborted();
        if (!active)
          download(
            new Blob([zipSync(parts, { level: 0 })], {
              type: "application/zip",
            }),
            "images.zip",
            bundle,
          );
      }
      async function convert(f, i, part, retry = false) {
        active++;
        bundle.replaceChildren();
        part.replaceChildren();
        el(part, "strong", f.name);
        const bar = el(part, "progress");
        bar.max = 100;
        bar.value = 5;
        bar.setAttribute("aria-label", tr("Processing"));
        let c, img;
        try {
          await inspect([f], "Images");
          signal.throwIfAborted();
          img = await bitmap(f);
          const scale = Math.min(
            1,
            (+width.value || Infinity) / img.width,
            (+height.value || Infinity) / img.height,
          );
          const w = Math.max(1, Math.round(img.width * scale)),
            h = Math.max(1, Math.round(img.height * scale));
          if (
            (format.value === "avif" || filter.value !== "none") &&
            w * h > (small ? 4 : 12) * 1e6
          )
            fail("Use fewer files or reduce the resolution.");
          c = canvas(w, h, ext === "jpg");
          const g = c.getContext("2d");
          g.imageSmoothingQuality = "high";
          g.drawImage(img, 0, 0, w, h);
          img.close();
          img = null;
          bar.value = 30;
          if (filter.value !== "none") {
            const src = g.getImageData(0, 0, w, h),
              a = src.data,
              b = new Uint8ClampedArray(a),
              amount = filter.value === "sharp" ? 0.5 : -0.65;
            for (let y = 1; y < h - 1; y++) {
              for (let j = 4 * (y * w + 1); j < 4 * ((y + 1) * w - 1); j += 4)
                for (let k = j; k < j + 3; k++)
                  a[k] =
                    b[k] +
                    amount *
                      (b[k] -
                        (b[k - 4] + b[k + 4] + b[k - w * 4] + b[k + w * 4]) /
                          4);
              if (!(y % 256)) {
                await new Promise((r) => setTimeout(r, 0));
                signal.throwIfAborted();
              }
            }
            g.putImageData(src, 0, 0);
          }
          bar.value = 60;
          const type = "image/" + format.value;
          const blob =
            ext === "avif"
              ? await avif(c, +quality.value, signal)
              : await new Promise((r) =>
                  c.toBlob(r, type, +quality.value / 100),
                );
          if (!blob || blob.type !== type) fail(verifyErr);
          if (total + blob.size > (small ? 32 : 90) * MB) fail(large);
          const test = await bitmap(blob);
          const ok = test.width === w && test.height === h;
          test.close();
          if (!ok) fail(verifyErr);
          const name = "image-" + String(i + 1).padStart(2, "0") + "." + ext;
          parts[name] = new Uint8Array(await blob.arrayBuffer());
          total += blob.size;
          signal.throwIfAborted();
          bar.value = 100;
          el(part, "small", w + " × " + h + " px");
          if (ext === "avif" && /Firefox\//.test(navigator.userAgent)) {
            const { zipSync } = await import("fflate");
            download(
              new Blob([zipSync({ [name]: parts[name] }, { level: 0 })], {
                type: "application/zip",
              }),
              name + ".zip",
              part,
            );
          } else download(blob, name, part);
        } catch (e) {
          signal.throwIfAborted();
          bar.remove();
          el(part, "p", e.message);
          const btn = button(part, "Retry", () =>
            convert(f, i, part, true).catch(error),
          );
          btn.disabled = !retry;
        } finally {
          img?.close();
          if (c) c.width = 1;
          active--;
        }
        if (retry) await pack();
      }
      for (const [i, f] of files.entries()) {
        await convert(f, i, el(list, "div", "", "tile15"));
        progress(((i + 1) * 95) / files.length);
      }
      list.querySelectorAll("button").forEach((b) => (b.disabled = false));
      await pack();
      const count = Object.keys(parts).length;

      if (!count) fail(verifyErr);
      if (notify.checked && Notification.permission === "granted")
        try {
          new Notification("Kitlumo · " + count + " / " + files.length);
        } catch {}
    },
  };
}
