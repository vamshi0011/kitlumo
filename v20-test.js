import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PDFDocument} from "pdf-lib";
import {unzipSync,strFromU8} from "fflate";
import {chromium} from "playwright-core";
import chrome from "@sparticuz/chromium";
import {server} from "./server.js";
import {blocks} from "./word-layout.js";

const row=(arr)=>arr.flatMap((text,k)=>text?[{text,x:k*120,end:k*120+40}]:[]);
const grid=[["Name","Max","Mark"],["Math","","92"],["English","100","85"]];
assert.deepEqual(blocks(grid.map(row))[0].table,grid);
const pdf=await PDFDocument.create();
const first=pdf.addPage([500,700]);
first.drawText("Test scores",{x:35,y:640,size:20});
grid.forEach((r,i)=>r.forEach((s,j)=>{if(s)first.drawText(s,{x:35+120*j,y:590-35*i,size:12})}));
pdf.addPage([500,700]).drawText("Second page",{x:35,y:650,size:13});
const file={name:"marks.pdf",mimeType:"application/pdf",buffer:Buffer.from(await pdf.save())};
server.listen(4520,"127.0.0.1");
const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath()});
try{
  const p=await browser.newPage({baseURL:"http://127.0.0.1:4520",viewport:{width:360,height:780},hasTouch:true});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith("http://127.0.0.1:4520/"))errors.push(r.url())});
  p.setDefaultTimeout(20000);
  async function save(a){
    const [d]=await Promise.all([p.waitForEvent("download"),a.click()]);
    return readFileSync(await d.path());
  }
  let docx;
  for(const slug of ["office-export","en/pdf-marksheet-to-word","te/pdf-to-docx-no-email"]){
    await p.goto("/"+slug+"/");
    await p.setInputFiles("form input[type=file]",file);
    if(slug==="office-export")await p.locator("#workbench select").first().selectOption("docx");
    await p.click("form [type=submit]");
    await p.click(".proof20 summary");
    await p.waitForSelector(".proofImage canvas");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const fields=p.locator(".proofEditor td input");
    assert.equal(await fields.count(),9);
    assert.equal(await fields.nth(4).inputValue(),"");
    await fields.nth(5).fill("97");
    const link=p.locator("#results a[download], #download").first();
    assert.equal(await link.getAttribute("href"),null);
    await p.selectOption(".proofNav select","1");
    await p.selectOption(".proofNav select","0");
    assert.equal(await fields.nth(5).inputValue(),"97");
    await p.click(".proof20 button");
    await p.waitForSelector(".proof20 button:disabled");
    docx=await save(link);
    const xml=strFromU8(unzipSync(docx)["word/document.xml"]);
    assert(xml.includes(">97<")&&!xml.includes(">92<")&&xml.includes("Second page"));
    assert(xml.includes('w:sz w:val="40"'));
    console.log(slug,"corrected table, page switch, text size and mobile layout verified");
  }
  await p.goto("/word-to-pdf/");
  await p.setInputFiles("#pick",{name:"proof.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:docx});
  await p.click("form [type=submit]");
  await p.waitForSelector("form [type=submit]:enabled");
  assert(await p.isVisible("#download"),await p.innerText("#status"));
  const result=await save(p.locator("#download"));
  assert.equal((await PDFDocument.load(result)).getPageCount(),2);
  await p.goto("/office-export/");
  await p.setInputFiles("form input[type=file]",{...file,buffer:result});
  await p.locator("#workbench select").first().selectOption("docx");
  await p.click("form [type=submit]");
  const xml=strFromU8(unzipSync(await save(p.locator("#results a[download]").first()))["word/document.xml"]);
  for(const word of ["Test scores","97","English","Second page"])assert(xml.includes(word),word);
  console.log("DOCX to PDF round trip retains selectable values and page break");
  assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
