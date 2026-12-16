---
title: "PDF.js in Angular: pdfjs-dist directly or the full viewer"
description: "Use PDF.js in Angular 22: a tested pdfjs-dist component with a working worker setup, the errors you will meet, and when the full PDF.js viewer fits better."
sidebar_label: PDF.js in Angular
keywords: [pdf.js angular, use pdf.js in angular, pdfjs-dist angular, pdfjs-dist angular 22, pdf.js worker angular, GlobalWorkerOptions.workerSrc angular, setting up fake worker failed, pdfjs-dist ssr angular]
---

# PDF.js in Angular: pdfjs-dist directly or the full viewer

Mozilla's PDF.js reaches an Angular app in one of two ways.

- **`pdfjs-dist`, the library.** It parses a PDF and paints a page onto a canvas you give it.
  Scrolling, zoom, text selection, search, a toolbar and printing are yours to build.
- **The PDF.js viewer, the application.** It is the full reader Mozilla builds on that library,
  with a toolbar, thumbnails, search, forms and an annotation editor. ng2-pdfjs-viewer bundles it
  and runs it inside an Angular component.

I maintain ng2-pdfjs-viewer, so weigh my opinions with that in mind. Both routes are on this page,
and the first one has a component you can copy.

## Route 1: `pdfjs-dist` directly

This component draws one page of a PDF onto a canvas. It was built and run in an Angular 22.3 app
(no zone.js) with `pdfjs-dist` 6.5.438, the same engine version ng2-pdfjs-viewer 26.8.0 bundles:
as a production build, under `ng serve`, and in a second Angular 22.3 app with `@angular/ssr`. In
headless Chrome the page appeared within 0.8 s of navigation, at device pixel ratios of 1 and 2.

```bash
npm install pdfjs-dist@6.5.438
```

PDF.js does its parsing in a web worker, and the worker is a separate file. Copy it into your
build with an entry in the `assets` array of `angular.json`:

```json title="angular.json (build options)"
"assets": [
  { "glob": "**/*", "input": "public" },
  { "glob": "pdf.worker.min.mjs", "input": "node_modules/pdfjs-dist/build", "output": "/assets/pdfjs-dist" }
]
```

```typescript title="src/app/pdf-page.ts"
import { Component, DestroyRef, ElementRef, afterNextRender, inject, input, viewChild } from '@angular/core';
import type { PDFDocumentLoadingTask } from 'pdfjs-dist';

@Component({
  selector: 'app-pdf-page',
  template: `<canvas #canvas></canvas>`,
})
export class PdfPage {
  readonly src = input.required<string>();
  readonly pageNumber = input(1);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private loadingTask?: PDFDocumentLoadingTask;

  constructor() {
    // Browser only, after the canvas exists. Nothing here runs during SSR.
    afterNextRender(() => this.render());
    // Ends the worker and frees the document's memory.
    inject(DestroyRef).onDestroy(() => this.loadingTask?.destroy());
  }

  private async render() {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'assets/pdfjs-dist/pdf.worker.min.mjs',
      document.baseURI,
    ).href;

    this.loadingTask = pdfjs.getDocument({ url: this.src() });
    const pdf = await this.loadingTask.promise;
    const page = await pdf.getPage(this.pageNumber());

    const scale = 1.5;
    const ratio = window.devicePixelRatio || 1;
    const viewport = page.getViewport({ scale: scale * ratio });
    const canvas = this.canvas().nativeElement;
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;

