# Loading Documents

Everything about getting a PDF into the viewer: the source formats `pdfSrc` accepts, controlling the initial view, authenticated loading with custom headers, password-protected documents, and the loading/error UX.

## Document Sources

The `pdfSrc` input accepts four source types: a URL string, a `Blob`, a `Uint8Array`, or (since 26.7.0) an `ArrayBuffer`.

### URL

The simplest case — point the viewer at a file the browser can reach:

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
```

An absolute URL works when it is on your app's own origin:

```html
<ng2-pdfjs-viewer pdfSrc="https://app.example.com/reports/q3.pdf"></ng2-pdfjs-viewer>
```

A URL string on **another origin** does not load, whatever CORS headers that server sends. The bundled PDF.js viewer refuses a file whose origin differs from its own before it makes any request, and the console shows `file origin does not match viewer's`. That covers another host, another port, a storage bucket and a CDN. For those files, either fetch the bytes in your app and pass a `Blob`, `Uint8Array` or `ArrayBuffer`, or set `httpHeaders` so the component does the fetch (see [Authenticated Loading](#authenticated-loading)).

### Blob

Useful when your API returns the PDF bytes — fetch with `HttpClient` and hand the viewer the blob:

```typescript
export class MyComponent {
  @ViewChild('pdfViewer') pdfViewer!: PdfJsViewerComponent;

  constructor(private http: HttpClient) {}

  openFromServer() {
    this.http
      .get('/api/documents/42', { responseType: 'blob' })
      .subscribe((blob: Blob) => {
        this.pdfViewer.pdfSrc = blob;
        this.pdfViewer.refresh();
      });
  }
}
```

When you change `pdfSrc` programmatically after the viewer has rendered, call `refresh()` to load the new document.

### Uint8Array

Raw bytes work the same way — generated PDFs, IndexedDB content, decrypted buffers:

```typescript
const bytes: Uint8Array = await this.generatePdf();
this.pdfViewer.pdfSrc = bytes;
this.pdfViewer.refresh();
```

## Initial View State

Control what the user sees when the document opens:

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  [page]="5"
  [zoom]="'page-width'"
  [rememberLastView]="false">
</ng2-pdfjs-viewer>
```

- **`[page]`** — the page to open on. Also settable after load (`pdfViewer.page = 5`).
- **`[zoom]`** — initial zoom level. Supports `auto` (default), `page-fit`, `page-width`, `page-actual`, and percentage values like `'150%'`. Two-way bindable with `[(zoom)]`.
- **`[namedDest]`** — jump to a named destination defined inside the PDF instead of a page number:

```html
<ng2-pdfjs-viewer pdfSrc="assets/manual.pdf" namedDest="chapter3"></ng2-pdfjs-viewer>
```

- **`[rememberLastView]`** — restore the previous reading position (page/zoom/sidebar) when the same document is reopened. Defaults to `true`. Set it to `false` if documents should always open at page 1 / your configured initial view.

## Authenticated Loading

The viewer runs inside an iframe, and an iframe's own request for a URL cannot carry custom headers. The component solves this with `httpHeaders`: when set, the **component fetches the document itself** (with your headers) and feeds the viewer a local blob — the URL never has to be reachable by the iframe directly.

```typescript
export class MyComponent {
  headers = { Authorization: `Bearer ${this.auth.token}` };

  onProgress(progress: { loaded: number; total: number }) {
    // total is 0 when the server sends no Content-Length
    this.percent = progress.total
      ? Math.round((progress.loaded / progress.total) * 100)
      : null;
  }
}
```

```html
<ng2-pdfjs-viewer
  [pdfSrc]="protectedUrl"
  [httpHeaders]="headers"
  [withCredentials]="true"
  (onProgress)="onProgress($event)">
</ng2-pdfjs-viewer>
```

- **`[httpHeaders]`** — a `Record<string, string>` of request headers (JWT bearer tokens, API keys) sent with the component-side fetch of a string `pdfSrc` URL.
- **`[withCredentials]`** — send cookies/credentials with that fetch (default `false`).
- **`(onProgress)`** — `{ loaded, total }` download progress, emitted only for this component-side fetch path.

Either input on its own switches the component to this path: with `httpHeaders` or `withCredentials` set, it calls `fetch()` from your page, reads the whole response, and only then hands the viewer a blob. Nothing is drawn until the download has finished.

Because that request comes from your page, a URL on another origin needs CORS headers from its server:

- `Access-Control-Allow-Origin` naming your app's origin.
- `Access-Control-Allow-Headers` listing any header you add that makes the browser send a preflight request. `Authorization` does.
- With `[withCredentials]="true"`, the origin has to be named exactly (`*` is not accepted) and the server also has to send `Access-Control-Allow-Credentials: true`. Without `withCredentials`, the fetch sends cookies to your own origin only.

When the fetch fails, `(onDocumentError)` fires with `name: 'FetchError'`.

:::info S3 and signed URLs
A **pre-signed URL** (S3, Azure Blob SAS, GCS) carries its credentials in the query string, so it needs no headers. It is still a URL on another origin, and passed straight to `pdfSrc` it fails with `file origin does not match viewer's`. Fetch it in your app and bind the bytes:

