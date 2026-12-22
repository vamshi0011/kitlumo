# Kitlumo 25.0

## Versions 21–25

- 21 releases thumbnail buffers outside the visible area, bounds text analysis and avoids repeating verified PDF inspections.
- 22 adds text faces, pen, new text and checkbox fields, rectangular redaction and optional PDF password protection to Edit PDF. The exporter rebuilds redactions as page images. It drops interactive data and text on every page. Inspect all marked regions before sharing. The redaction limit is 12 or 40 pages depending on the device. Passwords are used locally. Keep your own copy.
- 23 adds drag and drop, mobile actions and opt-in local settings for compression, upload preparation, Office export and searchable PDF. No documents or passwords are saved by the preset controls.
- 24 adds checks for blank, duplicate and low-contrast pages, multi-file Upload Ready, explicit file-type detection and optional adaptive lightening. These are suggestions. Check portal requirements independently.
- 25 adds focus cues, keyboard placement by percentage from the top left, and regression tests. Use npm run verify before updating the GitHub Pages branch.

80 additional browser workflows, 8 specialized PDF tasks and 22 original tools in each of twenty languages, one static HTML page per tool, plus a guide directory, seven standalone tutorials and four information pages. No application server, remote scripts, API keys, paid services, ads or telemetry. The build uses Node 24 and npm. Use HTTPS in production.

## Version 20

Review the source PDF and editable text side by side in Office Export → Editable Word or the editable PDF-to-Word tools. The proof shows extracted content, not a Word rendering. Apply edits to rebuild the download. OCR confidence is a page estimate. Check names, numbers and page order manually. The original file remains unchanged. Searchable PDF compares the original to the saved PDF without modifying the scanned artwork.

Aligned PDF rows can become editable Word tables, including an interior row with a missing cell when the surrounding rows confirm its position. Text size is estimated. Word to PDF handles simple rectangular tables, paragraph-level headings, alignment and explicit breaks. Latin text generally remains selectable. Other scripts may be drawn as images. Embedded pictures, custom fonts, complex tables, columns and headers are not reproduced faithfully. Use Word for exact layout.

## Version 19

Office Export now includes CSV, ODT, RTF, EPUB and SVG alongside Word, spreadsheets and slides. CSV uses estimated cell positions and protects formula-like input. Review values before use. ODT, EPUB and RTF contain extracted text only. Image-only pages need OCR first. For mixed pages, only selectable text is included. SVG embeds a PNG at a bounded resolution. CSV and SVG produce one file per page, packed into a ZIP for multi-page inputs. These five formats use the 12 or 45 page profile and load on demand.

The footer counts unique download links prepared in the current tool view. Download clicks are stored locally only with optional history enabled. Neither count measures saved files or site-wide use. Related links open other tools without copying any file across. Reduced motion follows system preferences.

## Develop

Run these commands in this directory.

    npm ci
    npm run build
    npm run preview

Open http://127.0.0.1:4173/ and rebuild after edits. Opening index.html as a local file will break routing and module workers.

Run npm test for logic checks. On x64 Linux run npm run verify to rebuild and run the logic and browser suites. The latter launches packaged Chromium for trusted local test fixtures. The included GitHub workflow runs the same checks. Use a current browser with module workers, OffscreenCanvas and Intl.Segmenter.

## Publish with Cloudflare Pages

For automatic deployments, connect the Kitlumo repository to Cloudflare Pages, choose main as the production branch, no framework preset, build command npm run build and output directory dist. Set NODE_VERSION to 24. Keep development dependencies enabled during build. Set SITE_URL to your actual public HTTPS origin without a path once known, then rebuild. Without SITE_URL the generator uses CF_PAGES_URL when available. Check that preview addresses are not used as permanent canonical URLs.

For a manual deployment, use a ZIP of the output directory with Pages Direct Upload. The ZIP contains the contents of dist at its root. Direct Upload projects require a separate new project to move to Git integration. The initial portable build intentionally omits canonical URLs and sitemap.xml until an address is known. After assigning the host, set SITE_URL to that origin in your shell, run npm run build, and upload dist again. Do not upload the source ZIP as a website.

