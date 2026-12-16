---
title: Display a PDF in Angular
description: "Show a PDF in an Angular 16 to 22 app: install with ng add, import one module, and load the file from a URL, a Blob or bytes returned by your API. Working code for standalone components and NgModules."
keywords: [display pdf in angular, angular show pdf, angular pdf viewer example, angular pdf from api, angular pdf blob, angular pdf arraybuffer, embed pdf angular]
---

# Display a PDF in Angular

This page is the shortest working setup: one command, one import and one tag. The code below was
run on a new Angular 22 app before it was written down.

## 1. Install

```bash
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and adds the PDF.js viewer files to the `assets` list in your
`angular.json`. That second step is the one people miss: without it the viewer frame loads a 404.

If you install with `npm install ng2-pdfjs-viewer` instead, add the entry yourself:

```json title="angular.json (build options)"
"assets": [
  { "glob": "**/*", "input": "node_modules/ng2-pdfjs-viewer/pdfjs", "output": "/assets/pdfjs" }
]
```

## 2. Import the module and add the tag

In a standalone component (the default since Angular 17), put `PdfJsViewerModule` in `imports`:

```typescript title="app.ts"
import { Component } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-root',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      <ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
    </div>
  `,
})
export class App {}
```

In an `NgModule` app, add `PdfJsViewerModule` to the module's `imports` and use the same tag.
On Angular 16 to 18, a standalone component also needs `standalone: true`, and on Angular 16 the
`@if` block in the next example becomes `*ngIf`.

Two things to know:

- **Give the parent a height.** The viewer fills its container, so a parent with no height shows
  nothing.
- **Paths.** `assets/sample.pdf` is resolved against your app's base URL, like an `<img src>`.
  Versions before 26.7.0 resolved a relative path against the viewer's own folder, so on those use
  `/assets/sample.pdf`.

## 3. Load the PDF from where you keep it

`pdfSrc` takes a URL string (a `data:` URL too), a `Blob`, a `Uint8Array` or an `ArrayBuffer`.

**A URL on another origin** (a CDN, an S3 bucket) can be passed as a string since 26.8.0, as long
as that server sends CORS headers allowing your app's origin. The component downloads it with
`fetch()` and hands the viewer a blob, so the whole file arrives before the first page shows, and
a Content-Security-Policy on your app must allow that origin in `connect-src`. Without the CORS
headers the load fails with `FetchError`. From 25.0.0 to 26.7.0 the viewer refuses such a URL
(`file origin does not match viewer's` in the console); there, fetch the bytes in your app and
bind them, as in the next example.

**Bytes from your API.** Fetch them and bind the result:

```typescript
import { Component, signal } from '@angular/core';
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
    fetch('/api/invoices/42/pdf')
      .then((r) => r.arrayBuffer())
      .then((bytes) => this.src.set(bytes));
  }
}
```

With `HttpClient`, ask for a Blob (`{ responseType: 'blob' }`) and bind that the same way.

**A URL that needs a token.** Let the component fetch it with your headers:

```html
<ng2-pdfjs-viewer
  pdfSrc="/api/invoices/42/pdf"
  [httpHeaders]="{ Authorization: 'Bearer ' + token }">
</ng2-pdfjs-viewer>
```

## If nothing shows up

| What you see | Cause |
|---|---|
| "The PDF viewer did not start" (`ViewerAssetsError`), and the network tab shows a 404, or your app's own `index.html`, for `assets/pdfjs/web/viewer.html` | The assets entry from step 1 is missing, or the dev server wasn't restarted after you added it. 26.7.0 and earlier show an empty box or a spinner that never stops instead |
| `Can't bind to 'pdfSrc'` at build time | `PdfJsViewerModule` isn't in the component's or module's `imports` |
| "Missing PDF file" in the error box over the viewer | The path is wrong. Open the URL from the error in a new tab |
| Works locally, fails in production with `ViewerLoadError` | The server sends the wrong MIME type for `.mjs` files. See [Getting started](../getting-started) |
| Fails only on old iPhones | PDF.js 6 needs Safari or iOS 17 or later. The viewer reports `UnsupportedBrowser` through `onDocumentError` |

## Next

- Try every input live in the [demo](https://demo.angularpdf.com/).
- [Loading documents](../features/loading-documents) covers progress events, errors and passwords.
- The [component inputs](../api/component-inputs) page lists everything the tag accepts.
