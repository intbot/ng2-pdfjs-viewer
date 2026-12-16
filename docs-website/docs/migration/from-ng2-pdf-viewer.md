---
title: "ng2-pdf-viewer alternative: migrate to ng2-pdfjs-viewer"
description: "How to migrate from ng2-pdf-viewer to ng2-pdfjs-viewer: an input and event mapping checked against ng2-pdf-viewer 11.1.0, the assets step, and when to stay."
sidebar_label: From ng2-pdf-viewer
keywords: [ng2-pdf-viewer alternative, migrate ng2-pdf-viewer, ng2-pdf-viewer vs ng2-pdfjs-viewer, ng2-pdf-viewer toolbar, ng2-pdf-viewer 11, angular pdf viewer with toolbar, angular pdf viewer migration]
---

# Coming from ng2-pdf-viewer: an alternative with the full PDF.js toolbar

`ng2-pdf-viewer` renders a PDF onto a canvas inside your component and leaves the interface to
you. `ng2-pdfjs-viewer` embeds the full Mozilla PDF.js viewer in an iframe, so the toolbar, the
sidebar and the editors come with it instead of being something you build. Both are single
Angular components that take a source and emit load and page events, which keeps the move short.

Where `ng2-pdf-viewer` stands today matters for this decision. After 10.4.0 on 1 December 2024,
its next release was 11.0.0 on 3 December 2026, followed by 11.1.0 on 9 December 2026. Version 11
is a standalone component with signal inputs for Angular 17 and later, and 11.1.0 depends on
`pdfjs-dist ^6.5.438`, the same PDF.js release that `ng2-pdfjs-viewer` 26.8.0 bundles. Both
libraries now ship a current engine, so the engine isn't what separates them. Scope is.

This guide says when the move is worth making, maps the inputs and events you already use, and
covers the one setup step that is different. The mapping was checked against the
`ng2-pdf-viewer` 11.1.0 README and typings.

## Stay or move

**When to stay on `ng2-pdf-viewer`.** Stay if what you need is pages drawn into your own layout
with your own controls around them. Its template is a single container `div` with no iframe.
Version 11 is a standalone component, its README documents zoneless support, and it needs no
assets entry in `angular.json`. It also hands you PDF.js objects directly: `(after-load-complete)`
emits the `PDFDocumentProxy`, and the component exposes `eventBus`, `pdfViewer` and
`pdfFindController`. If you've already built a toolbar you like on top of that, moving buys you
little.

**When moving makes sense.** Move when you want the PDF.js viewer interface and not only a
renderer: the toolbar, the find bar, the thumbnail and outline sidebar, annotation editors, form
filling, printing and download. `ng2-pdf-viewer`'s README documents rendering, zoom, rotation and
a search hook through `eventBus`; the controls are yours to write. Here they arrive built, and
you configure them with inputs. The costs are real, though. The viewer lives in an iframe, so you
style it through `theme`, `customCSS` and the theming inputs, not your global stylesheet. There
is an assets folder to serve. And the component comes in a module (`PdfJsViewerModule`), not as
a standalone import.

## Install

```bash
npm uninstall ng2-pdf-viewer
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and adds the assets entry described in the next section.
`ng2-pdfjs-viewer` ships the PDF.js worker and viewer as bundled assets, so you do not install or
pin `pdfjs-dist` separately.

Then swap the import. The module goes in an `NgModule`'s `imports` or in a standalone
component's `imports`:

```typescript
// Before, ng2-pdf-viewer 11: a standalone component
import { PdfViewerComponent } from 'ng2-pdf-viewer';
// Before, ng2-pdf-viewer 10 and earlier: a module
import { PdfViewerModule } from 'ng2-pdf-viewer';

// After
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';
```

`ng2-pdfjs-viewer` 26.8.0 supports Angular 16 to 22.

## The one real difference: serve the assets

`ng2-pdf-viewer` takes PDF.js from the `pdfjs-dist` npm dependency and, by default, loads the
worker from `cdn.jsdelivr.net`; its README shows how to point `window.pdfWorkerSrc` at your own
copy. `ng2-pdfjs-viewer` serves the viewer page, the worker, the fonts and the character maps
from your own origin, so it needs a folder in your build output. `ng add` writes this entry for
you. With a plain `npm install ng2-pdfjs-viewer`, add it to `angular.json` once:

```json
"assets": [
  { "glob": "**/*", "input": "node_modules/ng2-pdfjs-viewer/pdfjs", "output": "/assets/pdfjs" }
]
```

Without it the viewer frame loads a 404, and this is the step most migrations get caught on.
The [Getting Started](../getting-started) guide also has the web server MIME types you need in
production.

## Template: before and after

```html
<!-- ng2-pdf-viewer -->
<pdf-viewer
  [src]="pdfSrc"
  [(page)]="page"
  [render-text]="true"
  [original-size]="false"
  (after-load-complete)="onLoaded($event)">
