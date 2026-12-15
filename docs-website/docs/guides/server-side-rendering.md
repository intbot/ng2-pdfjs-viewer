---
title: Server-side rendering (SSR) and hydration
description: "How ng2-pdfjs-viewer behaves with Angular SSR, prerendering and hydration: what the server renders, the error 26.7.0 throws there, and the client-only fix."
sidebar_label: Server-side rendering
keywords: [angular ssr pdf viewer, ng2-pdfjs-viewer ssr, angular pdf viewer server-side rendering, angular hydration pdf viewer, angular prerender pdf viewer, window is not defined ng2-pdfjs-viewer, angular defer pdf viewer]
---

# Server-side rendering (SSR) and hydration

The viewer is a browser component. PDF.js runs inside an iframe and draws pages on a canvas, so a
server has nothing to render for it. If your app uses Angular SSR or prerendering, the setup that
works on 26.7.0 is to **create `<ng2-pdfjs-viewer>` in the browser only**. This page shows three
ways to do that, and what happens if you don't.

One limit first. The library's test suite has no SSR build: its unit tests run in jsdom and the
demo app is client-rendered. What follows was checked by hand against 26.7.0, with server renders
on Angular 17.3, 19.2 and 22.3 and a new `ng new --ssr` Angular 22 app loaded in headless Chrome.

## What the component does on a server

`ngOnInit` and `ngAfterViewInit` look for `window` and `document` and return early when they are
missing, so the component never tries to load a PDF on the server. Its template still renders.
This is the server HTML, with Angular's own attributes trimmed:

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

An empty frame and the loading spinner. The iframe has no `src`; the component points it at
`assets/pdfjs/web/viewer.html` from code once it runs in a browser.

Three code paths are not guarded, and each one throws under Node:

| When | Error |
|---|---|
| The component is destroyed, which Angular does at the end of every server render | `ReferenceError: window is not defined` from `ngOnDestroy` |
| `pdfSrc` changes while the server is still rendering, for example when a request resolves | `TypeError: Cannot read properties of undefined (reading 'location')` |
| Your code calls `refresh()` during the render | `ReferenceError: document is not defined` |

The first one needs nothing more than the tag in a template, so every server render of the
component hits it. What you see then depends on what runs the render:

| Setup | Result |
|---|---|
| Angular CLI 22 app (`@angular/ssr` 22.3), request-time rendering with the generated Express server | The HTML is sent and the viewer works after hydration. The server logs `An error occurred while destroying the platform. ReferenceError: window is not defined` on every request for the page, and Angular's cleanup of that render stops at the error |
| The same app, prerendering in `ng build` | The build finishes and writes the page. The build output showed no error |
| `renderApplication()` from `@angular/platform-server` 22.3, called directly | The promise rejects with the `ReferenceError`. No HTML |
| `renderApplication()` on Angular 17.3 and 19.2 | The error is thrown as an uncaught exception and the promise never settles |

So a current CLI app keeps serving pages with an error in its log for each one, and other setups
fail outright. Neither is a state I'd leave a production server in.

`ngSkipHydration` on the tag does not help. It changes what the browser does with the server's
HTML; the server still creates and destroys the component, and the error is the same.

## Render the viewer in the browser only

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

- **Don't give it a `hydrate` trigger.** With incremental hydration,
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

All three were run in an Angular 22.3 CLI app and opened in headless Chrome:

| | `@defer` | Platform check | `RenderMode.Client` |
|---|---|---|---|
| Server HTML contains the viewer | No, the placeholder | No, the placeholder | No, the app shell only |
| Error in the server log | None | None | None |
| Document loads in the browser | Yes | Yes | Yes |
| Hydration errors in the console | None | None | None |

## Fetch the document in the browser too

If you fetch the bytes yourself and bind them, keep that fetch off the server as well. The server
can't draw PDF pages, so anything it downloads is wasted, and a `pdfSrc` that changes during the
server render is one of the unguarded paths above.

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

- Angular 16, 18, 20 and 21 were not run. CLI-generated SSR apps were only tried on Angular 22;
  on 17.3 and 19.2 the check was `renderApplication()` alone.
- Runtimes other than Node.js.
- Nothing in CI renders the component on a server, so a release can change this behaviour without
  a test noticing. If SSR matters to your app, keep the component client-only as shown and it
  won't depend on that.

## Related

- [Troubleshooting](./troubleshooting) for blank viewers, 404s, MIME types, CORS and CSP.
- [Display a PDF in Angular](./display-pdf-in-angular) for the basic setup.
- [Loading documents](../features/loading-documents) for sources, headers and error handling.
