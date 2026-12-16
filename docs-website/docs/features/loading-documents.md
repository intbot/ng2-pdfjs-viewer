# Loading Documents

Everything about getting a PDF into the viewer: the source formats `pdfSrc` accepts, controlling the initial view, authenticated loading with custom headers, password-protected documents, and the loading/error UX.

## Document Sources

The `pdfSrc` input accepts four source types: a URL string (including a `data:` URL), a `Blob`, a `Uint8Array`, or (since 26.7.0) an `ArrayBuffer`.

### URL

The simplest case — point the viewer at a file the browser can reach:

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
```

An absolute URL on your app's own origin goes straight to the viewer, which streams it:

```html
<ng2-pdfjs-viewer pdfSrc="https://app.example.com/reports/q3.pdf"></ng2-pdfjs-viewer>
```

A URL on **another origin** (another host or port, a storage bucket, a CDN) loads too, as long as that server sends CORS headers that allow your app's origin (`Access-Control-Allow-Origin`). The bundled PDF.js viewer refuses a file whose origin differs from its own, so the component downloads such a URL itself with `fetch()` and hands the viewer a blob, the same route `httpHeaders` takes. What that means for you:

- The whole file downloads before the first page shows. `(onProgress)` reports the download.
- The request comes from your page, so a Content-Security-Policy on your app must allow the PDF's origin in `connect-src`.
- Without the CORS headers the browser blocks the response, and `(onDocumentError)` fires with `name: 'FetchError'` and a message that names the missing `Access-Control-Allow-Origin` header.
- The download name comes from the URL's last path segment (when it ends in `.pdf` or has no extension), and a `#page=2` fragment on the URL still opens that page.

This works since 26.8.0. From 25.0.0 to 26.7.0 such a URL failed with `file origin does not match viewer's` in the console, whatever headers the server sent; on those versions fetch the bytes in your app and pass a `Blob`, `Uint8Array` or `ArrayBuffer`.

A string is requested exactly as written, the way `fetch()` would request it: `+` stays `+`, and an escape such as `%26` or `%2B` stays escaped. The one exception is a string that is entirely the output of `encodeURIComponent()` (nothing but unescaped letters, digits and `-_.!~*'()`, plus `%XX` escapes that include an escaped `:`, `/` or `?`). It is decoded once first, so code that encoded the whole URL for 20.x keeps working. Up to 26.7.0 the viewer decoded a same-origin URL once more than written, turning `%26` into `&` and `+` into a space.

### data: URL

A `data:` URL is decoded in the browser and handed to the viewer as a blob. No request is made, so it works under a `connect-src 'self'` policy and has no URL length limit to hit on a server. The download name is `document.pdf` unless you set `downloadFileName`.

```html
<ng2-pdfjs-viewer [pdfSrc]="'data:application/pdf;base64,' + base64"></ng2-pdfjs-viewer>
```

`data:` URLs load since 26.8.0. From 25.0.0 to 26.7.0 the viewer refused them.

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

- **`[page]`**: the page to open on. Also settable after load (`pdfViewer.page = 5`), and two-way bindable with `[(page)]` since 26.8.0.
- **`[zoom]`**: initial zoom level. Supports `auto` (default), `page-fit`, `page-width`, `page-actual`, `page-height`, a scale factor (`'1.5'` is 150%) and a percentage (`'150%'`). A bare number above 25 is read as a percentage, so `zoom="150"` is 150% (since 26.8.0; 26.x before that read it as 150 times and showed a blank page). Two-way bindable with `[(zoom)]`; `zoomChange` reports the scale factor (`'1.5'`).
- **`[namedDest]`**: jump to a named destination defined inside the PDF instead of a page number:

```html
<ng2-pdfjs-viewer pdfSrc="assets/manual.pdf" namedDest="chapter3"></ng2-pdfjs-viewer>
```

- **`[rememberLastView]`**: restore the previous reading position (page/zoom/sidebar) when the same document is reopened. Defaults to `true`. Set it to `false` if documents should always open at page 1 / your configured initial view.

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

Either input on its own switches the component to this path, and so does a URL on another origin: it calls `fetch()` from your page, reads the whole response, and only then hands the viewer a blob. Nothing is drawn until the download has finished. If `pdfSrc` changes while a download is running, the old download is dropped and never replaces the newer document.

Because that request comes from your page, a URL on another origin needs CORS headers from its server (and your own CSP, if you have one, must list that origin in `connect-src`):

- `Access-Control-Allow-Origin` naming your app's origin.
- `Access-Control-Allow-Headers` listing any header you add that makes the browser send a preflight request. `Authorization` does.
- With `[withCredentials]="true"`, the origin has to be named exactly (`*` is not accepted) and the server also has to send `Access-Control-Allow-Credentials: true`. Without `withCredentials`, the fetch sends cookies to your own origin only.

