---
title: "Choosing an Angular PDF viewer: an open-source library comparison"
description: "Which Angular PDF viewer fits your app? ng2-pdfjs-viewer, ngx-extended-pdf-viewer, ng2-pdf-viewer, EmbedPDF, pdfjs-dist and the commercial SDKs compared on licence, engine, Angular versions and npm downloads, checked on 16 December 2026."
sidebar_label: Choosing a PDF viewer
keywords: [angular pdf viewer library comparison, best angular pdf viewer, angular pdf viewer open source, open source angular pdf viewer, ngx-extended-pdf-viewer vs ng2-pdfjs-viewer, ng2-pdf-viewer vs ngx-extended-pdf-viewer, embedpdf angular, pdfjs-dist angular, angular pdf sdk]
---

# Choosing an Angular PDF viewer

An Angular team that needs to show PDFs in December 2026 has five realistic open-source routes and a
group of commercial SDKs. They differ less in how well they draw a page than in what they leave
you to build, which Angular versions they install on, and whether they can change the PDF itself.

I maintain ng2-pdfjs-viewer, one of the options below, so read my judgment with that in mind.
Every version, licence, Angular range and download figure on this page was read from the npm
registry on 16 December 2026, and the last section lists the exact sources. Each section
also says where another option is the better choice, because for some apps it is.

There is no single best Angular PDF viewer. The questions below narrow it down quickly.

## How to choose

### You only need pages drawn inside your own interface

You have your own toolbar, or none, and want the pages rendered into your layout.

- **ng2-pdf-viewer 11** is the smallest wrapper here: a standalone component with signal inputs,
  a 0.15 MB package, and PDF.js objects handed to you for anything else.
- **`pdfjs-dist` directly** gives full control and no wrapper at all. You write the worker setup,
  the rendering and every control. The [PDF.js in Angular](./pdfjs-in-angular) guide has a tested
  component to start from.
- **EmbedPDF's headless package** (`@embedpdf/angular`) fits when you want building blocks on a
  PDFium engine and your app is on Angular 20.2 or later.

### You want a full viewer: toolbar, search, thumbnails, forms, annotations

Three free options ship the whole interface.

- **ngx-extended-pdf-viewer** runs its own fork of PDF.js inside your page, with a very large set
  of options and the widest browser reach of the three (a legacy bundle goes back to Safari 13.1). It needs
  Angular 19 or later.
- **ng2-pdfjs-viewer** runs Mozilla's PDF.js viewer as released, inside an iframe, on Angular 16
  to 22. Read-aloud, a bring-your-own AI assistant and watermarks are built in. It needs Safari 17
  or later.
- **EmbedPDF's viewer** (`@embedpdf/viewer-angular`) runs PDFium compiled to WebAssembly and
  adds editing features the PDF.js-based viewers don't have. It needs Angular 20.2 or later.

### You need to change the document: redaction, certificate signing, form design

None of the open-source PDF.js-based options on this page (ng2-pdfjs-viewer,
ngx-extended-pdf-viewer, ng2-pdf-viewer) offers redaction that removes the underlying content,
signing with a certificate, or a designer for new form fields. ngx-extended-pdf-viewer can check
signatures if you supply a verifier, and its typings note that flattening a document is not
redaction. EmbedPDF does all three for free on Angular 20.2 and later. Most commercial SDKs do
them too, with support contracts.

### Strict security, closed networks or offline use

- **Where files come from.** All five open-source options can serve every file from your own
  origin. ng2-pdf-viewer loads the PDF.js worker from `cdn.jsdelivr.net` by default, and its
  README shows how to point `window.pdfWorkerSrc` at your own copy.
- **Content Security Policy.** EmbedPDF's setup guide says its viewer runs under a strict CSP with
  no `'unsafe-inline'`. ngx-extended-pdf-viewer lists CSP compatibility among its features and
  reads Angular's `CSP_NONCE`. ng2-pdfjs-viewer's viewer page works under `style-src 'self'`; the
  [security page](../features/security) lists what the component itself needs.
