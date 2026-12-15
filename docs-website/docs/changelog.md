# Changelog

This page highlights what's new. The full, version-by-version record (including patch releases) lives in [CHANGELOG.md](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CHANGELOG.md) on GitHub.

## Latest release

**26.8.0** brings back behaviour that worked up to 20.0.1 and broke when the package moved to stock PDF.js in 25.0.0. A `pdfSrc` URL on another origin loads again, as long as its server sends CORS headers (the component downloads the whole file before the first page shows, so a strict CSP needs that origin in `connect-src`). `zoom="150"` means 150% again, `onDocumentLoad` emits the page count, a failed load shows an error overlay by default (`[showErrorOverlay]="false"` turns it off), an `externalWindow` pop-up takes inputs, outputs and methods, and the 20.x names `nameddest`, `pagemode`, `rotatecw` and `rotateccw` work as deprecated aliases. It also fixes form data, which didn't work in 26.6.0 and 26.7.0, content protection, which was broken in 26.7.0, and server-side rendering, which no longer throws. New: `[(page)]` through a `pageChange` output, and missing or stale viewer assets now surface as a `ViewerAssetsError` and an `onViewerAssetsMismatch` event instead of an endless spinner. If you show your own load errors or handle `onDocumentLoad`, read the upgrade notes in [CHANGELOG.md](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CHANGELOG.md).

**26.7.0** adds `ng add ng2-pdfjs-viewer`, which writes the PDF.js assets entry into `angular.json` for you, and `pdfSrc` now accepts an `ArrayBuffer`. The published package no longer lists `tslib` as a dependency.

**26.6.1** is a documentation release: the README on npm is brought up to date and now invites questions by email. The code is the same as 26.6.0.

**26.6.0** moves the bundled engine to **PDF.js 6.5.438** (from 6.4.299), Mozilla's current stable release, with their fixes for JPEG 2000 images, form scripting and damaged files. The component API is unchanged, and Safari and iOS 17 are still covered.

**26.5.2** makes percentage zooms work after a document is showing: `setZoom('150%')` now zooms to 150%, the same as `'1.5'`.

**26.5.1** runs the viewer on Safari and iOS 17 and 18.0 to 18.3. PDF.js 6.4.299 uses JavaScript and CSS those versions lack, so the package now polyfills the JavaScript and flattens and backfills the stylesheet at build time. Safari and iOS 16 or older still can't run PDF.js 6.x; there the viewer stops loading and fires `onDocumentError` with `name: 'UnsupportedBrowser'`. It also fixes a numeric `zoom` set before the document's first view, which showed the page at a hundredth of the size.

**26.5.0** moved the bundled engine to **PDF.js 6.4.299** (from 6.0.227), which includes Mozilla's security fixes since 6.0.227, so upgrade from any earlier 26.x. It also ships a CycloneDX `sbom.json` in the package that lists the bundled PDF.js and its sub-components, and `customCSS` no longer needs a CSP nonce.

The current line upgrades the engine and turns the viewer into a full editing surface:

- **PDF.js 6.x bundled** (up from the 5.x line); existing component APIs are unchanged. The PDF.js 6 modern build raises the browser floor to Safari 18.4; since 26.5.1 the package polyfills it back to Safari and iOS 17. See [browser support](./getting-started.md).
- **Built and tested on Angular 22** (ng-packagr 22 / TypeScript 6); since 26.7.0 the peer range is `>=16`.
- **[Annotation editing & eSign](./features/annotation-editing)**: highlight, text, draw, stamp, plus opt-in signature and comment editors. `getAnnotations()`/`setAnnotations()` persistence and download-with-edits via `getDocumentAsBlob()`.
- **[Forms](./features/forms)**: `[(formData)]` two-way binding and programmatic field access.
- **[Search](./features/search)**, **[page organization](./features/page-organization)**, and **[read aloud](./features/read-aloud)** with sentence highlighting.
- **[AI assistant](./features/ai-assistant)**: your own OpenAI-compatible endpoint, with clickable page citations. The library never calls an AI service on its own.
- **[Custom toolbar, sidebar & overlays](./features/custom-ui)**, **[content protection](./features/content-protection)** with watermarks, **[authenticated loading](./features/loading-documents)**, true dark page rendering, and four new events (`onSidebarViewChanged`, `onLayersChanged`, `onNamedAction`, `onDocumentProperties`).

**Behavior changes to check when upgrading:** `showAnnotations` now defaults to `true`; external PDF links open in a new tab by default (`externalLinkTarget`, with `allow-popups` added to the iframe sandbox); `zoomChange` emits named presets (`page-fit`, `page-width`, `auto`) instead of raw numbers for preset zooms.

## v25: the ground-up rewrite

After years of incremental change, v25 rebuilt the component on modern Angular. The visible differences:

- **One event-driven action path.** Every method waits for a five-level readiness signal instead of polling with timeouts, which removed the race conditions that came from calling methods before the PDF finished loading.
- **Angular templates instead of HTML strings** for spinners, error states, and chrome, so custom UI keeps its bindings and goes through Angular's sanitizer.
- **A typed, Promise-based API** end to end.

It is a major release with breaking changes. The renamed inputs and methods:

| Old | New |
|-----|-----|
| `[startDownload]` | `[downloadOnLoad]` |
| `[startPrint]` | `[printOnLoad]` |
| `[errorHtml]` / `setErrorHtml()` | `[customErrorTpl]` |
| `[spinnerHtml]` / `setSpinnerHtml()` | `[customSpinnerTpl]` |

Template inputs replaced the HTML-string properties, several inputs were renamed for clarity, and some event payloads changed shape. The [migration guide](./migration/overview) walks through the upgrade from v20.
