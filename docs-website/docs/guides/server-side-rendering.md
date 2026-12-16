---
title: Server-side rendering (SSR) and hydration
description: "How ng2-pdfjs-viewer behaves with Angular SSR, prerendering and hydration: what the server renders, why client-only rendering is optional since 26.8.0, and the error 26.7.0 and earlier throw there."
sidebar_label: Server-side rendering
keywords: [angular ssr pdf viewer, ng2-pdfjs-viewer ssr, angular pdf viewer server-side rendering, angular hydration pdf viewer, angular prerender pdf viewer, window is not defined ng2-pdfjs-viewer, angular defer pdf viewer]
---

# Server-side rendering (SSR) and hydration

The viewer is a browser component. PDF.js runs inside an iframe and draws pages on a canvas, so a
server has nothing to render for it. Since 26.8.0 that is all that happens on the server: the
component renders its host element and an empty frame, touches neither `window` nor `document`,
and starts the viewer once the app runs in the browser. You can put `<ng2-pdfjs-viewer>` in a
server-rendered template as it is.

**26.7.0 and earlier throw on the server** (`ReferenceError: window is not defined` on every
render). On those versions, create the component in the browser only, with one of the patterns
below. On 26.8.0 they are optional; they still save the server the work of creating a component
it can't use.

What was checked: server renders on Angular 22.3 (`@angular/ssr`), 19.2 and 17.3, with 26.7.0 and
then 26.8.0, and a new `ng new --ssr` Angular 22 app loaded in headless Chrome. Since 26.8.0 the
unit tests also run the component's whole lifecycle with `window` and `document` absent. No test
builds a real SSR app.

## What the component does on a server

`ngOnInit`, `ngAfterViewInit` and `ngOnChanges` check for `window` and `document` and return early
when they are missing, and so do `refresh()` and the browser half of `ngOnDestroy`. The component
never tries to load a PDF on the server. Its template still renders. This is the server HTML of a
tag with a `pdfSrc`, with Angular's own attributes trimmed (captured on 26.7.0; the 26.8.0 template
renders the same elements when a source is set):

```html
<ng2-pdfjs-viewer pdfsrc="assets/sample.pdf">
  <div class="ng2-pdfjs-viewer-container">
    <iframe sandbox="allow-forms allow-scripts allow-same-origin allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox"
            width="100%" height="100%" class="ng2-pdfjs-viewer-iframe" title="PDF document viewer"></iframe>
    <div class="ng2-pdfjs-loading-overlay">
      <div class="ng2-pdfjs-spinner-content">
        <div class="ng2-pdfjs-spinner-icon"></div>
        <div class="ng2-pdfjs-spinner-text">Loading PDF...</div>
      </div>
    </div>
  </div>
</ng2-pdfjs-viewer>
```

An empty frame and, because a source is set, the loading spinner. The iframe has no `src`; the
component points it at `assets/pdfjs/web/viewer.html` from code once it runs in a browser.

`goBack()` and `closeViewer()` are not guarded. They are meant for buttons the reader clicks, so
don't call them while the server renders.

### 26.7.0 and earlier

Three code paths are not guarded, and each one throws under Node:

| When | Error |
|---|---|
| The component is destroyed, which Angular does at the end of every server render | `ReferenceError: window is not defined` from `ngOnDestroy` |
| `pdfSrc` changes while the server is still rendering, for example when a request resolves | `TypeError: Cannot read properties of undefined (reading 'location')` |
| Your code calls `refresh()` during the render | `ReferenceError: document is not defined` |

The first one needs nothing more than the tag in a template, so every server render of the
component hits it. What you see then depends on what runs the render (measured on 26.7.0):

| Setup | Result |
|---|---|
| Angular CLI 22 app (`@angular/ssr` 22.3), request-time rendering with the generated Express server | The HTML is sent and the viewer works after hydration. The server logs `An error occurred while destroying the platform. ReferenceError: window is not defined` on every request for the page, and Angular's cleanup of that render stops at the error |
| The same app, prerendering in `ng build` | The build finishes and writes the page. The build output showed no error |
| `renderApplication()` from `@angular/platform-server` 22.3, called directly | The promise rejects with the `ReferenceError`. No HTML |
| `renderApplication()` on Angular 17.3 and 19.2 | The error is thrown as an uncaught exception and the promise never settles |

