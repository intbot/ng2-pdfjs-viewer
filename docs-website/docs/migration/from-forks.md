---
title: Moving from a fork back to ng2-pdfjs-viewer
description: "Move from @kariudo/ng2-pdfjs-viewer back to ng2-pdfjs-viewer: check which PDF.js build you serve, swap the package and assets, and rename one input."
sidebar_label: From a fork
keywords: ["@kariudo/ng2-pdfjs-viewer", kariudo ng2-pdfjs-viewer migration, ng2-pdfjs-viewer fork, ng2-pdfjs-viewer pdf.js version, upgrade pdf.js angular, angular 17 pdf viewer, angular 19 pdf viewer]
---

# Moving from a fork back to ng2-pdfjs-viewer

`@kariudo/ng2-pdfjs-viewer` is a scoped fork of this library, first published in February 2024
from the same codebase. This page is for a team that installed it, or another scoped copy, and
wants to return to `ng2-pdfjs-viewer`. It covers how to see what you are running, the swap, and
what differs between the fork's 17.x and 19.x API and upstream 26.x.

The short version: same selector, same module, same component class, same six outputs. Of the
fork's 33 inputs, 32 still bind under the name you use today, 13 of them through deprecated
aliases (four of those are new in 26.8.0), and one, `annotations`, was renamed. A few behaviours differ, and they deserve more
of your testing time than the renames do.

## Why the fork exists

The fork did something upstream had not done. When it first published, on 20 February 2024, the
newest upstream release was 17.0.3, and that still bundled PDF.js 2.2.171, a build from May 2019.
The fork shipped the same component on PDF.js 4. Upstream kept the 2019 engine through 20.0.1
(July 2025) and only moved in 25.0.0, on 8 September 2025, to PDF.js 5.3.93. For about eighteen
months, a team that wanted this component on a current engine got it from the fork.

Since then the engine versions have crossed over. The fork's latest release is 19.1.0, published
on 22 January 2025 with PDF.js 4.10.38. Upstream 26.8.0 bundles 6.5.438 and covers Angular 16
to 22.

## Find out what you are running

**The package.** Look at `dependencies` in `package.json` for `@kariudo/ng2-pdfjs-viewer` or
`ng2-pdfjs-viewer`, or ask npm for both at once:

```bash
npm ls @kariudo/ng2-pdfjs-viewer ng2-pdfjs-viewer
```

**The engine.** The Angular wrapper and the PDF.js build are separate things. Your app serves
the PDF.js files from `assets/pdfjs`, and that copy is what opens your documents. Open
`assets/pdfjs/build/pdf.mjs` and search for `pdfjsVersion`. In the fork's file you'll find:

```js
const pdfjsVersion = "4.1.185";
```

Upstream minifies that file, so the variable name is gone there, but the same number follows
`apiVersion:` in both packages. One search covers either:

```bash
grep -o 'apiVersion: *"[0-9.]*"' node_modules/@kariudo/ng2-pdfjs-viewer/pdfjs/build/pdf.mjs
```

You can run the same check on what your users load by opening
`https://your-app.example/assets/pdfjs/build/pdf.mjs` in a browser. That is worth the extra
minute if the `pdfjs` folder was ever copied by hand, because then it can lag behind
`package.json`.

| Package | Version | Published | Bundled PDF.js |
|---|---|---|---|
| `@kariudo/ng2-pdfjs-viewer` | 17.0.21 | 21 February 2024 | 4.1.185 |
| `@kariudo/ng2-pdfjs-viewer` | 17.0.22 | 21 May 2024 | 4.2.67 |
| `@kariudo/ng2-pdfjs-viewer` | 19.0.1 | 21 November 2024 | 4.8.69 |
| `@kariudo/ng2-pdfjs-viewer` | 19.1.0 | 22 January 2025 | 4.10.38 |
| `ng2-pdfjs-viewer` | 26.8.0 | 15 December 2026 | 6.5.438 |

