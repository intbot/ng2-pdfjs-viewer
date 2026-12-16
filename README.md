<div align="center">

<img src="https://raw.githubusercontent.com/intbot/ng2-pdfjs-viewer/master/lib/pdf-viewer-banner.png" alt="#1 AI-enabled Angular PDF viewer* — ng2-pdfjs-viewer: feature-rich and comprehensive. 9M+ downloads, 0 runtime dependencies, 8 years (since 2018), Angular 16–22. *Of three open-source Angular PDF viewer packages on npm compared on 24 Nov 2026, the only one with a built-in AI assistant." width="880" />

# ng2-pdfjs-viewer

**A complete PDF experience in one Angular component — view, annotate, sign, fill forms, search, and read aloud, powered by Mozilla PDF.js.**

Free and open source under Apache-2.0 · Angular 16 to 22 · Mozilla PDF.js 6.5.438 · no runtime dependencies

[![total downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fangularpdf.com%2Fapi%2Fdownloads&style=flat-square)](https://www.npmjs.com/package/ng2-pdfjs-viewer)
[![npm version](https://img.shields.io/npm/v/ng2-pdfjs-viewer?style=flat-square&logo=npm&color=2563eb)](https://www.npmjs.com/package/ng2-pdfjs-viewer)
[![downloads / month](https://img.shields.io/npm/dm/ng2-pdfjs-viewer?style=flat-square&color=f97316)](https://www.npmjs.com/package/ng2-pdfjs-viewer)
[![runtime dependencies](https://img.shields.io/badge/runtime%20deps-0-success?style=flat-square)](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/BILL-OF-MATERIALS.md)
[![types](https://img.shields.io/npm/types/ng2-pdfjs-viewer?style=flat-square)](https://www.npmjs.com/package/ng2-pdfjs-viewer)
[![CodeQL](https://github.com/intbot/ng2-pdfjs-viewer/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/intbot/ng2-pdfjs-viewer/security/code-scanning)
[![Angular](https://img.shields.io/badge/Angular-%3E%3D16-red?style=flat-square&logo=angular)](https://angular.dev)
[![PDF.js](https://img.shields.io/badge/PDF.js-6.5.438-green?style=flat-square&logo=mozilla)](https://github.com/mozilla/pdf.js)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/LICENSE)
[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.21584053-blue?style=flat-square)](https://doi.org/10.5281/zenodo.21584053)
[![stars](https://img.shields.io/github/stars/intbot/ng2-pdfjs-viewer?style=flat-square&logo=github)](https://github.com/intbot/ng2-pdfjs-viewer)
[![Open in StackBlitz](https://img.shields.io/badge/Open%20in-StackBlitz-1389FD?style=flat-square&logo=stackblitz&logoColor=white)](https://stackblitz.com/github/intbot/ng2-pdfjs-viewer/tree/master/examples/quickstart)
[![Edit on CodeSandbox](https://img.shields.io/badge/Edit%20on-CodeSandbox-151515?style=flat-square&logo=codesandbox&logoColor=white)](https://codesandbox.io/p/sandbox/github/intbot/ng2-pdfjs-viewer/tree/master/examples/quickstart)

[**Documentation**](https://angularpdf.com/) · [**API reference**](https://angularpdf.com/docs/api/component-inputs) · [**Live demo**](https://demo.angularpdf.com/) · [**Showcase**](https://angularpdf.com/showcase) · [**Changelog**](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CHANGELOG.md)

⭐ **Find it useful? [Star it on GitHub](https://github.com/intbot/ng2-pdfjs-viewer)** — it helps more Angular developers discover it.

📧 **Stuck, or have a question?** Email me at [codehippie1@gmail.com](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer). I read every message.

</div>

---

Drop a production PDF viewer into any Angular app with a single tag. ng2-pdfjs-viewer wraps
**PDF.js 6** in one declarative `<ng2-pdfjs-viewer>` component: rendering, navigation,
search, printing, theming, annotations, e-signatures, AcroForms, read-aloud, and a bring-your-own
AI assistant — all driven by typed `@Input()`s and `@Output()` events, no iframe plumbing of your own.

Shipping since **2018**, **9M+ downloads**, mobile-first, and built & verified on **Angular 22**
with a `>=16` peer range: one package covers Angular 16 through 22.

From France's data-protection regulator to Switzerland's federal tech institute, it's in
production on five continents — [see who's using it ↓](#-used-in-production).

```bash
npm install ng2-pdfjs-viewer
```

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
```

That's the whole integration. [Wire up the assets](#-quick-start) and you have a full viewer.

## 🌍 Used in production

National regulators, public universities, research infrastructure, and fintech platforms render
PDFs with ng2-pdfjs-viewer — on five continents. Among them:

| | |
|---|---|
| <img src="https://flagcdn.com/20x15/ch.png" width="20" alt="Switzerland"> **EPFL** | Switzerland's federal institute of technology — the Infoscience research portal |
| <img src="https://flagcdn.com/20x15/fr.png" width="20" alt="France"> **CNIL** | France's national data-protection authority |
| <img src="https://flagcdn.com/20x15/fi.png" width="20" alt="Finland"> **Finnish National Agency for Education** | the country's open learning-materials library (AOE) |
| <img src="https://flagcdn.com/20x15/au.png" width="20" alt="Australia"> **AuScope** | Australia's national geoscience research infrastructure |
| <img src="https://flagcdn.com/20x15/es.png" width="20" alt="Spain"> **Spain's Ministry of Culture** | the Travesía cultural-heritage platform |
| <img src="https://flagcdn.com/20x15/us.png" width="20" alt="United States"> **University of Virginia** | the Supporting Transformative Autism Research (DRIVE) program |

Part of **9M+ installs** worldwide. [See the full showcase →](https://angularpdf.com/showcase)
Using it too? Leave one line in [Who's using ng2-pdfjs-viewer?](https://github.com/intbot/ng2-pdfjs-viewer/discussions/450).

## ✨ Highlights

| | |
|---|---|
| 📄 **View anything** | Crisp, high-fidelity rendering, zoom, navigation, thumbnails, outline, printing — embedded, in a new tab, or a popout window. |
| ✍️ **Annotate & sign** | Highlight, draw, free-text, and stamp editors; opt-in draw/type/upload **signature** editor and threaded comments. Export and restore edits for a full server round-trip. |
| 🧾 **Fill forms** | Two-way AcroForm binding — read and write field values from your component, save the filled document as a blob. |
| 🔎 **Search in code** | Programmatic `search()` with totals, per-page counts, and next/previous navigation — build your own find UI. |
| 🤖 **AI assistant (BYO)** | Point it at any OpenAI-compatible endpoint (OpenAI, Azure, Ollama, vLLM…). Answers cite pages and click through. **The library never calls an AI service on its own.** |
| 🔊 **Read aloud** | Browser speech synthesis reads sentence by sentence, highlighting the spoken text and reporting progress. |
| 🗂️ **Organize pages** | Reorder, delete, cut/copy/paste, extract, and merge pages in the viewer's "Manage pages" panel. |
| 🎨 **Make it yours** | CSS-variable theming, true dark-mode page rendering, and your own Angular templates for the toolbar, sidebar, and per-page overlays — or go `chromeless` to hide the chrome for an embedded, pages-only view. |
| 🛡️ **Protect content** | Block print/download, disable selection, and stamp watermarks (honest client-side deterrence — not DRM). |
| ♿ **Accessible** | Screen-reader friendly, tagged-PDF aware, keyboard navigable — with a [WCAG / EAA guide](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/lib/ACCESSIBILITY.md). |

→ Explore every feature with live code on the **[documentation site](https://angularpdf.com/)** and **[demo](https://demo.angularpdf.com/)**.

## 🚀 Quick start

**1. Install**

```bash
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and adds the PDF.js assets entry to `angular.json` for you, so you
can skip step 4. Plain `npm install ng2-pdfjs-viewer` works too; then do step 4 by hand.

**2. Import the module** (in an `NgModule`, or in a standalone component's `imports`)

```typescript
import { PdfJsViewerModule } from "ng2-pdfjs-viewer";

@NgModule({
  imports: [BrowserModule, PdfJsViewerModule],
})
export class AppModule {}
```

**3. Use the component**

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [theme]="'dark'"></ng2-pdfjs-viewer>
```

**4. Serve the PDF.js assets** (already done if you used `ng add`): add them to your `angular.json` `assets` array:

```json
{
  "glob": "**/*",
  "input": "node_modules/ng2-pdfjs-viewer/pdfjs",
  "output": "/assets/pdfjs"
}
```

> **Browser support:** PDF.js 6 targets current browsers. Safari and iOS are supported from
> version 17, tested on real devices from iOS 17.0 to 18.5. On Safari and iOS 16 or older PDF.js 6
> cannot run; the viewer stops loading and fires `onDocumentError` with
> `name: 'UnsupportedBrowser'`, so your app decides what those users see.

> **Production note:** PDF.js 6 ships ES modules (`.mjs`), localization (`.ftl`), and WebAssembly
> (`.wasm`) assets. Make sure your web server returns the correct MIME types for them — see the
> [deployment guide](https://angularpdf.com/docs/getting-started) for the
> nginx/IIS snippets.

## 🧩 What you can build

A few of the things the component makes one-liners. Full, runnable versions live in the
[feature guides](https://angularpdf.com/docs/features/overview).

**Annotate, sign, and save the result**

```html
<ng2-pdfjs-viewer
  #viewer
  pdfSrc="assets/contract.pdf"
  [(annotationEditor)]="mode"
  [enableSignatureEditor]="true">
</ng2-pdfjs-viewer>
```
```typescript
// Later: hand the annotated + signed document to your upload
const blob = await this.viewer.getDocumentAsBlob();
```

**Bring your own AI assistant**

```html
<ng2-pdfjs-viewer pdfSrc="assets/report.pdf" [aiAssistantConfig]="ai"></ng2-pdfjs-viewer>
```
```typescript
ai = { endpoint: "https://api.openai.com/v1/chat/completions", apiKey: "…", model: "gpt-4o" };
// Answers cite pages as [p.3] and click through. Your endpoint, your keys.
```

**Replace the toolbar with your own**

```html
<ng2-pdfjs-viewer pdfSrc="assets/doc.pdf" [customToolbarTpl]="myToolbar"></ng2-pdfjs-viewer>

<ng-template #myToolbar let-viewer>
  <button (click)="viewer.goToPage(1)">First page</button>
  <button (click)="viewer.startReadAloud()">▶ Read aloud</button>
</ng-template>
```

**Embed just the pages (chromeless)**

```html
<ng2-pdfjs-viewer pdfSrc="assets/doc.pdf" [chromeless]="true"></ng2-pdfjs-viewer>
```

One switch hides the toolbar and sidebar so the iframe shows only the scrolling
pages — handy for inline previews. It's shorthand for `[showToolbar]="false"` +
`[showSidebar]="false"` and overrides them without touching those bindings, so
flip it off and your toolbar comes back. (There's still an iframe; reach for
`pageOverlayTpl` when you need per-page host DOM.)

## 📚 Documentation

The README is the front door — the deep reference lives on the docs site and stays in sync with each release.

| | |
|---|---|
| 🏁 [Getting started](https://angularpdf.com/docs/getting-started) | Install, assets, first viewer, production deployment |
| 🧭 [Feature guides](https://angularpdf.com/docs/features/overview) | Annotation, forms, search, AI, read-aloud, custom UI, protection, and more |
| 🔧 [API reference](https://angularpdf.com/docs/api/component-inputs) | Every `@Input()`, `@Output()`, and method, with types |
| ♿ [Accessibility](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/lib/ACCESSIBILITY.md) | Screen readers, tagged PDFs, keyboard nav, WCAG / EAA |
| 🖥️ [Server-side examples](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/Server-Side-Examples.md) | Streaming, authenticated fetch, signed URLs |
| 📝 [Changelog](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CHANGELOG.md) | What changed, and behavior notes when upgrading |

The component exposes **100+ inputs**, **37 events**, and **25+ Promise-returning methods**.
The [API reference](https://angularpdf.com/docs/api/component-inputs) is the
complete, typed list.

## 🔌 Loading documents

`pdfSrc` accepts a URL (relative, absolute or `data:`), a `Blob`, a `Uint8Array`, or an
`ArrayBuffer`. A URL on another origin, such as S3 or a CDN, loads when its server sends CORS
headers: the component downloads it with `fetch()` and hands the viewer a blob, so a strict
Content-Security-Policy needs that origin in `connect-src`. (25.0.0 to 26.7.0 refused such URLs.)
For protected documents, attach credentials and track progress:

```html
<ng2-pdfjs-viewer
  [pdfSrc]="url"
  [httpHeaders]="{ Authorization: 'Bearer ' + token }"
  [withCredentials]="true"
  (onProgress)="loaded = $event"
  (onPasswordPrompt)="onPasswordNeeded()">
</ng2-pdfjs-viewer>
```

For large files, linearize ("fast web view") and serve them from your app's origin with HTTP range
support, so the first pages render before the whole document downloads. A URL on another origin,
or one loaded with `httpHeaders` or `withCredentials`, is downloaded in full first. Details in the
[loading guide](https://angularpdf.com/docs/features/loading-documents).

When a load fails, the viewer shows PDF.js's message in an overlay (since 26.8.0; earlier 26.x
releases showed nothing unless `errorOverride` was set) and fires `onDocumentError`. Set `[showErrorOverlay]="false"` if your app
shows its own message. Missing PDF.js assets, or assets left over from another release, are
reported too: a `ViewerAssetsError` through `onDocumentError` instead of a spinner that never
stops, and `onViewerAssetsMismatch` when the served assets and the installed package are
different versions.

## 🛡️ Security

The viewer runs in a **same-origin iframe** with an allowlisted `sandbox`, and the host↔viewer
`postMessage` bridge checks `event.source` in both directions. PDF links open in a new tab by
default (`externalLinkTarget`), and `pdfJsOptions` only forwards an allowlisted set of PDF.js
options. The package ships with **npm provenance** and is tracked by an
[OpenSSF Scorecard](https://scorecard.dev/viewer/?uri=github.com/intbot/ng2-pdfjs-viewer).
Report vulnerabilities via [SECURITY.md](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/SECURITY.md).

## 🤝 Contributing

Issues and PRs are welcome. To run the library against the demo app locally:

```bash
git clone https://github.com/intbot/ng2-pdfjs-viewer.git
cd ng2-pdfjs-viewer
test.bat          # build the lib, link it, and serve the demo on http://localhost:4200
```

See [CONTRIBUTING.md](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CONTRIBUTING.md) for the full setup, and look for
[`good first issue`](https://github.com/intbot/ng2-pdfjs-viewer/labels/good%20first%20issue) to get started.

## 🏗️ Showcase

Shipped something with ng2-pdfjs-viewer? The quickest way to tell me is a one-line comment in [Who's using ng2-pdfjs-viewer?](https://github.com/intbot/ng2-pdfjs-viewer/discussions/450): the company or project, and what the viewer does there. You can also [add it to the showcase](https://angularpdf.com/showcase) with a link and a screenshot.

Using it somewhere that won't show up in public code — an internal tool, a hospital system, a government portal? I'd like to hear about it: email **codehippie1@gmail.com** with a line about what you're building. Teams in healthcare, finance, education, and public-sector software already have. (Bugs and feature requests are best filed as [an issue](https://github.com/intbot/ng2-pdfjs-viewer/issues).)

## 📄 License

[Apache-2.0](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/LICENSE). Use, modify, self-host, or ship it inside a commercial product — the Apache 2.0 grant is perpetual, irrevocable, and carries an express patent license.

## 🙏 Acknowledgments

Built on the excellent [Mozilla PDF.js](https://github.com/mozilla/pdf.js), and shaped over the
years by a community of contributors and 9M+ downloads' worth of real-world use.

---

<div align="center">

[Documentation](https://angularpdf.com/) · [Live demo](https://demo.angularpdf.com/) · [npm](https://www.npmjs.com/package/ng2-pdfjs-viewer) · [Issues](https://github.com/intbot/ng2-pdfjs-viewer/issues)

</div>