So a current CLI app keeps serving pages with an error in its log for each one, and other setups
fail outright. Neither is a state I'd leave a production server in. With 26.8.0, server renders
on the same three Angular versions log no error, and the page hydrates and loads the document.

`ngSkipHydration` on the tag does not help on those versions. It changes what the browser does
with the server's HTML; the server still creates and destroys the component, and the error is the
same.

## Render the viewer in the browser only

Required on 26.7.0 and earlier, optional since 26.8.0.

### With `@defer` (Angular 17 and later)

```typescript title="report.component.ts"
import { Component } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-report',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      @defer {
        <ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
      } @placeholder {
        <p>Loading the PDF viewer</p>
      }
    </div>
  `,
})
export class ReportComponent {}
```

On the server Angular renders the `@placeholder` and never creates the component. In the browser
the block loads when the browser is idle, which is the default trigger, and the viewer starts.

Two things to know about this block:

- **On 26.7.0 and earlier, don't give it a `hydrate` trigger.** With incremental hydration,
  `@defer (hydrate on viewport)` makes the server render the block's content, and the error is
  back.
- **It delays creation, not download.** The component is declared in `PdfJsViewerModule`, and
  Angular only moves standalone dependencies into a lazy chunk. The viewer code stays in the
  bundle it was already in.

### With a platform check (any supported Angular version)

```typescript title="report.component.ts"
import { Component, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-report',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      @if (isBrowser) {
        <ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
      } @else {
        <p>Loading the PDF viewer</p>
      }
    </div>
  `,
})
export class ReportComponent {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
}
```

The viewer is created as soon as the app starts in the browser, without waiting for an idle moment. A signal set
inside `afterNextRender()` and read by the `@if` gives the same result.

On Angular 17 and 18, add `standalone: true` to both examples. On Angular 16 there is no `@defer`;
use the platform check and write the `@if` as `*ngIf`.

### For a whole route

When the page is little more than the viewer, turn server rendering off for its route. Angular 19
and later have per-route render modes; this was checked on a CLI 22 app:

```typescript title="app.routes.server.ts"
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: 'viewer', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
```

### What the check showed

All three were run with 26.7.0 in an Angular 22.3 CLI app and opened in headless Chrome:

| | `@defer` | Platform check | `RenderMode.Client` |
|---|---|---|---|
| Server HTML contains the viewer | No, the placeholder | No, the placeholder | No, the app shell only |
| Error in the server log | None | None | None |
| Document loads in the browser | Yes | Yes | Yes |
| Hydration errors in the console | None | None | None |

## Fetch the document in the browser too

If you fetch the bytes yourself and bind them, keep that fetch off the server. The server can't
draw PDF pages, so anything it downloads is wasted. On 26.7.0 and earlier a `pdfSrc` that changes
during the server render is also one of the paths that throw.

```typescript
import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-invoice',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      @if (src(); as s) {
        <ng2-pdfjs-viewer [pdfSrc]="s"></ng2-pdfjs-viewer>
      }
    </div>
  `,
})
export class InvoiceComponent {
  readonly src = signal<ArrayBuffer | null>(null);

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      fetch('/api/invoices/42/pdf')
        .then((r) => r.arrayBuffer())
        .then((bytes) => this.src.set(bytes));
    }
  }
}
```

`src()` stays `null` on the server, so the `@if` never creates the component there.

## What was not checked

- Angular 16, 18, 20 and 21 were not run. CLI-generated SSR apps were only tried on Angular 22.
- Runtimes other than Node.js.
- Nothing in CI builds and renders a real SSR app, so a change in Angular's server platform could
  affect this without a test noticing. If you want the server to stay out of it entirely, keep
  the component client-only as shown above.

## Related

- [Troubleshooting](./troubleshooting) for blank viewers, 404s, MIME types, CORS and CSP.
- [Display a PDF in Angular](./display-pdf-in-angular) for the basic setup.
- [Loading documents](../features/loading-documents) for sources, headers and error handling.
