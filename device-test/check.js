import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { devices, chromium, webkit } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import c from "@sparticuz/chromium";
const site = createServer((req,res)=>{
  const path = new URL(req.url,"http://localhost").pathname;
  if(!path.startsWith("/kitlumo/"))return res.writeHead(404).end();
  const file="dist/"+path.slice(9)+(path.endsWith("/")?"index.html":"");
  try{
    const data=readFileSync(file);
    res.setHeader("Content-Type",({
      ".html":"text/html;charset=utf-8",".js":"text/javascript",".css":"text/css",
      ".woff2":"font/woff2",".svg":"image/svg+xml",".wasm":"application/wasm",
      ".json":"application/json",".webmanifest":"application/manifest+json",
    })[extname(file)]||"application/octet-stream");
    res.end(data);
  }catch{res.writeHead(404).end()}
});
site.listen(4769,"127.0.0.1");
const url="http://127.0.0.1:4769/kitlumo/self-test/";
const errors=[];
try{
  for(const name of ["Pixel 7","iPhone SE","iPhone 13"]){
    const chrome=name==="Pixel 7";
    const b=chrome?await chromium.launch({args:c.args,executablePath:await c.executablePath()}):await webkit.launch();
    try{
      const p=await b.newPage({...devices[name],acceptDownloads:true});
      p.on("pageerror",e=>errors.push(name+" "+e.message));
      p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith("http://127.0.0.1:4769/"))errors.push(r.url())});
      p.setDefaultTimeout(12000);
      await p.goto(url);
      assert.match(await p.getAttribute("meta[name=robots]","content"),/noindex/);
      await p.tap("#start");
      await p.tap("#stop");
      await p.waitForSelector("#report:visible");
      assert.match(await p.inputValue("#text"),/skipped/);
      await p.tap("#start");
      await p.waitForSelector("#report:visible",{timeout:145000});
      console.log(name,await p.inputValue("#text"));
      assert.equal(await p.locator("li[data-state=Pass]").count(),6);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const save=async id=>{
        const [dl]=await Promise.all([p.waitForEvent("download"),p.tap(id)]);
        return readFileSync(await dl.path());
      };
      const doc=await PDFDocument.load(await save("#sample"));
      assert.deepEqual(doc.getPages().map(p=>p.getWidth()),[300,350]);
      await p.tap("#good");
      assert.match((await save("#save")).toString(),/Confirmed by tester/);
      console.log(name,"stop, restart, sample download and report passed");
    }catch(e){errors.push(name+" "+e.message)}
    finally{await b.close()}
  }
  assert.deepEqual(errors,[]);
}finally{site.close()}
