import fs from "node:fs";
import { server } from "./server.js";
import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright-core";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import QRCode from "qrcode";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
import { additions } from "./nine-pages.js";
import { calculate } from "./science.js";
assert.equal(calculate("2^3^2"), 512);
assert.equal(calculate("-2^2"), -4);
assert.throws(() => calculate("1/0"));
assert.throws(() => calculate("tan(90)", true));
const pic = {
  name: "input.png",
  mimeType: "image/png",
  buffer: await QRCode.toBuffer("Kitlumo QA", { scale: 8 }),
};
// Little-endian EXIF with a GPS IFD and synthetic north latitude.
const exif = Buffer.from(
  "45786966000049492a0008000000010025880400010000001a00000000000000020001000200020000004e00000002000500030000003800000000000000110000000100000018000000010000000000000001000000",
  "hex",
);
const jpg = jpeg.encode(PNG.sync.read(pic.buffer), 95).data;
const tagged = {
  name: "geo.jpg",
  mimeType: "image/jpeg",
  buffer: Buffer.concat([
    jpg.subarray(0, 2),
    Buffer.from([255, 225, 0, exif.length + 2]),
    exif,
    jpg.subarray(2),
  ]),
};
assert(tagged.buffer.includes(exif));
async function make(text) {
  const d = await PDFDocument.create();
  d.addPage([320, 440]).drawText(text, { x: 10, y: 192 });
  return {
    name: "one.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await d.save()),
  };
}
const pdf = await make("original"),
  pdf2 = await make("edited");
