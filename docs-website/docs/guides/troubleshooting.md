---
title: Troubleshooting
description: "Troubleshooting ng2-pdfjs-viewer in Angular: a blank viewer, 404 on viewer.html, .mjs MIME type errors, cross-origin PDFs, CSP, missing events and stale assets."
sidebar_label: Troubleshooting
keywords: [ng2-pdfjs-viewer troubleshooting, angular pdf viewer not working, angular pdf viewer blank, viewer.html 404, pdf.mjs mime type, failed to load module script, file origin does not match viewer's, angular pdf viewer cors, angular pdf viewer csp]
---

# Troubleshooting

Open the browser's developer tools before anything else. Nearly every problem on this page names
itself in the Console or the Network tab. The browser's and PDF.js's lines below were captured in
Chrome running 26.7.0 with PDF.js 6.5.438, which 26.8.0 still bundles; the component's own
messages are the 26.8.0 texts. Other browsers word theirs differently.

Bind `(onDocumentError)` while you debug. It carries a `name` and a `message`, and several
entries below tell failures apart by that name. Since 26.8.0 a failed load also shows its message
in a box over the viewer area (see [The error box over the viewer](#the-error-box-over-the-viewer)).

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" (onDocumentError)="log($event)"></ng2-pdfjs-viewer>
```

| What you see | Section |
|---|---|
| `ViewerAssetsError`, `The PDF viewer did not start`, or (in 26.7.0) a spinner that never stops, with a 404 for `assets/pdfjs/web/viewer.html` | [The viewer files are missing](#the-viewer-files-are-missing) |
| `Failed to load module script` in the console | [Wrong MIME type for mjs files](#wrong-mime-type-for-mjs-files) |
| Your own app, or its not-found page, inside the viewer frame | [Your app shows up inside the viewer frame](#your-app-shows-up-inside-the-viewer-frame) |
| `Missing PDF file.` | [A relative pdfSrc returns 404](#a-relative-pdfsrc-returns-404) |
| A `FetchError` that names `Access-Control-Allow-Origin`, or (25.0.0 to 26.7.0) `file origin does not match viewer's` | [The PDF is on another origin](#the-pdf-is-on-another-origin) |
| CSP violations, or a viewer that is 150 pixels tall | [Content Security Policy](#content-security-policy) |
| A box titled "Error Loading PDF" over the viewer | [The error box over the viewer](#the-error-box-over-the-viewer) |
| `(onDocumentLoad)` and other handlers never run | [Event handlers never run](#event-handlers-never-run) |
| It worked until you upgraded the package, or the console says the viewer assets are from another version | [It broke after an upgrade](#it-broke-after-an-upgrade) |
| It fails on older iPhones only | [Old browsers and iOS versions](#old-browsers-and-ios-versions) |
| `ERESOLVE` at install, or `Can't bind to 'pdfSrc'` at build | [Angular version errors](#angular-version-errors) |
| `window is not defined` on the server (26.7.0 and earlier) | [Server-side rendering](./server-side-rendering) |

## The viewer files are missing

**You see** the error box with a message that starts `The PDF viewer did not start.` The Network
tab shows a 404 for `assets/pdfjs/web/viewer.html`, and the console says:

```text
Failed to load resource: the server responded with a status of 404 (Not Found)
```

`onDocumentError` fires with `name: 'ViewerAssetsError'` and `reason: 'http-error'`. The message
names the status, the viewer address it requested and the usual causes:

```text
The PDF viewer did not start. The server answered HTTP 404 for the viewer page: the pdfjs assets are not being served at that path. Requested: https://app.example.com/assets/pdfjs/web/viewer.html. Usual causes: ...
```

In 26.7.0 the "Loading PDF..." spinner ran forever and `onDocumentError` did not fire.

**What the component checks (26.8.0).** After it points the frame at `viewer.html`, the component
waits for the frame's `load` event and looks at what arrived. A page that cannot be the viewer
fails the load at once. Anything else gets `viewerReadyTimeout` milliseconds (default `10000`) to
report ready. The clock starts when the viewer page has loaded, and the viewer reports ready before
it opens the PDF, so neither a slow network nor a slow PDF download triggers it. Set it higher for
very slow devices, or to `0` to switch the check off. The `reason` says what was found:

| `reason` | What the frame held |
|---|---|
| `http-error` | The server answered the viewer address with an error status, such as 404 |
| `app-index` | Your app's own `index.html`, from a single-page-app fallback (see [Your app shows up inside the viewer frame](#your-app-shows-up-inside-the-viewer-frame)) |
| `not-viewer` | Some other page that is not the PDF.js viewer |
| `engine-not-started` | `viewer.html` loaded, but PDF.js did not run within the timeout |
| `wrapper-missing` | PDF.js ran, but `postmessage-wrapper.js` did not: the folder is incomplete or not the one from this package |
| `not-ready` | Everything is there, and the viewer never reported ready |
| `unreadable` | The frame can't be inspected (a network error page, or a page on another origin) |

The spinner stops, the error box shows the message, and calls such as `setPage()` that were
waiting for the viewer resolve with `success: false` and `Viewer did not start`. If the viewer
does report ready after all, the error is withdrawn.

**Why.** The component points its iframe at `assets/pdfjs/web/viewer.html`. That page and the
rest of PDF.js sit in `node_modules/ng2-pdfjs-viewer/pdfjs`, and they only reach your build
through an `assets` entry in `angular.json`.

**Fix.** Add the entry to the build target's `assets` array, then restart `ng serve`:

```json title="angular.json (build options)"
{
  "glob": "**/*",
  "input": "node_modules/ng2-pdfjs-viewer/pdfjs",
  "output": "/assets/pdfjs"
}
```

`ng add ng2-pdfjs-viewer` writes exactly this entry into `build.options.assets` of your
application project. It leaves an entry with the same `input` alone. It can't help in three
cases, and prints the entry for you to paste instead: there is no `angular.json` in the folder,
the file doesn't parse as plain JSON (comments are enough), or the project has no `build` target.

To confirm the files are served, open `/assets/pdfjs/web/viewer.html` in a new tab. A PDF.js
toolbar means they are there. If you set `viewerFolder`, the frame loads
`{viewerFolder}/web/viewer.html`, so the entry's `output` has to match it.

## Wrong MIME type for mjs files

**You see** a viewer that works under `ng serve` and stays empty in production. The console has
this line, once per script:

```text
Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "application/octet-stream". Strict MIME type checking is enforced for module scripts per HTML spec.
```

The spinner stops, and `onDocumentError` fires with `name: 'ViewerLoadError'` and a message that
names the file. Since 26.8.0 the viewer asks the server for that file once more and adds the
cause it finds:

```text
The PDF viewer couldn't start (Failed to load https://app.example.com/assets/pdfjs/build/pdf.mjs: the server sent it with MIME type "application/octet-stream", and browsers only run module scripts served as text/javascript)
```

The name stays `ViewerLoadError` so existing checks keep working. In 26.7.0 the message stopped
after the file name.

**Why.** PDF.js ships ES modules: `build/pdf.mjs`, `build/pdf.worker.mjs` and `web/viewer.mjs`.
A browser runs a module script only when the server labels it as JavaScript. Servers that don't
know the `.mjs` extension send `application/octet-stream` or `text/plain`. IIS goes further and
answers 404 for an extension it has no MIME mapping for, so there the same problem looks like a
missing `pdf.mjs`.

**Fix.** Map `.mjs` to `text/javascript`. Check what your server sends now with
`curl -I https://app.example.com/assets/pdfjs/build/pdf.mjs` and read the `Content-Type` line.

For nginx, put a `types` block next to the `include mime.types;` line. In the same block it adds
to the list; inside `server` or `location` it would replace the list. Newer `mime.types` files
may already list `mjs`, which is why the `curl` check comes first.

```nginx title="nginx.conf"
http {
    include mime.types;

    types {
        text/javascript mjs;
    }
}
```

For IIS, add the mappings to `web.config`. Each `remove` avoids a duplicate-entry error when the
extension is already mapped at server level.

```xml title="web.config"
<configuration>
  <system.webServer>
    <staticContent>
      <remove fileExtension=".mjs" />
      <mimeMap fileExtension=".mjs" mimeType="text/javascript" />
      <remove fileExtension=".ftl" />
      <mimeMap fileExtension=".ftl" mimeType="text/plain" />
      <remove fileExtension=".wasm" />
      <mimeMap fileExtension=".wasm" mimeType="application/wasm" />
    </staticContent>
  </system.webServer>
</configuration>
```

`.ftl` files hold the viewer's translations and `.wasm` files are PDF.js's WebAssembly modules;
the README's production note names both. The folder also contains `.bcmap`, `.pfb` and `.icc`
files (character maps, standard fonts and a colour profile). If IIS answers 404 for those, map
them to `application/octet-stream`.

Other pages in these docs use `application/javascript` for `.mjs`. Browsers accept either.

## Your app shows up inside the viewer frame

**You see**, since 26.8.0, the error box with `The PDF viewer did not start. The server answered
with this application's own index.html instead of the viewer page`, and `onDocumentError` with
`name: 'ViewerAssetsError'` and `reason: 'app-index'`. The component recognises your `index.html`
because the frame loads one of your app's own scripts, and it blanks the frame so the second copy
of your app stops running. A server page that isn't yours gives `reason: 'not-viewer'` and its
title in the message. In 26.7.0 and earlier you saw a copy of your application in the viewer area,
often its not-found page, or a spinner that never ended. There is no 404 anywhere: the request for
`viewer.html` returned 200.

Two relatives of the same problem:

- A PDF that opens fine elsewhere fails with `Invalid or corrupted PDF file.`, and the console
  adds `Message: Invalid PDF structure.` The server answered the PDF's URL with your `index.html`.
- `Failed to load module script` with a MIME type of `"text/html"`. Same cause, for a script.
  Since 26.8.0 the `ViewerLoadError` message says so: `the server answered with an HTML page
  (MIME type "text/html"), which is what a single-page-app fallback to index.html does for a file
  that is not there`.

**Why.** Single-page apps are usually hosted with a fallback rule that returns `index.html` for
any URL that isn't a file. When `assets/pdfjs/web/viewer.html` isn't in the deployed output, that
rule answers for it. Angular then starts a second time inside the iframe, its router finds no
route for `/assets/pdfjs/web/viewer.html`, and your `**` route renders. The router isn't at
fault; the request should never have reached Angular. An app served by Angular's own SSR server
behaves the same way, since that server renders every URL it has no file for.

**Fix.** First make sure the files are in the build output (see
[The viewer files are missing](#the-viewer-files-are-missing)). Then check that the fallback only
applies when no file matches. In nginx that is `try_files`:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}

# Optional: a missing asset becomes a visible 404 instead of your app's HTML.
location /assets/ {
    try_files $uri =404;
}
```

In IIS, give the rewrite rule the two file checks:

```xml
<rule name="Angular routes" stopProcessing="true">
  <match url=".*" />
  <conditions logicalGrouping="MatchAll">
    <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
    <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
  </conditions>
  <action type="Rewrite" url="/index.html" />
</rule>
```

### In `externalWindow` mode

The new tab loads the same `viewer.html` URL, resolved against your app's base URL, so everything
above applies to it. Two more things catch people out.

Nothing opens when the component is created. In this mode the component waits for you to call
`refresh()`, and browsers only allow a new tab from a user action such as a click:

```html
<button (click)="viewer.refresh()">Open PDF</button>
<ng2-pdfjs-viewer #viewer pdfSrc="assets/sample.pdf" [externalWindow]="true"></ng2-pdfjs-viewer>
```

If the browser blocks the tab, the console shows
`ng2-pdfjs-viewer: 'externalWindow = true' requires pop-ups to be enabled.` A load that fails in
the new tab shows its message there, not in your page; `onDocumentError` still fires in your page.

## A relative pdfSrc returns 404

**You see** the viewer's toolbar with no pages, `onDocumentError` with the message
`Missing PDF file.`, and in the console:

```text
Message: Unexpected server response (404) while retrieving PDF "https://app.example.com/assets/pdfjs/web/assets/sample.pdf".
```

The URL in that line is where the viewer looked. Compare it with where the file is.

**Why, before 26.7.0.** A relative string such as `pdfSrc="assets/sample.pdf"` was handed to the
viewer page as it was, and the page resolved it against its own folder, `assets/pdfjs/web/`.
That is the doubled path in the message above.

**Fix.** Upgrade to 26.7.0 or later, which resolves a relative `pdfSrc` against your app's base
URL the way `<img src>` is resolved. Absolute, protocol-relative and root-relative values
(`https://...`, `//...`, `/assets/...`) pass through untouched. On an older version, write
`/assets/sample.pdf`. If you had worked around the old behaviour with a path such as
`../../../docs/a.pdf`, change it when you upgrade.

**Why, with a non-root `<base href>`.** Say the app is deployed under `/portal/` and built with
`--base-href /portal/`. Since 26.7.0, `assets/sample.pdf` becomes `/portal/assets/sample.pdf`, which
is right. A root-relative `/assets/sample.pdf` skips the base and asks for a file outside your
app. The viewer's own address, `assets/pdfjs/web/viewer.html`, is relative too and follows the
base href, while a `viewerFolder` that starts with `/` does not.

**Fix.** Set the base href at build time and keep `pdfSrc` and `viewerFolder` relative to the app.

## The PDF is on another origin

**You see**, since 26.8.0, the error box and `onDocumentError` with `name: 'FetchError'` and a
message that names the missing header:

```text
Failed to fetch PDF: cross-origin request to https://files.example.com failed (Failed to fetch). The browser blocks it unless that server sends an Access-Control-Allow-Origin header that allows https://app.example.com.
```

Chrome logs its own line next to it:

```text
Access to fetch at 'https://files.example.com/invoices/42.pdf' from origin 'https://app.example.com' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

**Why.** A string `pdfSrc` on another host, another port, a storage bucket or a CDN loads since
26.8.0, as it did up to 20.0.1, but only if that server allows your app with CORS headers. The
component downloads such a URL itself with `fetch()` and hands the viewer a local blob, because
the PDF.js viewer page refuses a file URL whose origin differs from its own. That has
consequences worth knowing:

- The whole file is downloaded before the first page shows. `(onProgress)` reports the download.
- The request comes from your page, so a Content Security Policy on your page has to list the
  PDF's origin in `connect-src`.
- The download name comes from the last segment of the URL's path, and a `#page=2` fragment on the
  URL still opens that page.

From 25.0.0 to 26.7.0 such a URL was refused before any request was sent, CORS or not. The
console showed an uncaught `Error: file origin does not match viewer's`, and `onDocumentError`
carried `An error occurred while loading the PDF.`

**Fix.** Add CORS headers on the PDF's server that allow your app's origin. Pre-signed storage
URLs need them too. Or give the viewer something on your own origin:

| Approach | CORS needed on the PDF's server | Trade-off |
|---|---|---|
| Serve or proxy the file through your own backend and pass that URL | No | The viewer fetches it itself, so range requests and streaming keep working |
| Keep the remote URL, with or without `[httpHeaders]` or `[withCredentials]` | Yes | The component downloads the whole file with `fetch()` first, then shows it. `(onProgress)` reports the download |
| Fetch it yourself and bind a `Blob`, `ArrayBuffer` or `Uint8Array` | Yes, unless you fetch through your own backend | Same as above, with your own code in charge of the request |

Token-protected APIs take the second row with a header:

```html
<ng2-pdfjs-viewer
  pdfSrc="https://files.example.com/invoices/42.pdf"
  [httpHeaders]="{ Authorization: 'Bearer ' + token }">
</ng2-pdfjs-viewer>
```

An `Authorization` header makes the browser send a preflight request, so the server has to allow
that header as well as your origin. When the server answers with an error status instead, the
message is `Failed to fetch PDF: HTTP 403 Forbidden` or similar. Code for the `Blob` and
`ArrayBuffer` route is in [Display a PDF in Angular](./display-pdf-in-angular), and the
[FAQ](../faq) has a bucket CORS configuration.

## Content Security Policy

Two documents are involved, and each has its own policy.

**The viewer page** carries a policy of its own in a `<meta>` tag, written by PDF.js:

```text
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self'; img-src 'self' blob: data:; media-src blob:; font-src 'self' data:; connect-src * blob: data:; base-uri 'none'; form-action 'none';
```

A policy in a `<meta>` tag of your `index.html` does not reach into the frame. A policy sent as
an HTTP header on every response does: `viewer.html` then gets your policy on top of its own, and
the browser enforces both. In that case your header has to allow at least what the list above
allows. With only `default-src 'self'` as a header, the test document still opened, but the
console filled with lines such as these, for the viewer's `data:` images and its WebAssembly
modules:

```text
Loading the image 'data:image/svg+xml;...' violates the following Content Security Policy directive: "default-src 'self'". Note that 'img-src' was not explicitly set, so 'default-src' is used as a fallback.

WebAssembly.instantiateStreaming(): Compiling or instantiating WebAssembly module violates the following Content Security policy directive because 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive: "default-src 'self'".
```

**Your page** needs three things for the component:

- **Frames from your own origin.** `frame-src 'self'`, or a `default-src` that includes `'self'`.
- **A nonce for Angular's component styles.** Angular adds the component's styles (container,
  spinner, error overlay) as `<style>` elements. A `style-src` without a nonce or
  `'unsafe-inline'` blocks them, and the viewer shrinks to 150 pixels tall, the default height
  of an iframe. The console line starts
  `Applying inline style violates the following Content Security Policy directive`.
  Angular's fix is the `ngCspNonce` attribute on your root element, with the same nonce in
  `style-src`. This applies to every Angular component with styles, not only this one.
- **`connect-src` for anything your page fetches.** With `httpHeaders` or `withCredentials`, and
  since 26.8.0 for any `pdfSrc` on another origin, the component downloads the PDF from your page,
  so the PDF's origin has to be listed. The same goes for the endpoint in `aiAssistantConfig`, and
  for requests you make to build a `Blob`. A `data:` URL in `pdfSrc` needs nothing here: since
  26.8.0 the component decodes it without a request.

This header was checked with a string `pdfSrc` on the app's own origin, and produced no
violations from the component or the viewer:

```text
default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'nonce-RANDOM'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:; media-src blob:; frame-src 'self'
```

Treat it as a starting point: one PDF and one browser are not every document, and your own app
will need entries of its own.

Three smaller points:

- A `style="height: 800px"` attribute, as used in the examples in these docs, is an inline style
  too. Under a strict `style-src`, give the wrapper its height from a stylesheet class instead.
  The component's own `iframeBorder` is applied through a style binding, which a strict
  `style-src` allows.
- `customCSS` needs no nonce. Since 26.5.0 it is applied as a constructable stylesheet, and the
  `cspNonce` input is ignored.
- Chrome prints this warning for every viewer:
  `An iframe which has both allow-scripts and allow-same-origin for its sandbox attribute can escape its sandboxing.`
  That is expected: the viewer has to be same-origin and has to run scripts. The sandbox limits
  what links and navigation can do; it is not a wall around hostile content.

## The error box over the viewer

**You see** a box over the viewer area titled "Error Loading PDF", with a message and a close
button. Since 26.8.0 every failed load shows it: a missing or damaged file (with PDF.js's own
message, such as `Missing PDF file.`), a `FetchError`, a `ViewerAssetsError`. It has
`role="alert"` and follows the dark theme. A password prompt is not a failure and shows no box.
Up to 20.0.1 the viewer showed a red error bar instead; from 25.0.0 to 26.7.0 a failed load showed
nothing unless `errorOverride` was true.

**Change the text.** `errorMessage` on its own is added after PDF.js's message. With
`[errorOverride]="true"`, or with `[errorAppend]="false"`, it replaces the message. In 26.7.0,
`errorMessage` with `errorOverride` was still appended, because `errorAppend` defaults to `true`.

**Use your own markup.** `customErrorTpl` replaces the box's contents and receives `errorMessage`,
`errorName` and `errorClass`. Since 26.8.0 it shows without `errorOverride`.

**Show nothing.** `[showErrorOverlay]="false"` draws no box, for an app that reports the failure
itself from `(onDocumentError)`. `dismissError()` closes the box from code, as its close button
does; the next failed load shows it again.

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  [showErrorOverlay]="false"
  (onDocumentError)="showBanner($event.message)">
</ng2-pdfjs-viewer>
```

In `externalWindow` mode the box is not used: the message shows in the new window. The
[Error-Display-Examples](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/Error-Display-Examples.md)
page has more templates.

## Event handlers never run

Events reach your component by two routes. `onDocumentLoad`, `onPageChange`, `onScaleChange`,
`onRotationChange`, `onBeforePrint` and `onAfterPrint` come from handlers the component attaches
to PDF.js's event bus inside the frame. The rest, `onDocumentError` and `onPageRendered` among
them, are sent by a small script in the viewer page with `postMessage` and re-emitted as Angular
outputs. Both routes end in ordinary outputs, so a binding is all you write:

```typescript
import { Component } from '@angular/core';
import { DocumentError, PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-report',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      <ng2-pdfjs-viewer
        pdfSrc="assets/sample.pdf"
        (onDocumentLoad)="loaded = true"
        (onPageChange)="page = $event"
        (onDocumentError)="failed($event)">
      </ng2-pdfjs-viewer>
    </div>
  `,
})
export class ReportComponent {
  loaded = false;
  page = 1;

  failed(error: DocumentError) {
    console.error(error.name, error.message);
  }
}
```

You don't need your own `window.addEventListener('message', ...)`, and you don't need to set
`viewerId`: the component generates one and matches each message to the iframe it came from.

`onDocumentLoad` carries the page count since 26.8.0 (25.0.0 to 26.7.0 emitted `undefined`). It
fires once PDF.js has set the first view, after the first `onScaleChange` and `onPageChange`, so a
zoom or page you set in the handler stays.

If the handlers stay silent, it is one of these:

1. **`externalWindowOptions` contains `noopener` or `noreferrer`.** The browser then gives your
   page no handle to the new tab, so no output fires and methods resolve with `success: false`.
   The console warns once. Without those tokens, outputs and methods reach an external window
   since 26.8.0; from 25.0.0 to 26.7.0 none did, and the console said
   `PdfJsViewer: programmatic actions and event relays are not available in externalWindow mode - the postMessage channel only connects to the embedded iframe viewer.`
   [External window](../features/external-window) has the details.
2. **The viewer never started.** No viewer, no events. Work through the first three sections of
   this page, and bind `(onDocumentError)` next to `(onDocumentLoad)` so a failed load isn't
   silent.
3. **The viewer files come from another origin.** Both routes need the viewer page on your app's
   origin: the component reads objects inside the frame, and the viewer's script only posts
   messages to its own origin. A `viewerFolder` on a CDN host breaks them. Host the folder with
   the app.
4. **The viewer is hidden with `display: none`.** The [FAQ](../faq) covers that case. Since
   26.8.0 a viewer that loaded while hidden gets the right zoom and page when it is shown, with an
   extra `onScaleChange` and `onPageChange` at that moment.

`onIdle` has one quirk. The viewer only watches for inactivity when something is subscribed to
`onIdle` at the moment the viewer starts a document, so bind it in the template.

## It broke after an upgrade

**You see** a problem that appears right after a deploy that bumped `ng2-pdfjs-viewer`, affects
some users and not others, and goes away for anyone who does a hard reload. Since 26.8.0 the
console names it, once per page:

```text
ng2-pdfjs-viewer: the viewer assets served from "assets/pdfjs" are older than this check (they report no version, so 26.7.0 or earlier), but the installed package is 26.8.0. Copy the pdfjs folder from node_modules/ng2-pdfjs-viewer again (the "assets" entry in angular.json does it on every build) and clear the browser, CDN and service-worker caches for that folder. The viewer is left running, but it can misbehave until both sides are the same version.
```

Assets from 26.8.0 or later report their version, and the message says `are from version ...`
instead. The rest of the symptom depends on which files a cache kept. When the PDF.js version
changed between the two releases, PDF.js itself can say so too. These two messages are in the
bundled files:

```text
The API version "..." does not match the Worker version "...".
The API version "..." does not match the Viewer version "...".
```

**Why.** The component is compiled into your app's bundles, and Angular gives those hashed file
names that change when the code does. The files under `assets/pdfjs` are copied as they are and
keep the same names from release to release. A browser or CDN cache can therefore pair a new
component with an old `viewer.html`, `viewer.mjs`, `postmessage-wrapper.js`, `pdf.mjs` or
`pdf.worker.mjs`.

What the library does about it, and where that stops:

- The build stamps the package version into the component and into `postmessage-wrapper.js`,
  which reports it when the viewer starts. On a mismatch the component logs the message above
  and emits `onViewerAssetsMismatch` with `{ componentVersion, assetsVersion, message }`;
  `assetsVersion` is `null` for assets from 26.7.0 or earlier. The viewer keeps running. The check
  is new in 26.8.0 and addresses [#466](https://github.com/intbot/ng2-pdfjs-viewer/issues/466).
- In development mode the component adds a timestamp parameter to the `viewer.html` address, so
  `ng serve` always asks for that page again.
- In a production build, since 26.8.0, the address carries `&v=` and the package version, so
  `viewer.html` itself is fetched again after an upgrade. The scripts and styles that page loads
  keep their fixed names and are not covered; the version check is what catches those. 26.7.0
  and earlier added nothing in production.
- PDF.js checks its own three pieces, which is where the two messages above come from.

To send a mismatch to your error tracking:

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  (onViewerAssetsMismatch)="assetsMismatch($event)">
</ng2-pdfjs-viewer>
```

```typescript
import { ViewerAssetsMismatch } from 'ng2-pdfjs-viewer';

assetsMismatch(mismatch: ViewerAssetsMismatch) {
  this.errorTracker.warn(mismatch.message); // your own logging service
}
```

It is also easy to cache these files for longer than you meant to. The `server.ts` that Angular
CLI 22 generates for an SSR app serves the whole browser folder with `maxAge: '1y'`, and that
folder includes `assets/pdfjs`.

**Fix.** The version check tells you it happened; preventing it is hosting configuration. Pick
one:

Make the browser revalidate the folder. `no-cache` still lets it reuse a file after the server
confirms it hasn't changed.

```nginx
location /assets/pdfjs/ {
    add_header Cache-Control "no-cache";
}
```

Or put the version in the folder name and keep the long cache. Change both lines when you
upgrade:

```json title="angular.json (build options)"
{
  "glob": "**/*",
  "input": "node_modules/ng2-pdfjs-viewer/pdfjs",
  "output": "/assets/pdfjs-26.8.0"
}
```

```html
<ng2-pdfjs-viewer viewerFolder="assets/pdfjs-26.8.0" pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
```

If a CDN sits in front of the app, purge `/assets/pdfjs/*` as part of each deploy.

## Old browsers and iOS versions

The README states the floor:

> **Browser support:** PDF.js 6 targets current browsers. Safari and iOS are supported from
> version 17, tested on real devices from iOS 17.0 to 18.5. On Safari and iOS 16 or older PDF.js 6
> cannot run; the viewer stops loading and fires `onDocumentError` with
> `name: 'UnsupportedBrowser'`, so your app decides what those users see.

For Chrome and other Chromium browsers the changelog puts it this way: "the practical floor for
the modern build is about Chrome 125, where CSS `round()` sets the limit and no polyfill helps."

**You see**, on a browser below the floor, a spinner that stops and no pages, and since 26.8.0
the error box with the message. `onDocumentError` arrives with `name: 'UnsupportedBrowser'` and a
message that starts `This browser can't run the PDF viewer`.

**Fix.** There is no setting that makes PDF.js 6 run there. Show those users something useful:

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" (onDocumentError)="failed($event)"></ng2-pdfjs-viewer>
```

```typescript
failed(error: DocumentError) {
  if (error.name === 'UnsupportedBrowser') {
    this.showDownloadLink = true;
  }
}
```

[Loading documents](../features/loading-documents) shows the same check inside a
`customErrorTpl`. Since 26.8.0 the template shows on its own; 26.7.0 and earlier also needed
`[errorOverride]="true"`.

If Safari or iOS 17 and later fails, check your package version before anything else. 26.5.1
fixed several start-up and drawing problems on Safari 17.0 to 18.3.

## Angular version errors

The package's peer range is Angular `>=16`. On Angular 15 or older, what you see depends on how
far the install got.

**At install, with 26.7.0 or later**, npm stops:

```text
npm error code ERESOLVE
npm error ERESOLVE unable to resolve dependency tree
npm error Could not resolve dependency:
npm error peer @angular/common@">=16.0.0" from ng2-pdfjs-viewer@26.7.0
```

**At build**, if you forced the install with `--force` or `--legacy-peer-deps`, or you are on an
earlier release whose peer range still allowed older Angular. Both texts below were captured
with 26.6.1. On Angular 14 and 15 no input binding compiles, even with the module imported:

```text
error NG8002: Can't bind to 'pdfSrc' since it isn't a known property of 'ng2-pdfjs-viewer'.
```

On Angular 12 and 13 the Angular linker rejects the package. The first version number in its
message follows the Angular release the package was built with:

```text
This application depends upon a library published using Angular version 22.0.1, which requires Angular version 14.0.0 or newer to work correctly.
```

**Fix.** Move the app to Angular 16 or later.

Two look-alikes on a supported Angular version:

- The same `NG8002` text means `PdfJsViewerModule` is missing from the `imports` of the component
  or module that uses the tag.
- `Cannot find module 'ng2-pdfjs-viewer/ai'` came from projects whose `tsconfig.json` uses
  `"moduleResolution": "node"` without `skipLibCheck`, the Angular 16 default. 26.7.0 fixed it.

## Still stuck

The [FAQ](../faq) answers how-to questions rather than failures. For anything this page doesn't
cover, [open an issue](https://github.com/intbot/ng2-pdfjs-viewer/issues) with the console
output, the `onDocumentError` payload, and your Angular and package versions.