</pdf-viewer>
```

```html
<!-- ng2-pdfjs-viewer -->
<div style="height: 800px">
  <ng2-pdfjs-viewer
    [pdfSrc]="pdfSrc"
    [(page)]="page"
    (onDocumentLoad)="onLoaded($event)">
  </ng2-pdfjs-viewer>
</div>
```

Two things differ beyond the names. The viewer fills its container, so give the parent a
height. And the text layer is on by default (it is what powers search and selection), so there is
no `render-text` flag to set. `[(page)]` carries over as it is since 26.8.0; on 26.7.0 and
earlier, which have no `pageChange` output, write `[page]="page"` plus
`(onPageChange)="page = $event"`.

## Input and event mapping

| ng2-pdf-viewer | ng2-pdfjs-viewer | Note |
| --- | --- | --- |
| `[src]` | `[pdfSrc]` | A URL string, `Blob`, `Uint8Array` or `ArrayBuffer`. There is no PDF.js options object: for `{ url, withCredentials: true }` set `[withCredentials]="true"`, and put request headers in `[httpHeaders]`. A URL on another origin needs CORS headers, and the component downloads the whole file before the first page shows. |
| `[(page)]` | `[(page)]` | Since 26.8.0. On older releases use `[page]` + `(onPageChange)`, which carries the page number. |
| `[rotation]` | `[rotation]` | Degrees in steps of 90 in both. |
| `[zoom]` and `[zoom-scale]` | `[zoom]` | A named mode (`'auto'`, `'page-width'`, `'page-fit'`, `'page-actual'`), a scale factor such as `1.5` or `'1.5'`, or a percentage such as `'150%'`. A bare number above 25 is read as a percentage. Numbers are accepted since 26.8.0. It is not a multiplier on top of a fit mode. |
| `[original-size]`, `[fit-to-page]` | `[zoom]` | `'page-actual'` for the document's own size, `'page-width'` or `'page-fit'` to fit the container. The toolbar offers the same choices. |
| `[show-all]` | `[scroll]` | `'vertical'` (the default) scrolls through every page; `'page'` shows one page at a time. |
| `[render-text]`, `[render-text-mode]` | (on by default) | Selection and search work without a flag. PDF.js's `textLayerMode` option can be passed through `[pdfJsOptions]`. |
| `[external-link-target]` | `[externalLinkTarget]` | The same five values: `blank`, `none`, `self`, `parent`, `top`. |
| `[c-maps-url]` | (not needed) | The character maps are in the assets folder. |
| `(after-load-complete)` | `(onDocumentLoad)`, `(onPagesInit)` | `onDocumentLoad` carries the page count (since 26.8.0; no payload before that) and `onPagesInit` gives `{ pagesCount }`. The `PDFDocumentProxy` is not emitted; the PDF.js application object is reachable through the component's `PDFViewerApplication` property. |
| `(pages-initialized)` | `(onPagesInit)` | |
| `(page-rendered)` | `(onPageRendered)` | Per-page render, with `{ pageNumber }`. |
| `(error)` | `(onDocumentError)` | Load and render errors, with `{ message, name }`. |
| `(on-progress)` | `(onProgress)` | `{ loaded, total }`, but only when the component fetches the file itself, which it does when `[httpHeaders]` or `[withCredentials]` is set or the URL is on another origin. |
| `eventBus.dispatch('find', …)` | `search()` | Returns the total and per-page match counts. `searchNext()`, `searchPrevious()` and `clearSearch()` go with it. |

`[stick-to-page]`, `[autoresize]`, `[show-borders]` and `(text-layer-rendered)` have no
one-to-one input or output here. If your layout depends on one of them, test that part first.

The [API reference](../api/component-inputs) is the authoritative list of every input, output, and
method, including the ones with no `ng2-pdf-viewer` equivalent.

## What you no longer build yourself

`ng2-pdf-viewer` is a renderer; the UI and document features are yours to add. With
`ng2-pdfjs-viewer` these are part of the component:

- A toolbar and sidebar: page navigation, zoom, search, thumbnails, outline, print, download.
- [Annotation editing and eSign](../features/annotation-editing): highlight, text, draw, stamp, signature, and comment editors, saved and restored through your server.
- [Forms](../features/forms): two-way AcroForm binding and save.
- [Search](../features/search) with totals and per-page counts, [read-aloud](../features/read-aloud), and [page organization](../features/page-organization).
- Printing, theming, and [accessibility](../features/accessibility) (screen-reader text layer, keyboard navigation).

If all you need is a canvas that draws a PDF, `ng2-pdf-viewer` stays a reasonable fit. Move when the
list above is work you would otherwise write by hand.

## Next

- [Getting Started](../getting-started): the assets step in full
- [Angular PDF viewer overview](../angular-pdf-viewer): the capability map
- [API reference](../api/component-inputs): every input, output, and method