After deployment check the homepage, direct tool URLs, unknown URLs, /robots.txt and /sitemap.xml. Repeat the PDF, image, text and QR tests on real phones and Safari. Check response headers from _headers. Save the last working artifact and redeploy it if needed. Verify Search Console ownership before submitting the sitemap. Analytics or ads require separate configuration, privacy review and an updated content security policy. The contact link currently uses the maintainer's public GitHub profile.

## Maintenance

- catalog.js defines fields, labels, examples and route slugs. build.js renders HTML, metadata, local font assets and response headers.
- app.js handles the directory. tool.js handles form states. worker.js processes inputs and loads file libraries on demand. engine.js holds decimal arithmetic, formatters, range parsing and validation.
- File tools enforce the limits described below. Image dimensions are checked before and after decoding. Large files can exceed memory on phones. Use ordinary unlocked PDFs. Forms, signatures and metadata are not preserved reliably. Never treat this as a PDF sanitizer.
- Monetary inputs accept two decimal places. Loan and growth estimates round final amounts to cents. Decimal arithmetic uses 55 significant digits internally. Word counting is whitespace-based. Age uses 1 March for leap-day birthdays in non-leap years.
- tests.js and browser.js exercise normal cases and selected boundaries. Successful automated checks cannot guarantee all inputs, browsers or assistive technologies. See VERIFICATION.md for scope.
- Cloudflare documentation is at https://developers.cloudflare.com/pages/get-started/direct-upload/ and https://developers.cloudflare.com/pages/get-started/git-integration/ .

## Publishing and editorial settings

The portable package contains 2,460 localized pages plus a dedicated 404 response. The editorial content is rendered as HTML during the build. Native details elements keep answers usable with JavaScript switched off. The tool itself requires scripts. Update lessons.txt and checks.txt together, using the existing slug, four paragraphs, five question and answer pairs and a separate practical check. The build validates each guide and fails for missing material or duplicate descriptions.

Build-time variables are optional. Never use login credentials here. All configured values appear in the public website.

- SITE_URL is the final HTTPS origin. Rebuild on domain changes and verify the sitemap points to the preferred host. Set PRODUCTION_BRANCH if the Cloudflare production branch differs from main. The generator marks other Cloudflare branches noindex.
- SEARCH_CONSOLE_TOKEN is the content value from the Search Console URL-prefix verification tag, without the HTML. Rebuild, check the homepage source, verify ownership and submit /sitemap.xml in Search Console. Domain properties use DNS verification instead. See https://support.google.com/webmasters/answer/9008080
- CONTACT_EMAIL accepts a dedicated public inbox. Without it, the contact page links to the GitHub profile. Confirm that a contact method is visible there or set an inbox before launch.

## Ad review

This build serves no ads. A comment after the guide identifies a possible position separated from file, download and copy controls. No empty ad box or third-party request is rendered. Before adding any network, check that the published pages work without login, verify the host, document active vendors, data use and opt-outs, and implement applicable consent controls. Google requires a certified consent management platform for personalized ads in the EEA, UK and Switzerland. Update the restrictive content security policy for only the services actually selected. Keep third-party code away from private tool inputs. Reassess privacy claims if adding any external script. Re-run the tests against the resulting site.

- https://support.google.com/adsense/answer/7299563
- https://support.google.com/adsense/answer/1348695
- https://support.google.com/adsense/answer/13554116

Editorial length checks are project-specific and do not predict ad approval or search rankings.

## Version 4 device safeguards

Displayed MB limits are approximate. The exact caps are 20,971,520 and 41,943,040 bytes for the core tools. See the current workflow table for specialized PDF limits. One KB is 1,000 bytes and one MB is 1,000,000 bytes.

The conservative profile applies when a mobile platform is detected, the browser reports at most 4 GB of device memory, or the device reports multitouch. These hints are imperfect. The profile is independent of screen width.

| Rule | Conservative | Standard |
| --- | --- | --- |
| Combined input cap | 20.97 MB | 41.94 MB |
| Warning at | 10.49 MB | 26.21 MB |
| Merge queue | 10 files | 25 files |
| Pages per source and combined output | 250 | 1,000 |
| Image limit | 12 MP | 32 MP |
| Longest side | 8,192 px | 16,384 px |

