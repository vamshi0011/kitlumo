// Render a bounded subset of WordprocessingML. Never resolve external relationships.
export async function renderDocx(pdf, xml, progress) {
  const {StandardFonts, rgb} = await import("pdf-lib");
  const all = (node,key) => Array.from(node?.getElementsByTagNameNS("*",key) || []);
  const first = (node,key) => node?.getElementsByTagNameNS("*",key)[0];
  const attr = (node,key="val") => node?.getAttributeNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main",key) || node?.getAttribute("w:"+key);
  const on = node => !!node && !["off","0","false"].includes(attr(node));
  const body=first(xml,"body");
  if(!body || !body.textContent.trim()) throw Error("No readable text was found.");
  const normal=await pdf.embedFont(StandardFonts.Helvetica);
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const size=first(body,"pgSz");
  const dim=(key,def)=>{const n=+attr(size,key)/20;return n>=280&&n<=1200?n:def};
  const width=dim("w",595), height=dim("h",842), margin=42, usable=width-2*margin;
  let page, y, visible=false, raster=0;
  function next(){
    if(pdf.getPageCount()>=20)throw Error("Page limit exceeded.");
    page=pdf.addPage([width,height]);
    y=height-margin;
  }
  next();
  const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
  function layout(p,space){
    const style=attr(first(p,"pStyle")) || "";
    const heading=/^(Heading|Title)/i.test(style);
    const font=heading||on(first(p,"b"))?bold:normal;
    const pt=Math.max(7,Math.min(36,+attr(first(p,"sz"))/2 || (heading?18:11)));
    const align=attr(first(p,"jc"));
    const lines=[];
    let buffer="";
    function flush(){
      const value=buffer.replace(/\s+$/u,"");
      buffer="";
      const plain=/^[\x20-\x7e\u00a0-\u00ff]*$/.test(value);
      const css=(font===bold?"bold ":"")+pt+"px sans-serif";
      ctx.font=css;
      const measure=t=>plain?font.widthOfTextAtSize(t,pt):ctx.measureText(t).width;
      let text="", w=0;
      const push=()=>{lines.push({text,w,align,font,pt,css,plain,h:pt*1.42});text="";w=0};
      for(const token of value.split(/(\s+)/u)){
        const length=measure(token);
        if(w && w+length>space)push();
        if(!w && !token.trim())continue;
        if(length<=space){text+=token;w+=length}
        else for(const ch of token){
          const n=measure(ch);
          if(w && w+n>space)push();
          text+=ch;w+=n;
        }
      }
      push();
    }
    if(on(first(p,"pageBreakBefore")))lines.push({break:true});
    for(const e of p.getElementsByTagNameNS("*","*")){
      if(e.localName==="t")buffer+=e.textContent.replace(/[\r\n\t]/g," ");
      if(e.localName==="tab")buffer+="    ";
      if(["br","cr"].includes(e.localName)){
        flush();
        if(attr(e,"type")==="page")lines.push({break:true});
      }
    }
    if(buffer || !lines.length)flush();
    return lines;
  }
  async function paint(line,left,top,space){
    if(!line.text)return;
    visible=true;
    const offset=Math.max(0,space-line.w);
    const x=left+(line.align==="center"?offset/2:["right","end"].includes(line.align)?offset:0);
    if(line.plain)page.drawText(line.text,{font:line.font,size:line.pt,x,y:top-line.pt});
    else {
      canvas.width=Math.ceil((line.w+4)*2);canvas.height=Math.ceil(line.h*2);
      ctx.scale(2,2);ctx.font=line.css;ctx.fillText(line.text,1,line.pt);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      raster+=blob.size;
      if(raster>12000000)throw Error("The result is too large for this device.");
      const img=await pdf.embedPng(await blob.arrayBuffer());
      page.drawImage(img,{x,y:top-line.h,width:canvas.width/2,height:canvas.height/2});
    }
  }
  async function paragraph(p){
    for(const line of layout(p,usable)){
      if(line.break){if(y<height-margin)next();continue}
      if(y-line.h<margin)next();
      await paint(line,margin,y,usable);
      y-=line.h;
    }
    y-=5;
  }
  async function table(node){
    const rows=all(node,"tr").map(r=>Array.from(r.children).filter(e=>e.localName==="tc"));
    const cols=rows.reduce((n,row)=>Math.max(n,row.length),0);
    if(!cols || cols>10 || rows.some(row=>row.length!==cols) || first(node,"gridSpan") || first(node,"vMerge") || first(node,"tbl")){
      for(const p of all(node,"p"))await paragraph(p);
      return;
    }
    const weights=all(node,"gridCol").map(n=>Number(attr(n,"w")));
    const total=weights.reduce((a,b)=>a+b,0);
    const widths=weights.length===cols&&weights.every(n=>n*usable/total>=42)
      ?weights.map(n=>n*usable/total):rows[0].map(()=>usable/cols);
    for(const row of rows){
      const cells=row.map((cell,k)=>all(cell,"p").flatMap(p=>layout(p,widths[k]-10)).filter(l=>!l.break));
      const h=10+Math.max(...cells.map(lines=>lines.reduce((sum,l)=>sum+l.h,0)));
      if(h>height-2*margin)throw Error("The result is too large for this device.");
      if(y-h<margin)next();
      let x=margin;
      for(const [k,lines] of cells.entries()){
        page.drawRectangle({x,y:y-h,width:widths[k],height:h,borderColor:rgb(.57,.6,.64),borderWidth:.5});
        let top=y-5;
        for(const l of lines){await paint(l,x+5,top,widths[k]-10);top-=l.h}
        x+=widths[k];
      }
      y-=h;
    }
    y-=6;
  }
  const nodes=Array.from(body.children);
  for(const [i,n] of nodes.entries()){
    if(n.localName==="tbl")await table(n);
    else if(n.localName==="p")await paragraph(n);
    else if(n.localName!=="sectPr")for(const p of all(n,"p"))await paragraph(p);
    if(i%50===0){progress(90*i/nodes.length);await new Promise(r=>setTimeout(r,0))}
  }
  if(!visible)throw Error("No readable text was found.");
}
