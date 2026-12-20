import { readFileSync } from "node:fs";
export const additions = readFileSync("nine.txt", "utf8")
  .trim()
  .split("\n")
  .map((line) => {
    const [id, group, icon, title, desc, help, links] = line.split("|");
    return { id, group, icon, title, desc, help, links };
  });
export const world = readFileSync("global.txt", "utf8")
  .trim()
  .split("\n")
  .map((line) => {
    const [id, group, icon, title, desc, help, links] = line.split("|");
    return { id, group, icon, title, desc, help, links };
  });
additions.push(...world);
const sourcesByCountry = {
  us: "https://travel.state.gov/en/passports/apply/help/photos.html",
  uk: "https://www.gov.uk/photos-for-passports/photo-requirements",
  canada:
    "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html",
  australia: "https://www.passports.gov.au/PhotoGuidelines",
};
export function renderNine({ page, back, badge, save, all }) {
  for (const tool of additions) {
    const { id, title, desc, help, links } = tool;
    const sources = id.endsWith("-passport-photo")
      ? '<p><a href="' +
        sourcesByCountry[id.split("-")[0]] +
        '">Official instructions</a></p>'
      : id === "cgpa-percentage"
        ? '<p><a href="https://vtu.ac.in/en/cgpa-standard-formula/">VTU · 2015 / 2017 / 2018</a> · <a href="https://www.exam.du.ac.in/old/pdf/11012018/11012018_CGPA.pdf">DU · UG CBCS · 2017</a></p>'
        : "";
    page(
      id,
      title,
      desc,
      back +
        `<section class="nine"><div class="nTitle">${badge(tool)}<h1>${title}</h1>${save(tool)}</div><p>${desc}</p><div class="nGrid"><div class="nWork"><form id="nineForm"></form><div id="nOut"><progress aria-label="Processing" max="100" hidden></progress><p role="status" dir="auto"></p><div class="nPreview"></div><a class="nBtn" id="download" hidden>Download</a></div></div><aside><p>${help}</p>${sources}<h2>Related tools</h2>${links
          .split(",")
          .map(
            (slug) =>
              `<a class="nLink" href="/${slug}/">${all.find((t) => t.id === slug).title}</a>`,
          )
          .join(
            "",
          )}</aside></div></section><script type="module" src="/${id==="typing-test"?"typing":"nine"}.js"></script>`,
    );
  }
}
