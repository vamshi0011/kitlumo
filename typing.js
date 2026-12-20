const form = document.querySelector("#nineForm");
const status = document.querySelector("#nOut [role=status]");
const labels = JSON.parse(
  document.querySelector("#extras")?.textContent || "{}",
);
const t = (key) => labels[key] || key;
const lang = document.documentElement.lang;
const first = t(
  "The first light of morning fell across the little garden. A bicycle rolled past the gate and a bird landed on the wall. I opened my notebook and began to write about the quiet street.",
);
const texts =
  lang === "en"
    ? [
        first,
        "At the station, a young man folded his map and looked up at the clock. He still had time for a cup of tea. From the end of the platform he could see the blue hills beyond the town.",
        "Before the rain began, we carried the chairs inside and closed the windows. The room grew quiet. Then a single drop struck the metal roof and the whole house seemed to wake up.",
        "Each evening the bookseller sets a small table by the door. People leave a book they have read and take a new one home. Last week I found a letter tucked between two pages.",
        "Our team meets every Friday to share one thing we learned. This week we built a simple clock with paper hands and used it to plan a trip across three different time zones.",
      ]
    : [first];
const options = {
  en: ["Passage", "Next passage", "Time"],
  te: ["పాఠం", "తదుపరి పాఠం", "సమయం"],
  hi: ["अनुच्छेद", "अगला अनुच्छेद", "समय"],
  ar: ["نص", "النص التالي", "الوقت"],
  fr: ["Texte", "Texte suivant", "Temps"],
  de: ["Text", "Nächster Text", "Zeit"],
  pt: ["Texto", "Próximo texto", "Tempo"],
  es: ["Texto", "Siguiente texto", "Tiempo"],
  it: ["Testo", "Testo successivo", "Tempo"],
  id: ["Teks", "Teks berikutnya", "Waktu"],
  ta: ["உரை", "அடுத்த உரை", "நேரம்"],
  bn: ["অনুচ্ছেদ", "পরবর্তী অনুচ্ছেদ", "সময়"],
  zh: ["段落", "下一段", "时间"],
  ko: ["문단", "다음 문단", "시간"],
  ja: ["文章", "次の文章", "時間"],
  th: ["ข้อความ", "ข้อความถัดไป", "เวลา"],
  nl: ["Tekst", "Volgende tekst", "Tijd"],
  pl: ["Tekst", "Następny tekst", "Czas"],
  vi: ["Đoạn văn", "Đoạn tiếp", "Thời gian"],
  tr: ["Metin", "Sonraki metin", "Süre"],
};
const [passage, next, time] = options[lang] || options.en;
function add(parent, tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}
const paths = {
  speed: "M3 18a10 10 0 1 1 18 0M12 14l5-6M5 11l1 1M11 5v2M18 16h2M4 16h2",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 11v2",
  clock: "M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 14V9M9 2h6M12 2v4M18 8l2-2",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
  next: "M3 7h3c5 0 7 10 12 10h3m-3-3 3 3-3 3M3 17h3c2 0 3-1 4-3M14 10c1-2 2-3 4-3h3m-3-3 3 3-3 3",
  finish: "M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0",
};
function icon(parent, name) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    p = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  p.setAttribute("d", paths[name]);
  svg.append(p);
  parent.prepend(svg);
}
const top = add(form, "div", "ttTop"),
  modes = add(top, "div", "ttModes");
const durations = [0, 30, 60, 120];
const buttons = durations.map((d) => {
  const b = add(modes, "button", "", d ? d + "s" : passage);
  b.type = "button";
  if (d) b.setAttribute("aria-description", d + " " + t("Seconds"));
  b.onclick = () => {
    if (d !== duration) {
      duration = d;
      restart(true);
    }
  };
  return b;
});
let shuffle;
if (texts.length > 1) {
  shuffle = add(top, "button", "ttShuffle", next);
  icon(shuffle, "next");
  shuffle.setAttribute("aria-label", next);
  shuffle.title = next;
  shuffle.type = "button";
  shuffle.onclick = () => {
    index = (index + 1) % texts.length;
    restart(true);
  };
}
const stats = add(form, "div", "ttStats");
const [speed, accuracy, clock] = [
  [t("Words per minute"), "speed"],
  [t("Accuracy"), "target"],
  [time, "clock"],
].map(([label, name]) => {
  const cell = add(stats, "div", "ttStat"),
    caption = add(cell, "span", "", label);
  icon(caption, name);
  return add(cell, "strong", "");
});
const stage = add(form, "div", "ttStage");
const viewport = add(stage, "div", "ttViewport"),
  track = add(viewport, "div", "ttTrack");
