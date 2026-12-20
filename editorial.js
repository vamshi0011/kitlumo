import { readFileSync } from "node:fs";
import { catalog } from "./catalog.js";
const load = (file) => readFileSync(file, "utf8").trim().split("\n");
const checks = Object.fromEntries(
  load("checks.txt").map((line) => {
    const [id, ...parts] = line.split("|");
    return [id, parts];
  }),
);
export const lessons = Object.fromEntries(
  load("lessons.txt")
    .join("\n")
    .slice(1)
    .split("\n@")
    .map((block) => {
      const [first, intro, how, example, method, ...rest] = block.split("\n");
      const [id, title] = first.split("|");
      const [test, exercise] = checks[id];
      const faq = rest.map((line) => line.split("|"));
      return [id, { title, intro, how, example, method, test, exercise, faq }];
    }),
);
export const guides = [
  [
    "submission-packet",
    "Prepare a PDF packet for an application",
    "Build a page map, assemble your files and catch the three most common mistakes before submitting a single document.",
    ["extract-pdf", "merge-pdf", "compress-image"],
    [
      [
        "Start with the upload instructions",
        "Write down the order, accepted file type, size limit and any requirement to keep a document signed. If an organization asks for separate attachments, keep them separate. If it wants a single PDF, give each section a short name in your notes. A page map can be as simple as cover on page one, form on pages two and three, and certificate on page four.",
      ],
      [
        "Check the source documents",
        "Open each original and compare it with the page map. A transcript may include a page of grading notes that explains the scores. An attachment can also contain a blank back page or another person’s details. Use Extract PDF Pages to select the physical pages you need. Removing a page does not redact information on the remaining pages. Keep signed originals intact and ask the recipient how to submit them if verification matters.",
      ],
      [
        "Assemble and verify the joins",
        "Choose the prepared PDFs together in Merge PDF, then use the arrows to match your map. Download the result and open it in a separate viewer. Check the first and last page of each section. A missing form value can be hard to spot in thumbnail view, so zoom in on names and checkmarks. Rotate the device or change zoom to make sure a wide page has not lost an edge.",
      ],
      [
        "If the result exceeds the upload limit",
        "Check which source has the largest byte count. When you created the document from photographs, reduce those original photos before exporting a fresh PDF. The image compressor accepts pictures, not finished PDFs. Keep small print legible and compare page counts again after rebuilding. Finally, open the exact file you plan to submit from the folder where you saved it. A filename containing the purpose and date helps you distinguish it from previous attempts.",
      ],
    ],
  ],
  [
    "photo-limits",
    "Meet both pixel and file size limits",
    "Work through a photo upload that specifies dimensions, format and a maximum number of bytes.",
    ["resize-image", "compress-image", "percentage-calculator"],
    [
      [
        "Read the three limits separately",
        "Imagine a site accepts a JPEG up to 800 pixels wide and 1,000 pixels high, with a file size below 200 KB. A photo can pass two of those checks and still fail the third. Look for the words exactly, at least and at most. Exact dimensions may require cropping before you resize.",
      ],
      [
        "Find the dimension that controls the result",
        "For an original measuring 2,400 by 3,600, setting the width to 800 yields a height of 1,200. That fails the height check. Divide 1,000 by 3,600 and multiply by 2,400 to get a width just under 667. Use 666 to allow for rounding. The result is 666 by 999, within both maximums. If the site requires exactly 800 by 1,000, crop to a four-to-five ratio elsewhere first.",
      ],
      [
        "Make a clean intermediate copy",
        "In Resize Image, create a PNG at the chosen width and download it. This avoids introducing a second round of JPEG loss before the final compression. If the source already has blurry lettering, check the original before trying a smaller file. Compression cannot restore missing edges.",
      ],
      [
        "Measure the actual upload",
        "Open that resized PNG in Compress Image and start at quality 75. Check the output size and inspect the preview at the size where a reviewer would read it. For a strict limit of 200,000 bytes, 199.68 KB is 199,680 bytes and leaves very little room. Use file properties to check the exact count. If it is too large, change quality with the same intermediate file selected. Keep the sharpest result that passes all three checks.",
      ],
    ],
  ],
  [
    "compare-offers",
    "Compare two promotions on the same basis",
    "Calculate successive reductions and split a shared order without mistaking a bigger percentage for a lower total.",
    ["discount-calculator", "percentage-calculator", "tip-calculator"],
    [
      [
        "Write down what each offer covers",
        "Suppose two sellers list the same basket at 120. The first offers 25 percent off, then an extra 10 percent off the reduced amount, plus delivery of 8. The second offers a single 30 percent discount and free delivery. Assume these are the only charges and every item qualifies.",
      ],
      [
        "Calculate each step separately",
        "Enter 120 and 25 in Discount Calculator. The first reduction leaves 90. Apply the second rate of 10 to that 90 to get 81. Delivery makes the amount due 89. At the other store the single discount leaves 84. The second offer is cheaper by 5 even though its advertised percentages look smaller when added up.",
      ],
      [
        "Use the original total as the base",
        "The first store reduced the basket by 39 before delivery. To express that as a percentage, choose A as a percentage of B and enter 39 and 120. The answer is 32.5 percent. If you want to compare the delivered totals instead, use 84 and 89. Identify the reference offer before describing a price difference as a percentage.",
      ],
      [
        "Split the winning total",
        "If five friends share the basket equally, enter 84 into Tip Calculator, set the rate to zero and enter five people. Each share is 16.80. Check by multiplying that amount by five. If the group ordered items of different values, agree which charges are shared before doing the division. A coupon restricted to one product should be applied to the eligible subtotal before you split the rest.",
      ],
    ],
  ],
  [
    "text-in-links",
    "Keep punctuation intact in a QR link",
    "Check a query value, build a complete address and test what a phone will actually open.",
    ["url-converter", "qr-code", "base64"],
    [
      [
        "Decide which characters belong to the value",
        "Imagine a conference schedule with a search option for the session called C++ & Tea. The name contains two plus signs, spaces and an ampersand. Each may have special meaning inside a web address. Only the name should go into URL Encoder. The question mark and equals sign in the address belong to the surrounding query.",
      ],
      [
        "Check the encoded text in both directions",
        "Encoding the name gives C%2B%2B%20%26%20Tea. Decode just that value and compare the result with the session name. If you see %2B after decoding once, check whether the input was already encoded. When using a website builder, find out whether its link editor automatically converts pasted values.",
      ],
      [
        "Build the address before creating the image",
        "An illustrative address is https://example.com/schedule?q=C%2B%2B%20%26%20Tea. Replace the example host and path with a working page you control. Open it in a signed-out window and confirm that it actually shows the correct session. A successful page load alone does not prove that the search field received the whole name.",
      ],
      [
        "Scan the final design",
        "Paste the complete working address into QR Code Generator and download the PNG. Leave its surrounding white area visible. Test a print at the intended size, then ask someone using a different phone to scan it. Compare the destination with the text link you plan to print alongside the image. Keep the readable link available for anyone who cannot scan a code.",
      ],
    ],
  ],
];
const link = (id) =>
  `<a href="/${id}/">${catalog.find((t) => t.id === id).title}</a>`;
