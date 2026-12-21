import { server } from "./server.js";
import c from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { languages } from "./search-pages.js";
import { rules } from "./grades.js";
import assert from "node:assert/strict";
const host = "http://127.0.0.1:4892";
server.listen(4892, "127.0.0.1");
const b = await chromium.launch({
  args: c.args,
  executablePath: await c.executablePath(),
});
try {
  const p = await b.newPage({
    baseURL: host,
    viewport: { width: 360, height: 820 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  p.setDefaultTimeout(6000);
  const search = p.locator("#search"),
    options = p.locator(".klOption:visible");
  for (const { lang } of languages) {
    const path = lang === "en" ? "/" : "/" + lang + "/";
    await p.goto(path);
    await search.fill("p");
    assert((await options.count()) >= 3, lang);
    await search.fill("pdf");
    assert((await options.count()) >= 4, lang);
    await search.press("Enter");
    assert.equal(p.url(), host + path);
    assert.equal(await options.count(), 0);
    assert((await p.locator("article:visible").count()) > 10);
  }
  console.log(
    "Search suggestions and safe Enter passed across",
    languages.length,
    "languages",
  );
  await p.goto("/");
  await search.fill("pdf");
  await search.press("ArrowDown");
  const first = await p.innerText("#klOpt0 .klName");
  await search.press("Escape");
  assert.equal(await search.inputValue(), "pdf");
  await search.press("ArrowDown");
  await search.press("Enter");
  await p.waitForURL((url) => url.pathname !== "/");
  assert.equal((await p.innerText("h1")).trim(), first);
  await p.goto("/");
  await search.fill("wpm");
  await options.first().tap();
  await p.waitForURL("**/typing-test/");
  await p.goto("/");
  await search.fill("200 KB pdf");
  assert((await options.count()) >= 1);
  await search.fill("zzzzxxxx");
  assert.equal(await options.count(), 0);
  await search.press("Enter");
  assert.equal(p.url(), host + "/");
  await search.fill("");
  await p.click('[data-filter="PDF"]');
  await search.fill("cgpa");
  assert.equal(await options.count(), 0);
  await search.press("Escape");
  await p.click('[data-filter="All"]');
  await search.fill("JNTUH");
  await options.first().tap();
  await p.waitForURL("**/cgpa-percentage/");
  console.log("Tap, arrow keys, filters, aliases and empty queries passed");
  const output = p.locator("#nOut p");
  const school = p.locator("[name=university]"),
    scheme = p.locator("[name=scheme]");
  const submit = async (value) => {
    await p.fill("[name=cgpa]", value);
    await p.click("#nineForm [type=submit]");
    return output.innerText();
  };
  const expected = {
    jntu18: "75.00",
    jntu22: "75.00",
    jntuk: "72.50",
    nitw: "75.00",
    nitr: "80.00",
    anna: "80.00",
    du: "76.00",
    vit: "80.00",
    vtu: "72.50",
    plan: "80.00",
    cbse: "76.00",
  };
  assert.equal(rules.length, Object.keys(expected).length);
  for (const [name, id, , , , url] of rules) {
    await school.selectOption(name);
    await scheme.selectOption(id);
    assert.equal(await output.innerText(), "");
    assert.equal(await p.locator(".gradeRule a").getAttribute("href"), url);
    assert.equal((await submit("8")).split("\n")[0], expected[id] + "%", id);
  }
  await school.selectOption("custom");
  await p.fill("[name=offset]", "0.5");
  await p.fill("[name=factor]", "10");
  assert.match(await submit("7.43"), /^69\.30%/);
  assert.doesNotMatch(await submit("0.1"), /%/);
  await p.fill("[name=cgpa]", "11");
  assert.equal(
    await p.evaluate(() => document.querySelector("#nineForm").checkValidity()),
    false,
  );
  await p.click("#nineForm [type=reset]");
  assert(await p.locator(".gradeRule").isHidden());
  await school.selectOption("custom");
  assert.equal(await p.inputValue("[name=offset]"), "0");
  assert.equal(await p.inputValue("[name=factor]"), "10");
  assert.equal(await output.innerText(), "");
  console.log(
    "Eleven documented presets, custom formula, invalid values and clear passed",
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
