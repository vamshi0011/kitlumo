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
const [wordsLabel, focusLabel, errorsLabel] = {
  en: ["Words", "Focus mode", "Mistakes"],
  te: ["పదాలు", "ఏకాగ్రత మోడ్", "తప్పులు"],
  hi: ["शब्द", "फ़ोकस मोड", "गलतियाँ"],
  fr: ["Mots", "Concentration", "Erreurs"],
  es: ["Palabras", "Concentración", "Errores"],
  de: ["Wörter", "Fokusmodus", "Fehler"],
  it: ["Parole", "Concentrazione", "Errori"],
  pt: ["Palavras", "Concentração", "Erros"],
  ar: ["كلمات", "وضع التركيز", "الأخطاء"],
  bn: ["শব্দ", "মনোযোগ মোড", "ভুল"],
  ta: ["சொற்கள்", "கவன முறை", "பிழைகள்"],
  id: ["Kata", "Mode fokus", "Kesalahan"],
  ko: ["단어", "집중 모드", "오류"],
  zh: ["词语", "专注模式", "错误"],
  ja: ["単語", "集中モード", "ミス"],
  pl: ["Słowa", "Tryb skupienia", "Błędy"],
  nl: ["Woorden", "Focusmodus", "Fouten"],
  vi: ["Từ", "Tập trung", "Lỗi"],
  tr: ["Kelime", "Odak modu", "Hatalar"],
  th: ["คำ", "โหมดโฟกัส", "ข้อผิดพลาด"],
}[lang] || ["Words", "Focus mode", "Mistakes"];
const paths = {
  focus: "M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5",
  board:
    "M3 5h18v14H3z M6 9h1m3 0h1m3 0h1m3 0h.1M6 12h1m3 0h1m3 0h1m3 0h.1M8 15h8",
  error: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 9l6 6m0-6-6 6",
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
const durations = [0, 30, 60, 120, 300];
let wordCount = 0,
  randomWords = "",
  history = [],
  previousSecond = 0;
const words =
  typeof Intl.Segmenter === "function"
    ? Array.from(
        new Intl.Segmenter(lang, { granularity: "word" }).segment(
          texts.join(" "),
        ),
      )
        .filter((x) => x.isWordLike)
        .map((x) => x.segment.toLowerCase())
    : texts.join(" ").split(/\s+/);
const bank = [...new Set(words)];
function makeWords() {
  const set = [];
  for (let i = 0; i < wordCount; i++) {
    let n = Math.floor(Math.random() * bank.length);
    if (bank[n] === set.at(-1)) n = (n + 1) % bank.length;
    set.push(bank[n]);
  }
  return set.join(" ");
}
const buttons = durations.map((d) => {
  const b = add(modes, "button", "", d ? d + "s" : passage);
  b.type = "button";
  if (d) b.setAttribute("aria-description", d + " " + t("Seconds"));
  b.onclick = () => {
    if (wordCount || duration !== d || done) {
      wordCount = 0;
      duration = d;
      restart(true);
    } else box.focus();
  };
  return b;
});
const wordSelect = add(modes, "select", "ttWords");
wordSelect.setAttribute("aria-label", wordsLabel);
wordSelect.add(new Option(wordsLabel, "0"));
wordSelect.options[0].disabled = true;
for (const n of [10, 25, 50, 100])
  wordSelect.add(new Option(n + " · " + wordsLabel, String(n)));
wordSelect.value = "0";
wordSelect.onchange = () => {
  wordCount = Number(wordSelect.value);
  duration = 0;
  randomWords = makeWords();
  restart(true);
};
const tools = add(top, "div", "ttTools");
const shuffle = add(tools, "button", "ttShuffle");
icon(shuffle, "next");
shuffle.type = "button";
shuffle.onclick = () => {
  if (wordCount) randomWords = makeWords();
  else index = (index + 1) % texts.length;
  restart(true);
};
const focus = add(tools, "button", "ttFocus");
icon(focus, "focus");
focus.type = "button";
focus.title = focusLabel;
focus.setAttribute("aria-label", focusLabel);
focus.setAttribute("aria-pressed", "false");
function toggleFocus() {
  const on = document.body.classList.toggle("ttFocused");
  focus.setAttribute("aria-pressed", String(on));
  if (!done) box.focus({ preventScroll: true });
  form.scrollIntoView({ block: "center" });
}
focus.onclick = toggleFocus;
document.addEventListener("keydown", (e) => {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape" && document.body.classList.contains("ttFocused"))
    toggleFocus();
});
const stats = add(form, "div", "ttStats");
const [speed, accuracy, clock, errors] = [
  [t("Words per minute"), "speed"],
  [t("Accuracy"), "target"],
  [time, "clock"],
  [errorsLabel, "error"],
].map(([label, name]) => {
  const cell = add(stats, "div", "ttStat"),
    caption = add(cell, "span", "", label);
  icon(caption, name);
  return add(cell, "strong", "");
});
const stage = add(form, "div", "ttStage");
const hint = add(stage, "div", "ttHint", t("Type the passage here"));
icon(hint, "board");
const composition = add(stage, "div", "ttComposition");
composition.hidden = true;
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
const chart = add(form, "div", "ttChart");
function graph() {
  chart.replaceChildren();
  chart.hidden = history.length < 2;
  if (chart.hidden) return;
  const caption = add(chart, "div", "ttLegend");
  add(caption, "span", "", t("Words per minute"));
  add(caption, "b", "", Math.min(...history) + " – " + Math.max(...history));
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 700 92");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const peak = Math.max(1, ...history);
  const points = history
    .map(
      (w, i) =>
        ((i * 700) / (history.length - 1)).toFixed(1) +
        "," +
        (86 - (79 * w) / peak).toFixed(2),
    )
    .join(" ");
  for (const tag of ["polygon", "polyline"]) {
    const shape = document.createElementNS(ns, tag);
    shape.setAttribute(
      "points",
      tag === "polygon" ? "0,92 " + points + " 700,92" : points,
    );
    shape.setAttribute("vector-effect", "non-scaling-stroke");
    svg.append(shape);
  }
  chart.append(svg);
  const axis = add(chart, "div", "ttLegend");
  add(axis, "span", "", "0s");
  add(axis, "span", "", history.length + "s");
}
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
  const text = wordCount
    ? randomWords
    : (target ? " " : "") + texts[(index + groups) % texts.length];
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
    if (chars[i] !== typed[i]) {
      entry.node.className = i >= chars.length ? "" : correct ? "hit" : "miss";
      if (i < chars.length && !correct) {
        const key = chars[i] === " " ? "␣" : chars[i];
        entry.node.dataset.typed = key;
        entry.node.title = key + " → " + entry.char;
      } else {
        delete entry.node.dataset.typed;
        entry.node.removeAttribute("title");
      }
    }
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
  errors.textContent = String(typed.length - right);
  if (previousSecond < 3600 && Math.floor(sec) > previousSecond) {
    const second = Math.min(3600, Math.floor(sec));
    for (let n = previousSecond + 1; n <= second; n++)
      history.push(Math.round((right * 12) / n));
    previousSecond = second;
  }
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
  if (duration)
    clock.textContent =
      String(Math.floor(sec / 60)).padStart(2, "0") +
      ":" +
      String(Math.floor(sec % 60)).padStart(2, "0");
  graph();
  hint.hidden = true;
  composition.hidden = true;
  wordSelect.disabled = false;
  box.readOnly = true;
  stage.classList.add("review");
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-label", passage);
  track.style.transform = "none";
  track.removeAttribute("aria-hidden");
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
  history = [];
  previousSecond = 0;
  chart.hidden = true;
  wordSelect.value = String(wordCount);
  wordSelect.disabled = false;
  track.setAttribute("aria-hidden", "true");
  shuffle.hidden = !wordCount && texts.length < 2;
  shuffle.title = wordCount ? wordsLabel : next;
  shuffle.setAttribute("aria-label", shuffle.title);
  composition.hidden = true;
  hint.hidden = false;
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
  if (!wordCount && (duration || texts.length > 1)) append();

  buttons.forEach((b, i) => {
    b.disabled = false;
    b.setAttribute(
      "aria-pressed",
      String(!wordCount && duration === durations[i]),
    );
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
    wordSelect.disabled = true;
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
box.addEventListener("click", () => {
  // The captured text is a single line. Keep taps on the visible prompt from relocating the insertion point.
  box.setSelectionRange(box.value.length, box.value.length);
  moveCaret();
});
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
box.oncompositionstart = () => {
  composing = true;
};
box.oncompositionupdate = (e) => {
  composition.textContent = e.data;
  composition.hidden = !e.data;
};
box.onfocus = () => {
  stage.classList.add("isTyping");
};
box.onblur = () => {
  stage.classList.remove("isTyping");
};

box.oncompositionend = () => {
  composition.hidden = true;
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
