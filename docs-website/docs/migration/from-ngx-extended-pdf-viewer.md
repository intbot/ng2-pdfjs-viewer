---
title: "ngx-extended-pdf-viewer alternative: migrating to ng2-pdfjs-viewer"
description: "Migrating from ngx-extended-pdf-viewer to ng2-pdfjs-viewer: when it makes sense and when it doesn't, the assets step, an input, output and method mapping checked against ngx-extended-pdf-viewer 32.1.4's typings, what you give up, and what to test."
sidebar_label: From ngx-extended-pdf-viewer
keywords: [ngx-extended-pdf-viewer alternative, migrate from ngx-extended-pdf-viewer, ngx-extended-pdf-viewer vs ng2-pdfjs-viewer, ngx-extended-pdf-viewer angular 16, ngx-extended-pdf-viewer angular 18, ngx-extended-pdf-viewer iframe, angular pdf viewer migration]
---

# Migrating from ngx-extended-pdf-viewer to ng2-pdfjs-viewer

Both libraries put the full PDF.js viewer interface (toolbar, sidebar, find bar, annotation
editors) into one Angular component, and both run PDF.js 6.5.438 today.
`ngx-extended-pdf-viewer` 32.1.4 runs its own fork of it (build 6.5.1534) in your page's DOM.
`ng2-pdfjs-viewer` 26.8.0 runs Mozilla's release in a same-origin iframe. Most of what you'll change
follows from that one difference.

I maintain ng2-pdfjs-viewer, so weigh my view accordingly. The mapping on this page was checked on
16 December 2026 against the typings in the published ngx-extended-pdf-viewer 32.1.4 package
(`lib/ngx-extended-pdf-viewer.component.d.ts` and `lib/ngx-extended-pdf-viewer.service.d.ts`) and
against ng2-pdfjs-viewer 26.8.0's component source. Only names found in both are mapped. For a
wider view of the options, see [Choosing an Angular PDF viewer](../guides/choosing-an-angular-pdf-viewer).

## Stay or move

**When to stay on ngx-extended-pdf-viewer.** It is a capable, actively maintained library, and for
many apps there is no reason to switch. Stay if any of these is true:

- You rely on the viewer living in your page: styling it from your global stylesheet, positioning
  things against its DOM, or calling PDF.js objects synchronously. Here an iframe sits in between
  and every method returns a Promise.