- **What scanners see.** ng2-pdfjs-viewer ships Mozilla's PDF.js 6.5.438 release, so dependency
  scanners read the real engine version. ngx-extended-pdf-viewer ships a fork and includes
  `sbom.json`, `vex.json` and `pdfjs-provenance.json` so scanners can tell which fixes it carries.
  Both publish with npm provenance.
- **Release pace.** ngx-extended-pdf-viewer releases often, with seven majors in 2026; ng2-pdfjs-viewer
  had one major in 2026 and ships fixes as minor and patch releases. If a frequent release cadence
  is your deciding factor, that favors ngx.

## The options

Downloads below are npm's count for the week of 8 to 14 December 2026. A download is an install,
often by a build server, not a user, and most installs of every package here are older versions
pinned in existing projects. Read the numbers as a rough measure of size.

### ng2-pdfjs-viewer (this library)

The full Mozilla PDF.js viewer (toolbar, sidebar, find bar, annotation editors) as one Angular
component, `<ng2-pdfjs-viewer>`, running in a same-origin iframe.

- **Licence:** Apache-2.0.
- **Engine:** PDF.js 6.5.438 as Mozilla released it, bundled, with polyfills added at build time.
- **Angular:** peer range `>=16.0.0`; built and tested on Angular 22. An NgModule
  (`PdfJsViewerModule`) with decorator inputs, plus a read-only [signals entry
  point](../features/signals).
- **Current version:** 26.8.0, published 15 December 2026.
- **Downloads:** 69,303 a week.
- **Does well:** [annotation editing](../features/annotation-editing) with highlight, text, draw,
  stamp, signature and comment editors; two-way AcroForm [forms](../features/forms); a `search()`
  API; a page organization panel; [read-aloud](../features/read-aloud); a bring-your-own-endpoint
  [AI assistant](../features/ai-assistant); watermarks and print and download blocking; a pop-out
  window mode. Each instance has its own iframe and its own PDF.js application, so your global
  CSS and the viewer can't affect each other. The package is 9.2 MB unpacked with no runtime
  dependencies, installs with `ng add`, and includes an SBOM.
