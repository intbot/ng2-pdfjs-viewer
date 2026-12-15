---
title: Upgrading ng2-pdfjs-viewer from 20.x or older
description: "Upgrade ng2-pdfjs-viewer from 20.x or older to 26.x: the PDF.js 2.2 to 6.5 engine jump, renamed inputs, the assets folder to re-copy, and which Angular versions each release supports."
sidebar_label: Upgrading from 20.x
keywords: [ng2-pdfjs-viewer upgrade, ng2-pdfjs-viewer migration, ng2-pdfjs-viewer 26, upgrade pdf.js angular, ng2-pdfjs-viewer breaking changes, angular pdf viewer upgrade]
---

# Upgrading from 20.x or older

Every release up to 20.0.1 bundles PDF.js 2.2.171, a 2019 build. 25.0.0 (September 2025) replaced
it with 5.3.93 and rewrote how the component talks to the viewer, and 26.x moved to PDF.js 6.
The current release, 26.7.0, bundles 6.5.438. So an upgrade from 20.x is an engine change of
seven years in one step. Most templates survive it with a handful of renames; the work is in the
assets folder and in checking behaviour that the old engine did differently.

Coming from a different package? See [from ng2-pdf-viewer](./from-ng2-pdf-viewer) or
[from a fork](./from-forks).

## Check your Angular version first

26.7.0 needs Angular 16 or newer. Releases 25.0.6 through 26.6.1 declared `>=10` in their peer
range, but the build they ship does not link on Angular 13 and older and cannot bind inputs on 14
and 15, which is why 26.7.0 states `>=16` outright.

| Your Angular | What to install |
|---|---|
| 16 to 22 | `ng2-pdfjs-viewer@latest` |
| 15 | `ng2-pdfjs-viewer@15.0.0`, or upgrade Angular first |
| 14 | `ng2-pdfjs-viewer@14.0.0`, or upgrade Angular first |
| 13 | `ng2-pdfjs-viewer@13.2.2`, or upgrade Angular first |

The three older releases in that table still carry PDF.js 2.2.171. They keep an old app building,
nothing more: new fixes go into the current release.

## The upgrade

```bash
npm install ng2-pdfjs-viewer@latest
```

Then replace the viewer assets. The `pdfjs` folder your app serves has to come from the same
package version as the component, so delete the old copy before you build:

```bash
ng add ng2-pdfjs-viewer
```

`ng add` writes the assets entry into `angular.json` for you. If you copy the folder by hand or
with a script, point it at `node_modules/ng2-pdfjs-viewer/pdfjs` and make sure the old files are
gone from your deploy target, because a browser or CDN that still serves the 2.2 viewer files to
the new component gives you a blank frame. [Troubleshooting](../guides/troubleshooting) covers
that case.

PDF.js 5 and 6 ship as ES modules. Your server has to send `.mjs` files as `text/javascript` and
`.wasm` files as `application/wasm`. The Angular dev server does. Older IIS and nginx
configurations don't until you add the types.

## Input names

Nine old names still work. They are deprecated aliases that forward to the new input, so nothing
breaks today, but rename them when you touch the template:

| Old | New |
|---|---|
| `[openFile]` | `[showOpenFile]` |
| `[download]` | `[showDownload]` |
| `[print]` | `[showPrint]` |
| `[find]` | `[showFind]` |
| `[fullScreen]` | `[showFullScreen]` |
| `[viewBookmark]` | `[showViewBookmark]` |
| `[startDownload]` | `[downloadOnLoad]` |
| `[startPrint]` | `[printOnLoad]` |
| `[lastPage]` | `[showLastPageOnLoad]` |

Four names changed case in 25.0.0 and have no alias. The old spelling is ignored without an
error, so search your templates for them:

| Old | New |
|---|---|
| `nameddest` | `namedDest` |
| `pagemode` | `pageMode` |
| `rotatecw` | `rotateCW` |
| `rotateccw` | `rotateCCW` |

Custom loading and error markup moved from strings to templates. Pass an `ng-template` to
`[customSpinnerTpl]` or `[customErrorTpl]`:

```html
<ng-template #loading>
  <div class="my-spinner">Loading the document</div>
</ng-template>

<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [customSpinnerTpl]="loading"></ng2-pdfjs-viewer>
```

`PdfJsViewerModule.forRoot()` still compiles but is deprecated. It registers no providers, so
import `PdfJsViewerModule` on its own.

## Behaviour to test after the swap

- **Relative `pdfSrc`.** Since 26.7.0 a relative string such as `assets/sample.pdf` resolves
  against your app's base URL. Before that it was resolved against the viewer folder. If you
  worked around the old behaviour with `../../` prefixes, remove them.
- **The iframe carries a `sandbox` attribute.** The 20.x frame had none. The default token list
  allows what the stock viewer needs. If your documents or your own code depend on something it
  leaves out, [iframe security](../features/iframe-security) lists the tokens and the
  `iframeSandbox` input that extends them.
- **The sample PDF is gone.** The package no longer ships `compressed.tracemonkey-pldi-09.pdf`.
  If your app or tests loaded it from `assets/pdfjs/web/`, bundle your own file.
- **Methods return Promises.** Calls such as `goToPage()` resolve when the viewer has acted on
  them. Code that fired a method and read state on the next line should `await` it.
- **Browser floor.** The PDF.js 6 engine needs a current browser: Safari and iOS 17 or newer on
  Apple devices. The [README](https://github.com/intbot/ng2-pdfjs-viewer#readme) has the tested
  range. The old engine ran on much older browsers, and that reach does not carry over.
- **Content Security Policy.** If you run a strict CSP, re-check it against
  [security](../features/security). The directives the 2.2 viewer needed are not the ones the
  6.5 viewer needs.

## What you get for the work

The reason to upgrade is the engine: seven years of Mozilla's rendering and security fixes. On
top of that, 25.x and 26.x added the annotation editor, form data binding, programmatic search,
page organisation, theming inputs, a signals entry point and around 30 more outputs. The
[features overview](../features/overview) lists them, and the
[changelog](../changelog) has the release-by-release detail.

## If something breaks

Open an [issue](https://github.com/intbot/ng2-pdfjs-viewer/issues) with your Angular version, the
version you came from and the browser console output, or ask in
[Discussions](https://github.com/intbot/ng2-pdfjs-viewer/discussions). You can also
[email me](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer). I read every
message.
