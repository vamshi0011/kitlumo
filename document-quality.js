// Sampling detects pages worth inspecting, never a reason to discard one.
export function samplePage(canvas) {
  const {width, height} = canvas;
  const pixels = canvas.getContext("2d").getImageData(0,0,width,height).data;
  let ink=0, low=255, high=0, hash=17;
  for(let i=0;i<pixels.length;i+=4) {
    const gray=(pixels[i]*77+pixels[i+1]*150+pixels[i+2]*29) >>> 8;
    if(gray<246) ink++;
    low=Math.min(low,gray);
    high=Math.max(high,gray);
    hash=(Math.imul(hash,31)+gray)|0;
  }
  return {key:[width,height,hash].join("-"),blank:ink<3,flat:high-low<38};
}
export function autoLight(data) {
  const histogram=new Uint32Array(256);
  let n=0;
  for(let i=0;i<data.length;i+=64) {
    histogram[(data[i]*77+data[i+1]*150+data[i+2]*29)>>>8]++;
    n++;
  }
  let paper=255, count=0;
  while(paper>0 && (count+=histogram[paper])<n*.15)paper--;
  return Math.min(.85, Math.max(0,(246-paper)/70));
}