- **Limits:** see [where it fits](#where-ng2-pdfjs-viewer-fits) below.

### ngx-extended-pdf-viewer

A full viewer built on its maintainer's own fork of PDF.js, rendered in your page's DOM rather than
an iframe. Docs and showcase: [pdfviewer.net](https://pdfviewer.net/); source:
[GitHub](https://github.com/stephanrauh/ngx-extended-pdf-viewer).

- **Licence:** Apache-2.0.
- **Engine:** fork build 6.5.1534, derived from PDF.js 6.5.438 according to the
  `pdfjs-provenance.json` in the package. It also ships an `-es5` legacy bundle and an opt-in
  bleeding-edge bundle.
- **Angular:** peer range `>=19.0.0 <23.0.0`. Its README points Angular 17 and 18 users to
  version 25.6.4 and says version 32 is the last to support Angular 19.
- **Current version:** 32.1.4, published 3 December 2026.
- **Downloads:** 430,325 a week, the most of the packages on this page that are Angular-specific.
- **Does well:** a very large option surface: 156 inputs and 48 outputs
  on the component in 32.1.4, plus a service with search by string, several strings or `RegExp`,
  print ranges, export of a page as an image, and merging, extracting and deleting pages. Signal
  inputs and documented zoneless support. XFA form binding, book mode and infinite scroll. A
  signature panel that lights up when you supply a verifier. Several viewers on one page since
  32.0.0. The legacy bundle reaches Chrome and Edge 80, Firefox 78, Safari 13.1 and iOS 13.4. It
  moves fast: 97 versions in the last 12 months (34 stable), and seven major versions in 2026.
- **Limits:** the package is 56.9 MB unpacked, the largest here. Seven majors in a year means
  breaking changes to absorb more often than with the other options. Because the viewer shares the
  page with your app, global CSS and the viewer can interact; recent releases fixed cases such as
  a `@tailwindcss/forms` reset hiding XFA check boxes. The component is not standalone; you import
  `NgxExtendedPdfViewerModule`.

If you're weighing a move between the two full viewers, the
[migration guide from ngx-extended-pdf-viewer](../migration/from-ngx-extended-pdf-viewer) lists
what maps across, what doesn't, and when staying is the better call.

### ng2-pdf-viewer

A component that hands a container in your template to PDF.js, which draws the pages into it.
There is no toolbar; the controls are yours to build. Source and README:
[GitHub](https://github.com/VadimDez/ng2-pdf-viewer).

- **Licence:** MIT.
- **Engine:** `pdfjs-dist ^6.5.438`, installed as a dependency.
- **Angular:** peer range `>=17.0.0`. Its README sends Angular 12 to 16 apps to `^10.0.0`.
- **Current version:** 11.1.0, published 9 December 2026. 11.0.0 (3 December 2026) followed
  10.4.0 (1 December 2024), a two-year gap.
- **Downloads:** 381,906 a week; 1.3% of them were for the 11.x line.
- **Does well:** the smallest package here (0.15 MB, plus `pdfjs-dist`). Version 11 is a standalone
  component with signal inputs, and its README documents zoneless use. It exposes PDF.js objects
  directly when you need to go further.
- **Limits:** no toolbar, thumbnails, find bar, printing or annotation editors; you build what you
  need. The default worker URL points at a CDN until you change it.

[Coming from ng2-pdf-viewer](../migration/from-ng2-pdf-viewer) covers moving to a full viewer and
when to stay.

### EmbedPDF for Angular

A viewer built on PDFium compiled to WebAssembly, running in a Web Worker. Two Angular packages:
`@embedpdf/viewer-angular` is a ready-made viewer component, and `@embedpdf/angular` is a set of
headless services and components for building your own. Docs:
[embedpdf.com](https://www.embedpdf.com/docs/viewer/angular/setup); source:
[GitHub](https://github.com/embedpdf/embed-pdf-viewer).

- **Licence:** Apache-2.0.
- **Engine:** PDFium (EmbedPDF's own build), WebAssembly in a Web Worker.
- **Angular:** peer range `>=20.2.0 <23.0.0`; standalone and signal-based.
- **Current version:** 3.7.0 for both packages, published 15 December 2026. The first stable
  release with Angular packages, 3.0.0, came out on 6 November 2026.
- **Downloads:** 1,080 a week for `@embedpdf/viewer-angular` and 1,303 for `@embedpdf/angular`.
  Most of the project's npm volume comes through its React packages.
- **Does well:** the only free option on this page with redaction that removes content, signing
  with a certificate and checking signatures, designing form fields, and measurement. Its docs
  cover server-side rendering, several viewers per page, and a strict CSP without
  `'unsafe-inline'`.
- **Limits:** Angular 20.2 or later only. The Angular packages are about six weeks past their first
  stable release, with eight stable releases in that time, so expect change. Its setup guide
  names Chrome and Edge 114, Firefox 125 and Safari 17 as the oldest supported browsers. The
  viewer pulls in `@embedpdf/viewer`, 37.2 MB unpacked.

### `pdfjs-dist` used directly

Mozilla's PDF.js library as an npm package. It parses a PDF and draws pages onto canvases you
provide. Source: [mozilla/pdf.js](https://github.com/mozilla/pdf.js).

- **Licence:** Apache-2.0.
- **Engine:** PDF.js itself.
- **Angular:** no Angular peer; it works in any framework.
- **Current version:** 6.5.438, published 1 November 2026. Mozilla released 11 versions in the
  last 12 months.
- **Downloads:** 68,158,864 a week across every framework.
- **Does well:** complete control over rendering and interface, and Mozilla's release rhythm with
  nothing between you and it.
- **Limits:** you write the viewer. That includes the worker setup, copying character maps,
  standard fonts and WebAssembly decoders into your build, text selection, search, and change
  detection. Mozilla publishes a legacy build for older browsers; its
  [FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions) lists what each build
  supports.

### Commercial SDKs

Several vendors sell PDF SDKs that work in Angular. The ones Angular teams meet most often:

- **Apryse WebViewer** (`@pdftron/webviewer` 12.3.0, 25 November 2026). A framework-neutral
  JavaScript SDK; Apryse's [Angular guide](https://docs.apryse.com/web/guides/get-started/angular)
  creates it inside your component and passes a licence key. 587,552 downloads a week, counting
  every framework. [Product](https://apryse.com/products/webviewer).
- **Nutrient Web SDK**, formerly PSPDFKit for Web (`@nutrient-sdk/viewer` 1.27.0, 2 December 2026).
  A framework-neutral JavaScript SDK on a PDFium-based engine in WebAssembly. 256,093 downloads a
  week, every framework. [Product](https://www.nutrient.io/sdk/web/).
- **Syncfusion Angular PDF Viewer** (`@syncfusion/ej2-angular-pdfviewer` 35.2.17, 8 December
  2026). An Angular component on a PDFium engine. 15,602 downloads a week for the Angular package.
  [Getting started](https://help.syncfusion.com/document-processing/pdf/pdf-viewer/angular/getting-started).
- **Kendo UI for Angular PDFViewer** (`@progress/kendo-angular-pdfviewer` 27.0.0, 1 December
  2026). An Angular component for Angular 21 and 22, built on PDF.js 6.5.438 through
  `@progress/kendo-pdfviewer-common`, with `@progress/kendo-licensing` as a peer dependency.
  15,664 downloads a week. [Getting started](https://www.telerik.com/kendo-angular-ui/components/pdfviewer/get-started),
  [purchase page](https://www.telerik.com/purchase/kendo-ui).
- Others in the same market include ComPDF, Foxit and MESCIUS.

Prices change often, so follow the vendor links rather than any figure quoted secondhand.

**When a paid SDK is the right choice.** Pay when the PDF itself has to change in ways a PDF.js
viewer can't manage: redaction that removes the content underneath, signing with a certificate and
validating those signatures, designing new form fields, editing existing text and images, or
opening Word, Excel and CAD files in the same viewer. Pay as well when your organization needs a
support contract with response times, compliance paperwork such as SOC 2 reports, or a vendor that
answers for the component. EmbedPDF now covers redaction, certificate signing and form design for
free on Angular 20.2 and later, so test it before buying for those three alone.

## Side by side

All figures from the npm registry, read on 16 December 2026. Downloads are for 8 to
14 December 2026.

| | ng2-pdfjs-viewer | ngx-extended-pdf-viewer | ng2-pdf-viewer | EmbedPDF (Angular) | pdfjs-dist |
| --- | --- | --- | --- | --- | --- |
| Kind | Full viewer | Full viewer | Page renderer | Full viewer or headless parts | Engine library |
| Licence | Apache-2.0 | Apache-2.0 | MIT | Apache-2.0 | Apache-2.0 |
| Engine | PDF.js 6.5.438 (Mozilla release) | PDF.js fork 6.5.1534 (from 6.5.438) | `pdfjs-dist ^6.5.438` | PDFium, WebAssembly | PDF.js |
| Angular peer range | `>=16.0.0` | `>=19.0.0 <23.0.0` | `>=17.0.0` | `>=20.2.0 <23.0.0` | none |
| Latest version | 26.8.0 (16 Dec 2026) | 32.1.4 (3 Dec 2026) | 11.1.0 (9 Dec 2026) | 3.7.0 (15 Dec 2026) | 6.5.438 (1 Nov 2026) |
| Downloads, one week | 69,303 | 430,325 | 381,906 | 1,080 + 1,303 | 68,158,864 (all frameworks) |
| Unpacked size | 9.2 MB | 56.9 MB | 0.15 MB + `pdfjs-dist` | 0.19 MB + `@embedpdf/viewer` (37.2 MB) | 37.6 MB |
| Runs in | Same-origin iframe | Your page | Your page | Your page, engine in a Web Worker | Your page |
| Component style | NgModule, decorator inputs | NgModule, signal inputs | Standalone, signal inputs | Standalone, signals | None |
| Oldest browsers it names | Safari and iOS 17, about Chrome 125 | Safari 13.1, iOS 13.4, Chrome 80 (legacy bundle) | Not stated for 11.1.0 | Safari 17, Chrome 114, Firefox 125 | See Mozilla's FAQ |
| Redaction, certificate signing, form design | No | No | No | Yes | No (build it) |

## Where ng2-pdfjs-viewer fits

Pick it when you want Mozilla's own viewer interface, as Mozilla ships it, inside an Angular app
anywhere from version 16 to 22, with no licence key and no service to call. Its declared range
starts at Angular 16; ngx-extended-pdf-viewer's starts at 19, EmbedPDF's at 20.2 and Kendo UI's at
21. The features PDF.js doesn't ship (read-aloud, the AI assistant, watermarks, a pop-out window)
are part of the package.

It has weak spots, and you should know them before choosing it:

- **An iframe sits between your app and the viewer.** You style it through `theme`, the color
  inputs and `customCSS`, not your global stylesheet. Methods return Promises that wait until the
  viewer is ready. Keyboard shortcuts act when focus is inside the frame. For host DOM on each
  page there is [`pageOverlayTpl`](../features/custom-ui), not direct access.
- **Files on another origin download in full before the first page shows.** Since 26.8.0 the
  component fetches such a URL itself, which needs CORS headers from that server; the same applies
  when you set `httpHeaders` or `withCredentials`. Same-origin URLs stream with range requests
  (see [large PDF files](./large-pdf-files)).
- **Newer browsers only.** Safari and iOS 17 or later, and about Chrome 125. There is no legacy
  bundle; on older Safari the component reports `UnsupportedBrowser` through `onDocumentError`.
  ngx-extended-pdf-viewer reaches much older browsers.
- **The Angular API is an NgModule with decorator inputs,** not a standalone component with signal
  inputs. The signals entry point reads viewer state; it doesn't replace the inputs.
- **No redaction, certificate signing, form designer or XFA data binding,** and no regex search,
  print ranges, page-to-image export or page operations from code. The page panel handles
  reorder, delete, extract and merge for the reader.
- **Support is me,** through GitHub issues, Discussions and email. There is no paid support plan.

If those limits don't touch your app, [Display a PDF in Angular](./display-pdf-in-angular) is the
shortest working setup.

## How these figures were collected

Every number above was read on 16 December 2026 with plain requests to public endpoints.
Dates are npm publish dates.

- **Version, licence, peer dependencies, size:** `https://registry.npmjs.org/<package>/latest`,
  for example [ng2-pdfjs-viewer](https://registry.npmjs.org/ng2-pdfjs-viewer/latest),
  [ngx-extended-pdf-viewer](https://registry.npmjs.org/ngx-extended-pdf-viewer/latest),
  [ng2-pdf-viewer](https://registry.npmjs.org/ng2-pdf-viewer/latest),
  [@embedpdf/viewer-angular](https://registry.npmjs.org/@embedpdf%2Fviewer-angular/latest),
  [@embedpdf/angular](https://registry.npmjs.org/@embedpdf%2Fangular/latest) and
  [pdfjs-dist](https://registry.npmjs.org/pdfjs-dist/latest).
- **Publish dates and release counts:** the full package document, `https://registry.npmjs.org/<package>`.
- **Weekly downloads:** `https://api.npmjs.org/downloads/point/last-week/<package>`, which covered
  8 to 14 December 2026, for example
  [ng2-pdfjs-viewer](https://api.npmjs.org/downloads/point/last-week/ng2-pdfjs-viewer) and
  [ngx-extended-pdf-viewer](https://api.npmjs.org/downloads/point/last-week/ngx-extended-pdf-viewer).
- **Share of downloads on the current major:** `https://api.npmjs.org/versions/<package>/last-week`.
- **Input and output counts and engine build for ngx-extended-pdf-viewer:** the typings and
  `pdfjs-provenance.json` inside the published 32.1.4 package.
- **Browser support, features and CSP statements:** each project's own README or docs, linked in
  its section.

If something here is out of date or unfair to a project, open an issue or a pull request and I'll
correct it.