    await page.render({ canvas, viewport }).promise;
  }
}
```

```html
<app-pdf-page src="assets/report.pdf" />
```

Why it is written this way:

- **`import()` inside `afterNextRender`.** The callback runs only in the browser, after the canvas
  is in the DOM, so a server render never touches PDF.js. The dynamic import also keeps PDF.js out
  of your initial bundle: the build reported a 115 KB initial bundle and a separate 447 KB chunk
  for PDF.js (raw sizes; the CLI estimated 112 KB for that chunk after compression). In a build
  where another component imported `pdfjs-dist` statically, the same 447 KB moved into the initial
  bundle.
- **An absolute worker URL.** `new URL(..., document.baseURI)` follows your `<base href>`, so the
  app can live under a sub-path. A plain `'assets/...'` string loads too, but when anything goes
  wrong PDF.js retries it with `import()`, which reads it as a package name and reports a
  misleading error (see the table below).
- **`getDocument({ url })`.** With the 6.5 typings, passing the string on its own fails to compile:
  `TS2559: Type 'string' has no properties in common with type 'DocumentInitParameters'`.
- **The device pixel ratio.** The canvas gets real pixels for the screen and CSS scales it back.
  At a ratio of 2 the test canvas was 1836 × 2376 pixels, displayed 918 pixels wide.
- **`destroy()` on the way out.** It cancels any request still running, destroys the document and
  terminates the worker that `getDocument()` started.

The component renders once. If `src` can change while it is on screen, destroy the old loading
task and render again from an `effect()`; I left that out to keep the example short.

### The errors you will meet

All of these came up while building the component above.

| What you see | Cause | Fix |
|---|---|---|
| `Warning: Setting up fake worker.` followed by `Failed to load module script: ... MIME type of "text/html"` | The worker URL reached your app's `index.html` fallback: the file was never copied | Add the `assets` entry. If you wrote `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`, Angular's application builder leaves that expression as it is and emits no worker file, so it fails this way |
| The same, with `MIME type of "application/octet-stream"` | The server sends `.mjs` files with the wrong type | Serve `.mjs` as `text/javascript`. [Getting started](../getting-started#production-issues) has nginx and IIS snippets |
| `Setting up fake worker failed: "Failed to resolve module specifier 'assets/pdfjs-dist/pdf.worker.min.mjs'"` | A relative `workerSrc`, and the worker failed to load for one of the reasons above | Use an absolute URL as the component does, then read the error again |
| `TS2559` on `getDocument(url)` | 6.5 typings | `getDocument({ url })` |
| With SSR, the server logs `unhandledRejection Error: Setting up fake worker failed: "Cannot find package 'assets' ..."` when it renders the page | `getDocument()` is called from the constructor or `ngOnInit`, which also run on the server | Move the work into `afterNextRender` |
| With SSR, the server warns "Please use the legacy build in Node.js environments" | A static `import * as pdfjs from 'pdfjs-dist'` evaluates PDF.js on the server | Import it dynamically in browser-only code |

The last two came from a deliberately naive component, added to the SSR app for comparison. With
only the component above, the same server logged nothing and the page painted after hydration.

### What you still have to build

One canvas is the start. For a reading experience on `pdfjs-dist` you add, at least: a scroll
container that renders pages as they come into view and frees them as they leave; a text layer
over each canvas (`TextLayer` in `pdfjs-dist`) so text can be selected and found; zoom that
re-renders at the new scale; link handling; and printing. `pdfjs-dist/web/pdf_viewer.mjs` ships
PDF.js's own building blocks for this (a page viewer, an event bus, a find controller and a link
service) if you want them without the iframe. That middle route was not tested for this page.

## Route 2: the full viewer through ng2-pdfjs-viewer

The other route takes Mozilla's finished viewer and wraps it:

```bash
ng add ng2-pdfjs-viewer
```

```html
<ng2-pdfjs-viewer pdfSrc="assets/report.pdf"></ng2-pdfjs-viewer>
```

[Display a PDF in Angular](./display-pdf-in-angular) walks through that setup. What you get is
PDF.js's own reader: the toolbar, thumbnails and outline, find, zoom and rotation, printing,
[form filling](../features/forms), the [annotation editor](./annotations-in-angular) (signatures
and comments are opt-in), the password prompt and keyboard navigation. Angular inputs, outputs and
Promise-based methods drive it.

What that means in practice:

- **The engine is Mozilla's release.** The package's `pdfjs/` folder holds PDF.js 6.5.438 from
  Mozilla's release, minified when the package is built, plus one script and one stylesheet of
  the package's own, linked from the viewer page, that connect it to the component. The package
  ships a CycloneDX `sbom.json` that lists the engine as `pkg:github/mozilla/pdf.js@v6.5.438`, so
  tools that read an SBOM see the PDF.js version. `npm audit` doesn't: it reads your dependency
  tree, where the engine is part of ng2-pdfjs-viewer, not a package of its own. Engine upgrades
  arrive as releases of this package; the changelog says when the bundled version changes (26.5.0
  moved to 6.4.299 for Mozilla's security fixes, 26.6.0 to 6.5.438).
- **There is an iframe between your app and the viewer.** The viewer page runs in a same-origin
  iframe, and the component talks to it with `postMessage`. Your global CSS doesn't reach inside,
  so styling goes through the component: `theme`, colour inputs and `customCSS`, described in
  [Theming](../features/theming). DOM events inside the frame don't bubble to your app; the
  component re-emits PDF.js's events as outputs such as `(onPageChange)`. Methods return Promises
  because each call crosses the frame. For your own markup on top of each page there is
  `pageOverlayTpl` ([Custom UI](../features/custom-ui)).
- **It downloads more.** Showing page 1 of the same 3-page test PDF fetched 31 files, 3.07 MB
  uncompressed, through the component. The `pdfjs-dist` component above needed about 1.85 MB. The
  worker is the largest file in both: 1.27 MB for `pdf.worker.min.mjs` from `pdfjs-dist`, 1.23 MB
  for the package's `pdf.worker.mjs`.

## Which one to pick

Use `pdfjs-dist` directly when:

- you want pages drawn into your own layout, such as a thumbnail, a one-page preview or a PDF
  inside a card, with no viewer interface;
- you need full control of the DOM and CSS, with no iframe;
- download size matters more than features: about 1.85 MB against 3.07 MB in the test above.

Use the full viewer when readers will read: scroll a long document, search it, zoom, fill a form,
annotate, sign or print. Each of those exists in PDF.js's viewer already, and rebuilding them on
`pdfjs-dist` is a project of its own. That trade is the reason ng2-pdfjs-viewer exists.

## Next

- [Display a PDF in Angular](./display-pdf-in-angular): the shortest setup for the viewer.
- [Large PDF files](./large-pdf-files): range requests and load times. The PDF.js loading
  behaviour measured there applies to both routes.
- [Server-side rendering](./server-side-rendering): how the viewer behaves under SSR.
