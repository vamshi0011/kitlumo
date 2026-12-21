import { server } from "./server.js";
import { languages } from "./search-pages.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
server.listen(4831, "127.0.0.1");
try {
  const p = await browser.newPage({
    baseURL: "http://127.0.0.1:4831",
    viewport: { width: 320, height: 700 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  p.setDefaultTimeout(7000);
  const box = p.locator(".ttInput"),
    stats = p.locator(".ttStat strong"),
    result = p.locator("#nOut [role=status]");
  const reset = () => p.click("#nineForm [type=reset]");
  const open = async (lang) => {
    await p.goto((lang === "en" ? "" : "/" + lang) + "/typing-test/");
    await box.waitFor();
    await p.evaluate(() => document.fonts.ready);
    return p.locator("#ttSource").textContent();
  };
  for (const { lang } of languages) {
    const text = await open(lang);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      lang,
    );
    await box.fill(text);
    assert.match(await result.innerText(), /100\.0%/, lang);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
      lang + " result",
    );
  }
  console.log(
    languages.length,
    "localized typing passages completed at 320 px",
  );
  await p.clock.install();
  await p.clock.pauseAt(new Date(Date.now() + 1500));
  const text = await open("en");
  await box.pressSequentially("Thx");
  assert.equal(await p.locator(".miss").count(), 1);
  await box.press("Backspace");
  await box.press("e");
  assert.equal(await p.locator(".miss").count(), 0);
  await p.clock.fastForward(3000);
  assert.equal(await stats.first().textContent(), "12");
  await p.click(".ttActions [type=submit]");
  assert.match(await result.innerText(), /12.0\nAccuracy · 100.0%/);
  await reset();
  await box.fill(text.slice(0, 160));
  assert.match(
    await p.locator(".ttTrack").evaluate((n) => n.style.transform),
    /-[1-9]/,
  );
  await reset();
  assert.equal(await box.inputValue(), "");
  await p.click(".ttShuffle");
  assert.notEqual(await p.locator("#ttSource").textContent(), text);
  for (const seconds of [30, 60, 120, 300]) {
    await p.click('.ttModes button:text-is("' + seconds + 's")');
    await box.fill("At the station,");
    await p.clock.fastForward(seconds * 1000 + 500);
    assert.match(
      await result.innerText(),
      new RegExp("Seconds · " + seconds + "\\.0"),
    );
    assert.equal(await box.evaluate((n) => n.readOnly), true);
    assert.equal(
      await stats.nth(2).textContent(),
      String(Math.floor(seconds / 60)).padStart(2, "0") +
        ":" +
        String(seconds % 60).padStart(2, "0"),
    );
    await p.keyboard.press("Space");
    assert.equal(
      await box.evaluate((n) => n.readOnly),
      true,
      "Trailing space must not reset the score",
    );
    await reset();
  }
  for (const count of [10, 25, 50, 100]) {
    await p.selectOption(".ttWords", String(count));
    const words = await p.innerText("#ttSource");
    assert.equal(words.split(" ").length, count);
    await box.fill(words);
    assert.match(await result.innerText(), /100.0%/);
    await reset();
  }
  await p.click(".ttFocus");
  assert.equal(await p.locator("header").isVisible(), false);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("header").isVisible(), true);
  await box.fill("wrong");
  await p.clock.fastForward(3400);
  await p.click(".ttActions [type=submit]");
  assert(await p.locator(".ttChart svg").isVisible());
  assert.deepEqual(errors, []);
  console.log(
    "Typing corrections, speed, scrolling, reset, passage switching and four timed tests, four word counts and focus mode passed",
  );
} finally {
  await browser.close();
  server.close();
}