export const guideLinks = () =>
  guides
    .map(
      ([slug, title, desc]) =>
        `<a class="guideLink" href="/${slug}/"><strong>${title}</strong><p>${desc}</p></a>`,
    )
    .join("");
export const libraryPage = `<section class="reading"><h1>Practical guides</h1><p>Start with a task and follow a worked example across several tools.</p><div class="shelf">${guideLinks()}</div></section>`;
export function story([slug, title, desc, ids, parts]) {
  return `<section class="reading"><a href="/guides/">All guides</a><h1>${title}</h1><p>${desc}</p>${parts.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join("")}<h2>Tools in this guide</h2><div class="paths">${ids.map(link).join("")}</div></section>`;
}
const recommended = {
  PDF: 0,
  Images: 1,
  Calculators: 2,
  Text: 3,
  Developer: 3,
};
export function lesson(t) {
  const { title, intro, how, example, method, test, exercise, faq } =
    lessons[t.id];
  const [slug, name] = guides[recommended[t.group]];
  return `<section class="lesson" id="guide"><div class="contents"><b>On this page</b><a href="#guide">Instructions</a><a href="#example">Worked example</a><a href="#practice">Practical check</a><a href="#faq">FAQs</a><a href="#related">Related tools</a></div>
 <div class="reading"><h2>${title}</h2><p>${intro}</p><p>${how}</p><div class="example" id="example"><h3>Worked example</h3><p>${example}</p></div><p>${method}</p>
 <h3 id="practice">${test}</h3><p>${exercise}</p>
 <h2 id="faq">Frequently asked questions</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></section>
 <div class="paths">${t.id === "bmi-calculator" ? '<a href="https://www.cdc.gov/bmi/about/index.html">CDC guide to BMI ↗</a>' : ""}<a href="/${slug}/">${name} →</a><a href="/guides/">All guides</a></div>`;
}
const contact = process.env.CONTACT_EMAIL;
if (contact && !/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(contact))
  throw Error("Invalid CONTACT_EMAIL");