```typescript
import { Component, signal } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-statement',
  imports: [PdfJsViewerModule],
  template: `
    @if (src(); as s) {
      <ng2-pdfjs-viewer [pdfSrc]="s"></ng2-pdfjs-viewer>
    }
  `,
})
export class StatementComponent {
  readonly src = signal<Blob | null>(null);

  async open(signedUrl: string) {
    const response = await fetch(signedUrl);
    this.src.set(await response.blob());
  }
}
```

The bucket's CORS configuration has to allow `GET` from your app's origin. This downloads the whole file before display. To keep PDF.js's streaming and range requests, the file has to come from a URL on your own origin (see [Large Documents](#large-documents) below).
:::

## Password-Protected PDFs

No extra configuration needed: when a document is password-protected, the viewer shows PDF.js's built-in password dialog. The component fires `(onPasswordPrompt)` at that moment — and automatically drops its own loading spinner so the dialog is usable. Use the event to tear down any overlays or skeletons your app put on top:

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/confidential.pdf"
  (onPasswordPrompt)="hideAppOverlay()">
</ng2-pdfjs-viewer>
```

## Loading UX

A loading spinner is shown by default (`[showSpinner]="true"`). Replace it with your own Angular template:

```html
<ng-template #loadingTpl>
  <div class="loading">
    <div class="spinner"></div>
    <p>Loading your document...</p>
  </div>
</ng-template>

<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  [customSpinnerTpl]="loadingTpl">
</ng2-pdfjs-viewer>
```

## Error Handling

When a document fails to load, `(onDocumentError)` fires with a `DocumentError` (`{ message, source?, name? }`) and the loading spinner stops. The component shows nothing of its own unless you turn on `errorOverride`; then it shows your `customErrorTpl` (or a plain message box):

```html
<ng-template #errorTpl let-errorName="errorName" let-errorMessage="errorMessage">
  <div class="error">
    <h3 *ngIf="errorName === 'UnsupportedBrowser'; else failed">This document needs Safari 17 or later</h3>
    <ng-template #failed><h3>Couldn't load this document</h3></ng-template>
    <p>{{ errorMessage }}</p>
    <button (click)="retry()">Retry</button>
  </div>
</ng-template>

<ng2-pdfjs-viewer
  [pdfSrc]="src"
  [errorOverride]="true"
  [customErrorTpl]="errorTpl"
  (onDocumentError)="logError($event)">
</ng2-pdfjs-viewer>
```

- **`errorOverride`**: show the component's error overlay (default `false`). `customErrorTpl` only appears when this is on.
- **`customErrorTpl`**: your template for the overlay. It receives `errorMessage`, `errorName` and `errorClass`.
- **`errorMessage`**: your text, added to the viewer's message.
- **`errorAppend`**: append `errorMessage` (default `true`), or `false` to replace the viewer's message with it.
- **`errorClass`**: a CSS class for the overlay.

`errorName` (also on the event) tells failures apart: `UnsupportedBrowser` when the browser can't run PDF.js at all (Safari and iOS 16 or older), `ViewerLoadError` when a viewer file didn't load (check the asset path, and that `.mjs` is served as JavaScript), `FetchError` when the component's own download failed, otherwise PDF.js's name for the document error.

## Large Documents

PDF.js can stream documents with HTTP range requests, so the first pages render before the whole file downloads. Two things make that work:

1. **Linearize the PDF** ("fast web view") when producing it, e.g. `qpdf --linearize input.pdf output.pdf`.
2. **Serve with range support** — the server must send `Accept-Ranges: bytes` and honor `Range` requests (standard on Nginx/IIS/S3/CDNs; check that proxies don't strip it).

Pages render lazily as the user scrolls, so memory stays bounded even for thousand-page documents. Note that the `httpHeaders`/`withCredentials` path downloads the full document before display (headers can't be attached to the viewer's streaming fetch), and so does fetching the bytes yourself. For very large protected documents, serve the file from a route on your own origin that the browser's session cookie authorises: the viewer sends same-origin cookies with its own request and can stream that URL. See the "Large Documents & Fast Web View" section of the [README](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/README.md) for the full recipe.

## Related

- [Features Overview](./overview)
- [Security Features](./security)
- [Component Inputs](../api/component-inputs)
- [Component Outputs](../api/component-outputs)
- [Basic Usage Examples](../examples/basic-usage)
