import { el, row, button, tr } from "./lab-core.js";

export function workspace({form,pick,fields,buttons,id,reset,error}) {
  buttons.classList.add("dock23");
  if (pick.parentNode.hidden) return;
  const drop = pick.parentNode;
  drop.classList.add("drop23");
  const summary = el(drop, "span");
  summary.setAttribute("aria-live","polite");
  pick.addEventListener("change", () => {
    const list = Array.from(pick.files);
    summary.textContent = list.length ? list.length + " · " +
      (list.reduce((n,f) => n+f.size,0)/1000).toLocaleString() + " KB" : "";
  });
  form.ondragover = e => {
    if (!Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    if (!pick.disabled) drop.classList.add("hover23");
  };
  form.ondragleave = e => {
    if (!form.contains(e.relatedTarget)) drop.classList.remove("hover23");
  };
  form.ondrop = e => {
    e.preventDefault();
    drop.classList.remove("hover23");
    const files = e.dataTransfer.files;
    if (pick.disabled || !files.length) return;
    if (!pick.multiple && files.length > 1) {
      reset();
      error(Error(tr("Choose files")+" · 1"));
      return;
    }
    pick.files = files;
    pick.dispatchEvent(new Event("change",{bubbles:true}));
  };
  // Explicit allowlist. Never persist file names, free text, document state,
  // passwords, form values, or consent to image conversion.
  if (!["compress-pdf","upload-ready","office-export","searchable-pdf"].includes(id)) return;
  const controls = [...fields.querySelectorAll("select,input[type=number]")];
  const key = "kitlumo-preset-" + id;
  const panel = el(fields,"details","","prefs23");
  el(panel,"summary",tr("Save settings")+" / "+tr("Load settings"));
  const actions = row(panel);
  const msg = el(panel,"span");
  msg.setAttribute("role","status");
  for (const [i,name] of ["Save settings","Load settings","Forget settings"].entries()) {
    button(actions,name,()=>{
      try {
        if (i === 0) {
          const values=controls.map(c=>c.value);
          if (!valid(values)) throw Error();
          localStorage.setItem(key,JSON.stringify(values));
          msg.textContent=tr("Saved");
        } else if (i === 1) {
          const values=JSON.parse(localStorage.getItem(key));
          if(!valid(values))throw Error();
          reset();
          controls.forEach((c,j)=>{
            c.value=values[j];
            c.dispatchEvent(new Event("change",{bubbles:true}));
          });
          msg.textContent=tr("Ready");
        } else {
          localStorage.removeItem(key);
          msg.textContent=tr("Reset");
        }
      } catch {msg.textContent=tr("Save settings")+" · "+tr("Retry");}
    });
  }
  function valid(values) {
    return Array.isArray(values) && values.length===controls.length &&
      controls.every((c,i)=>{
        const value=values[i];
        if (typeof value !== "string")return false;
        if (c.tagName==="SELECT")return [...c.options].some(o=>o.value===value);
        return /^\d{1,6}$/.test(value) && +value>=+c.min && +value<=+c.max;
      });
  }
}
