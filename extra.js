import { fileSize, limitLabel, pdfTaskCap } from "./sizes.js";
import { server } from "./server.js";
import { inspect, limits } from "./safety.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
assert.equal(fileSize(100000), "100 KB");
assert.equal(fileSize(100001), "100.001 KB");
assert.equal(fileSize(199680), "199.68 KB");
assert.equal(fileSize(1000000), "1.00 MB");
assert.equal(limitLabel(pdfTaskCap), "≈ 15.73 MB");
assert.equal(limitLabel(40 * 2 ** 20), "≈ 41.94 MB");
const low = limits({ deviceMemory: 4 }),
  large = limits({ deviceMemory: 8 }),
  M = 2 ** 20;
assert.equal(low.mb, 20);
assert.equal(large.mb, 40);
const pdf = (size) => ({ size, slice: () => new Blob(["%PDF-"]) });
for (const l of [low, large]) {
  assert.equal((await inspect([pdf(l.mb * M)], "PDF", l)).bytes,l.mb * M);
  await assert.rejects(inspect([pdf(l.mb * M + 1)], "PDF", l), /limit/);
  await assert.rejects(
    inspect(Array(l.files + 1).fill(pdf(10)), "PDF", l),
    /Too many/,
  );
  assert((await inspect([pdf(l.warn * M)], "PDF", l)).warning);
  assert(!(await inspect([pdf(100)], "PDF", l)).warning);
}
const png = new PNG({ width: 680, height: 500 });
let seed = 33;
for (let i = 0; i < png.data.length; i++)
  png.data[i] = i % 4 === 3 ? 255 : (seed = (seed * 16807) % 2147483647) % 256;
const full = PNG.sync.write(png),
  head = Buffer.from(full.subarray(0, 30));
head.writeUInt32BE(5000, 16);
head.writeUInt32BE(4000, 20);
await assert.rejects(inspect([new Blob([head])], "Images", low), /too large/);
assert.deepEqual(
  (await inspect([new Blob([head])], "Images", large)).size,
  [5000, 4000],
);
server.listen(4176, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4176",
    viewport: { width: 360, height: 760 },
    hasTouch: true,
  });
  p.setDefaultTimeout(8000);
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "deviceMemory", { get: () => 4 }),
  );
  await p.goto("/compress-image/");
  assert.match(await p.innerText("#limits"), /20\.97 MB/);
  let starts = 0;
  p.on("worker", () => starts++);
  const pick = (buffer) =>
    p.setInputFiles("#f0", {
      name: "image.png",
      mimeType: "image/png",
      buffer,
    });
  await pick(head);
  await p.waitForSelector("#result.error");
  assert.match(await p.innerText("pre"), /too large/);
  assert.equal(starts, 0);
  await pick(full);
  await p.waitForSelector("#files span");
  await p.selectOption("#target", "100");
  await p.evaluate(() => {
    document.querySelector("form").requestSubmit();
    document.querySelector("#cancel").click();
  });
  assert.match(await p.innerText("pre"), /Cancelled/);
  for (const size of [50, 100, 200, 500, 1000]) {
    await p.selectOption("#target", String(size));
    await p.click("[type=submit]");
    await p.waitForSelector("#download");
    let [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]);
    const bytes = statSync(await file.path()).size;
    assert(bytes <= size * 1000);
    console.log(size, bytes);
  }
  for (const type of ["jpeg", "webp"]) {
    const size = await p.evaluate(async (type) => {
      let c = document.createElement("canvas");
      c.width = 400;
      c.height = 200;
      let blob = await new Promise((r) => c.toBlob(r, "image/" + type));
      let d = new DataTransfer();
      d.items.add(new File([blob], "sample." + type, { type: blob.type }));
      let zone = document.querySelector("#zone");
      zone.dispatchEvent(new DragEvent("drop", { dataTransfer: d }));
      return blob.type;
    }, type);
    assert.equal(size, "image/" + type);
    await p.waitForFunction(() =>
      document.querySelector("#notice").textContent.includes("400 × 200"),
    );
  }
  await p.goto("/merge-pdf/");
  await p.setInputFiles("#f0", {
    name: "huge.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(21 * M),
  });
  await p.waitForSelector("#result.error");
  assert.match(await p.innerText("pre"), /20\.97 MB/);
  for (let n of [1, 2])
    await p.setInputFiles("#f0", {
      name: "mock" + n + ".pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
  await p.waitForSelector('[aria-label="Remove file 2"]');
  await p.click('[aria-label="Remove file 1"]');
  await p.waitForFunction(
    () => document.querySelectorAll("#files span").length === 1,
  );
  assert.match(await p.innerText("#files"), /mock2/);
  console.log("Mobile limits, cancellation, drop, queue and targets passed");
} finally {
  await b.close();
  server.close();
}