Selection checks use the first 1,024 bytes of a PDF and up to 524.288 KB of an image. Images whose headers do not establish dimensions are refused. Very large JPEG metadata may cause a valid file to be refused. PDF page counts can only be checked after parsing. Resource use can still exceed available memory. Workers are terminated on cancellation, reset, completion, navigation or a 45 second timeout. Temporary object URLs are released on changes or reset. Browser garbage collection determines when memory is reclaimed.

JPEG target mode searches quality settings without rescaling. It only offers a result if the actual encoded byte length fits the requested decimal limit. Resize the original if even the lowest quality exceeds that size.

Run node benchmark.js on Linux after building to sample uncached page loads. See VERIFICATION.md for the test conditions. Tests in extra.js use a synthetic mobile profile and sample data.

## Localized PDF pages in version 5

The 8 new tasks in ten languages are linked from the homepage PDF section and have their own forms. The original 32 pages also have five translations in version 6. Edit locales.txt for task titles, summaries, interface prompts, instructions and limitations. search-pages.js renders the language switcher and cross-links. intent.js runs the conversions on demand. These are machine translations. Review terminology in each target market before promotion.

For indexable production metadata, build with the public SITE_URL. Each localized URL then has a canonical pointing to itself, twenty reciprocal language links and an English x-default. The host-independent upload ZIP provides ordinary in-page language links until rebuilt for its final host. Verify the production sitemap contains 2,460 pages. See https://developers.google.com/search/docs/specialty/international/localized-versions for the format. Check real impressions by URL and country after launch. No keyword traffic, ranking or government upload requirement has been verified.

See the current limits at the top of each PDF tool. Earlier release notes describe historical behavior. Keep the signed original and check every output. Image pages lose interactive features and can change fine detail.

## Localization

Each language has 123 pages. English core pages use the root URL, and English PDF tasks use /en/. The other languages use /es/, /pt/, /fr/, /de/ and /hi/ across the site. The 404 response includes multilingual recovery links. Third-party license notices and developer documentation retain their original language.

The core page generator in international.js reads the English build with parse5, translates text and metadata, preserves option values and maps internal links. Edit translations/LANG.json for page content and translations/LANG-ui.json for tool messages. labels.txt overrides short labels in Spanish, Portuguese, French, German and Hindi order. When changing English text, update the corresponding dictionary keys in all five languages. No external translation API runs during build or in the browser.

Have fluent reviewers check translations, particularly examples, numbers, privacy and terms, before public release. Some validation errors use a general localized message. File processing and language selection stay on the device. As with the English site, changing pages discards work in progress.

## GitHub Pages preview

Use the repository name kitlumo and select GitHub Actions in Settings → Pages. The pages.yml workflow builds a public noindex preview for /kitlumo/ on main. To regenerate this version locally, run npm ci and node pages.js. Use npm run build for a regular root-domain Cloudflare release. The noindex tag discourages indexing and does not restrict access.

## Version 7