track.setAttribute("aria-hidden", "true");
const source = add(stage, "div", "ttSr");
source.id = "ttSource";
const box = add(stage, "textarea", "ttInput");
Object.assign(box, {
  rows: 1,
  name: "passage",
  placeholder: t("Type the passage here"),
  spellcheck: false,
  autocomplete: "off",
  autocapitalize: "off",
  wrap: "off",
});
box.setAttribute("autocorrect", "off");
box.setAttribute("aria-describedby", source.id);
box.setAttribute("aria-label", box.placeholder);
const line = add(form, "div", "ttProgress");
const progress = add(line, "progress", "");
progress.max = 100;
progress.setAttribute("aria-label", passage);
const count = add(line, "span", "");
const actions = add(form, "div", "ttActions");
const retry = add(actions, "button", "nBtn", t("Start over"));
retry.type = "reset";
icon(retry, "reset");
const finish = add(actions, "button", "nBtn", t("Finish"));
finish.type = "submit";
icon(finish, "finish");
const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(lang, { granularity: "grapheme" })
    : null;
const split = (s) =>
  segmenter
    ? Array.from(segmenter.segment(s), (x) => x.segment)
    : Array.from(s);
let index = 0,
  duration = 0,
  target,
  reference,
  groups,
  active,
  start,
  timer,
  done,
  typed,
  right,
  composing = false;
