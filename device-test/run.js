import { PDFDocument } from "pdf-lib";

const $ = id => document.getElementById(id);
const info = () => {
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? "Android" :
    /iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
      ? "iOS / iPadOS" : "Other OS";
  const match = ua.match(/(EdgiOS|EdgA|Edg|FxiOS|Firefox|CriOS|Chrome|Version)\/(\d+)/);
  return [os, match ? (match[1] === "Version" ? "Safari" : match[1])+" "+match[2] : "Browser",
    innerWidth+" × "+innerHeight, "Touch points "+(navigator.maxTouchPoints || 0)].join(" · ");
};
$("device").textContent = info();
let frame, running = false, stopped = false, activated, tap, summary, reportURL, sampleURL;
const check = (test, reason) => { if (!test) throw Error(reason); };
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn, reason) {
  const owner = frame;
  while (!stopped && owner && frame === owner) {
    const value = fn();
    if (value) return value;
    await pause(75);
  }
  throw Error(reason || "Stopped");
}
function removeFrame() {
  frame?.remove();
  frame = null;
}
async function openTool(path) {
  const f = document.createElement("iframe");
  f.title = "Temporary test";
  f.tabIndex = -1;
  f.setAttribute("aria-hidden","true");
  f.inert = true;
  frame = f;
  const loaded = new Promise((resolve,reject)=>{
    f.onload = resolve;
    f.onerror = () => reject(Error("Tool could not load"));
  });
  f.src = new URL("../"+path, location.href).href;
  document.body.append(f);
  await loaded;
  const d = f.contentDocument;
  check(d?.querySelector("main"), "Tool unavailable or embedded page blocked");
  await d.fonts?.ready;
  check(d.documentElement.scrollWidth <= f.clientWidth+1, "Page wider than screen");
  return d;
}
async function pdf(width, label) {
  const doc = await PDFDocument.create();
  doc.addPage([width,410]).drawText(label,{x:40,y:240,size:38});
  return new File([await doc.save()],label+".pdf",{type:"application/pdf"});
}
async function processFiles(path, files) {
  const d = await openTool(path);
  const input = d.querySelector("#f0"), submit = d.querySelector("[type=submit]");
  check(input?.onchange && submit, "File picker did not initialize");
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change",{bubbles:true}));
  await until(()=>!submit.disabled);
  check(!d.querySelector("#notice.error:not([hidden])"),"Sample rejected");
  submit.click();
  const a = await until(()=>{
    check(!d.querySelector("#result.error:not([hidden])"),"Processing error");
    return d.querySelector('#download[download][href^="blob:"]:not([hidden])');
  });
  const blob = await (await fetch(a.href)).blob();
  check(blob.size>0,"Empty download");
  return blob;
}
const tests = [
  ["Browser support",async()=>{
    check(typeof Worker==="function" && typeof WebAssembly==="object" &&
      typeof DataTransfer==="function" && typeof File==="function" &&
      typeof URL.createObjectURL==="function","Required file or worker API unavailable");
    return "Workers, WebAssembly and file APIs available";
  }],
  ["Tap and screen fit",async()=>{
    check(activated,"Start button was not activated by a user");
    check(document.documentElement.scrollWidth<=innerWidth+1,"Test page wider than screen");
    return "Start activated by "+tap;
  }],
  ["Search and layout",async()=>{
    const d = await openTool("");
    const input = d.querySelector("#search");
    input.value = "pdf";
    input.dispatchEvent(new Event("input",{bubbles:true}));
    input.onfocus?.();
    check(d.querySelectorAll(".klOption").length>=3,"No search suggestions");
    check(d.documentElement.scrollWidth<=d.defaultView.innerWidth+1,"Search overflow");
    return "PDF suggestions displayed";
  }],
  ["Photo compression",async()=>{
    const canvas = document.createElement("canvas");
    canvas.width=480;canvas.height=320;
    const ctx=canvas.getContext("2d"), pixels=ctx.createImageData(480,320);
    let seed=125;
    for(let i=0;i<pixels.data.length;i+=4){
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      const x=i/4%480, y=Math.floor(i/1920);
      pixels.data.set([x*0.45+(seed&15),y*0.7+((seed>>>8)&15),seed>>>24,255],i);
    }
    ctx.putImageData(pixels,0,0);
    const original = await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    const output = await processFiles("compress-image/",[new File([original],"photo.png",{type:"image/png"})]);
    const image = new Image();
    const url = URL.createObjectURL(output);
    try{
      image.src=url;
      await image.decode();
      check(image.naturalWidth===480 && image.naturalHeight===320,"Dimensions changed");
      ctx.drawImage(image,0,0);
      check(ctx.getImageData(410,240,1,1).data[0]>140 && ctx.getImageData(30,40,1,1).data[0]<90,"Sample colors missing");
      check(output.size<original.size,"Sample did not shrink");
      return "480 × 320 · "+original.size+" → "+output.size+" bytes";
    }finally{URL.revokeObjectURL(url)}
  }],
  ["PDF merge and download",async ctx=>{
    const blob = await processFiles("merge-pdf/",[await pdf(300,"A"),await pdf(350,"B")]);
    const out = await PDFDocument.load(await blob.arrayBuffer());
    check(out.getPages().map(p=>p.getWidth()).join(",")==="300,350","Page order or dimensions changed");
    ctx.pdf=blob;
    return "Two pages reopened in order · "+blob.size+" bytes";
  }],
  ["Upload requirements",async()=>{
    const d=await openTool("upload-error-fixer/");
    const area=await until(()=>d.querySelector("textarea"));
    area.value="Photo 300x400 px under 100 KB";
    d.querySelector("form select").value="photo";
    d.querySelector("form [type=submit]").click();
    const a=await until(()=>d.querySelector("#results a"));
    const params=new URL(a.href).searchParams;
    check(params.get("w")==="300" && params.get("h")==="400" && params.get("kb")==="100","Wrong photo settings");
    return "300 × 400 px · 100 KB";
  }]
];
const rows = tests.map(([title])=>{
  const row=document.createElement("li");
  row.append(title,document.createElement("b"),document.createElement("span"));
  $("list").append(row);
  return row;
});
function mark(i,state,detail=""){
  const row=rows[i];
  row.dataset.state=state;
  row.querySelector("b").textContent=state;
  row.querySelector("span").textContent=detail;
}
rows.forEach((_,i)=>mark(i,"Waiting"));
function report(){
  const text=[summary,...rows.map((r,i)=>tests[i][0]+" · "+r.dataset.state+" "+r.querySelector("span").textContent),
    "Manual save · "+$("confirm").textContent].join("\n");
  $("text").value=text;
  if(reportURL) URL.revokeObjectURL(reportURL);
  reportURL=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  $("save").href=reportURL;
  $("note").textContent="";
}
$("start").onpointerdown=e=>{tap=e.pointerType};
$("start").onclick=async e=>{
  if(running)return;
  running=true;stopped=false;activated=e.isTrusted;
  tap=e.pointerType||tap||"keyboard or assistive control";
  const started=new Date().toISOString();
  const details=info();
  $("device").textContent=details;
  $("start").hidden=$("manual").hidden=$("report").hidden=true;
  $("stop").hidden=false;
  $("progress").max=tests.length;
  $("progress").value=0;
  $("score").textContent="";
  $("good").disabled=$("bad").disabled=true;
  $("confirm").textContent="Not checked";
  if(sampleURL) URL.revokeObjectURL(sampleURL);
  rows.forEach((_,i)=>mark(i,"Waiting"));
  let passed=0,completed=0;
  for(const [i,[title,test]] of tests.entries()){
    if(stopped)break;
    $("status").textContent=title;
    mark(i,"Running");
    const start=performance.now(),ctx={};
    let timer;
    const guard=new Promise((_,reject)=>{
      timer=setInterval(()=>{
        if(stopped || performance.now()-start>30000) reject(Error(stopped?"Stopped":"Timed out after 30 s"));
      },100);
    });
    try {
      const detail=await Promise.race([test(ctx),guard]);
      if(stopped)break;
      mark(i,"Pass",detail+" · "+Math.round(performance.now()-start)+" ms");
      passed++;
      if(ctx.pdf){
        sampleURL=URL.createObjectURL(ctx.pdf);
        $("sample").href=sampleURL;
        $("manual").hidden=false;
      }
    }catch(err){
      mark(i,stopped?"Stopped":"Fail",String(err.message).replace(/(?:blob:)?https?:\S+/g,"resource").slice(0,100));
    }finally{
      clearInterval(timer);
      removeFrame();
    }
    if(!stopped)completed++;
    $("progress").value=completed;
    $("score").textContent=completed+" / "+tests.length;
  }
  for(let i=completed;i<tests.length;i++)mark(i,"Skipped");
  summary=["Kitlumo · "+KIT_REV,started,details,passed+" passed · "+(completed-passed)+" failed · "+(tests.length-completed)+" skipped"].join("\n");
  $("status").textContent=stopped?"Stopped":passed===completed?"All checks passed":"Review results";
  $("score").textContent=passed+" / "+tests.length+" passed";
  $("stop").hidden=true;
  $("start").hidden=$("report").hidden=false;
  $("start").textContent="Run again";
  report();running=false;
};
$("stop").onclick=()=>{stopped=true;removeFrame()};
$("sample").onclick=()=>{$("good").disabled=$("bad").disabled=false};
for(const id of ["good","bad"]) $(id).onclick=()=>{
  $("confirm").textContent=id==="good"?"Confirmed by tester":"Problem reported by tester";
  report();
};
$("copy").onclick=async()=>{
  try{await navigator.clipboard.writeText($("text").value);$("note").textContent="Report copied"}
  catch{$("text").select();$("note").textContent="Select and copy the report above."}
};