Each language has 75 tool pages including specialized tasks and presets. The 44 additions use studio.txt for titles, instructions, settings and source identifiers. studio-pages.js renders their forms and links. Update the nine translations/*-studio.json files when editing this content. Review the linked notice for the relevant recruitment cycle before changing exam settings. SSC and RRB portrait previews cannot substitute for live capture.

New file tools have independent input limits. Most accept about 20.97 MB combined. DOCX accepts 5 MB, and data URLs accept 1 MB. Batch tools accept ten images. The PDF page limit shown on each form depends on the operation. The DOCX converter produces image pages from paragraphs in the document body and omits pictures and rich formatting. Watermarks use Helvetica with limited script support. Removing a background uses a color tolerance, so it works best on a plain backdrop. Image upscaling uses a local 2× neural model with a maximum input of 256 pixels per side. OCR and AI data are loaded on demand or during an explicit offline download. No user files are sent to inference providers.

Recent history stores four tool slugs locally. The homepage offers offline storage for the selected language and shared assets. Browser storage eviction and new deployments can remove cached content. Refresh online and save again if needed. The native share sheet requires a browser with file sharing support and a compatible receiving app. File links fall back to ordinary downloads.

The GitHub preview remains public with noindex on each page. Configure production indexing only on the chosen canonical host. Verify the site in Search Console with the ownership token or DNS, then submit its sitemap. All Search Console and ad account steps are separate from the code build.

## Version 8

The exam checker evaluates JPEG signatures, decimal KB and dimensions. Check each linked notice before using the presets. Review background, framing, signature legibility and acceptance manually. Live photos are practice only. A conversion may fall below the requested minimum or remain too large. The output report and manual download remain available for review. Editing history covers parameter changes within the current selection. Organize PDF renders up to 100 thumbnails asynchronously. Full-screen view enlarges the preview.

Ten interface languages include Telugu, Tamil, Arabic and Indonesian. Machine translations require native review, particularly exam instructions. OCR retains its six separate recognition languages. Edit questions.txt and upgrade.txt with the corresponding translations/*-extra.json.

After production verification, export the English Queries.csv report for two equal periods from Google Search Console. Keep exports outside the repository. Run node keywords.js ../current.csv ../previous.csv to compare clicks and average position. Positive rank gain means a lower numerical position. Missing queries have no inferred change. The script does not contact Google or collect visitor data.

## Version 9

90 tools and presets in 10 languages. The 15 new workflows use nine.txt and translations/*-nine.json. The home shortcut examines file headers locally before offering supported actions. Single images can be compressed, re-encoded or placed in a PDF. Multiple images can produce JPEGs in a ZIP or a multi-page PDF. Merge matching PDFs and use the result controls for compression. Preserve originals because raster compression can remove links, editability and signatures. Up to 8 pages can be raster compressed and PDF comparison is limited to 12 pages per file. Differences are estimated from previews, not forensic comparisons. The HEIC worker decodes the first supported still only. Built-in device limits still apply. The visual calculator uses an allowlisted expression parser with no dynamic code execution.

The exam kit uses editable maximum sizes, not a guarantee of eligibility. Measure printed photo sheets at 100% scale. The calculator links to the VTU 2015/2017/2018 rule and the December 2017 University of Delhi CBCS undergraduate notice. Check the scheme on your transcript. Time zones use the browser's installed data. The typing score compares final Unicode code points and time since first input.

### Operator reports

Build with SITE_URL set to your production HTTPS origin. Run the following commands locally from a trusted shell. Keep access tokens out of build variables, history, commits, browser JavaScript and public files. No credentials are required to serve the site.

- node traffic.js search uses a short-lived read-only OAuth GSC_ACCESS_TOKEN for a verified Search Console property. Set GSC_PROPERTY for a matching sc-domain property. It reports seven days ending three days before the current UTC date.
- node traffic.js traffic uses CF_ZONE_ID and a read-only CF_ANALYTICS_TOKEN for a proxied Cloudflare zone. It selects known site pages among the 100 most requested paths for the past 23 hours. Request counts can include bots and repeat loads. These are not unique visitor counts. API availability depends on the account and hostname.
- node keywords.js remains available for exported reports. No access tokens or external analytics scripts are shipped to visitors. The local usage summary counts download clicks, including retries, on this browser. Its reset control removes the count.

Builds validate internal page links and alternate URLs. pages.js checks preview assets. Each push runs verification. The hidden after-content slot is a placement marker only. It serves no ads. No ad provider or consent management configuration is enabled.

## Version 10

100 tools and presets, 20 interface languages, 20 OCR packs and 2,260 localized routes. English remains the default. The language switcher suggests a supported browser language without redirecting the visitor. Regional Formats uses the chosen locale and a Gregorian calendar date. Decimal input accepts a single decimal point or comma and no grouping. The GPA form is credit weighted and uses grade points supplied by the user. A regional preset does not override an institution’s rules.

Passport pages are framing previews, not official prints, face checks or application approval. Check the national authority links. Canada requires a commercial photographer. Document size checks use decimal KB and the limit entered by the applicant. CV checks detect a text layer, not ATS compatibility. Paper conversion fits page content within A4 or Letter, but interactive features can be lost. The mobile profile reduces raster dimensions during PDF processing. Complex text order, OCR and machine translations need manual review before relying on results.

Recent history and download counts now require explicit opt-in in the home page usage summary. That control also clears local preferences and offline resources. Old descriptions in the release history are historical. Files stay on the device during processing. Offline mode downloads shared resources including all OCR packs and pages for the current language. A new deployment can clear an older cache.

Run npm run verify for the Chromium checks. With Playwright Firefox and WebKit installed, run node v10-test.js firefox and node v10-test.js webkit after a build. These are desktop engines emulating a narrow viewport. They do not replace testing on a physical phone.

## Versions 11–15

The current catalog has 110 tools and presets per language and 2,460 localized routes. Each new page uses a separate URL and a dynamically loaded module. The mark and homepage headline are unchanged. Localized labels need native-speaker review.

| Workflow | Conservative profile | Standard profile |
| --- | --- | --- |
| Lossless PDF compression | 20 MB, 100 pages | 110 MB, 500 pages |
| Opt-in image conversion in that compressor | 18 pages | 80 pages |
| Dedicated 100/200 KB tasks | 20 MB, 10 pages | 40 MB, 24 pages |
| PDF to editable DOCX via text pages | 20 MB, 60 pages | 100 MB, 250 pages |
| PDF to same-look Word | 20 MB, 15 pages | 100 MB, 50 pages |
| Scanned PDF to Word | 20 MB, 5 pages | 100 MB, 15 pages |
| PDF to JPG or PNG | 25 MB, 25 selected pages | 100 MB, 100 selected pages |
| PDF Page Manager | 20 MB, 150 pages | 60 MB, 1,000 pages |
| Searchable PDF and mixed Word | 20 MB, 12 pages | 60 MB, 45 pages |
| Camera and batch images | 20 MB, 10 files | 40 MB, 10 files |

These are admission limits. Image dimensions, total output, memory use and browser support can impose tighter limits. Use smaller ranges for large documents. A 100 MB PDF can have little or no lossless size reduction. The lossless tool uses a local qpdf worker and checks page sizes and extracted text. A smaller output is used only if those checks pass. The preview does not establish pixel equality. Image conversion can lose text, links and forms. Keep originals, especially signed documents.

The page manager crops the visible area. It cannot redact content. Preview-based duplicate and blank warnings are suggestions. Use point units for crop margins. Editing adds content above the original page and supports common form fields. Place a note or picture by tapping the page. Drag for highlights and signatures. Use unrotated pages with a zero crop origin and text supported by Helvetica. Inspect the actual saved output. Recovery can omit damaged information. Scanner corner adjustment and shadow reduction are manual.

Office export detects rows from text coordinates, generates slides as pictures and can create a text DOCX with OCR on pages without any text. Searchable PDF supports a subset of Latin languages. Rotated scans and characters outside the supported font can fail. OCR scores are estimates. Verify names, amounts, layout, accents and page order before submitting.

Batch settings contain option values only. Completion notifications require an explicit action and browser permission. Processing needs an open tab. Firefox uses ZIP for AVIF delivery. The empty ad placeholder is disabled. No subscriptions or billing are active.
Keep the full output folder together at the host root. The PDF reader, OCR engine, fonts and twenty language models load from this host only when needed. Preserve the headers for same-origin assets and WebAssembly. Model files with the .traineddata.gz extension must be served as files. Test the published OCR endpoint after hosting. This release has no ad scripts. Avoid third-party scripts in sensitive conversion workspaces.

## Version 16

Open Edit PDF and expand Replace after choosing an unrotated PDF. Only simple unshared text streams with supported standard fonts appear. The beta accepts printable ASCII within the original width. Use Run to inspect the saved PDF preview. This is not secure redaction. Other copies of a string, metadata and hidden information may remain.

The marksheet and Office DOCX exports detect editable tables when adjacent rows have matching column positions. Review merged cells and irregular layouts. Blank pages are preserved between text pages. Check page-specific warnings on scans. The scanned Word route uses existing text when available unless digits-only OCR is selected.

Run node document-test.js after the build to check replacement, field values, table cells, page breaks and document request destinations in Chromium.