In the week of 8 to 14 December 2026, 17.0.21 accounted for 98.9% of the fork's npm downloads,
so the rest of this page assumes 17.0.21 and says so where 19.x differs.

17.0.21 bundles PDF.js 4.1.185, built from Mozilla's source as of 15 February 2024. 26.8.0
bundles 6.5.438, which reached npm on 1 November 2026. The newer engine includes Mozilla's fixes
since then, and their [releases page](https://github.com/mozilla/pdf.js/releases) lists them
version by version.

## Angular versions

26.8.0 declares `@angular/core` and `@angular/common` `>=16.0.0`. The fork's 17.x releases
require Angular `^17.0.3` and its 19.x releases `^19.0.0`, so an app on either one already meets
that range.

Another scoped copy may have you on Angular 15 or older. 26.x will not build there: on Angular 12
and 13 the linker rejects the package, and on 14 and 15 input bindings don't compile. The upstream
releases whose peer range names those versions are these:

| Your Angular | Install | Declared peer range | Bundled PDF.js |
|---|---|---|---|
| 15 | `ng2-pdfjs-viewer@15.0.0` | `^15.0.0` | 2.2.171 |
| 14 | `ng2-pdfjs-viewer@14.0.0` | `^14.0.0` | 2.2.171 |
| 13 | `ng2-pdfjs-viewer@13.2.2` | `^13.2.2` | 2.2.171 |

All three carry the 2019 engine, which is older than what a 4.x copy gives you. On Angular 15 or
older there is no upstream release with a current PDF.js, so I'd upgrade Angular to 16 or later
first and make this move afterwards.

One trap: releases 25.0.6 through 26.6.1 declare a peer range of `>=10`. That was wider than
those builds could support, and 26.7.0 corrected it. Don't pick one of them for an old Angular
because npm lets you. You can read any version's range yourself:

```bash
npm view ng2-pdfjs-viewer@15.0.0 peerDependencies
```

## The swap

### 1. Replace the package

```bash
npm uninstall @kariudo/ng2-pdfjs-viewer
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and writes its assets entry into `angular.json`.
`npm install ng2-pdfjs-viewer` works too; then make the edit in step 2 by hand.

### 2. Point the assets entry at the new package

`ng add` checks for an entry whose `input` is `node_modules/ng2-pdfjs-viewer/pdfjs` and adds one
if it is missing. It doesn't know about the fork's entry, so after it runs you have two. Delete
the fork's:

```diff title="angular.json (build options)"
 "assets": [
-  { "glob": "**/*", "input": "node_modules/@kariudo/ng2-pdfjs-viewer/pdfjs", "output": "/assets/pdfjs" },
   { "glob": "**/*", "input": "node_modules/ng2-pdfjs-viewer/pdfjs", "output": "/assets/pdfjs" }
 ]
```

If you installed with `npm install`, change the `input` path of the existing entry instead.

If you copy the `pdfjs` folder with a script, or host it somewhere else and set `viewerFolder`,
re-copy it from `node_modules/ng2-pdfjs-viewer/pdfjs`. `viewerFolder` works as before: the
component loads `web/viewer.html` under the folder you name.

### 3. Change the import

The module and component names are the same. Only the package specifier changes:

```diff
-import { PdfJsViewerModule } from '@kariudo/ng2-pdfjs-viewer';
+import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';
```

On the fork's 19.x releases `PdfJsViewerComponent` is a standalone component, so you may have
imported it directly. Upstream's component is declared in a module. Import the module instead,
which works in an `NgModule` and in a standalone component's `imports` alike:

```diff
-import { PdfJsViewerComponent } from '@kariudo/ng2-pdfjs-viewer';
+import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

 @Component({
   selector: 'app-reader',
-  imports: [PdfJsViewerComponent],
+  imports: [PdfJsViewerModule],
   templateUrl: './reader.html',
 })
```

`PdfJsViewerComponent` is still exported, so a `@ViewChild` typed with it keeps compiling once
the specifier is changed. The `ChangedPage`, `ChangedScale` and `ChangedRotation` types are
exported too.

### 4. Clear the old viewer files

Both packages use the same file names (`viewer.html`, `viewer.mjs`, `pdf.mjs`,
`pdf.worker.mjs`), so a leftover copy doesn't fail loudly. It serves a mix of two engines.

- Delete `dist` and `.angular/cache`, then rebuild.
- If `pdfjs` was copied by hand into `src/assets` or `public`, delete the folder and copy it
  fresh. Don't copy over the top of the old one: each package has files the other lacks.
- Purge the CDN and any service worker cache for `/assets/pdfjs/` when you deploy.
- 26.x adds `.wasm` files next to the `.mjs` and `.ftl` files PDF.js 4 already used. If your web
  server needed MIME entries for those two, give `.wasm` one as well (`application/wasm`).
  [Getting started](../getting-started) has the nginx and IIS snippets.

### 5. Check the result

```bash
npm ls ng2-pdfjs-viewer
grep -o 'apiVersion: *"[0-9.]*"' node_modules/ng2-pdfjs-viewer/pdfjs/build/pdf.mjs
```

The second command should print `apiVersion:"6.5.438"` on 26.8.0. Then open a document in the
running app and repeat the check against the deployed `pdf.mjs`.

## What changed between the fork and 26.x

The tables below come from the published typings of `@kariudo/ng2-pdfjs-viewer` 17.0.21 and
19.1.0 set against the 26.8.0 component source. The fork's 17.0.21 and 19.1.0 declare the same
inputs and outputs as each other.

### Stays the same

| | Fork 17.x and 19.x | ng2-pdfjs-viewer 26.x |
|---|---|---|
| Selector | `ng2-pdfjs-viewer` | `ng2-pdfjs-viewer` |
| Module | `PdfJsViewerModule` | `PdfJsViewerModule` |
| Component class | `PdfJsViewerComponent` | `PdfJsViewerComponent` |
| Default viewer path | `assets/pdfjs/web/viewer.html` | `assets/pdfjs/web/viewer.html` |

These 19 inputs keep their names: `pdfSrc`, `page`, `zoom`, `viewerId`, `viewerFolder`,
`externalWindow`, `externalWindowOptions`, `target`, `showSpinner`, `downloadFileName`, `cursor`,
`scroll`, `spread`, `locale`, `useOnlyCssZoom`, `errorOverride`, `errorAppend`, `errorMessage`
and `diagnosticLogs`.

All six outputs keep their names and payloads: `onDocumentLoad`, `onPageChange` (the page
number), `onScaleChange` (the scale), `onRotationChange` (`{ rotation, page }`), `onBeforePrint`
and `onAfterPrint`.

`refresh()`, `PDFViewerApplication` and `PDFViewerApplicationOptions` are still there, so the
pattern of setting `pdfSrc` on a `@ViewChild` reference and calling `refresh()` carries over.
`pdfSrc` still takes a URL string, a `Blob` or a `Uint8Array`, and now an `ArrayBuffer` as well.

If your templates bind only the names above, the swap is the import line and the assets path.

### Renamed

Thirteen inputs have new names and still accept the old one. Each old name logs one deprecation
warning in the console and forwards to the new input, so nothing breaks on day one. Reading the
old name on a component reference returns the new input's value. Rename them when you next touch
the template.

| Fork input | 26.x input |
|---|---|
| `openFile` | `showOpenFile` |
| `download` | `showDownload` |
| `print` | `showPrint` |
| `find` | `showFind` |
| `fullScreen` | `showFullScreen` |
| `viewBookmark` | `showViewBookmark` |
| `startDownload` | `downloadOnLoad` |
| `startPrint` | `printOnLoad` |
| `lastPage` | `showLastPageOnLoad` |
| `nameddest` | `namedDest` |
| `pagemode` | `pageMode` (`none`, `thumbs`, `bookmarks` or `attachments`) |
| `rotatecw` | `rotateCW` |
| `rotateccw` | `rotateCCW` |

The last four have aliases since 26.8.0. From 25.0.0 to 26.7.0 a property binding such as
`[rotatecw]="true"` failed the build, and a plain attribute such as `nameddest="chapter3"` was
ignored without a message. `rotatecw="true"`, `rotateCW="true"` and a bare `rotateCW` attribute
all count as true.

One input was renamed with no alias: `annotations` is now `showAnnotations`, and its default
changed too (see below). A property binding such as `[annotations]="true"` fails the build with a
"can't bind" error. A plain attribute `annotations="true"` is ignored without a message, so
search your templates for it.

```diff
 <ng2-pdfjs-viewer
   pdfSrc="/assets/manual.pdf"
-  [annotations]="true"
-  nameddest="chapter3"
-  pagemode="thumbs"
+  [showAnnotations]="true"
+  namedDest="chapter3"
+  pageMode="thumbs"
   zoom="150"
   (onPageChange)="page = $event">
 </ng2-pdfjs-viewer>
```

Only the `annotations` line is required. The other two renames clear the deprecation warnings.

### Removed

- **The standalone component import** from the fork's 19.x. Import `PdfJsViewerModule`, as in
  step 3.
- **The sample PDF.** The fork's package includes `pdfjs/web/compressed.tracemonkey-pldi-09.pdf`.
  26.x doesn't ship it, so bundle your own copy if a demo or a test pointed at it.

### New

26.x has more than 100 inputs, 37 outputs and over 25 Promise-returning methods, so this is only
what a team coming from the fork tends to reach for first:

- `onDocumentError`, `onPagesInit` (`{ pagesCount }`) and `onPageRendered`, next to the six
  outputs you already have.
- Methods that return a Promise: `setPage()`, `setZoom()`, `triggerPrint()`, `triggerDownload()`,
  `search()` and `getDocumentAsBlob()`.
- Authenticated loading with `httpHeaders` and `withCredentials`.
- `theme` and `customCSS`, and `customToolbarTpl` or `chromeless` when you want your own
  controls.
- Two-way `[(zoom)]` and `[(page)]` (since 26.8.0), a `rotation` input, annotation editing with
  `[(annotationEditor)]` and forms with `[(formData)]`.

The [features overview](../features/overview) has the full map.

## Behaviour to test after the swap

**Annotation editor buttons are on by default.** The fork's `annotations` input defaults to
`false`, which hides the text, draw, stamp and highlight buttons. Upstream's `showAnnotations`
defaults to `true`. Set `[showAnnotations]="false"` to keep them hidden.

**A small number in `zoom` is a scale, not a percentage.** The fork passes `zoom` to PDF.js in
the URL, where every number is a percentage. Since 26.8.0 upstream reads a bare number above 25
as a percentage too, so `zoom="150"` is still 150%. A number of 25 or less is a scale factor
upstream: `zoom="2"` is 200%, where the fork showed 2%. Write `zoom="20%"` for those. In 26.7.0
and the earlier 26.x releases every bare number was a scale factor, and `zoom="150"` gave a blank
page. The named
values `auto`, `page-width`, `page-height` and `page-fit` work as before, and `page-actual` is
available. The offset form in the fork's README (`auto,18,827`) is only read when a document
opens, and is not documented upstream, so test it if you rely on it.

**A relative `pdfSrc` resolves against your app, not the viewer folder.** The fork hands the
string to `viewer.html` unchanged, so a relative path is resolved from `assets/pdfjs/web/`. Since
26.7.0 a relative path is resolved against your app's base URL, the way `<img src>` is. If you
kept PDFs inside `assets/pdfjs/web/` and referred to them by bare file name, move them to
`assets/` or use a root-relative path such as `/assets/manual.pdf`. Absolute and root-relative
sources behave the same in both.

**Inputs that showed no effect may start working.** In 17.0.21 and 19.1.0 the fork's component
writes `download`, `print`, `find`, `fullScreen`, `viewBookmark`, `startDownload`, `startPrint`,
`lastPage`, `rotatecw`, `rotateccw`, `cursor`, `scroll`, `spread`, `useOnlyCssZoom`,
`downloadFileName` and the three error inputs into the viewer URL. The viewer it packages is the
stock PDF.js one, and the only query-string key I could find it reading is `file` (plus PDF.js's
own `page`, `zoom`, `nameddest` and `pagemode` after the `#`). Upstream applies every one of
them, under the old name or the new one. A binding that has sat in your template with no
visible result may now do what it says:
`[startPrint]="true"` opens the print dialog on load, and `[download]="false"` hides the button.
Read your templates for these before you ship.

`cursor` takes `select` or `hand`; `scroll` takes `vertical`, `horizontal`, `wrapped` or `page`;
`spread` takes `none`, `odd` or `even`, in any letter case. Since 26.8.0 the single-letter forms
in the fork's README work too, in either case: `H` and `S` for the cursor, `V`, `H`, `W` and `P`
for scrolling, `N`, `O` and `E` for spreads. Change events report the full name. `zoom` (or `Z`)
is accepted for the cursor, but PDF.js 6 has no zoom tool, so the cursor stays on select. From
25.0.0 to 26.7.0 the single letters were not recognised and fell back to the default.

**The iframe is sandboxed.** Upstream's iframe carries a `sandbox` attribute that allows forms,
scripts, same-origin access, modals, downloads and popups. The `iframeSandbox` input adds further
allowlisted tokens. Links inside a PDF open in a new tab unless you change `externalLinkTarget`.

**Code that reaches into `PDFViewerApplication` needs a retest.** The property is still exposed,
but the object behind it is PDF.js 6 instead of PDF.js 4, and its internals moved. Several things
teams used it for now have a typed method.

**The toolbar and sidebar look different.** This is Mozilla's PDF.js 6 interface. The sidebar
toggle opens their "Manage pages" panel.

**Older Safari is the one place the newer engine takes something away.** PDF.js 6 needs Safari
or iOS 17 or later. On 16 or older the viewer stops loading and fires `onDocumentError` with
`name: 'UnsupportedBrowser'`, so your app decides what those users see. Check your analytics
before you move if older iPhones and iPads matter to you.

## If something breaks

| What you see | Cause |
|---|---|
| `The PDF viewer did not start` (on releases before 26.8.0, an empty box), and a 404 for `assets/pdfjs/web/viewer.html` | The assets entry still points at the fork's folder, or the dev server wasn't restarted after you changed it |
| A build error on `imports: [PdfJsViewerComponent]` | Upstream's component isn't standalone. Import `PdfJsViewerModule` |
| `Can't bind to 'annotations'` at build time | The input was renamed. See the table above |
| "Missing PDF file" inside the viewer | A relative `pdfSrc` now resolves against your app's base URL |
| The page opens enormously zoomed in | `zoom` holds a number of 25 or less, which upstream reads as a scale factor. Add `%` |
| Works locally, fails in production with `The PDF viewer couldn't start`, or the console says the viewer assets are from another version | A stale cached `pdfjs` file, or a missing MIME type for `.mjs`, `.ftl` or `.wasm` |

## Next

- [Getting started](../getting-started): the assets step and the production MIME types
- [Component inputs](../api/component-inputs): everything the tag accepts in 26.x
- [Changelog](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/CHANGELOG.md): upstream's
  own behaviour notes for 25.0.0, 26.0.0, 26.7.0 and 26.8.0
- Stuck on a step? Open a [discussion](https://github.com/intbot/ng2-pdfjs-viewer/discussions)
  or email me at [codehippie1@gmail.com](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer).
