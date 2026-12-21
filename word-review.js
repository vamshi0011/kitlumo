import {openPdf, render} from "./process.js";
import {wordPages} from "./word-layout.js";

export async function packWord(pages) {
  const {Document, Packer} = await import("docx");
  const children = await wordPages(pages);
  const blob = await Packer.toBlob(new Document({sections:[{
    properties:{page:{margin:{top:720,bottom:720,left:720,right:720}}},
    children,
  }]}));
  const {unzipSync,strFromU8} = await import("fflate");
  const path = "word/document.xml";
  const xml = unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>f.name===path})[path];
  if (!xml || new DOMParser().parseFromString(strFromU8(xml),"application/xml").querySelector("parsererror"))
    throw Error("This output could not be verified.");
  return blob;
}

// The proof displays the document model, not Word's final pagination.
export function reviewWord(host, file, pages, ids, confidence, tr, link, replace) {
  const add = (parent,tag,label="",cls="") => {
    const node=document.createElement(tag);
    node.textContent=label;
    node.className=cls;
    parent.append(node);
    return node;
  };
  const panel=add(host,"details","","proof20");
  add(panel,"summary",tr("Review")+" · "+tr("Editable Word"));
  const nav=add(panel,"div","","proofNav");
  const label=add(nav,"label",tr("Page")+" ");
  const pick=add(label,"select");
  ids.forEach((id,i)=>pick.add(new Option(String(id),String(i))));
  const score=add(nav,"strong");
  const grid=add(panel,"div","","proofGrid");
  const left=add(grid,"section");
  add(left,"strong",tr("Original"));
  const view=add(left,"div","","proofImage");
  const right=add(grid,"section");
  add(right,"strong",tr("Editable text"));
  const editor=add(right,"div","","proofEditor");
  const footer=add(panel,"div","","proofNav");
  const apply=add(footer,"button",tr("Apply")+" · DOCX");
  apply.type="button";
  apply.disabled=true;
  const status=add(footer,"span",tr("Review names and numbers."));
  status.setAttribute("role","status");
  let revision=0, queue=Promise.resolve(), saving=false;
  function edit(parent,value,save,name,multi=false) {
    const input=add(parent,multi?"textarea":"input");
    input.value=value;
    input.dir="auto";
    input.setAttribute("aria-label",name);
    if(multi) input.rows=Math.min(16,Math.max(3,value.split("\n").length+1));
    input.oninput=()=>{
      save(input.value);
      link.hidden=true;
      link.removeAttribute("href");
      apply.disabled=false;
      status.textContent=tr("Apply")+" → "+tr("Download");
    };
  }
  function show() {
    const i=+pick.value, id=ids[i], parts=pages[i], ticket=++revision;
    const name=tr("Page")+" "+id;
    score.textContent=confidence[i]==null?"":tr("Recognition confidence")+" "+confidence[i]+"%";
    editor.replaceChildren();
    if(!parts.some(p=>p.table || p.size)) {
      edit(editor,parts.map(p=>p.line).join("\n"),v=>{
        pages[i]=v.split("\n").map(line=>({line}));
      },name,true);
    } else parts.forEach((part,j)=>{
      const title=name+" · "+(j+1);
      if(!part.table) edit(editor,part.line,v=>part.line=v,title);
      else {
        const table=add(editor,"table");
        part.table.forEach((row,r)=>{
          const line=add(table,"tr");
          row.forEach((value,k)=>edit(add(line,"td"),value,v=>row[k]=v,title+" · "+(r+1)+" × "+(k+1)));
        });
      }
    });
    view.textContent=tr("Processing");
    const active=()=>panel.isConnected && panel.open && revision===ticket;
    queue=queue.then(async()=>{
      if(!active())return;
      const pdf=await openPdf(file);
      try {
        if(!active())return;
        const {c}=await render(pdf,id,1350);
        c.setAttribute("aria-label",name);
        if(active())view.replaceChildren(c);
      }finally{await pdf.destroy()}
    }).catch(()=>{if(active())view.textContent=tr("This output could not be verified.")});
  }
  pick.onchange=show;
  panel.ontoggle=()=>{
    if(panel.open)show();
    else {revision++;view.replaceChildren();editor.replaceChildren()}
  };
  apply.onclick=async()=>{
    if(saving)return;
    saving=true;
    grid.inert=true;
    pick.disabled=apply.disabled=true;
    status.textContent=tr("Processing");
    try {
      if(!pages.some(parts=>parts.some(p=>p.table?.some(row=>row.some(v=>v.trim()))||p.line?.trim())))
        throw Error("empty");
      const blob=await packWord(pages);
      if(!panel.isConnected)return;
      replace(blob);
      link.hidden=false;
      status.textContent=tr("Ready")+" · "+blob.size.toLocaleString()+" B";
    }catch(e){
      status.textContent=tr(e.message==="empty"?"No readable text on this page.":"This output could not be verified.");
      apply.disabled=false;
    }finally{saving=grid.inert=pick.disabled=false}
  };
}