- You use something from [What you give up](#what-you-give-up): XFA data binding, book mode,
  regex or multi-term search, print ranges, page export to images, page operations from code,
  signature verification, or the `[password]` input.
- You support browsers older than Safari and iOS 17 or about Chrome 125. ngx-extended-pdf-viewer's
  `-es5` bundle reaches Chrome and Edge 80, Firefox 78, Safari 13.1 and iOS 13.4. This package
  has no legacy bundle.
- You want signal inputs (all 156 of its inputs are signals) and a component documented for
  zoneless apps.
- You value its release pace: 97 versions in the 12 months to 16 December 2026, 34 of them stable.

**When moving makes sense.**

- **Your app is on Angular 16, 17 or 18.** ngx-extended-pdf-viewer 26 and later declare
  `@angular/core >=19.0.0`. Its README points Angular 17 and 18 users to 25.6.4 (published
  13 December 2025) and says version 32 is the last to support Angular 19. ng2-pdfjs-viewer 26.8.0
  declares `>=16.0.0`, so one current release covers Angular 16 to 22.
- **You want PDF.js as Mozilla releases it,** not a fork. Dependency scanners read the real engine
  version, and engine upgrades follow Mozilla's releases.
- **You want the viewer isolated from your page.** Global CSS such as a Tailwind reset, Bootstrap
  or Angular Material can't reach into the iframe, the viewer's CSS can't leak out, and each
  instance runs its own PDF.js application.
- **You want a smaller install:** 9.2 MB unpacked with no runtime dependencies, against 56.9 MB.
- **You want features ngx-extended-pdf-viewer doesn't have:** [read-aloud](../features/read-aloud)
  with sentence highlighting, a bring-your-own-endpoint [AI assistant](../features/ai-assistant),
  a repeating [watermark](../features/content-protection), a [pop-out window](../features/external-window),
  and a `signatureStorage` hook for saved signatures. The 32.1.4 package has no input, output or
  service method for any of them.
- **You'd rather track fewer major versions.** This package published one major in 2026 (26.0.0);
  ngx-extended-pdf-viewer published seven (26.0.0 to 32.0.0).

## Install and assets

```bash
npm uninstall ngx-extended-pdf-viewer
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and adds its assets entry to `angular.json`. Both libraries serve the
PDF.js viewer files from your own origin, so the change in `angular.json` is a swap. Remove the
entry ngx-extended-pdf-viewer's `ng add` wrote:

```json
{ "glob": "**/*", "input": "node_modules/ngx-extended-pdf-viewer/assets/", "output": "assets" }
```

and keep the one for this package:

```json
{ "glob": "**/*", "input": "node_modules/ng2-pdfjs-viewer/pdfjs", "output": "/assets/pdfjs" }
```

Without it the viewer frame loads a 404. ngx-extended-pdf-viewer's `ng add` also raises the
production bundle budget for the viewer's size; once it's gone, you can set your budget back.

Swap the module. Both go in an `NgModule`'s or a standalone component's `imports`:

```typescript
// Before
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';

// After
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';
```

Three habits change:

- **The service becomes component methods.** You inject `NgxExtendedPdfViewerService`; here you
  take a reference to the component and call its methods, which return Promises and wait until the
  viewer is ready.
- **Global defaults become a per-viewer input.** `pdfDefaultOptions` applies to every viewer on the
  page. Here PDF.js options go through `[pdfJsOptions]` on each viewer, limited to an allowlist and
  read at startup (changing them reloads that viewer).
- **Height comes from the container.** The viewer fills its parent, so give the parent a height.

```typescript
import { Component, viewChild } from '@angular/core';
import { PdfJsViewerComponent, PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-report',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 800px">
      <ng2-pdfjs-viewer #viewer pdfSrc="assets/report.pdf"></ng2-pdfjs-viewer>
    </div>
    <button (click)="find('invoice')">Find</button>
  `,
})
export class ReportComponent {
  private readonly viewer = viewChild.required<PdfJsViewerComponent>('viewer');

  async find(term: string) {
    // Before: this.pdfService.find(term)
    const result = await this.viewer().search(term);
    console.log(`${result.total} matches on pages ${result.pagesWithMatches.join(', ')}`);
  }
}
```

On Angular 16, use `@ViewChild('viewer') viewer!: PdfJsViewerComponent;` instead of `viewChild`.

## Template: before and after

```html
<!-- ngx-extended-pdf-viewer -->
<ngx-extended-pdf-viewer
  [src]="pdfSrc"
  [(page)]="page"
  [zoom]="'page-width'"
  [showPrintButton]="false"
  [filenameForDownload]="'report.pdf'"
  (pdfLoaded)="onLoaded($event.pagesCount)">
</ngx-extended-pdf-viewer>
```

```html
<!-- ng2-pdfjs-viewer -->
<div style="height: 800px">
  <ng2-pdfjs-viewer
    [pdfSrc]="pdfSrc"
    [(page)]="page"
    zoom="page-width"
    [showPrint]="false"
    downloadFileName="report.pdf"
    (onDocumentLoad)="onLoaded($event)">
  </ng2-pdfjs-viewer>
</div>
```

`(onDocumentLoad)` carries the page count as a number, so `$event` replaces `$event.pagesCount`.

## Inputs

| ngx-extended-pdf-viewer 32.1.4 | ng2-pdfjs-viewer 26.8.0 | Notes |
| --- | --- | --- |
| `[src]` | `[pdfSrc]` | ngx takes a string, `ArrayBuffer`, `Blob`, `Uint8Array`, `URL` or `{ range }`. Here: a URL string, `Blob`, `Uint8Array` or `ArrayBuffer`, so pass `url.href` for a `URL` object. A URL on another origin needs CORS headers and downloads in full before the first page shows. |
| `[(page)]` | `[(page)]` | 1-based in both. |
| `[nameddest]` | `[namedDest]` | `nameddest` is also accepted here, as a deprecated alias with a console warning. |
| `[(zoom)]` | `[(zoom)]` | `'auto'`, `'page-actual'`, `'page-fit'` and `'page-width'` mean the same. Numbers differ: see [Behavior to test](#behavior-to-test). |
| `[(rotation)]` | `[rotation]` | 0, 90, 180 or 270. Changes arrive through `(onRotationChange)`. |
| `[(scrollMode)]` | `[(scroll)]` | ngx takes the `ScrollModeType` enum (0 to 3); here the names `'vertical'`, `'horizontal'`, `'wrapped'` and `'page'`. |
| `[(spread)]` | `[(spread)]` | ngx `'off'`, `'odd'`, `'even'`; here `'none'`, `'odd'`, `'even'`. |
| `[(handTool)]` | `[(cursor)]` | `true` becomes `'hand'`, `false` becomes `'select'`. |
| `[(sidebarVisible)]` and `[(activeSidebarView)]` | `[(pageMode)]` | One string: `'none'` closes the sidebar; `'thumbs'`, `'bookmarks'` (the outline) and `'attachments'` open it on that view. There is no layers value. |
| `[showToolbar]` | `[showToolbar]` | Or `[chromeless]` to hide the toolbar and sidebar together. |
| `[showSidebarButton]` | `[showSidebar]` | Hides the sidebar and its toggle button. |
| `[showPrintButton]` | `[showPrint]` | ngx also takes responsive breakpoints; these take a boolean. |
| `[showDownloadButton]` | `[showDownload]` | |
| `[showOpenFileButton]` | `[showOpenFile]` | |
| `[showFindButton]` | `[showFind]` | |
| `[showPresentationModeButton]` | `[showFullScreen]` | |
| `[showEditorButtons]` | `[showAnnotations]` | Shows or hides the editing buttons. |
| `[showSignatureEditor]` | `[enableSignatureEditor]` | Off by default here, read at startup. |
| `[showCommentEditor]` | `[enableCommentEditor]` | Off by default here, read at startup. |
| `[enablePageReordering]`, `[enableSplitMerge]`, `[enableMerge]` | `[enablePageEditing]` | One switch turns on reorder, delete, cut, copy, paste, extract and merge in the sidebar. Read at startup. |
| `[enablePrint]="false"` | `[contentProtection]="{ blockPrint: true }"` | Also hides the print button and blocks Ctrl+P. |
| `[supportsDownloading]="false"` | `[contentProtection]="{ blockDownload: true }"` | Hides the download button and blocks every save route. `getDocumentAsBlob()` still works for your own code. |
| `[textLayer]` | none | The text layer is always on. `[contentProtection]="{ disableTextSelection: true }"` stops selection. |
| `[httpHeaders]` | `[httpHeaders]` | When set, the component downloads the whole file first and hands the viewer a blob. |
| `[authorization]` | `[withCredentials]` and `[httpHeaders]` | ngx sends credentials when it is `true` and also sets an `Authorization` header when it is a value. Here, `[withCredentials]="true"`, plus `[httpHeaders]="{ Authorization: token }"` if you need the header. |
| `[filenameForDownload]` | `[downloadFileName]` | |
| `[language]` | `[locale]` | Full locale names such as `'es-ES'`. Read at startup; a change reloads the viewer. |
| `[theme]` | `[theme]` | `'light'`, `'dark'` and `'auto'` in both. For custom colors use `primaryColor`, `backgroundColor`, `toolbarColor`, `textColor` or `customCSS`. |
| `[(formData)]` | `[(formData)]` | AcroForm fields only. Values are `string`, `boolean` or `null`; ngx also allows numbers and string arrays. |
| `[printResolution]` | `[pdfJsOptions]="{ printResolution: 300 }"` | An allowlisted PDF.js option, read at startup. |
| `[customToolbar]` | `[customToolbarTpl]` | Different model: ngx swaps the toolbar inside the viewer; here your template renders in a bar above the iframe and receives the component as its context. Add `[showToolbar]="false"` to drop the built-in one. |
| `[customSidebar]` | `[customSidebarTpl]` | Same model as the toolbar: your template renders beside the iframe. |
| `[height]` | none | Size the parent element; the viewer fills it. |

## Outputs

| ngx-extended-pdf-viewer 32.1.4 | ng2-pdfjs-viewer 26.8.0 | Notes |
| --- | --- | --- |
| `(pdfLoaded)` | `(onDocumentLoad)` | ngx emits `{ pagesCount }`; here the page count itself, after PDF.js has set the initial view. |
| `(pagesLoaded)` | `(onPagesInit)` | `{ pagesCount }` in both. |
| `(pdfLoadingFailed)` | `(onDocumentError)` | ngx emits an `Error`; here `{ message, name }`, with names such as `FetchError` and `UnsupportedBrowser`. |
| `(pageChange)` | `(pageChange)` or `(onPageChange)` | Both carry the 1-based page number. |
| `(pageRendered)` | `(onPageRendered)` | `{ pageNumber }` in both. |
| `(progress)` | `(onProgress)` | `{ loaded, total }`, and only when the component downloads the file itself: with `httpHeaders` or `withCredentials`, or from another origin. No print progress. |
| `(beforePrint)`, `(afterPrint)` | `(onBeforePrint)`, `(onAfterPrint)` | |
| `(updateFindMatchesCount)` | `(onUpdateFindMatchesCount)` | `{ current, total }` here. |
| `(zoomChange)` | `(zoomChange)` | ngx writes back a percentage number; here a named value or a scale factor string such as `'1.5'`. |
| `(currentZoomFactor)` | `(onScaleChange)` | A scale factor number in both (`1.5` is 150%). |
| `(rotationChange)` | `(onRotationChange)` | `{ rotation, page }` here. |
| `(scrollModeChange)` | `(scrollChange)` | Mode names here, not enum values. |
| `(spreadChange)` | `(spreadChange)` | `'none'` here where ngx says `'off'`. |
| `(handToolChange)` | `(cursorChange)` | `'hand'`, `'select'` or `'zoom'`. |
| `(sidebarVisibleChange)`, `(activeSidebarViewChange)` | `(pageModeChange)`, `(onSidebarViewChanged)` | `onSidebarViewChanged` emits `{ view }` with `'none'`, `'thumbs'`, `'outline'`, `'attachments'` or `'layers'`. |
| `(outlineLoaded)` | `(onOutlineLoaded)` | |
| `(layersloaded)`, `(layerVisibilityChanged)` | `(onLayersChanged)` | `{ reason: 'loaded' \| 'changed', layersCount }`. |
| `(formDataChange)` | `(formDataChange)` | |
| `(annotationEditorModeChanged)` | `(annotationEditorChange)` | ngx emits PDF.js's numeric editor type; here the mode name (`'none'`, `'freetext'`, `'highlight'`, `'stamp'`, `'ink'`, `'signature'`, `'comment'`). Set the mode with `[(annotationEditor)]`. |
| `(annotationEditorEvent)` | `(onAnnotationEditorStateChange)` | Closest match only: this reports editor state (editing, empty, undo and redo available), not each added or moved annotation. |

## Service methods

| `NgxExtendedPdfViewerService` | Component method | Notes |
| --- | --- | --- |
| `find(text, options)` | `search(query, options)` | A string only. Options: `caseSensitive`, `entireWord`, `highlightAll`, `matchDiacritics`. Resolves to `{ total, current, matchesPerPage, pagesWithMatches }`. |
| `findNext()`, `findPrevious()` | `searchNext()`, `searchPrevious()` | `clearSearch()` goes with them. |
| `print()` | `triggerPrint()` | The whole document; no print range. |
| `getCurrentDocumentAsBlob()` | `getDocumentAsBlob()` | Includes annotation, form and page edits. |
| `getFormData()` | `getFormData()` | Resolves to a `{ fieldName: value }` map here. |
| `getSerializedAnnotations()` | `getAnnotations()` | See the note on stored annotations below. |
| `addEditorAnnotation()` | `setAnnotations()` | Restores what `getAnnotations()` exported; adding twice duplicates. |
| `getPageAsText(page)` | `getDocumentText(page, page)` | Resolves to `[{ page, text }]`; leave out the arguments for the whole document. |

The [API reference](../api/component-inputs) lists every input, output and method, including the
ones with no ngx-extended-pdf-viewer equivalent.

## What you give up

These are in ngx-extended-pdf-viewer 32.1.4 and not in ng2-pdfjs-viewer 26.8.0. If one of them is
load-bearing in your app, that is a reason to stay.

- **A legacy bundle for older browsers.** Its `-es5` build reaches Chrome and Edge 80, Firefox 78,
  Safari 13.1 and iOS 13.4. Here the floor is Safari and iOS 17 and about Chrome 125.
- **Signal inputs.** All of its inputs are signals. Here they are decorator `@Input()`s, with a
  read-only [signals entry point](../features/signals) for reading viewer state.
- **Book mode and infinite scroll** (`[pageViewMode]`), with page-flip options.
- **Richer search:** `find()` accepts several terms or a `RegExp`.
- **Print ranges** (`setPrintRange()`, `print(range)`) and `[replaceBrowserPrint]`.
- **Page export:** `getPageAsImage()`, `getPageAsCanvas()` and `getPageAsLines()`.
- **Page operations from code:** `mergeDocument()`, `deletePages()`, `extractPages()` and
  `movePage()`. Here the reader can reorder, delete, extract and merge in the sidebar, but there is
  no method for it.
- **XFA form data binding** through `[(formData)]`. Here `[(formData)]` covers AcroForm fields.
- **Signature verification** through `[signatureVerifier]`.
- **The eraser** and the undo and redo buttons (`[showEraserEditor]`, `[showUndoRedoButtons]`).
- **`[password]` and `[base64Src]` inputs.** Here PDF.js asks the reader for a password and
  `(onPasswordPrompt)` tells you; decode base64 to a `Uint8Array` yourself.
- **Layer control from code:** `listLayers()` and `toggleLayer()`.
- **Keyboard filtering:** `[ignoreKeyboard]`, `[ignoreKeys]`, `[acceptKeys]`.
- **Per-button responsive visibility**, where each `show...Button` input takes a breakpoint.
- **More template slots:** thumbnails, the find bar, the secondary toolbar and the whole viewer.
- **Per-annotation events and helpers:** `(annotationEditorEvent)` reports each added, moved or
  changed annotation, and `addEditorAnnotation()` keeps a `customId` you assign.

## Behavior to test

After the switch, check these in your app before you ship:

- **Zoom numbers.** ngx reads a bare number as a percentage (`'50'` is 50%). Here a number above
  25 is a percentage, but 25 or below is a scale factor, so `zoom="20"` means 2000%. Write `'20%'`
  to be explicit. With `[(zoom)]`, the value written back is a scale factor string such as `'1.5'`,
  not 150, so a `number` field bound to it needs a change.
- **Document JavaScript.** ngx-extended-pdf-viewer ships with PDF.js scripting off
  (`enableScripting=false`). This package keeps PDF.js's own default, which runs scripts in PDFs,
  such as form calculations. To keep them off, pass `[pdfJsOptions]="{ enableScripting: false }"`.
- **Styling.** Rules in your global stylesheet that targeted the viewer no longer reach it. Move
  them to `customCSS` or the [theming inputs](../features/theming).
- **Height.** The viewer fills its container and has no `[height]` input. Give the parent a
  height or a flex size, and check the page at the sizes your layout uses.
- **Loading.** A same-origin URL streams with range requests. A URL on another origin, or any load
  with `httpHeaders` or `withCredentials`, downloads in full before the first page shows, and the
  other origin must send CORS headers. A strict CSP must list that origin in `connect-src`.
- **Keyboard and printing.** PDF.js shortcuts act when focus is inside the viewer's iframe, and
  printing runs in the iframe's document, not your page.
- **Stored annotations.** Both libraries export PDF.js editor data, but ngx adds its own fields,
  such as `customId`, and the two formats aren't documented as interchangeable. Restore a sample of
  your stored annotations before switching, and plan a conversion if they don't load. Stamp images
  don't survive `getAnnotations()` and `setAnnotations()` here; save the whole document with
  `getDocumentAsBlob()` when you need them kept.
- **Form values.** Numbers and string arrays from ngx's form data arrive here as strings or
  booleans. Check fields your server reads as numbers or lists.
- **Several viewers on one page.** Each viewer is its own iframe with its own PDF.js application.
  ngx's `pdfDefaultOptions` applied to all of them; here each takes its own `[pdfJsOptions]`. See
  [Several viewers on one page](../guides/multiple-viewers).
- **Older browsers.** On Safari and iOS 16 or older the viewer stops loading and
  `(onDocumentError)` fires with `name: 'UnsupportedBrowser'`. Decide what those users see.
- **Server-side rendering.** Since 26.8.0 the component renders on the server without errors and
  starts the viewer in the browser. See [Server-side rendering](../guides/server-side-rendering).

## Next

- [Getting Started](../getting-started): the assets step and web server MIME types
- [Choosing an Angular PDF viewer](../guides/choosing-an-angular-pdf-viewer): all the options side by side
- [API reference](../api/component-inputs): every input, output and method
