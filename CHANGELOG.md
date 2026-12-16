# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [26.8.0] - 2026-12-15

Bundled PDF.js: **6.5.438** (unchanged).

Most of this release brings back behaviour that worked up to 20.0.1, the last release on the
hand-patched PDF.js 2.2.171 viewer, and broke when the package moved to stock PDF.js in 25.0.0.
It also fixes form data, which didn't work in 26.6.0 and 26.7.0, and content protection, which
was broken in 26.7.0. If you handle `onDocumentLoad`, show your own load errors, set `zoom` to a
number or load PDFs from another origin, read **Upgrading** at the end of this entry.

### Fixed

**Restored from 20.x.** Each of these worked up to 20.0.1.

- **A `pdfSrc` URL on another origin loads again** (S3, a CDN, an API host). Stock PDF.js refuses a
  file whose origin differs from the viewer's, so the component now downloads such a URL itself
  with `fetch()` and hands the viewer a blob, the route `httpHeaders` already used. The server has
  to send CORS headers (`Access-Control-Allow-Origin` for your app's origin). Two trade-offs: the
  whole file downloads before the first page shows (PDF.js streamed it in 20.x), and the request
  now comes from your page, so a strict Content-Security-Policy must list the PDF's origin in
  `connect-src`. `onProgress` reports the download. Without CORS headers the load fails with an
  `onDocumentError` named `FetchError` whose message names the missing header (it used to be "An
  error occurred while loading the PDF."). The download name comes from the URL's last path
  segment and a `#page=2` fragment is honoured, for `httpHeaders` and `withCredentials` sources
  too. A download that a newer `pdfSrc` has superseded no longer replaces the newer document.
  Apps opened from `file://` keep loading URLs directly.
- **String URLs are requested exactly as written**, the way `fetch()` requests them. A literal `+`
  is never turned into a space, and escapes such as `%26`, `%2B` or `%23` in a same-origin URL
  are no longer decoded before the request (up to 26.7.0 a same-origin URL was decoded once more
  than written). One exception keeps 20.x code working: a string that is entirely
  `encodeURIComponent()` output, with an escaped `:`, `/` or `?` in it, is decoded once first, so
  `[pdfSrc]="encodeURIComponent(url)"` loads again.
- **The 20.x names `nameddest`, `pagemode`, `rotatecw` and `rotateccw` are accepted again** as
  deprecated aliases for `namedDest`, `pageMode`, `rotateCW` and `rotateCCW`, with one console
  warning each. `rotateCW="true"`, `rotatecw="true"` and a bare `rotateCW` attribute count as
  true. All 13 deprecated aliases can now be read as well as written (they return the value of
  the input they forward to), and the button ones (`openFile`, `download`, `print`, `find`,
  `fullScreen`, `viewBookmark`) follow runtime changes.
- **`zoom="150"` means 150% again.** 26.x read it as a scale factor of 150 and showed a blank
  page. A bare number above 25, the largest scale PDF.js's own controls reach, is now a
  percentage. Numbers up to 25 stay scale factors (`zoom="1.5"` is 150%), `"150%"` still works,
  and `auto`, `page-fit`, `page-width`, `page-actual` and `page-height` are unchanged. `[zoom]`
  and `setZoom()` accept numbers (a number used to throw and leave the viewer blank). After
  `zoom="150"`, `zoomChange` emits the scale factor `"1.5"` a microtask after the input is set,
  and `[(zoom)]` bound to `150` doesn't loop.
- **Short forms for `cursor`, `scroll` and `spread` are accepted again**, in either case: cursor
  `H` (hand) and `S` (select); scroll `V`, `H`, `W` and `P` (vertical, horizontal, wrapped,
  page); spread `N`, `O` and `E` (none, odd, even). The change events carry the full name. `Z`
  maps to the zoom cursor, which PDF.js has no tool for, so the cursor stays on select, as it did
  in 20.0.1.
- **`onDocumentLoad` emits the page count again**, typed `EventEmitter<number>`. 25.x and 26.x
  emitted `undefined`, which broke handlers typed to take a number under strict templates. It now
  fires after PDF.js has set the initial view (its `documentinit`, a few milliseconds after
  `documentloaded`), so a zoom or page you set in the handler, by method or through a bound
  input, stays. The initial view's `onScaleChange` and `zoomChange` now come before
  `onDocumentLoad`, as in 20.0.1. A start page set through `[page]` is applied just after it, so a
  handler that reads the page there still sees 1. `onPagesInit` still follows it directly.
- **A failed load is visible again.** 20.x showed PDF.js's red error bar; 26.x showed nothing
  unless `errorOverride` was true. The component's error overlay now appears by default with
  PDF.js's own message (for example "Missing PDF file."), and the same goes for corrupt files,
  `FetchError` and `ViewerAssetsError`. The overlay has `role="alert"`, a close button, and
  follows the dark theme. A password prompt is not an error. The error inputs work as they did in
  20.x: `errorMessage` alone is appended to PDF.js's message, `errorMessage` with `errorOverride`
  replaces it (26.7.0 appended it, because `errorAppend` defaults to true), `[errorAppend]="false"`
  replaces it, and `customErrorTpl` shows without `errorOverride`. With `errorOverride` and
  `errorMessage` set, `onDocumentError.message` for `FetchError` and `ViewerAssetsError` is your
  text.
- **`viewer.html` opened directly**, as in a hand-built "open in new tab" link from the 20.x
  README, honours the 20.0.1 URL parameters again: `openFile`, `download`, `print`, `find`,
  `fullScreen` and `viewBookmark` (these can only hide a button), `startDownload`, `startPrint`,
  `lastpage`, `rotatecw`, `rotateccw`, `cursor`, `scroll`, `spread`, `locale`, `useOnlyCssZoom`,
  `fileName`, `errorMessage`, `errorOverride` and `errorAppend`, plus a new `errorShow`. Every
  value is checked against a fixed set (booleans are `true`, `1`, `false` or `0`), `fileName` is
  reduced to a plain name ending in `.pdf`, and `errorMessage` is capped at 300 characters and
  written as text. The page shows an error bar when the document fails to load. When a host
  component configures the viewer, its configuration always wins over these parameters.
- **`externalWindow` works again.** In 20.x every option travelled in the pop-up's URL; in 26.x
  nothing reached the pop-up. Inputs, outputs, methods and two-way bindings now reach it through
  `window.opener`, with the message source, origin and a per-load channel id checked on both
  sides. Checked in headless Chrome: the six button-hiding inputs, `printOnLoad` (the old "print
  preview" recipe with `startPrint`), `downloadOnLoad` with `downloadFileName`, `page`, `zoom`
  (including `"150"`), `showLastPageOnLoad`, rotation, cursor, scroll, spread, page mode,
  `locale`, `theme`, `setPage()`, `onDocumentLoad`, `onPageChange` and a custom error message in
  the pop-up. A method called while no window is open (before `refresh()`, after the reader
  closed it, after the browser blocked it) resolves at once with `success: false` and a reason
  instead of staying pending. Closing the pop-up settles pending calls, a later `refresh()` opens
  a working window, and a blocked pop-up no longer makes the next `refresh()` throw. A second
  viewer that loads into the same named `target` window takes it over, and the first viewer's
  calls resolve with `success: false`. The loading spinner is no longer written into a named
  window that already holds a page, `[diagnosticLogs]` reaches the pop-up, and the console
  warning that said the channel was unavailable is gone. A blob source is revoked when the host
  component is destroyed. Custom toolbar and sidebar templates, page overlays, the AI panel and
  other host-side overlays still don't appear in a pop-up.

  With `noopener` or `noreferrer` in `externalWindowOptions` the browser gives your page no handle
  to the window, so there is no channel. The document opens directly in one tab (no empty extra
  tab), and the options that fit in the URL apply: the six button switches, page, zoom, rotation,
  cursor, scroll, spread, page mode, locale, download name, last page, print and download on
  load, and the error text. The console warns once and `viewerTab` stays `undefined`. Theme and
  colours, `customCSS`, `showAnnotations`, toolbar and sidebar groups, `chromeless`, layout inputs,
  `contentProtection`, `externalLinkTarget`, `rememberLastView`, `annotationEditor`, `formData`,
  `signatureStorage`, later input changes, methods and outputs all need the channel.

**Forms and content protection.**

- **Form data works again.** PDF.js 6.5's `getFieldObjects()` returns a `Map`, which broke it in
  26.6.0 and 26.7.0. `getFormData()`, `setFormField()`, `[(formData)]` in both directions,
  `formDataChange`, values bound before the document loads (including fields on later pages, and
  values bound before the first `pdfSrc`) and `getDocumentAsBlob()` carrying the values all work.
  Values have the shapes `FormDataMap` describes: a checkbox is `true` or `false`, a radio group is
  the selected export value or `null`, and parent nodes and push buttons are no longer keys. A
  dropdown accepts its display text as well as its export value. `setFormField()` with a name the
  document doesn't have resolves with `success: false`. `[(formData)]` no longer sends the
  viewer's own report back to it. Two limits: bound values are not written into a different
  document after `refresh()` or a new `pdfSrc` (on purpose: it may be someone else's form), and a
  multi-select list box returns an array although the type says string.
- **Content protection works.** `blockPrint` and `blockDownload` hide their buttons when the
  viewer loads. `blockDownload` stops every PDF.js save route, `triggerDownload()` and
  `downloadOnLoad` included (`getDocumentAsBlob()` is not affected). `triggerPrint()` and
  `triggerDownload()` resolve with `success: false` while blocked. `disableTextSelection`
  prevents selecting and copying page text. Every flag stays in force after `refresh()` and a new
  `pdfSrc`. `showPrint`/`showDownload` and `contentProtection` no longer override each other:
  whichever hides a button wins. Changing `[showToolbar]` or `[showSidebar]` at runtime no longer
  undoes `chromeless`. It is still client-side deterrence, not DRM.

**Other fixes.**

- **Server-side rendering no longer throws.** 26.7.0 logged `ReferenceError: window is not
  defined` on every SSR request, because `ngOnDestroy`, `ngOnChanges`, `refresh()` and the load
  path touched `window` and `document` on the server. Measured on Angular 22.3 (`@angular/ssr`),
  19.2 and 17.3: no error, and the page hydrates and loads. The server renders the host element
  and an empty iframe, and the viewer starts in the browser, so a client-only wrapper around it is
  optional now.
- **`data:` URL sources load.** The viewer's origin check refused them, and a large one failed with
  HTTP 431. The component decodes them itself, with no network request, so they work under
  `connect-src 'self'`. The download name is `document.pdf`.
- **Writing the page the viewer is already on no longer scrolls to the top of that page.** Feeding
  `(onPageChange)` back into `[page]` used to do that on every page the reader scrolled into (in
  our measurement a scroll to 3061 px snapped back to 2670 px; now it stays at 3061). Use
  `setPage()` to jump to the top of a page.
- **Invalid navigation fails instead of reporting success.** `setPage()` and `goToPage()` with a
  page outside the document resolve with `success: false` and "valid pages are 1 to N". So does an
  unknown named destination, an invalid `setZoom()` value, an unknown scroll, spread, cursor or
  page mode, and a rotation that isn't a multiple of 90. An unknown cursor no longer switches the
  viewer to select. `[page]` out of range logs a library warning instead of a PDF.js console error,
  and `page = null` no longer throws.
- **`iframeBorder` values are applied.** `0`, `"0"`, `false`, `"false"`, `"none"`, `""`, `null`
  and `undefined` mean no border; `true`, `1`, `"1"` and `"true"` give the default `1px solid
  #ccc`; any other string is used as the CSS `border` value, such as `"2px solid #1976d2"`, and an
  invalid one falls back to the default. Up to 26.7.0 every non-zero value gave the default
  border. It goes through a style binding, so it works under a CSP that forbids inline styles.
- **A viewer survives a DOM move** (an `@for` reorder, CDK drag-drop, a portal). The browser
  re-creates a moved iframe as `about:blank`; the component now notices and reloads the viewer on
  the same page, zoom and rotation, reusing the blob, so nothing downloads twice. Load events fire
  again and unsaved edits made in the viewer are lost.
- **A viewer loaded in a hidden container** (`display: none`, a closed tab, a collapsed panel) gets
  the right zoom and page when it's shown: we measured a scale of 0.72 before and 1.25 after, the
  same as a visible load. Extra `onScaleChange` and `onPageChange` events fire at that moment.
  PDF.js still logs "offsetParent is not set" while the container is hidden.
- **Event payloads are filled in.** `onOutlineLoaded.items` carries the outline as
  `DocumentOutlineItem` objects (title, page number where it resolves, children) instead of an
  always-empty array, and the event arrives slightly later than before. `onBookmarkClick.pageNumber`
  is set (it was `undefined`). `onFind.phraseSearch` is `true` for ordinary searches, and a
  multi-term query arrives as one space-joined string.
- **Missing or broken viewer assets fail with an error** instead of an endless spinner.
  `onDocumentError` fires with name `ViewerAssetsError`, a message that names the viewer URL that
  was requested and the usual causes, and a `reason`: `http-error`, `app-index` (a single-page-app
  fallback answered with your `index.html`; the frame is blanked), `not-viewer`,
  `engine-not-started`, `wrapper-missing`, `not-ready` or `unreadable`. The spinner stops and
  queued actions resolve with "Viewer did not start". A page that can't be the viewer fails at
  once; otherwise the viewer has `viewerReadyTimeout` milliseconds after the frame's load event to
  report ready, so a slow PDF download never trips it. `.mjs` files served with the wrong MIME
  type still report `ViewerLoadError` (the name is kept for compatibility), now with the cause.
- **The component checks that the served assets are its own version**, which addresses
  [#466](https://github.com/intbot/ng2-pdfjs-viewer/issues/466). The build stamps the package
  version into the component and into `postmessage-wrapper.js`. When they differ (a stale browser
  or CDN cache after an upgrade, an old `pdfjs` folder copied by hand) the component logs one
  `console.error` naming both versions and the fix, and `onViewerAssetsMismatch` emits
  `{ componentVersion, assetsVersion, message }`. The viewer keeps running. Assets from 26.7.0 or
  earlier report no version and count as a mismatch (`assetsVersion` is `null`). Production viewer
  URLs now carry `&v=<version>`, so `viewer.html` itself is never an old cached copy; the scripts
  it loads are caught by the version check.
- An empty `pdfSrc` no longer shows a permanent "Loading PDF...". The iframe stays hidden until a
  source is set, the spinner shows from then until the load succeeds or fails, and
  `[showSpinner]="false"` still works.
- `viewerId` is URL-encoded, so a `#` or `&` in it no longer breaks the file parameter.
- The config-object inputs (`controlVisibility`, `autoActions`, `errorHandling`, `viewerConfig`,
  `themeConfig`, `groupVisibility`, `layoutConfig`) ignore `null` and `undefined`, such as an
  `async` pipe before its first value, instead of throwing. Earlier values are kept.
- `diagnosticLogs` keeps the viewer's own logging on after a reload, and `themeConfig.iframeTitle`
  is applied.
- `getActionStatus()` returns `'executing'` while an action is in flight.
- `downloadFileName="X.PDF"` no longer becomes `X.PDF.pdf`.
- `showLastPageOnLoad` wins over a page remembered from the last visit.
- `cspNonce` is no longer sent to the viewer. It has been ignored since 26.5.0.

### Added
- `pageChange` output (the 1-based page number), so `[(page)]` compiles and follows scrolling.
  `onPageChange` is unchanged.
- `showErrorOverlay` input (default `true`). Set it to `false` when your app shows its own message
  from `onDocumentError`; it also covers `customErrorTpl` and the error bar in an external window.
- `dismissError()` method. It hides the error overlay (the overlay's close button calls it); the
  next failed load shows it again.
- `viewerReadyTimeout` input: milliseconds after the viewer page's load event before the load
  fails with `ViewerAssetsError`. Default `10000`; `0` turns the check off.
- `onViewerAssetsMismatch` output with the `ViewerAssetsMismatch` type.
- `DocumentOutlineItem` type, and `DocumentError.reason`.
- The deprecated input aliases `nameddest`, `pagemode`, `rotatecw` and `rotateccw`.
- An `errorShow` URL parameter for `viewer.html` opened directly (`errorShow=false` hides the
  error bar).

### Changed
- `onDocumentLoad` is typed `EventEmitter<number>` (was `EventEmitter<void>`) and fires after the
  initial view is set, after the first `onScaleChange`, `zoomChange` and `onPageChange`.
- The error overlay shows by default, and `errorMessage` with `errorOverride` replaces PDF.js's
  message instead of being appended to it.
- A bare `zoom` number above 25 is a percentage.
- `BookmarkClick.dest` is typed `string | any[] | null` (was `string | null`). Explicit
  destinations arrive as the array stored in the PDF.
- `DocumentOutline.items` is typed `DocumentOutlineItem[]` (was `any[]`).
- `setPage()`, `goToPage()`, `setZoom()`, `setCursor()`, `setScroll()`, `setSpread()`,
  `triggerPrint()`, `triggerDownload()` and `setFormField()` resolve with `success: false` when
  the viewer can't do what was asked (a page out of range, an unknown mode, printing or
  downloading blocked by `contentProtection`, a field the form doesn't have).

### Upgrading
- **Failed loads now show an overlay.** If your app already shows its own message from
  `onDocumentError`, add `[showErrorOverlay]="false"` or your users see both.
- **`onDocumentLoad` passes the page count and fires a few milliseconds later**, once the initial
  view is set. A handler that takes no argument keeps working. Code that relied on it coming
  before the first `onPageChange` or `onScaleChange` sees the reverse order now.
- **`errorMessage` with `errorOverride`** replaces PDF.js's message, as in 20.x; 26.7.0 appended
  it. Use `[errorOverride]="false"` if you want your text after PDF.js's.
- **A `zoom` number above 25 is a percentage.** Scale factors up to 25 (2500%) are read as before.
  If you converted percentages to scale factors to work around 26.x, that still works.
- **Cross-origin `pdfSrc` URLs are fetched by your page.** The PDF's server must send CORS
  headers, a strict CSP needs the PDF's origin in `connect-src`, and the whole file downloads
  before the first page shows. For page-by-page loading of a large file, serve it from your app's
  origin with HTTP range support and load it without `httpHeaders` or `withCredentials`.
- **`BookmarkClick.dest` is wider.** Code that assigns it to a `string | null` needs a
  `typeof dest === 'string'` check first.
- **Bound form values stay with their document.** `[(formData)]` values are not written into a
  different document after `refresh()` or a new `pdfSrc`; set the binding again for the new one.
- **Methods report failures.** If you check `success` on the results of `setPage()`, `setZoom()`
  or the mode setters, out-of-range and unknown values now come back as `success: false`.

## [26.7.0] - 2026-12-15

Bundled PDF.js: **6.5.438** (unchanged).

### Added
- `ng add ng2-pdfjs-viewer` now does the setup step people miss: after the CLI installs the
  package, it adds the PDF.js assets entry to the app's `angular.json` and prints the import
  line. It leaves an entry that is already there alone, and falls back to printing the manual
  step if it can't find a build target.
- `pdfSrc` accepts an `ArrayBuffer`, as the README already said it did. Until now only a URL
  string, a `Blob` or a `Uint8Array` worked. The buffer is copied, so yours stays usable.

### Changed
- **A relative `pdfSrc` is now resolved against your app's base URL**, the way `<img src>` is.
  `pdfSrc="assets/sample.pdf"` used to be handed to the viewer as-is and resolved against the
  viewer's own folder (`assets/pdfjs/web/`), so the path in our own quick start returned a 404.
  Absolute, protocol-relative and root-relative sources (`https://…`, `//…`, `/assets/…`) are
  untouched. If you worked around the old behaviour with a path relative to the viewer folder
  (for example `../../../docs/a.pdf`), switch to a root-relative or app-relative path.
- **The peer range is now Angular `>=16`** (was `>=10`). This matches what the package can do:
  on Angular 12 and 13 Angular's linker rejects it, and on 14 and 15 no `[input]` binding
  compiles, because the package is built with Angular 22. Earlier releases installed on those
  versions and then failed at build time; npm now reports the mismatch at install. The banner,
  badge and docs say Angular 16 to 22.
- The published package no longer lists `tslib` as a dependency. ng-packagr adds it to every
  Angular library by default, but the compiled bundles never imported it. The build now removes
  it and fails if an import ever appears, so `dependencies` in the published `package.json` is
  empty.

### Fixed
- Apps whose `tsconfig.json` uses `"moduleResolution": "node"` without `skipLibCheck` (the Angular 16
  default) failed to compile with `Cannot find module 'ng2-pdfjs-viewer/ai'`. The package now
  carries a `typesVersions` entry for its `/ai` and `/signals` entry points, so that setup builds.
- Docs: the API counts were years out of date (now 100+ inputs, 35 events, 25+ Promise-returning
  methods), the quick start no longer suggests a standalone component import that doesn't exist
  (import `PdfJsViewerModule` in a standalone component's `imports`), and the README states
  browser support: Safari and iOS 17 or later.

## [26.6.1] - 2026-12-07

No code changes. The component and the bundled PDF.js 6.5.438 are the same as 26.6.0.

### Changed
- The README on npm is brought up to date: it has the current banner text and a line inviting
  questions by email (codehippie1@gmail.com). The docs site and the demo link to the same address.

## [26.6.0] - 2026-11-18

Bundled PDF.js: **6.5.438** (from 6.4.299).

### Changed
- The bundled engine is now PDF.js 6.5.438, Mozilla's current stable release. It carries their
  fixes since 6.4.299: JPEG 2000 images with subsampled components, radio button, checkbox and
  choice-field scripting, truncated Flate streams, page trees with a broken entry, and text
  selection after a pointer release, among others. The full list is in the
  [PDF.js 6.5.438 release notes](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438).
  Inputs, outputs and methods are unchanged, and no new polyfills were needed for Safari and
  iOS 17.
- PDF.js 6.5 adds a second worker file, `pdfjs/build/pdf.renderer.mjs`, that can draw pages off
  the main thread. Mozilla ships it switched off in the viewer and the component leaves it
  off, so pages are drawn the way they were in 26.5.x and nothing requests the file. It's in
  the package with the same polyfills as `pdf.mjs` and `pdf.worker.mjs`, and `sbom.json` lists it.

## [26.5.2] - 2026-11-11

Bundled PDF.js: **6.4.299** (unchanged).

### Fixed
- A percentage zoom such as `setZoom('150%')` or `[zoom]="'150%'"` did nothing once the
  document was showing; the viewer logged "Invalid zoom value" instead. Percentages now work
  everywhere a zoom is accepted, and mean the same as the scale factor (`'150%'` is `'1.5'`).

### Docs
- The `setZoom()` reference listed `'actual'`, which isn't a zoom value. It's `'page-actual'`.

## [26.5.1] - 2026-11-11

Bundled PDF.js: **6.4.299** (unchanged).

### Fixed
- Safari and iOS older than 18.4 couldn't start the viewer
  ([#457](https://github.com/intbot/ng2-pdfjs-viewer/issues/457)). PDF.js 6.4.299 touches
  the `Iterator` global as soon as it loads, so on those versions the page stayed on
  "Loading PDF...". The polyfills injected into the bundled PDF.js now add the iterator
  helpers, `AbortSignal.any()` and async iteration of `ReadableStream`, which covers Safari
  and iOS 17 and 18.0 to 18.3.
- On Safari and iOS 17.0 to 17.3, pages kept their loading spinner and never drew. The PDF.js
  worker packs every font with `ArrayBuffer.prototype.transferToFixedLength()` (Safari 17.4),
  so no font reached the page; it's polyfilled now.
- On Safari and iOS older than 17.5 the toolbar icons were invisible and fields and menus lost
  their colours, because PDF.js sets them with CSS `light-dark()`. The build now appends plain
  fallback values for PDF.js's top-level colour variables, used only by browsers without
  `light-dark()` and following the component's `theme`. Some sidebar and dialog colours there
  still fall back to browser defaults.
- On Safari and iOS 17.0 and 17.1, pages were drawn about three times too large and cut off, and
  zooming or scrolling never showed the rest. PDF.js writes its stylesheet with CSS nesting, and
  those versions drop a nested rule that starts with an element name (Safari 17.2 relaxed that),
  including the one that fits each page's canvas to its box. The build now flattens the nesting
  in `viewer.css`, which also adds `-webkit-backdrop-filter` for Safari before 18.
- A numeric `zoom` set before the document's first view came out 100 times too small: `"1.4"`
  showed the page at 1.4% instead of 140%. PDF.js reads its initial zoom as a percentage, while
  `zoom` and `zoomChange` use scale factors, so an app that saved `zoomChange` and set it again
  on the next document lost the page. The value is now converted on that path. Thanks to
  @jhthompson for the fix. (#459)
- When PDF.js can't start at all, the loading spinner no longer runs forever. That happens on
  Safari and iOS 16 or older (no build of PDF.js 6.x supports them, Mozilla's legacy build
  included) or when a viewer file fails to load. The component now stops loading and fires
  `onDocumentError` with `name: 'UnsupportedBrowser'` or `name: 'ViewerLoadError'`, so the
  app decides what its users see.

### Added
- `customErrorTpl` templates receive `errorName` alongside `errorMessage` and `errorClass`, so
  a template can show its own message for an unsupported browser.

### Docs
- `Error-Display-Examples.md` described built-in error templates (`errorTemplate="basic"` and
  others) that were deprecated in 25.0.0 and are no longer in the package, and its custom
  template example read a context variable that doesn't exist. It now documents
  `customErrorTpl` as it works. Several docs-site examples left out `[errorOverride]="true"`,
  without which `customErrorTpl` never shows.

## [26.5.0] - 2026-10-24

Bundled PDF.js: **6.4.299** (was 6.0.227).

### Security
- The bundled PDF.js moves from 6.0.227 to 6.4.299, which includes Mozilla's security
  fixes from the 6.1 to 6.4 releases. Every earlier 26.x release bundles 6.0.227, so
  please upgrade. Mozilla's release notes:
  https://github.com/mozilla/pdf.js/releases

### Changed
- `customCSS` is now applied with a constructable stylesheet (`adoptedStyleSheets`) inside
  the viewer instead of a `<style>` element. The viewer page's Content Security Policy in
  PDF.js 6.4 no longer allows inline `<style>` elements (PDF.js moved its own print styles
  the same way), so the old approach would have been blocked. CSP doesn't apply to
  constructable stylesheets, so `cspNonce` is no longer needed for `customCSS` and is
  ignored. One limit: `@import` rules inside `customCSS` aren't supported there.
- The polyfills injected into the bundled PDF.js now also cover `Map`/`WeakMap`
  `getOrInsert` and `WeakMap.getOrInsertComputed`, which PDF.js 6.4 calls in the worker
  and the viewer.

### Fixed
- The CHANGELOG entry for the PDF.js 5.3.93 upgrade was headed "20.4.0 - 2024-12-07";
  it is 25.0.0, published 2025-09-08, and the upgrade was from PDF.js 2.2.171.
- `BILL-OF-MATERIALS.md` lists the bundled components and licences as they are: the
  Liberation Sans fonts PDF.js ships are version 1.07.4 under the Liberation font licence
  (GPL-2.0 with a font exception), not the SIL OFL, and the JBIG2 decoder is Apache-2.0.

## [26.4.4] - 2026-10-01

### Changed
- The README's total-downloads badge is live now. It reads an endpoint on
  angularpdf.com that adds up npm's download history in 18-month pieces (npm returns
  no more than that per request, which is why the stock `npm/dt` badge undercounts),
  so the npm page no longer shows a count frozen at publish time. The fixed counts in
  the README text and the package description move from 8.3M+ to 9M+.

No library code changed in this release; it ships the updated README and description to npm.

## [26.4.3] - 2026-10-01

### Fixed
- The bundled PDF.js now polyfills `Math.sumPrecise` (Chrome 147). PDF.js 6 calls it
  when it rebuilds fonts, lays out XFA tables and saves a document, so on older engines
  those paths failed with `Math.sumPrecise is not a function`. Thanks to @delagen for
  tracking it down. (#422)
- Text search threw `RegExp.escape is not a function` on Chrome 125 to 135. The find
  controller in `viewer.mjs` needs it; it now picks it up from the polyfills that
  `pdf.mjs` installs, since `pdf.mjs` runs first.
- `Uint8Array.prototype.toBase64` and `Uint8Array.fromBase64` (Chrome 140) are
  polyfilled too. Saved signatures, base64 images in XFA forms and one font-loading
  fallback use them.
- `bytes()` on `Response`, `Blob` and `Request` (Chrome 132) is polyfilled by hand,
  since core-js has no module for it. PDF.js uses it to fetch standard font data
  (Symbol, ZapfDingbats) and built-in CJK CMaps, so on older engines those fonts fell
  back to substitutes and CJK text using a predefined CMap didn't render at all. It
  also backs inserting pages from another PDF and compressing streams on save.
  Thanks to @delagen for spotting it and suggesting the fix. (#445)

With these, the practical floor for the modern build is about Chrome 125, where CSS
`round()` sets the limit and no polyfill helps.

## [26.4.2] - 2026-07-25

### Added
- The project is now registered with Zenodo, which archives each GitHub release
  and mints a DOI for it. This release is the first one archived; `CITATION.cff`
  is updated to match. No library changes.

## [26.4.1] - 2026-07-25

### Added
- `CITATION.cff` and `.zenodo.json`, so the library can be cited formally and each
  release is archived with a DOI. GitHub renders a "Cite this repository" button
  from the former; Zenodo reads the latter when it archives a release.

### Fixed
- The author's surname was misspelled ("Goapalakrishnan") in the package metadata
  and in both `LICENSE` files. Because build tools copy that string into the
  attribution files they generate, the typo had propagated into the open-source
  notices published by downstream products. Corrected to "Gopalakrishnan".

## [26.4.0] - 2026-07-10

### Added
- The bundled PDF.js (`pdf.mjs` and `pdf.worker.mjs`) now ships with `core-js`
  polyfills for five newer JavaScript APIs the PDF.js 6 build relies on —
  `Map.prototype.getOrInsertComputed`, `Promise.try`, `Promise.withResolvers`,
  `Uint8Array.prototype.toHex`, and `URL.parse`. Without them the viewer threw on
  startup in browsers that predate those APIs; it now runs on those older engines.
  The polyfills are injected into the two bundles at build time with esbuild, so
  consumers pull in nothing new at runtime — `core-js` stays a build-only
  dependency. Thanks to @delagen for the contribution. (#379)

## [26.3.1] - 2026-06-29

### Fixed
- `[controlVisibility]="{ print: false }"` (and the standalone `[showPrint]="false"`)
  now keeps the print button hidden after the document loads. PDF.js re-asserts its
  own `hidden` class on the print button on every load via its `printingallowed`
  handler, which wiped our hide and brought the icon back — most visibly with a Blob
  `pdfSrc`, whose fast local load lands after the hide. The viewer now hides buttons
  with a dedicated class PDF.js never touches, so the choice sticks. Thanks to
  @leominaudo for the report. (#373)

## [26.3.0] - 2026-06-27

### Performance
- Viewer state-sync transforms (zoom, scroll, spread, cursor, page mode) no longer
  allocate their lookup arrays on every call — the mode lists are hoisted to module
  constants. These transforms run on each scroll-mode, spread-mode, and zoom change the
  viewer emits back to the component.
- Remounting page overlays (`pageOverlayTpl`) across already-rendered pages now reuses
  the page element already in hand instead of re-finding it by selector, dropping one
  DOM query per page on long documents.

### Internal
- The scroll and spread mode lists now have a single source of truth, so the input
  whitelist and the numeric-to-name index map can no longer drift apart.

## [26.2.0] - 2026-06-27

### Added
- `ng2-pdfjs-viewer/signals`: a new entry point that projects viewer state — current
  page, zoom, total pages, search matches, read-aloud progress, annotation-editor
  state, sidebar, metadata, form data, and the view-mode strings — as read-only
  Angular signals. Call `pdfViewerSignals(viewer, { injector })` and read
  `signals.page()`, `signals.totalPages()`, `signals.loaded()` in a template, or
  build `computed`/`effect` on top. Aimed at zoneless / OnPush apps. Requires
  Angular 16+; the base package's `>=10` peer range is unchanged.
- AI assistant streaming: `PdfAiAssistant.ask()` and `complete()` take an optional
  `onToken` callback and stream the answer token-by-token over Server-Sent Events,
  falling back to a single response when the endpoint doesn't stream. The built-in
  chat panel renders the answer as it arrives.

### Fixed
- `onPagesInit` now fires once the document's pages initialize - it carries the
  page count and was declared but never emitted. This is what makes the new
  signals entry point's `loaded()` and `totalPages()` populate.

## [26.1.1] - 2026-06-23

### Changed
- npm `keywords` refreshed for search relevance, and `homepage` now points at the documentation
  site's domain, `angularpdf.com`.

### Documentation
- Docs site moved to `angularpdf.com` (the live demo moved to `demo.angularpdf.com`). Added an
  "Angular PDF viewer" overview page and a "Coming from ng2-pdf-viewer" migration guide, added
  per-page metadata, `robots.txt`, and `llms.txt`, and updated README and docs links to the new
  domains.

## [26.1.0] - 2026-06-22

### Added
- `chromeless` input: a single switch that hides the toolbar and sidebar so the
  viewer shows just the scrolling pages — an embedded/inline preview mode. It is
  shorthand for `showToolbar=false` + `showSidebar=false` and overrides them
  without mutating those bindings, so toggling it off restores them. Reach for
  `pageOverlayTpl` when you need per-page DOM in the host app.

## [26.0.3] - 2026-06-22

### Fixed
- The `file` parameter is now appended last on the viewer URL, so a hash
  fragment carried on the PDF URL (e.g. `doc.pdf#search=foo`, `#page=2`) reaches
  PDF.js intact instead of swallowing the viewer's own query parameters. Thanks
  to @THCavaciuti for the report and fix. (#305)

## [26.0.2] - 2026-06-22

### Fixed
- Toolbar and menu icons no longer go invisible when the viewer `[theme]`
  differs from the operating-system color scheme (e.g. `[theme]="'light'"` on a
  dark-mode OS, or the reverse). The theme classes now pin `color-scheme` to the
  selected theme, so PDF.js 6's `light-dark()` icon colors resolve to the chosen
  theme instead of following the OS. (#307)

## [26.0.1] - 2026-06-16

### Fixed
- `getDocumentText()` now waits for the document to finish loading before it
  extracts text (up to a timeout), so an AI `ask` — or any call — made the
  instant the viewer appears no longer returns an empty result.

### Added
- Unit coverage for the built-in AI panel's `[p.N]` page-citation parsing.

### Changed
- The `ng2-pdfjs-viewer/ai` entry point header now notes that requests run from
  the browser — route cloud LLMs through a local model or a backend proxy
  (avoids API-key exposure and CORS failures).

## [26.0.0] - 2026-06-13

### Added

#### ✍️ Annotation Editing & eSign
- Annotation editor exposure: two-way `[(annotationEditor)]` mode input
  (`freetext`/`ink`/`highlight`/`stamp` + opt-in `signature`/`comment`),
  `[highlightEditorColors]`, and `(onAnnotationEditorStateChange)` (undo/redo/dirty state).
- Annotation persistence: `getAnnotations()` (serialized, JSON-safe export) and
  `setAnnotations()` — restore exported annotations back into the editor (server-side
  round-trip). Annotations for pages that haven't rendered yet apply automatically as those
  pages render; invalid items are rejected with a count.
- `getDocumentAsBlob()` — the document including annotation edits and filled form fields,
  ready for upload.
- Opt-in signature editor (`[enableSignatureEditor]` — draw/type/upload, saved as stamp-style
  annotations; an eSign convenience, NOT cryptographic signing) and `[signatureStorage]` —
  host-side persistence hook for saved signatures (server/per-user storage instead of the
  viewer's localStorage).
- Opt-in comment editor (`[enableCommentEditor]`) — threaded comment popups on highlights.

#### 📄 Pages, Forms & Search
- Page organization (`[enablePageEditing]`): drag-drop reorder, delete, cut/copy/paste,
  extract and merge pages in the viewer's "Manage pages" panel; `(onPagesEdited)` relay.
- Forms: two-way `[(formData)]` AcroForm binding, `getFormData()`, `setFormField()`.
- Programmatic search: `search()` (totals, per-page counts, pages with matches),
  `searchNext()`, `searchPrevious()`, `clearSearch()`.

#### 🤖 AI & Read Aloud
- Bring-your-own-endpoint AI: headless `PdfAiAssistant` (any OpenAI-compatible endpoint —
  OpenAI, Azure, Ollama, vLLM…) plus a built-in chat panel via `[aiAssistantConfig]`;
  answers cite pages as `[p.3]` and citations click-through to the page. The library never
  calls any AI service on its own. `getDocumentText()` extracts per-page text for custom
  integrations.
- The headless `PdfAiAssistant` is also published as a standalone secondary entry point —
  `import { PdfAiAssistant } from "ng2-pdfjs-viewer/ai"` — so it can be used and tree-shaken
  independently of the component, with no Angular dependency. It is still re-exported from the
  package root (`ng2-pdfjs-viewer`) for backwards compatibility.
- Read-aloud (`startReadAloud()`/`pauseReadAloud()`/`resumeReadAloud()`/`stopReadAloud()`)
  with browser speech synthesis: reads sentence by sentence, highlights the sentence being
  spoken in the page text layer, and reports progress via `(onReadAloudStateChange)`
  (including the current `sentence`).

#### 🎨 Custom UI & Display
- `[customToolbarTpl]` (+ `[showToolbar]`) — replace the viewer toolbar with your own Angular
  template; the template receives the component instance for full API access.
- `[customSidebarTpl]` — host-side sidebar beside the viewer, same template context.
- `[pageOverlayTpl]` — project an Angular template onto every rendered page (watermark
  badges, stamps, review UI) with live bindings.
- True dark page rendering via `[pageColors]` (re-renders page content, not just chrome).
- Content protection bundle `[contentProtection]`: block print/download, disable text
  selection, per-page watermarks — documented honestly as client-side deterrence, not DRM.

#### 🔌 Loading, Events & Options
- Authenticated document loading: `[httpHeaders]`, `[withCredentials]`, and `(onProgress)`
  (the component fetches the PDF and feeds the viewer a blob).
- `(onPasswordPrompt)` — fired when PDF.js shows its password dialog (the loading spinner is
  dropped automatically so the dialog is usable; fixes #303).
- `[rememberLastView]` — restore the previous reading position on reload (fixes #299).
- `[externalLinkTarget]` (default `'blank'`) and `[iframeSandbox]` allowlisted tokens — PDF
  links open reliably (fixes #304).
- `[pdfJsOptions]` — allowlisted PDF.js AppOptions passthrough for init-time options.
- Four new event relays: `(onSidebarViewChanged)`, `(onLayersChanged)`, `(onNamedAction)`,
  `(onDocumentProperties)`.
- README accessibility section linking the full `ACCESSIBILITY.md` guide (screen readers,
  tagged PDFs, keyboard navigation, WCAG/EAA notes).

### Changed

#### 🅰️ Angular 22

- Library is now built and verified on **Angular 22** (ng-packagr 22, TypeScript 6.0).
  Peer dependencies stay wide (`>=10`) — no action needed for existing consumers.

#### 🔄 PDF.js 6.0.227

- Bundled Mozilla PDF.js upgraded to **v6.0.227** (from the 5.x line). All component
  inputs, outputs, and APIs work unchanged.
- The sidebar toggle is now PDF.js's "Manage pages" panel (the upstream successor to the
  classic sidebar); page-editing actions in it remain gated behind `enablePageEditing`.
- Build tooling: viewer CSS is now minified with esbuild (csso could not parse PDF.js 6's
  modern CSS).

#### ⚠️ Behavior Changes

- `showAnnotations` now defaults to `true` — the PDF.js annotation editor toolbar
  (highlight, text, draw, stamp, and the opt-in signature/comment editors) is visible
  out of the box. Set `[showAnnotations]="false"` to restore the previous hidden-by-default behavior.
- The viewer iframe's `sandbox` now includes `allow-popups allow-popups-to-escape-sandbox`,
  and external links inside PDFs open in a new tab by default (new `externalLinkTarget`
  input, default `'blank'`) — previously such links were silently dead (issue #304).
  A new `iframeSandbox` input can add further allowlisted tokens; review your embedding
  policy if you relied on the stricter previous sandbox.
- `zoomChange` now emits named presets (`page-fit`, `page-width`, `auto`) instead of raw
  numeric scales for preset zooms — handlers that `parseFloat` the value should handle
  the named cases.

#### 📦 Leaner Package

- npm tarball reduced ~22% (4.1 MB → 3.2 MB packed, 11.1 MB → 8.7 MB unpacked — measured
  after the PDF.js 6 upgrade and this release's feature additions)
- `viewer.mjs` (551 KB → 343 KB) and the postMessage bridge (72 KB → 34 KB) now ship minified
- `viewer.css` now ships minified (197 KB → 147 KB)
- Source maps and debug tooling no longer included in the package
- 1,000+ lines of dead code removed from the library source

#### ⚡ Faster Startup

- Initial viewer configuration is batched into one message per readiness level
  (previously ~40 individual postMessage round-trips per document load)
- Viewer URL cache-busting now keys off Angular's `isDevMode()` instead of a
  hostname/port heuristic — production apps served from localhost get clean,
  cacheable viewer URLs

### Fixed

- Window `message` listener is now removed on component destroy (memory leak with repeated create/destroy)
- `message` events are filtered by source on both sides — multiple viewers on one page no longer cross-talk
- False "SECURITY ALERT" console errors no longer fire on legitimate `pdfSrc` changes
- Config-object inputs (`themeConfig`, `controlVisibility`, etc.) now apply live after initial load
- Changing `locale` at runtime now reloads the viewer with the new language
- `zoomChange` now emits named presets (`page-fit`, `page-width`, `auto`) instead of raw numeric scales
- `errorMessage`, `errorAppend`, and `errorOverride` now compose and display as documented
- `showAnnotations` now actually toggles the annotation editor, not just the toolbar button
- `refresh()` no longer silently kills event emitters; queued actions resolve with real results
- Blocked popups in external-window mode no longer crash `loadPdf`
- `ActionExecutionResult` and `ChangedPage` types are now exported

### Removed

- The bundled sample PDF (`web/compressed.tracemonkey-pldi-09.pdf`) no longer ships in the package — apps that referenced it from `assets/pdfjs/web/` should bundle their own copy

## [25.0.0] - 2025-09-08

This entry used to be headed 20.4.0, a version that was never published. The release
that shipped these changes is 25.0.0. Within the same series, 25.0.4 dropped `ng-packagr`
from the peer dependencies and 25.0.6 set the Angular peer range to `>=10`.

### Added

#### 🎨 Theme System

- Complete theme customization with CSS custom properties
- Light, dark, and auto theme support
- Custom color schemes for primary, background, toolbar, and text colors
- Border radius and spacing customization
- Material Design integration

#### ⚡ Universal Action Dispatcher

- Event-driven architecture with promise-based API
- Readiness-based action execution (5-level hierarchy)
- Automatic action queuing until requirements are met
- Trust-based execution model (no defensive programming)

#### 🔄 Custom Loading & Error Handling

- Template-based loading spinners with Angular templates
- Multiple built-in error display styles (Basic, Corporate, Minimalist, Gradient, Dark, Interactive)
- Custom error templates with company logo support
- CSS-only styling with animations and responsive design

#### 🎯 Enhanced Developer Experience

- TypeScript strict mode support
- Comprehensive API coverage with consistent promise returns
- Better error handling and debugging capabilities
- Improved IDE integration and autocomplete

#### 📱 Mobile & Responsive Features

- Mobile-first responsive design
- Touch-friendly controls and gestures
- Smart device zoom optimization
- Responsive breakpoint configuration

#### 🌍 Improved Internationalization

- Better locale support with automatic detection
- Fixed locale change issues in PDF.js v5.x
- Support for 50+ languages and locales

### Changed

#### 🔄 PDF.js Upgrade

- **BREAKING**: Upgraded from PDF.js 2.2.171 to 5.3.93 (a 4.10.38 step was committed
  on the way but never released)
- Improved rendering performance and security
- Enhanced event system and API compatibility
- Better mobile device support

#### 🏗️ Architecture Improvements

- Single-file integration in `postmessage-wrapper.js`
- Removed all `window` variable dependencies (except BUILD_ID)
- Pure event-driven patterns (no timeouts or polling)
- Consolidated configuration management

#### 📝 API Enhancements

- Promise-based method returns for all actions
- Consistent error handling across all methods
- Better property transformation between Angular and PDF.js
- Enhanced event system with comprehensive coverage

### Deprecated

#### ⚠️ Properties (Deprecated)

- `[startDownload]` → Use `[downloadOnLoad]`
- `[startPrint]` → Use `[printOnLoad]`
- `[errorHtml]` → Use `[customErrorTpl]`
- `[errorTemplate]` → Use `[customErrorTpl]`
- `[spinnerHtml]` → Use `[customSpinnerTpl]`

#### ⚠️ Methods (Deprecated)

- `setErrorHtml()` → Use `[customErrorTpl]` with ng-template
- `setSpinnerHtml()` → Use `[customSpinnerTpl]` with ng-template

### Fixed

#### 🐛 Bug Fixes

- Fixed locale changes not applying in PDF.js v5.x
- Fixed spinner not hiding on error conditions
- Fixed PostMessage serialization errors
- Fixed CORS/security error handling
- Fixed HTML sanitization warnings in error displays

#### 🔧 Technical Fixes

- Removed timeout-based hacks in favor of event-driven solutions
- Fixed circular update prevention in two-way binding
- Improved error event listener setup and timing
- Enhanced state change notification system

### Security

#### 🔒 Security Improvements

- Updated to PDF.js v5.3.93 with latest security patches
- Removed HTML sanitization issues with template-based approach
- Enhanced CORS error handling
- Better input validation and sanitization

### Performance

#### ⚡ Performance Improvements

- Faster PDF loading with PDF.js v5.3.93
- Reduced memory usage with better cleanup
- Improved rendering performance on mobile devices
- Optimized event handling and state management

### Documentation

#### 📚 Documentation Updates

- Complete README rewrite with SEO optimization
- Comprehensive API reference with examples
- Migration guide from v20.x to v25.0.0
- Enhanced code examples and tutorials
- Better troubleshooting and FAQ sections

## [19.x.x] - Previous Versions

### Legacy Features (Deprecated)

- Old theme system with custom CSS
- HTML string-based error and spinner customization
- Timeout-based action execution
- Window variable dependencies
- PDF.js v4.0.x integration

---

## Migration Guide

### From v19.x to v20.4.0

1. **Update Dependencies**

   ```bash
   npm install ng2-pdfjs-viewer@latest
   ```

2. **Update Theme Configuration**

   ```typescript
   // Old way
   [customCSS] =
     // New way
     "'body { background: red; }'"[theme] =
     "'light'"[primaryColor] =
     "'#ff0000'"[backgroundColor] =
       "'#ffffff'";
   ```

3. **Update Error Handling**

   ```html
   <!-- Old way -->
   [errorHtml]="'
   <div>Custom error</div>
   '"

   <!-- New way -->
   <ng-template #errorTemplate>
     <div>Custom error</div>
   </ng-template>
   <ng2-pdfjs-viewer [customErrorTpl]="errorTemplate"></ng2-pdfjs-viewer>
   ```

4. **Update Loading Spinners**

   ```html
   <!-- Old way -->
   [spinnerHtml]="'
   <div>Loading...</div>
   '"

   <!-- New way -->
   <ng-template #spinnerTemplate>
     <div>Loading...</div>
   </ng-template>
   <ng2-pdfjs-viewer [customSpinnerTpl]="spinnerTemplate"></ng2-pdfjs-viewer>
   ```

### Breaking Changes

- **PDF.js v5.3.93**: Some internal APIs may have changed
- **Theme System**: New CSS custom properties approach
- **Error Handling**: Template-based system replaces HTML strings
- **Window Variables**: Removed most window dependencies

### Compatibility

- **Angular**: 2.0+ (tested with Angular 20.0+)
- **TypeScript**: 5.0+
- **Node.js**: 18.0+
- **Browsers**: Modern browsers with ES2020+ support

---

## Support

- 📖 **Documentation**: [GitHub Wiki](https://github.com/intbot/ng2-pdfjs-viewer/wiki)
- 💬 **Community**: [GitHub Discussions](https://github.com/intbot/ng2-pdfjs-viewer/discussions)
- 🐛 **Issues**: [GitHub Issues](https://github.com/intbot/ng2-pdfjs-viewer/issues)
- 📧 **Email**: codehippie1@gmail.com