const heic = {
  name: "phone.heic",
  mimeType: "image/heic",
  buffer: Buffer.from(
    "AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAX1tZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAABoQABAAAAAAAAACoAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA/WlwcnAAAADdaXBjbwAAAHZodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQAqQgEBA3AAAAMAkAAAAwAAAwAeoCSBBZbq5Ka5uAhoMCAAAAMDIAAAAwAhYgABAAZEAcFzwYkAAAATY29scm5jbHgAAQANAAaAAAAAFGlzcGUAAAAAAAAASAAAAEAAAAAoY2xhcAAAAEgAAAABAAAAOAAAAAEAAAAAAAAAAv////gAAAACAAAAEHBpeGkAAAAAAwgICAAAABhpcG1hAAAAAAAAAAEAAQWBAgMFhAAAADJtZGF0AAAAJigBrxNFtPgQ4af//E0o//p1zw/TzHwTk48Afz2QwNkhXlLEBUYm",
    "base64",
  ),
};
server.listen(4219, "127.0.0.1");
const b = await pw.launch({
  args: chromium.args,
  executablePath: await chromium.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4219",
    viewport: { width: 360, height: 780 },
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 220));
  });
  const status = "#nOut [role=status]";
  async function blob(sel = "#download") {
    await p.waitForSelector(sel + "[href]");
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click(sel),
    ]);
    return fs.readFileSync(await file.path());
  }
  async function run() {
    await p.click("#nineForm [type=submit]");
    await p.waitForFunction(() => !document.querySelector("#nineForm").inert);
    return p.innerText(status);
  }
  for (const { id } of additions.slice(0, 15)) {
    await p.goto("/" + id + "/");
    await p.waitForSelector("#nineForm button");
    const files = await p.locator("input[type=file]").all();
    for (const [i, x] of files.entries())
      await x.setInputFiles(
        id === "smart-file-tools"
          ? [pdf, pdf2]
          : id === "compare-pdf"
            ? i
              ? pdf2
              : pdf
            : id === "remove-image-metadata"
              ? tagged
              : id === "heic-to-jpg"
                ? heic
                : pic,
      );
    if (id === "cgpa-percentage") {
      await p.selectOption("[name=university]", "Visvesvaraya Technological University · VTU");
      await p.selectOption("[name=scheme]", "vtu");
      await p.fill("[name=cgpa]", "8.25");
    }
    if (id === "time-zone-converter")
      await p.fill("[name=date]", "2026-01-15T10:30");
    if (id === "scientific-calculator")
      await p.fill("[name=expression]", "sqrt(81)+sin(30)");
    if (id === "typing-test") await p.fill("textarea", "The first");
    const text = await run();
    console.log(id, text.slice(0, 85));
    if (id === "time-zone-converter") {
      assert.match(text, /2026-01-15 00:00/);
      await p.selectOption("[name=from]", "America/New_York");
      await p.fill("[name=date]", "2026-03-08T02:30");
      assert.match(await run(), /clock change/);
    } else if (id === "typing-test") assert.match(text, /100.0%/);
    else if (id === "scientific-calculator") assert.equal(text, "= 9.5");
    else if (id === "cgpa-percentage") assert.match(text, /75.00%/);
    else if (id === "qr-scanner") assert.equal(text, "Kitlumo QA");
    else if (id === "compare-pdf") {
      assert.match(text, /1 \/ 1/);
      await files[1].setInputFiles(pdf);
      assert.match(await run(), /0 \/ 1/);
    } else {
      const data = await blob();
      if (id === "remove-image-metadata") {
        assert(!data.includes(exif));
        assert(!data.includes(Buffer.from("eXIf")));
        assert.equal(
          PNG.sync.read(data).width,
          PNG.sync.read(pic.buffer).width,
        );
      }
      if (id === "barcode-generator") {
        const {
          RGBLuminanceSource,
          HybridBinarizer,
          BinaryBitmap,
          Code128Reader,
        } = await import("@zxing/library");
        const { width, height, data: px } = PNG.sync.read(data);
        const source = new RGBLuminanceSource(
          Uint8ClampedArray.from({ length: width * height }, (_, i) =>
            px[i * 4 + 3] ? px[i * 4] : 255,
          ),
          width,
          height,
        );
        const reader = new Code128Reader();
        assert.equal(
          reader
            .decode(new BinaryBitmap(new HybridBinarizer(source)))
            .getText(),
          "KIT-2026",
        );
      }
      if (id === "heic-to-jpg") assert.equal(jpeg.decode(data).width, 72);
      else if (id === "declaration-resizer")
        assert.equal(jpeg.decode(data).width, 800);
      else if (id === "exam-application-kit")
        assert.equal(Object.keys(unzipSync(data)).length, 3);
      else if (
        [
          "a4-passport-photos",
          "photo-signature-pdf",
          "smart-file-tools",
        ].includes(id)
      ) {
        assert.equal(
          (await PDFDocument.load(data)).getPageCount(),
          id === "smart-file-tools" ? 2 : 1,
        );
        if (id === "smart-file-tools") {
          await p.click(".flow button");
          assert.equal(
            (await PDFDocument.load(await blob(".flow a"))).getPageCount(),
            2,
          );
          await p.setInputFiles("input[type=file]", [pic, pic]);
          assert.equal(
            Object.keys(
              unzipSync(
                await (async () => {
                  await run();
                  return blob();
                })(),
              ),
            ).length,
            2,
          );
        }
      } else assert(PNG.sync.read(data).width > 0);
    }
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      id,
    );
  }
  assert.deepEqual(errors, []);
  console.log("All V9 workflows passed");
} finally {
  await b.close();
  server.close();
}
const { report } = await import("./traffic.js");
const env = {
  SITE_URL: "https://test.invalid",
  GSC_ACCESS_TOKEN: "mock",
  CF_ANALYTICS_TOKEN: "mock",
  CF_ZONE_ID: "0".repeat(32),
};
assert.equal(
  (
    await report("traffic", env, async () =>
      Response.json({
        data: {
          viewer: {
            zones: [
              {
                paths: [
                  { count: 1, dimensions: { clientRequestPath: "/" } },
                  { count: 20, dimensions: { clientRequestPath: "/secret" } },
                ],
              },
            ],
          },
        },
      }),
    )
  ).length,
  1,
);
assert.equal(
  (
    await report("search", env, async () =>
      Response.json({
        rows: [
          {
            keys: ["sample"],
            clicks: 3,
            impressions: 30,
            ctr: 0.1,
            position: 7,
          },
        ],
      }),
    )
  )[0].ctr,
  "10.00%",
);
