import {lab,labDict} from "./lab-pages.js";
import { parse, serialize } from "parse5";
import { readFileSync, mkdirSync } from "node:fs";
import { languages,codes } from "./search-pages.js";
const read = (file) => readFileSync(file, "utf8");
const overrides = read("labels.txt")
  .trim()
  .split("\n")
  .map((row) => row.split("|"));
const preserve = new Set(
  "Kitlumo A B m cm mm km ft in mi yd PNG JPEG WebP PDF JSON Cloudflare A–Z".split(
    " ",
  ),
);
function localize(source, dict, prefix, lang, path, origin) {
  const doc = parse(source);
  function tr(x) {
    const k = x.trim().replace(/\s+/g, " ");
    if (
      /^ ·|^·|^(English|Español|Français|Português|Deutsch|JPG · PNG · WebP|DOCX)$/.test(
        k,
      ) ||
      !k ||
      preserve.has(k) || languages.some(l=>l.words[1]===k) || /^(VTU ·|DU ·)/.test(k)
    )
      return x;
    if (k.endsWith(" | Kitlumo"))
      return (
        (dict[k.slice(0, -10)] ||
          dict[k]?.split("|")[0].trim() ||
          k.split("|")[0].trim()) + " | Kitlumo"
      );
    if (k.startsWith("Save ") && dict[k.slice(5)])
      return dict.Save + " · " + tr(k.slice(5));
    if (!dict[k] && dict[k + " | Kitlumo"])
      return dict[k + " | Kitlumo"].split("|")[0].trim();
    if (!dict[k] && /[a-z]/i.test(k) && !k.includes("@"))
      throw Error("Missing " + k);
    return x.replace(x.trim(), () => dict[k] || k);
  }
  function walk(n) {
    if (n.nodeName === "#text") {
      n.value = tr(n.value);
      return;
    }
    const attr = (k) => n.attrs?.find((a) => a.name === k);
    if (n.tagName === "script") {
      if (attr("type")?.value === "application/ld+json") {
        const v = JSON.parse(n.childNodes[0].value);
        v.name = tr(v.name);
        v.description = tr(v.description);
        v.inLanguage = lang;
        if (origin) v.url = origin + prefix + path;
        n.childNodes[0].value = JSON.stringify(v).replaceAll("<", "\\u003c");
      }
      return;
    }
    if(n.tagName==="option"&&attr("value")?.value===codes[languages.findIndex(l=>l.lang===lang)]&&n.parentNode?.attrs?.some(a=>a.name==="name"&&a.value==="lang"))n.attrs.push({name:"selected",value:""})
    if (n.tagName === "option" && !attr("value"))
      n.attrs.push({ name: "value", value: n.childNodes[0].value });
    if (n.tagName === "a") {
      let href = attr("href");
      if (href?.value.startsWith("/en/"))
        href.value = prefix + href.value.slice(3);
      else if (href?.value.startsWith("/") && !href.value.includes(".txt"))
        href.value = prefix + href.value;
    }
    if (n.tagName === "html"){attr("lang").value=lang;if(lang==="ar")n.attrs.push({name:"dir",value:"rtl"})}
    if (attr("rel")?.value === "canonical")
      attr("href").value = origin + prefix + path;
    if (n.tagName === "meta") {
      const key = attr("name")?.value || attr("property")?.value;
      if (["description", "og:description", "og:title"].includes(key))
        attr("content").value = tr(attr("content").value);
      if (key === "og:url") attr("content").value = origin + prefix + path;
    }
    for (const a of n.attrs || [])
      if (["title", "aria-label", "placeholder"].includes(a.name))
        a.value = tr(a.value);
    n.childNodes?.forEach(walk);
  }
  walk(doc);
  return serialize(doc);
}
const root = (l) => (l.lang === "en" ? "" : "/" + l.lang);
export function expand({ pages, origin, write, icon }) {
  const original = pages.filter((p) => !/^\/[a-z]{2}\//.test(p));
  const raw = original.map((p) => [p, read("dist" + p + "index.html")]);
  for (const [j, l] of languages.entries()) {
    const prefix = root(l),
      lang = l.lang;
    const dict = j ? JSON.parse(read("translations/" + lang + ".json")) : {};
    const extra = j
      ? JSON.parse(read("translations/" + lang + "-studio.json"))
      : {};
    const additions=j?JSON.parse(read("translations/"+lang+"-extra.json")):{}
    Object.assign(dict, extra, additions);for(const [k,v] of Object.entries(labDict(lang)))dict[k]??=v;if(j)Object.assign(dict,JSON.parse(read("translations/"+lang+"-global.json")));if(j)for(const [k,v] of Object.entries(JSON.parse(read("translations/"+lang+"-nine.json"))))dict[k]??=v;
    const messages = j
      ? JSON.parse(read("translations/" + lang + "-ui.json"))
      : {};
    Object.assign(messages, extra,additions);
    for (const [k, ...values] of overrides) if (j && values[j-1]) dict[k] = values[j - 1];
    if (j) dict[(100+lab.length)+" tools"] =  (100+lab.length)+" " + dict.tools;
    for (const [i, t] of languages[0].tasks.entries())
      dict[t[0]] = l.tasks[i][0];
    for (const k of [
      "Saved tools",
      "Explore tools",
      "tool",
      "tools",
      "Copy result",
      "Choose PDF",
      "Choose PDFs",
      "Choose image",
      ...Object.keys(messages),
    ])
      if (dict[k]) messages[k] = dict[k];
    for (const [path, src] of raw) {
      const output = prefix + path;
      if (j) {
        mkdirSync("dist" + output, { recursive: true });
        pages.push(output);
      }
      const opts = languages
        .map(
          (v) =>
            '<a lang="' +
            v.lang +
            '" href="' +
            root(v) +
            path +
            '" hreflang="' +
            v.lang +
            '" ' +
            (v === l ? 'aria-current="page"' : "") +
            ">" +
            v.words[1] +
            "</a>",
        )
        .join("");
      const choose =
        '<details class="language"><summary aria-label="' +
        lang.toUpperCase() +
        " · " +
        (dict.Language || "Language") +
        '">' +
        icon("Globe", 17) +
        lang.toUpperCase() +
        "</summary><div>" +
        opts +
        "</div></details>";
      const alternate = origin
        ? languages
            .map(
              (v) =>
                '<link rel="alternate" hreflang="' +
                v.lang +
                '" href="' +
                origin +
                root(v) +
                path +
                '">',
            )
            .join("") +
          '<link rel="alternate" hreflang="x-default" href="' +
          origin +
          path +
          '">'
        : "";
      const need =
        path === "/"
          ? ["Saved tools", "Explore tools", "tool", "tools"]
          : src.includes("data-op=")
            ? [...read("interface.txt").trim().split("\n"),...read("upgrade.txt").split("\n").slice(0,29)]
            : src.includes("data-tool=")
              ? Object.keys(messages).filter(
                  (k) =>
                    (!(k in extra)&&!(k in additions)) ||
                    ["Download", "Copied", "Cancel"].includes(k),
                )
              : [];
      const data = Object.fromEntries(
        need.filter((k) => messages[k]).map((k) => [k, messages[k]]),
      );
      const html = (j ? localize(src, dict, prefix, lang, path, origin) : src)
        .replace(" | Kitlumo</title>",j>=10?" · "+l.words[1]+" | Kitlumo</title>":" | Kitlumo</title>")
        .replace("</head>", () => alternate + "</head>")
        .replace('<button id="theme"', () => choose + '<button id="theme"')
        .replace(
          "</body>",
          () =>
            (j && need.length
              ? '<script type="application/json" id="messages">' +
                JSON.stringify(data).replaceAll("<", "\\u003c") +
                "</script>"
              : "") + "</body>",
        );
      write(output.slice(1) + "index.html", html);
    }
  }
}