When the fetch fails, `(onDocumentError)` fires with `name: 'FetchError'`.

:::info S3 and signed URLs
A **pre-signed URL** (S3, Azure Blob SAS, GCS) carries its credentials in the query string, so it needs no headers. Since 26.8.0 you can pass it straight to `pdfSrc` and the component downloads it, provided the bucket's CORS configuration allows `GET` from your app's origin. Pass it as written: its signature escapes (`%2B`, `%3D`) are requested unchanged.

From 25.0.0 to 26.7.0 it fails with `file origin does not match viewer's`. There, or when you want to make the request yourself, fetch it in your app and bind the bytes:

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

A loading spinner is shown by default (`[showSpinner]="true"`) from the moment `pdfSrc` is set until the document loads or fails. With no source the viewer area stays empty (since 26.8.0; earlier 26.x releases showed a "Loading PDF..." spinner there that never stopped). Replace the spinner with your own Angular template:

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

When a document fails to load, `(onDocumentError)` fires with a `DocumentError` (`{ message, source?, name?, reason? }`), the loading spinner stops, and the component shows an error overlay over the viewer with PDF.js's own message (for example "Missing PDF file."). The overlay has `role="alert"` and a close button; `dismissError()` closes it from code. A password prompt is not an error and shows no overlay. Since 26.8.0; earlier 26.x releases showed nothing unless `errorOverride` was on.

Use your own template for the overlay with `customErrorTpl`:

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
  [customErrorTpl]="errorTpl"
  (onDocumentError)="logError($event)">
</ng2-pdfjs-viewer>
```

- **`showErrorOverlay`**: `false` draws nothing on failure, for an app that shows its own message from `(onDocumentError)` (default `true`).
- **`customErrorTpl`**: your template for the overlay. It receives `errorMessage`, `errorName` and `errorClass`. It shows without `errorOverride` since 26.8.0.
- **`errorMessage`**: your text. On its own it is appended to the viewer's message.
- **`errorOverride`**: with `errorMessage`, show your text instead of the viewer's message (default `false`). In 26.7.0 the default `errorAppend` made it append anyway.
- **`errorAppend`**: `false` also replaces the viewer's message with `errorMessage` (default `true`).
- **`errorClass`**: a CSS class for the overlay.

`errorName` (also `name` on the event) tells failures apart:

- `UnsupportedBrowser`: the browser can't run PDF.js at all (Safari and iOS 16 or older).
- `ViewerAssetsError`: the viewer page did not start, usually because the PDF.js assets are missing at the requested path or a single-page-app fallback answered with your `index.html`. The event's `reason` says what was found there (`http-error`, `app-index`, `not-viewer`, `engine-not-started`, `wrapper-missing`, `not-ready` or `unreadable`). A page that cannot be the viewer fails as soon as it loads; otherwise the viewer gets `viewerReadyTimeout` milliseconds after its page has loaded (default `10000`, `0` turns the check off). A slow PDF download does not count against it. Since 26.8.0; before that this was a spinner that never stopped.
- `ViewerLoadError`: a viewer script failed to load, for example `.mjs` served with the wrong MIME type (it needs `text/javascript`).
- `FetchError`: the component's own download failed (a URL on another origin, `httpHeaders` or `withCredentials`).
- Otherwise, PDF.js's name for the document error.

See [Troubleshooting](../guides/troubleshooting) for the asset checks, including the version check that reports stale cached assets through `(onViewerAssetsMismatch)`.

## Large Documents

PDF.js can stream documents with HTTP range requests, so the first pages render before the whole file downloads. Two things make that work:

1. **Linearize the PDF** ("fast web view") when producing it, e.g. `qpdf --linearize input.pdf output.pdf`.
2. **Serve with range support** — the server must send `Accept-Ranges: bytes` and honor `Range` requests (standard on Nginx/IIS/S3/CDNs; check that proxies don't strip it).

Pages render lazily as the user scrolls, so memory stays bounded even for thousand-page documents. Streaming needs a URL on your own origin. The `httpHeaders`/`withCredentials` path downloads the full document before display (headers can't be attached to the viewer's streaming fetch), so does a URL on another origin, and so does fetching the bytes yourself. For very large protected documents, serve the file from a route on your own origin that the browser's session cookie authorises: the viewer sends same-origin cookies with its own request and can stream that URL. See the "Large Documents & Fast Web View" section of the [README](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/README.md) for the full recipe.

## Related

- [Features Overview](./overview)
- [Security Features](./security)
- [Component Inputs](../api/component-inputs)
- [Component Outputs](../api/component-outputs)
- [Basic Usage Examples](../examples/basic-usage)