export const policies = [
  [
    "about",
    "About Kitlumo",
    "Meet the browser toolkit and learn how its examples, calculations and downloads are checked.",
    `<h2>Why Kitlumo exists</h2><p>Everyday jobs often start with a small problem. A photo is too big for a form, a PDF has the wrong pages or a receipt will not split evenly. Kitlumo brings free tools together so you can finish those tasks without creating an account or sending a document to a processing service.</p>
<h2>How to get started</h2><p>Search the directory or press / on the home page. A bookmark saves the tool on this browser. It never saves the file or calculation. The <a href="/guides/">practical guides</a> walk through tasks that use more than one tool.</p>
<h2>How we check results</h2><p>Our test suite runs examples in Chromium, reopens generated PDFs, checks exported image sizes and decodes a sample QR code. Calculator tests include rounding, zero rates and invalid inputs. The examples under each form help you check another case yourself. Results depend on the inputs and browser, so keep important originals.</p>
<h2>Maintenance and corrections</h2><p>The project is maintained by <a href="https://github.com/vamshi0011">vamshi0011 on GitHub</a>. If an example disagrees with the tool, <a href="/contact/">report the difference</a> with a small reproducible sample.</p>`,
  ],
  [
    "contact",
    "Contact Kitlumo",
    "Report a calculation issue, suggest a new tool or ask about how Kitlumo uses data.",
    `<h2>Reach the maintainer</h2><p>${contact ? '<a href="mailto:' + contact + '">' + contact + "</a>" : '<a href="https://github.com/vamshi0011">Open the maintainer’s GitHub profile ↗</a> and use an available contact method there. Kitlumo has no on-site inbox.'}</p>
<h2>Make a useful report</h2><p>Include the tool name, device, browser and steps that led to the problem. Use made-up data. Describe the expected result and what appeared instead. For file issues, include the format, approximate size and page count or pixel dimensions.</p>
<div class="example"><h3>Example report</h3><p>“On Chrome for Android I chose Extract PDF Pages and entered 3,1 for a three-page sample. I expected page three followed by page one. The download showed a different order.”</p></div>
<h2>Keep private details out</h2><p>Never post identity documents, passwords, financial records, medical details or private links. For a privacy question, describe the page and the concern without sending the underlying file. Read our <a href="/privacy/">privacy policy</a> for what stays on your device.</p>`,
  ],
  [
    "privacy",
    "Privacy policy",
    "Learn what Kitlumo processes on your device, what the hosting service can see and how to remove saved preferences.",
    `<h2>What stays on your device</h2><p>Kitlumo runs calculations, text operations, PDF processing, QR generation and image conversion in your browser. This release has no file upload endpoint. Tool inputs are not included in page URLs. The application does not keep a history of results. Downloaded files, clipboard contents and browser session recovery are controlled by your device.</p>
<h2>Saved preferences</h2><p>The keys saved and theme in local storage hold bookmarked tool names and your theme preference. They persist until changed or cleared. Removing site data in your browser clears these preferences. Delete downloads and clear clipboard history separately if needed.</p>
<p>The recent list stores the last four tool names on this device. Clear it on the homepage. Offline storage caches public site files, never your selected documents. Sharing sends a file only to the app you choose. This preview is hosted on GitHub Pages.</p><h2>Hosting and external services</h2><p>When a browser requests pages, fonts or scripts, the hosting service can receive the IP address, requested path, time and browser information. Hosting logs and their retention depend on the provider’s settings. The intended host is <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a>. Following a link to GitHub or another site opens a service with its own privacy practices.</p>
<h2>Advertising and analytics</h2><p>This release loads no advertising or analytics scripts and sets no advertising cookies. If Google AdSense is enabled in a future release, Google and other advertising providers may use cookies to serve or personalize ads based on visits to this and other websites. The active providers, choices and consent controls must be disclosed before that change. Google provides <a href="https://myadcenter.google.com/">ad personalization controls</a> and explains <a href="https://policies.google.com/technologies/partner-sites">how partner sites use data</a>.</p>
<h2>Contact and updates</h2><p>If you contact the maintainer, the information you choose to send is used to investigate and respond. Avoid sending personal documents. Use the <a href="/contact/">contact page</a> to ask about data handling or request a correction. This notice describes the December 2026 release.</p>`,
  ],
  [
    "terms",
    "Terms of use",
    "Understand where Kitlumo’s tools have limits and what to check before relying on an output.",
    `<h2>Using the tools</h2><p>Use Kitlumo only with content you have permission to process. You retain responsibility for your inputs and how you share the resulting files. Do not interfere with the service or use it to mislead others.</p>
<h2>Keep an original</h2><p>File conversions can alter detail, transparency, annotations, digital signatures and metadata. Review your download in a separate viewer before you rely on it. Selecting pages is not a way to redact information. Kitlumo does not provide backup or recovery of your source files.</p>
<h2>Check important decisions</h2><p>Calculators illustrate specific assumptions. Display rounding, institution rules and measurement units can affect comparisons. Confirm financial terms with the provider, eligibility with the issuing organization and health questions with a qualified professional.</p>
<h2>Availability and changes</h2><p>The tools are provided as available. Browser support, device memory and software updates can affect results. No error-free operation or continuous access is promised. Nothing here removes rights that cannot be excluded under applicable law.</p>
<h2>Other resources</h2><p>External websites have their own terms. See <a href="/licenses.txt">third-party licenses</a> for bundled components, read the <a href="/privacy/">privacy policy</a> or <a href="/contact/">contact the maintainer</a> about these terms.</p>`,
  ],
  [
    "404",
    "Page not found",
    "Return to the Kitlumo directory.",
    '<p>Try the <a href="/#tools">tool directory</a> or <a href="/guides/">browse guides</a>.</p><div class="paths"><a lang="es" href="/es/">Página no encontrada · Inicio</a><a lang="pt" href="/pt/">Página não encontrada · Início</a><a lang="fr" href="/fr/">Page introuvable · Accueil</a><a lang="de" href="/de/">Seite nicht gefunden · Startseite</a><a lang="hi" href="/hi/">पेज नहीं मिला · होम पेज</a></div>',
  ],
];
