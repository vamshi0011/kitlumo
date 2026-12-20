import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
import assert from "node:assert/strict";
import fs from "node:fs";
server.listen(4207, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4207",
    viewport: { width: 360, height: 810 },
  });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const pic = new PNG({ width: 360, height: 480 });
  let n = 1;
  for (let i = 0; i < pic.data.length; i++)
    pic.data[i] = i % 4 === 3 ? 255 : (n = Math.imul(n, 16807)) >>> 24;
  const image = {
    name: "sample.png",
    mimeType: "image/png",
    buffer: PNG.sync.write(pic),
  };
  const go = ".action[type=submit]";
  const submit = async () => {
    await p.click(go);
    await p.waitForSelector("#download[href]");
  };
  async function download() {
    let [file] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]);
    return fs.readFileSync(await file.path());
  }
  await p.goto("/exam-document-checker/");
  await p.setInputFiles("#pick", image);
  await p.waitForSelector(".report .review");
  await p.selectOption("[name=profile]", "gate-photo");
  const zoom = p.locator("[name=zoom]");
  await zoom.press("ArrowRight");
  await p.click(".editRow button:first-child");
  assert.equal(await zoom.inputValue(), "100");
  await p.click(".editRow button:last-child");
  assert.equal(await zoom.inputValue(), "101");
  const [file] = await Promise.all([p.waitForEvent("download"), submit()]);
  const data = fs.readFileSync(await file.path());
  assert(data.length >= 5000 && data.length <= 600000);
  let { width, height } = jpeg.decode(data);
  assert.deepEqual([width, height], [530, 690]);
  assert.equal(await p.locator(".report").last().locator(".pass").count(), 3);
  await p.click(".viewControls button:first-child");
  await p.locator(".viewControls input").press("ArrowRight");
  await p.waitForSelector(".wipe");
  await p.click(".viewControls button:nth-child(2)");
  await p.waitForFunction(()=>document.querySelector("dialog[open] img")?.naturalWidth>0);
  await p.click("dialog[open] button");
  await p.selectOption("[name=profile]", "ssc-photo");
  assert.match(await p.innerText("#rules"), /Live photo required/);
  await p.goto("/organize-pdf/");
  const doc = await PDFDocument.create();
  for (const w of [300, 400, 500]) doc.addPage([w, 600]);
  const pdf = {
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
  await p.setInputFiles("#pick", pdf);
  await p.waitForSelector(".tile:nth-child(3)");
  await p.waitForFunction(()=>document.querySelector(".tile img")?.naturalWidth>0);
  await p.dragAndDrop(".tile:first-child", ".tile:nth-child(2)");
  assert.equal(await p.inputValue("[name=order]"), "2,1,3");
  await p.click(".editRow button:first-child");
  assert.equal(await p.inputValue("[name=order]"), "1,2,3");
  await p.click(".editRow button:last-child");
  await submit();
  assert.deepEqual(
    (await PDFDocument.load(await download()))
      .getPages()
      .map((x) => x.getWidth()),
    [400, 300, 500],
  );
  const locked = Buffer.from(
    "JVBERi0xLjcKJcK1wrYKCjEgMCBvYmoKPDwvVHlwZS9DYXRhbG9nL1BhZ2VzIDIgMCBSPj4KZW5kb2JqCgoyIDAgb2JqCjw8L1R5cGUvUGFnZXMvQ291bnQgMS9LaWRzWzQgMCBSXT4+CmVuZG9iagoKMyAwIG9iago8PD4+CmVuZG9iagoKNCAwIG9iago8PC9UeXBlL1BhZ2UvTWVkaWFCb3hbMCAwIDU5NSA4NDJdL1JvdGF0ZSAwL1Jlc291cmNlcyAzIDAgUi9QYXJlbnQgMiAwIFI+PgplbmRvYmoKCnhyZWYKMCA1CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxNiAwMDAwMCBuIAowMDAwMDAwMDYyIDAwMDAwIG4gCjAwMDAwMDAxMTQgMDAwMDAgbiAKMDAwMDAwMDEzNSAwMDAwMCBuIAoKdHJhaWxlcgo8PC9TaXplIDUvUm9vdCAxIDAgUi9JRFs8NzVDM0IyMUVDMzlFQzM5MEMyQkMzNTU0MzJDMjk1NEI+PDZCMTJCQ0MyMzFFM0Q1ODM5MkJGM0VCMkIyMDMyNjU0Pl0vRW5jcnlwdDw8L0ZpbHRlci9TdGFuZGFyZC9SIDQvViA0L0xlbmd0aCAxMjgvUCAtNC9FbmNyeXB0TWV0YWRhdGEgdHJ1ZS9TdG1GL1N0ZENGL1N0ckYvU3RkQ0YvQ0Y8PC9TdGRDRjw8L0F1dGhFdmVudC9Eb2NPcGVuL0NGTS9BRVNWMi9MZW5ndGggMTY+Pj4+L088NDE0RUU5OUYxNTFFQThFRkU3M0NCMDNCRDlDOUJDRTQ1MzQxREZGM0Q1NDI5QjY5NzUwQUI5NDA1QTQzRUIyQj4vVTwzNDFCRTQzRDgyMzk5MDYwOTdDM0JERDYxRjhEMjdGMzI4QkY0RTVFNEU3NThBNDE2NDAwNEU1NkZGRkEwMTA4Pj4+Pj4Kc3RhcnR4cmVmCjIyNgolJUVPRgo=",
    "base64",
  );
  await p.reload();
  await p.setInputFiles("#pick", { ...pdf, buffer: locked });
  await p.waitForFunction(() =>
    /password|locked|encrypted|cannot|unsupported|invalid|could not/i.test(
      document.querySelector("#status").textContent,
    ),
  );
  assert(await p.isDisabled(go));
  await p.goto("/compress-image/");
  await p.setInputFiles("#f0", image);
  await p.selectOption("#target", "custom");
  await p.fill("#customKB", "75");
  await p.click("button[type=submit]");
  assert((await download()).length <= 75000);
  assert.deepEqual(errors, []);
  console.log(
    "Exam validation, JPEG dimensions, edits, page order, locked PDF and custom size passed",
  );
} finally {
  await b.close();
  server.close();
}
