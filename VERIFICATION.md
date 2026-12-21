# Release verification

## Version 19 QA update

After building, run `node quality-test.js` to verify generated page structure, local references and IDs. Chromium visits each English tool route and the localized home, typing, CGPA and Office screens at 320, 390, 768 and 1366 CSS pixels. The layout check measures horizontal page overflow. Separate interactions cover the Telugu mobile search shortcut and a 13-page PDF, including format limits, cancellation, retry and malformed input. Run `npm test` for date validation and upload requirements, including 4,996 decimal MB conversions and grouped or fractional dimensions.

The conservative Office profile allows 50 spreadsheet pages and 12 pages for other exports. The standard profile allows 250 and 45 respectively. The automated profile is simulated. Check memory use on physical Android and iOS devices separately.

## Version 19

Run `node release-test.js` after the build. It exercises search, file input, format changes and downloads in Chromium using a 390px viewport. It checks ODT and EPUB archive contents, XML parsing, RTF page breaks, CSV quoting and formula protection, rendered SVG pixels, scan errors and local counters. This is a structural and interaction check. It cannot certify Office or e-reader rendering, accessibility conformance, or physical phone performance.

## Version 18

The homepage lists up to eight suggestions, ranks matching tools and keeps Enter on the results page until a suggestion is explicitly chosen. Run node experience-test.js after building to test search across twenty locales, taps, arrow keys, filters and CGPA calculation and reset. Each preset is scoped to a board or institution and the rule displayed beside it. Check the linked notice before changing a rule.

The typing tests exercise four word counts, four timers, focus mode, speed, accuracy, chart rendering, corrections and the score after a trailing space. Timers use a controlled browser clock. Run physical mobile keyboard and composition checks separately.

## Version 17.1

The typing suite checks all twenty localized samples at a narrow width. It verifies correction, auto scrolling, switching passages, reset, speed and all three countdown lengths using the browser clock. A speed estimate appears after one second.

## Version 17

Run npm run verify with Node 24. The regression suite covers ambiguous upload requirements, file count errors, unreadable PDFs and a scanned score beneath selectable text. It checks for exactly one heading and one score in both DOCX paths and a spreadsheet readback of the searchable PDF. The build checks 88 additional English guides with individual questions and shared troubleshooting advice. Physical device and Office rendering checks remain separate.


## Version 15

Run npm run verify on Node 24. Use SITE_URL=https://test.invalid for a production metadata test. Run node pages.js separately to validate the GitHub Pages path and noindex preview. The lab-test.js suite accepts chromium, webkit or firefox as the first argument when that browser is installed.

The new tests reopen output files, check page order and ZIP entries, inspect a mixed text and scan PDF through a second spreadsheet export, verify image sizes and AVIF headers, and exercise annotation history, page selection, upload errors and recovery. The v9 tests decode Code 128 with an independent reader, compare identical and changed inputs and check a synthetic GPS-tagged JPEG exported to PNG.

Before public launch, check actual phones, low memory, offline assets, cancellation during long jobs, damaged documents, difficult scans, non-Latin forms, and desktop Office rendering. Synthetic downloads alone do not certify quality or portal acceptance. Leave the preview out of search results.

## Version 10

The build checks 2,260 page titles, descriptions, internal routes and locale links. pages.js validates the separate preview including the 404. v10-test.js exercises the ten new workflows, including inspecting page dimensions of downloaded PDFs, selecting the browser language and checking the OCR language list. An installed engine can be selected on the command line. Generated translations and OCR results are not certified.

## Version 9

The generator checks 1,030 localized pages plus the preview 404. v9-test.js exercises the 15 new workflows in Chromium with synthetic inputs including a generated red HEIC, QR code and two PDFs. The report tests use mocked responses without production credentials. Mobile widths are simulated. Verify physical print size and native-language translations independently.

## Version 8

880 localized pages plus the shared 404. Run node pages.js separately to check noindex preview links under /kitlumo/. The v8-test.js suite checks a generated JPEG, zoom history, comparison and dialog controls, camera warnings, drag order in downloaded PDFs, password-protected PDF handling and a custom 75 KB ceiling. Run node benchmark.js for three local samples per route. The largest paint and cumulative shift at sampling time are laboratory diagnostics. Real visitor performance needs production data.

## Version 7

The build produces 504 pages across six languages, plus a shared 404. A configured HTTPS origin is used for sitemap and reciprocal alternate URL tests. Chromium tests submitted the 44 new English forms using synthetic images, PDF and DOCX fixtures. Tests inspected file downloads, ZIP counts, selected PDF page orders, rotation, JPEG size ceilings, OCR digits and the 2× image dimensions. The mobile language suite visited the 380 translated core URLs, including the new pages, and submitted the 22 original tools per translated language. Offline tests saved English assets, disconnected Chromium, ran the percentage calculator and cleared history. A separate /kitlumo/ build checked representative paths, including AI, OCR and exam presets.

