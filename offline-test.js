import {lab} from "./lab-pages.js";
import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
server.listen(4199, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: "http://127.0.0.1:4199",
    viewport: { width: 390, height: 844 },
  });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", (r) => {
    if (!r.ok()) console.log(r.status(), r.url());
  });
  await p.goto("/");
  assert.equal(await p.innerText("#count"), (100+lab.length)+" tools");
  await p.click("[data-filter=Exams]");
  assert.equal(await p.locator("article:visible").count(), 14);
  await p.click(".nSummary summary");await p.check("#rememberTools");
  await p.click(".utility button:last-of-type");
  await p.waitForFunction(
    () =>
      /offline|unavailable/i.test(
        document.querySelector(".utility p").textContent,
      ),
    null,
    { timeout: 70000 },
  );
  assert.equal(await p.innerText(".utility p"), "Available offline");
  await p.context().setOffline(true);
  await p.goto("/percentage-calculator/");
  await p.click("[type=submit]");
  await p.waitForFunction(
    () => document.querySelector("pre").textContent === "30",
  );
  await p.goto("/");
  assert((await p.innerText(".recent")).includes("Percentage"));
  await p.click(".recent button");
  assert(!(await p.isVisible(".recent")));
  console.log("Offline navigation, calculator and recent history passed");
} finally {
  await b.close();
  server.close();
}