function append() {
  const text = (target ? " " : "") + texts[(index + groups) % texts.length];
  target += text;
  groups++;
  const words = text.match(/\s+|[^\s]+/gu);
  for (const word of words) {
    const parent = add(track, "span", "ttWord");
    for (const char of split(word)) {
      const node = add(parent, "span", "", char);
      reference.push({ char, node });
    }
  }
  source.textContent = target;
}
function follow() {
  if (!active || done) return;
  const height = parseFloat(getComputedStyle(track).lineHeight);
  const offset = active.offsetTop - reference[0].node.offsetTop;
  const y = Math.min(
    Math.max(0, track.scrollHeight - viewport.clientHeight),
    Math.max(0, offset - height),
  );
  track.style.transform = "translateY(-" + y + "px)";
}
new ResizeObserver(follow).observe(viewport);
document.fonts.ready.then(follow);
function highlight() {
  const chars = split(box.value.normalize("NFC"));
  const before = typed.length;
  while (duration && chars.length + 90 >= reference.length) append();
  right = 0;
  for (let i = 0; i < Math.max(chars.length, before); i++) {
    const entry = reference[i];
    if (!entry) continue;
    const correct = chars[i] === entry.char.normalize("NFC");
    if (correct) right++;
    if (chars[i] !== typed[i])
      entry.node.className = i >= chars.length ? "" : correct ? "hit" : "miss";
  }
  typed = chars;
  moveCaret();
}
function moveCaret() {
  if (done || composing) return;
  active?.parentElement.classList.remove("current");
  active?.classList.remove("caret");
  const position =
    box.selectionStart === box.value.length
      ? typed.length
      : split(box.value.slice(0, box.selectionStart)).length;
  active = reference[position]?.node;
  if (active && !done) {
    active.classList.add("caret");
    active.parentElement.classList.add("current");
  }
  follow();
}
function display(sec) {
  const remaining = duration
    ? Math.ceil(Math.max(0, duration - sec))
    : Math.floor(sec);
  clock.textContent =
    String(Math.floor(remaining / 60)).padStart(2, "0") +
    ":" +
    String(remaining % 60).padStart(2, "0");
  speed.textContent =
    sec >= 1
      ? ((right * 12) / sec).toFixed(done ? 1 : 0)
      : start === null
        ? "0"
        : "—";
  accuracy.textContent = typed.length
    ? ((right * 100) / typed.length).toFixed(done ? 1 : 0) + "%"
    : "—";
  progress.value = duration
    ? (sec * 100) / duration
    : (typed.length * 100) / reference.length;
  count.textContent = duration
    ? Math.floor(progress.value) + "%"
    : typed.length + " / " + reference.length;
}
function elapsed() {
  return start === null ? 0 : (performance.now() - start) / 1000;
}
function complete() {
  if (done || start === null) return;
  done = true;
  clearInterval(timer);
  const sec = Math.max(0.01, Math.min(elapsed(), duration || Infinity));
  display(sec);
  box.readOnly = true;
  stage.classList.add("review");
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-label", passage);
  track.style.transform = "none";
  const last = reference[typed.length - 1]?.node;
  const spot = track.querySelector(".miss") || last;
  viewport.scrollTop = spot
    ? Math.max(0, spot.offsetTop - viewport.clientHeight / 2)
    : 0;
  count.textContent =
    t("Correct characters") + " · " + right + " / " + typed.length;
  finish.disabled = true;
  active?.parentElement.classList.remove("current");
  active?.classList.remove("caret");
  buttons.forEach((b) => (b.disabled = false));
  if (shuffle) shuffle.disabled = false;
  status.textContent = [
    t("Words per minute") + " · " + speed.textContent,
    t("Accuracy") + " · " + accuracy.textContent,
    t("Correct characters") + " · " + right + " / " + typed.length,
    t("Seconds") + " · " + sec.toFixed(sec < 1 ? 2 : 1),
  ].join("\n");
  viewport.focus({ preventScroll: true });
}
function tick() {
  const sec = elapsed();
  if (duration && sec >= duration) return complete();
  display(sec);
}
function restart(focus) {
  clearInterval(timer);
  start = null;
  done = false;
  composing = false;
  typed = [];
  right = 0;
  groups = 0;
  target = "";
  reference = [];
  active = null;
  box.value = "";
  box.readOnly = false;
  viewport.removeAttribute("tabindex");
  viewport.removeAttribute("role");
  viewport.removeAttribute("aria-label");
  viewport.scrollTop = 0;
  stage.classList.remove("review");
  box.scrollLeft = 0;
  track.replaceChildren();
  append();
  if (duration || texts.length > 1) append();

  buttons.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute("aria-pressed", String(duration === durations[i]));
  });
  if (shuffle) shuffle.disabled = false;
  finish.disabled = false;
  status.textContent = "";
  highlight();
  display(0);
  if (focus) box.focus();
}
function update() {
  if (done || composing) return;
  if (duration && elapsed() >= duration) {
    box.value = typed.join("");
    complete();
    return;
  }
  if (!duration && split(box.value.normalize("NFC")).length > reference.length)
    box.value = split(box.value.normalize("NFC"))
      .slice(0, reference.length)
      .join("");
  if (start === null && box.value) {
    start = performance.now();
    timer = setInterval(tick, 150);
    buttons.forEach((b) => (b.disabled = true));
    if (shuffle) shuffle.disabled = true;
  }
  highlight();
  if (!duration && typed.length >= reference.length) complete();
  else tick();
}
box.addEventListener("selectionchange", moveCaret);
box.addEventListener("keyup", moveCaret);
box.addEventListener("click", moveCaret);
box.onpaste = box.ondrop = (e) => e.preventDefault();
box.onbeforeinput = (e) => {
  if (
    [
      "insertFromPaste",
      "insertFromDrop",
      "insertLineBreak",
      "insertParagraph",
    ].includes(e.inputType)
  )
    e.preventDefault();
};
box.oncompositionstart = () => (composing = true);
box.oncompositionend = () => {
  composing = false;
  update();
};
box.oninput = (e) => {
  if (!e.isComposing) update();
};
stage.onclick = () => {
  if (!done) box.focus();
};
form.onreset = (e) => {
  e.preventDefault();
  restart(true);
};
form.onsubmit = (e) => {
  e.preventDefault();
  if (start === null) {
    box.focus();
    return;
  }
  complete();
};
document.addEventListener("visibilitychange", () => {
  if (!done && start !== null) tick();
});
restart(false);
