# Error Display Examples

When a PDF can't be shown, the component fires `(onDocumentError)` with a `DocumentError`
(`{ message, source?, name?, reason? }`), stops its loading spinner, and draws an error overlay in
the viewer area with PDF.js's own message, for example "Missing PDF file.". The overlay has
`role="alert"`, a close button, and follows the dark theme. A password prompt is not an error.

That default is new in 26.8.0. 20.x showed PDF.js's red error bar; the 26.x releases before 26.8.0
drew nothing unless `errorOverride` was `true`. If your app shows its own message from the event,
set `[showErrorOverlay]="false"`.

## Inputs

| Input | What it does |
|---|---|
| `showErrorOverlay` | Draws the overlay when a load fails (default `true`). `false` draws nothing, `customErrorTpl` included. |
| `customErrorTpl` | Your own `TemplateRef`, drawn in place of the built-in overlay. Since 26.8.0 it needs no other input. |
| `errorClass` | CSS class added to the overlay element. |
| `errorMessage` | Your text. On its own it is appended to PDF.js's message. |
| `errorOverride` | With `errorMessage` set, `true` replaces PDF.js's message with yours (default `false`). |
| `errorAppend` | Used when `errorOverride` is `false`: `true` (default) appends `errorMessage`, `false` replaces the message with it. |

The three text settings are also available as one object: `[errorHandling]="{ override, message, append }"`.
`dismissError()` takes the overlay away; the built-in close button calls it, and the next failed
load shows the overlay again.

In practice: `errorMessage="Please try again."` on its own shows "Missing PDF file. Please try
again.", and adding `[errorOverride]="true"` or `[errorAppend]="false"` shows "Please try again."
alone. In 26.7.0 `errorOverride` didn't replace the message: `errorAppend` defaults to `true`, and
it won.

The rules are the same for PDF.js's own failures, a `FetchError` and a `ViewerAssetsError`. With
`errorOverride` and `errorMessage` set, `onDocumentError.message` for a `FetchError` or
`ViewerAssetsError` is your text as well.

## What the template receives

| Variable | Value |
|---|---|
| `errorMessage` | The message, after `errorMessage` / `errorOverride` / `errorAppend` are applied |
| `errorName` | Which kind of failure it was (below) |
| `errorClass` | The `errorClass` input |

`errorName` is one of:

- `UnsupportedBrowser`: the browser can't run the bundled PDF.js at all. With PDF.js 6.x that means
  Safari and iOS 16 or older. Mozilla's own legacy build doesn't support them either.
- `ViewerAssetsError` (since 26.8.0): the viewer page never started. The pdfjs assets aren't at the
  path the component asked for, or something else answered there, such as an HTTP error or your
  app's own `index.html`. The `onDocumentError` payload carries a `reason` (`http-error`,
  `app-index`, `not-viewer`, `engine-not-started`, `wrapper-missing`, `not-ready` or `unreadable`),
  and the message names the URL that was requested. Before 26.8.0 this case was a spinner that
  never stopped.
- `ViewerLoadError`: `viewer.html` loaded but one of its script files didn't, usually a server that
  doesn't send `.mjs` files as JavaScript, or a file missing from the folder.
- `FetchError`: the component's own download failed. That is the path for a URL on another origin,
  and for any URL when `httpHeaders` or `withCredentials` is set. When the other server sends no
  CORS headers, the message says so.
- Anything else is PDF.js's own error name for the document (a missing file or a broken PDF), or
  `DocumentError` when PDF.js gives none.

## Example: tell old browsers what they need

```html
<ng-template #errorTpl let-errorName="errorName" let-errorMessage="errorMessage">
  <div class="pdf-error">
    <p *ngIf="errorName === 'UnsupportedBrowser'; else otherError">
      This document needs Safari 17 or later. Please update your browser to view it.
    </p>
    <ng-template #otherError>
      <p>We couldn't open this document.</p>
      <small>{{ errorMessage }}</small>
    </ng-template>
  </div>
</ng-template>

<ng2-pdfjs-viewer
  [pdfSrc]="src"
  [customErrorTpl]="errorTpl">
</ng2-pdfjs-viewer>
```

On 26.7.0 and earlier 26.x releases, add `[errorOverride]="true"` or the template never shows.
Leave out a download link if your app doesn't offer downloads; nothing is added for you.

## Example: handle it outside the viewer

If you'd rather keep the viewer area empty and show the message somewhere else, turn the overlay
off and use the event:

```typescript
onDocumentError(error: DocumentError) {
  if (error.name === 'UnsupportedBrowser') {
    this.banner = 'Please update your browser to view this document.';
  } else if (error.name === 'ViewerAssetsError') {
    this.banner = 'The PDF viewer is not installed correctly on this site.';
    console.error(error.reason, error.message);
  }
}
```

```html
<ng2-pdfjs-viewer
  [pdfSrc]="src"
  [showErrorOverlay]="false"
  (onDocumentError)="onDocumentError($event)">
</ng2-pdfjs-viewer>
```

## Example: a retry button

The overlay sits inside the component, so a template reference gives you `refresh()`, and
`dismissError()` if you want a close button of your own:

```html
<ng-template #retryTpl let-errorMessage="errorMessage">
  <div class="pdf-error">
    <p>{{ errorMessage }}</p>
    <button type="button" (click)="viewer.refresh()">Try again</button>
    <button type="button" (click)="viewer.dismissError()">Close</button>
  </div>
</ng-template>

<ng2-pdfjs-viewer #viewer
  [pdfSrc]="src"
  [customErrorTpl]="retryTpl"
  errorClass="my-error">
</ng2-pdfjs-viewer>
```

## Built-in templates

`errorTemplate="basic"`, `"corporate"` and the other built-in templates were deprecated in 25.0.0
and are no longer in the package. The attribute is ignored now; use `customErrorTpl`.
