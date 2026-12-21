import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit, devices } from "playwright-core";
import c from "@sparticuz/chromium";
import { PDFDocument } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import { server } from "./server.js";

const origin = "http://127.0.0.1:4731";
const source = await PDFDocument.create();
for (const width of [300,400]) source.addPage([width,520]).drawText("Example " + width, {x:10,y:300});
const pdf = {name:"example.pdf",mimeType:"application/pdf",buffer:Buffer.from(await source.save())};
const errors = [];
server.listen(4731,"127.0.0.1");
async function test(name, engine) {
  const browser = await engine.launch(engine === chromium ?
    {args:c.args, executablePath: await c.executablePath()} : {});
  try {
    const descriptor=devices[name];
    assert(descriptor,name);
    const page=await browser.newPage({...descriptor, baseURL:origin, acceptDownloads:true});
    page.setDefaultTimeout(16000);
    page.on("pageerror", e=>errors.push([name,e.message]));
    page.on("request",r=>{
      if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/")) errors.push([name,r.url()]);
    });
    console.log("Emulated", name, engine.name(), browser.version(), descriptor.viewport);
    const check=async(label,fn)=>{
      try {
        await fn();
        await page.evaluate(()=>document.fonts.ready);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"overflow");
        console.log("PASS",name,label);
      } catch(e) {
        console.error("FAIL",name,label,e.message.slice(0,450));
        errors.push([name,label,e.message.slice(0,150)]);
      }
    };
    await check("search",async()=>{
      await page.goto("/");
      const search=page.locator("#search");
      await search.tap();
      await search.fill("p");
      assert(await page.locator(".klOption:visible").count()>=3);
      await search.fill("pdf");
      await search.press("Enter");
      assert.equal(page.url(),origin+"/");
      await search.fill("wpm");
      await page.locator(".klOption:visible").first().tap();
      await page.waitForURL("**/typing-test/");
    });
    for(const lang of ["","te/","hi/"])await check("typing "+lang,async()=>{
      await page.goto("/"+lang+"typing-test/");
      const box=page.locator(".ttInput");
      await box.waitFor();
      await box.fill(await page.locator("#ttSource").textContent());
      assert.match(await page.innerText("#nOut [role=status]"),/100\.0%/);
    });
    await check("CGPA",async()=>{
      await page.goto("/cgpa-percentage/");
      await page.selectOption("[name=university]","custom");
      await page.fill("[name=offset]","0.5");
      await page.fill("[name=factor]","10");
      await page.fill("[name=cgpa]","7.43");
      await page.tap("#nineForm [type=submit]");
      assert.match(await page.innerText("#nOut p"),/^69\.30%/);
    });
    const open=async(id)=>{
      await page.goto("/"+id+"/");
      await page.waitForSelector("#workbench [type=submit]:enabled");
    };
    await check("requirements",async()=>{
      await open("upload-error-fixer");
      await page.selectOption("form select","photo");
      await page.fill("textarea","Photo 300x400 px under 100 KB");
      await page.tap("form [type=submit]");
      assert.match(await page.getAttribute("#results a","href"),/w=300&h=400&kb=100/);
    });
    for(const id of ["compress-pdf","pdf-page-manager","office-export"])await check(id,async()=>{
      await open(id);
      await page.locator("#workbench input[type=file]").first().setInputFiles(pdf);
      if(id==="pdf-page-manager")await page.getByLabel("Page order").fill("2,1");
      if(id==="office-export")await page.locator("#workbench select").first().selectOption("csv");
      await page.tap("#workbench [type=submit]:enabled");
      const link=page.locator("#results a[download]").first();
      await link.waitFor({timeout:45000});
      const [download]=await Promise.all([page.waitForEvent("download"),link.tap()]);
      const bytes=readFileSync(await download.path());
      if(id==="office-export"){
        const files=Object.values(unzipSync(bytes));
        assert.equal(files.length,2);
        assert.match(strFromU8(files[0]),/Example 300/);
        assert.match(strFromU8(files[1]),/Example 400/);
      }else{
        const doc=await PDFDocument.load(bytes);
        assert.deepEqual(doc.getPages().map(p=>p.getWidth()),id==="compress-pdf"?[300,400]:[400,300]);
      }
    });
  }finally{await browser.close()}
}
try{
  for(const [name,engine] of [["Pixel 7",chromium],["iPhone 13",webkit],["iPhone SE",webkit]]){
    try{await test(name,engine)}catch(e){errors.push([name,e.message.slice(0,300)])}
  }
  assert.deepEqual(errors,[]);
  console.log("All 27 mobile browser simulation scenarios passed");
}finally{server.close()}