No physical phone installation, WhatsApp transfer, public indexing, external exam acceptance or perfect conversion fidelity is claimed. The following historical notes describe earlier versions.

## Earlier releases

Local Linux x64, Node 24, Chromium 158. This report covers the packaged source before publication.

- Production compilation succeeded. The configured build supports a 240-entry sitemap. The standalone bundle omits host-specific URLs.
- 51 logic checks cover calculations, rounding, rejection of blank or invalid input, leap days, page ranges, Unicode, UUID and password shape, and exact JSON numeric tokens.
- All 22 tool routes were opened in Chromium. Each submitted an example and checked output state and reset. Checks included document width at 375 and 1360 pixels. Search, bookmarking, category filtering, sort and theme controls were exercised on the directory.
- PDF tests generated input documents, reordered and merged them, and extracted pages. The suite reopened the download and inspected page widths in sequence. Image tests decoded JPEG and PNG output. The QR test decoded the downloaded PNG with a second library.
- Malformed image and PDF bytes produced visible errors without download links.
- Automated axe scans covering selected WCAG 2.0 / 2.1 A and AA rules reported no violations on the sampled directory states, guide index, photo tutorial, contact, merge, percentage and JSON pages. This is not an accessibility certification.

Still unverified on a public host, real phones, Safari, Firefox, screen readers, or under sustained traffic. No live Lighthouse score, search ranking, revenue or complete accuracy claim is made.

## Content checks for version 4

The build checks 22 guides with five complete questions and answers each, 240 unique titles and descriptions, local page links, guide anchors and parseable structured data. Content counting uses whitespace-delimited words in guide headings, paragraphs, questions and answers, excluding navigation, controls, related cards and repeated labels. Each English tool guide has 496–547 words. Total 11,206. Four standalone tutorials are additional.

The browser suite checks FAQ keyboard expansion for all 22 tools and horizontal fit on standalone guide and information pages at 360 and 1400 pixels. Sample host, verification tag and contact settings were checked separately. No Search Console property, real contact inbox, custom domain, public deployment, analytics or advertising has been enabled.

## Version 4 performance and file checks

Local Chromium, 390 by 844 viewport, 4× CPU slowdown, 80 ms simulated latency, 375,000 bytes/second download, cache disabled. Five loads per route per version using the same local server code. Median navigation loadEventEnd in milliseconds. Bytes are summed uncompressed response bodies, excluding HTTP headers. These timings do not measure file processing, production traffic, Core Web Vitals, or competitor speeds.

| Route | v3 median | v4 median | v3 bytes | v4 bytes |
|---|---:|---:|---:|---:|
| Home | 768 | 371 | 130892 | 73713 |
| Merge PDF | 566 | 429 | 105718 | 59829 |

Homepage initial script bytes fell from 11941 to 2456. See benchmark.js for the test harness.

Safety tests passed for both warning and rejection boundaries, oversized image dimensions, mobile file caps, removal of a queued PDF, JPEG and WebP drop, and cancellation. For one synthetic 680 by 500 PNG the 50, 100, 200, 500 and 1,000 KB presets produced JPEGs of 48,934, 99,154, 197,901, 458,567 and 458,567 bytes respectively. Targets are ceilings. Other inputs can fail to fit at any available quality.

## Version 5 PDF release

The 51 existing logic checks, 22 original browser routes and mobile boundary suite passed again. The separate search-test.js suite opened the 48 localized URLs at a 360 px viewport, checked HTML language and six links, and exercised each new task in English. It reopened PDF results to check page counts and file size and inspected Word XML, tabs, embedded images and extracted text. The compression fixture is a one-page synthetic scan with a large attachment. This does not establish legibility for real forms or guarantee compression of arbitrary inputs. An additional manual OCR smoke test using one synthetic printed phrase and digits per language returned the expected text in all six languages. The Hindi model logged two unused parameter warnings. Human translation review, phone hardware, Microsoft Word rendering and real-world OCR were not validated.

A build with a test HTTPS origin generated 80 sitemap entries, language alternates and self-canonical URLs. The downloadable portable release omits absolute metadata until rebuilt with the actual origin. No public deployment or live search indexing was performed.

## Version 6

The current 240-page build supersedes the version 5 totals above. The configured build checks unique titles and descriptions, internal links, structured data, self-canonicals, reciprocal language alternatives and sitemap inclusion for all 240 URLs. In the portable build, the language links remain available without an origin. Internal page links across the 200 translated pages stay within the language, except intentional language switches and the shared license file.

languages-test.js checks 160 additional core routes at 360 pixels wide and submits an example to each of 22 tools in each of five translated interfaces. It checks output state, five FAQ elements, decimal-comma percentage results, word count labels and viewport width. Those smoke checks do not independently verify every result or translation. The 48 PDF routes have separate coverage in search-test.js. Language quality, translated legal text and examples need fluent human review.
