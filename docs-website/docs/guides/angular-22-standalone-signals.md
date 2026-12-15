---
title: Angular 22 PDF viewer with standalone components and signals
description: "Build a PDF viewer in Angular 22 from ng new to a working page: ng add, a standalone component, viewer state as signals, zoneless notes and viewChild calls."
sidebar_label: Angular 22, standalone, signals
keywords: [pdf viewer angular 22, angular 22 pdf viewer, angular pdf viewer standalone component, angular pdf viewer signals, angular pdf viewer zoneless, angular viewChild pdf viewer, ng add ng2-pdfjs-viewer]
---

# Angular 22 PDF viewer with standalone components and signals

This is the long version of [Display a PDF in Angular](./display-pdf-in-angular). It starts at
`ng new` and ends with a standalone component that binds the viewer's inputs to signals, reads its
state back as signals and calls its methods through `viewChild`.

Every component on this page was built and run in a new Angular 22.3 app (CLI 22.3.1, no zone.js)
with ng2-pdfjs-viewer 26.7.0, which bundles PDF.js 6.5.438. 26.8.0 changed a few of the behaviours
described here (two-way `[(page)]`, out-of-range `setPage()`, URLs on another origin); those
paragraphs say what 26.8.0 does. The [last section](#other-angular-versions) lists what to change
on older Angular versions. The package's peer range is `>=16`.

## 1. Create the app and add the viewer

```bash
ng new pdf-app
cd pdf-app
ng add ng2-pdfjs-viewer
```

The Angular 22 CLI needs Node 22.22.3 or newer on the 22 line, 24.15 or newer on the 24 line, or
Node 26 and up. Answer the `ng new` prompts however you like. Nothing below depends on them.

`ng add` installs the package and then edits one thing: it appends an entry to the `assets` array
of your build target in `angular.json`.

```json title="angular.json (build options)"
"assets": [
  { "glob": "**/*", "input": "public" },
  {
    "glob": "**/*",
    "input": "node_modules/ng2-pdfjs-viewer/pdfjs",
    "output": "/assets/pdfjs"
  }
]
```

That entry copies the PDF.js viewer page, its scripts, worker, fonts and locale files into your
build under `assets/pdfjs`. The component loads `assets/pdfjs/web/viewer.html` in an iframe, so
without the entry you get an empty box and a 404 in the network tab.

A few details about the schematic, because it is short enough to describe completely:

- It uses the project you pass with `--project`. Without one it takes the workspace default, and
  failing that the first application project in `angular.json`.
- If the entry is already there it leaves the file alone.
- If it cannot parse `angular.json` (a file with comments, for example) or cannot find a build
  target, it changes nothing and prints the entry so you can paste it yourself.

If you install with `npm install ng2-pdfjs-viewer`, add the entry by hand. If `ng serve` was
already running, restart it: the dev server reads `angular.json` once at startup.

Now put a PDF at `public/assets/sample.pdf`. A new Angular 22 app serves everything in `public/`
from the site root, so that file is reachable as `assets/sample.pdf`. The later examples also load
a longer file, `public/assets/report.pdf`; any multi-page PDF will do. The one used here has 14 pages.

## 2. Import the module into a standalone component

```typescript title="src/app/app.ts"
import { Component } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-root',
  imports: [PdfJsViewerModule],
  template: `
    <div style="height: 100vh">
      <ng2-pdfjs-viewer pdfSrc="assets/sample.pdf"></ng2-pdfjs-viewer>
    </div>
  `,
})
export class App {}
```

Run `ng serve` and the PDF is on screen. Three things in that file are worth a sentence each.

**The import is the module.** The viewer component is declared in `PdfJsViewerModule` and is not
itself standalone, so the module is what goes in `imports`. Listing `PdfJsViewerComponent` there
fails the build with NG2011. The class is still exported, and you will use it as a type in step 4.

**The parent needs a height.** The viewer fills its container. A parent with no height gives you a
viewer with no height.

**The path is relative, and that is fine.** Since 26.7.0 a relative `pdfSrc` is resolved against
the document's base URI, the same way `<img src>` is, so `assets/sample.pdf` follows your
`<base href>`. Absolute, protocol-relative and root-relative URLs are passed through untouched.

## 3. Load from a URL, a Blob, a Uint8Array or an ArrayBuffer

`pdfSrc` is typed `string | Blob | Uint8Array | ArrayBuffer`. Put the source in a signal and the
template never has to know which kind it is holding:

```typescript title="src/app/sources.ts"
import { Component, signal } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

type PdfSource = string | Blob | Uint8Array | ArrayBuffer;

@Component({
  selector: 'app-sources',
  imports: [PdfJsViewerModule],
  template: `
    <button (click)="src.set('assets/sample.pdf')">URL</button>
    <button (click)="loadBuffer()">ArrayBuffer</button>
    <button (click)="loadBytes()">Uint8Array</button>
    <input type="file" accept="application/pdf" (change)="pick($event)" />

    <div style="height: 80vh">
      <ng2-pdfjs-viewer [pdfSrc]="src()"></ng2-pdfjs-viewer>
    </div>
  `,
})
export class Sources {
  readonly src = signal<PdfSource>('assets/sample.pdf');

  async loadBuffer() {
    const response = await fetch('assets/report.pdf');
    this.src.set(await response.arrayBuffer());
  }

  async loadBytes() {
    const response = await fetch('assets/report.pdf');
    this.src.set(new Uint8Array(await response.arrayBuffer()));
  }

  pick(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.src.set(file); // a File is a Blob
  }
}
```

What happens when the signal changes:

- A new `pdfSrc` value reloads the viewer frame with the new document. Actions still queued for
  the old document are dropped, and their Promises resolve with `success: false`.
- The component reacts to a new reference. Writing different bytes into the same `Uint8Array`
  does not trigger a reload; set the signal to a new array.
- A `Blob` is handed to the viewer as an object URL, which the component revokes when the source
  changes or the component is destroyed. A `Uint8Array` or `ArrayBuffer` is copied into a Blob
  first, so your buffer is not detached and stays usable.
- The input type has no `null`. Start the signal with a real source, or keep the tag inside an
  `@if` until you have one, as the [shorter guide](./display-pdf-in-angular) does.

Since 26.8.0 a URL string can also be on another origin, provided that server sends CORS headers
(`Access-Control-Allow-Origin` for your app's origin). The component downloads such a file with
`fetch()` and hands the viewer a Blob, so the whole file arrives before the first page shows, and
a strict Content Security Policy has to allow that origin in `connect-src`. In 26.7.0 and earlier a
URL string had to be on your app's own origin; there, fetch the bytes yourself and bind the Blob.
For a URL that needs a token use `httpHeaders`. All of this is covered in
[Loading documents](../features/loading-documents).

## 4. Drive the viewer from signals

There are two directions. Your signals go into the viewer through its inputs. The viewer's state
comes back out through `pdfViewerSignals()`, a function in the secondary entry point
`ng2-pdfjs-viewer/signals` that turns the component's outputs into 20 read-only signals.

```typescript title="src/app/reader.ts"
import { AfterViewInit, Component, Injector, computed, inject, signal, viewChild } from '@angular/core';
import { PdfJsViewerComponent, PdfJsViewerModule } from 'ng2-pdfjs-viewer';
import { pdfViewerSignals, PdfViewerSignals } from 'ng2-pdfjs-viewer/signals';

@Component({
  selector: 'app-reader',
  imports: [PdfJsViewerModule],
  template: `
    <header>
      <button (click)="step(-1)">Previous</button>
      <button (click)="step(1)">Next</button>
      <button (click)="zoom.set('page-width')">Fit width</button>
      <button (click)="zoom.set('page-fit')">Fit page</button>
      <button (click)="dark.set(!dark())">Dark</button>
      <span>{{ status() }}</span>
      <span>{{ zoom() }}</span>
    </header>

    <div style="height: 80vh">
      <ng2-pdfjs-viewer
        #viewer
        pdfSrc="assets/report.pdf"
        [(zoom)]="zoom"
        [theme]="dark() ? 'dark' : 'light'">
      </ng2-pdfjs-viewer>
    </div>
  `,
})
export class Reader implements AfterViewInit {
  private readonly injector = inject(Injector);
  private readonly viewer = viewChild.required<PdfJsViewerComponent>('viewer');

  // What I ask the viewer for.
  readonly zoom = signal('auto');
  readonly dark = signal(false);

  // What the viewer reports back.
  readonly state = signal<PdfViewerSignals | undefined>(undefined);

  readonly status = computed(() => {
    const s = this.state();
    if (!s || !s.loaded()) return 'Loading';
    return `Page ${s.page() ?? 1} of ${s.totalPages()}`;
  });

  ngAfterViewInit() {
    this.state.set(pdfViewerSignals(this.viewer(), { injector: this.injector }));
  }

  async step(delta: number) {
    const s = this.state();
    if (!s?.loaded()) return;
    const target = (s.page() ?? 1) + delta;
    if (target < 1 || target > (s.totalPages() ?? 1)) return;
    await this.viewer().setPage(target);
  }
}
```

### Signals going in

Any input takes a signal read, as `[theme]` does above. `zoom` is one of the inputs that also has
a matching `zoomChange` output, so a writable signal binds both ways with `[(zoom)]="zoom"`.
`zoom.set('page-width')` changes the viewer, and the viewer's own zoom buttons change the signal.
What comes back is a named mode (`auto`, `page-fit`, `page-width`, `page-actual`) or a scale factor
as a string: after one click on the viewer's zoom-in button from "fit page", the signal held `0.8`.

A number up to 25 is a scale factor: `zoom.set('1.5')` is 150%. Since 26.8.0 a bare number above
25 is a percentage, so `zoom.set('150')` is 150% as well (earlier 26.x releases read it as 150x and
showed a blank page). Either way the value that comes back is the scale factor, `1.5`.

The other inputs with a matching `Change` output are `cursor`, `scroll`, `spread`, `pageMode`,
`page`, `annotationEditor` and `formData`. Only `zoom` was run for this page.

`page` joined that list in 26.8.0, which added the `pageChange` output. In 26.7.0 and earlier
there is only `onPageChange`, Angular 22 rejects `[(page)]` with NG8007, and wiring `[page]` to
`(onPageChange)` by hand runs into [the `page` trap](#the-page-trap).

### Signals coming out

`pdfViewerSignals(viewer, { injector })` subscribes to the viewer's outputs and gives you
`page`, `totalPages`, `loaded`, `scale`, `zoom`, `rotation`, `findMatches`, `error` and twelve
more; the [Signals page](../features/signals) has the full table. Three details explain the shape
of the code above:

- **Why `ngAfterViewInit` and an `Injector`.** The `viewChild` query has no value in the
  constructor. By the time it has one, you are outside an injection context, and the function
  needs one to release its subscriptions when your component is destroyed. So capture the
  `Injector` in a field and pass it in.
- **Why the result sits in a signal.** `status` is a `computed`. It has to re-run when the bundle
  arrives, and it only can if the bundle itself is read from a signal.
- **Why `?? 1`.** Each signal is `undefined` until its output fires for the first time. `loaded`
  starts `false`, and `totalPages` arrives together with it. `page` stays `undefined` until the
  first page change, which on a fresh document has not happened yet.

The signals are read-only. They report what the viewer did; they cannot tell it what to do.

### The `page` trap

On 26.7.0 and earlier, don't write `[page]="page()" (onPageChange)="page.set($event)"` on one
viewer. In a test run, scrolling 400 px into page 3 flipped the page number to 3, the binding wrote
3 back, and the viewer jumped to the top of page 3. PDF.js treats "go to the page you are already
on" as "scroll that page back into view".

Since 26.8.0 the component ignores a write of the page the viewer is already on, so the write-back
leaves the scroll position alone (in the measurement behind that change, a scroll to 3061 px stayed
at 3061 px, where 26.7.0 pulled it back to 2670 px). That makes `[(page)]="page"` safe: the signal
follows the reader, and `page.set(9)` moves the viewer to page 9.

One consequence: `page.set(3)` while the reader is somewhere inside page 3 does nothing, because
the viewer is already there (and a signal ignores a value equal to the one it holds anyway). To
jump to the top of a page, call `setPage()`, as `step()` does. It takes its starting point from
the viewer's reported page, not from a counter of its own.

## 5. Zoneless change detection

The Angular 22 app generated for this page has no `zone.js` dependency and registers no zone
provider, and in Angular 22 a component is OnPush unless it says otherwise. Here is what that
means for the viewer, split into what the code does, what the tests cover and what was run by
hand.

**What the code does.** The viewer lives in an iframe, so every state change reaches your app from
outside Angular, either from the PDF.js event bus or as a `postMessage` from the frame.

- For its own UI (loading spinner, error overlay, security warning, AI panel) the component calls
  `ChangeDetectorRef.markForCheck()` at each of those points.
- For your code it emits ordinary outputs. `pdfViewerSignals()` turns them into signal writes, and
  a signal read in a template schedules its own re-render.
- The component uses `NgZone` for two things. It wraps the event-bus handlers (page, scale,
  rotation, document load, print) in `ngZone.run()` so that zone-based apps notice them, and since
  26.8.0 it starts its own timers (the check that the viewer started, the watch on an external
  window) outside the zone, so they don't keep a zone-based app from becoming stable. It never
  waits for the zone to become stable, and without zone.js both steps fall back to plain calls,
  so nothing in it requires zone.js to be present.

**What the tests cover.** `lib/tests/onpush-safety.spec.ts` asserts the `markForCheck()` calls for
the loading overlay, the error overlay, form-data sync and `dismissSecurityWarning()`.
`lib/tests/pdf-viewer-signals.spec.ts` covers the signal projection. Both construct the classes
directly with a stub change detector. Neither boots an Angular app, and the demo app and the quick
start example both run with zone.js. A zoneless run is not yet covered by the library's tests.

**What was run by hand.** The `Reader` component above, in a development build of that Angular 22.3 app, in
headless Chrome with `window.Zone` undefined. The page indicator followed scrolling inside the
viewer and the Previous and Next buttons, `[(zoom)]` worked in both directions, the three methods
in the next section returned their results, and Angular logged no errors. That is one manual run
of one page, not a regression test. If a binding goes stale for you in a zoneless app, please
[open an issue](https://github.com/intbot/ng2-pdfjs-viewer/issues) and include the binding.

Two habits keep you on the path that was run:

- Keep viewer state in signals, as this page does, not in plain fields.
- After you `await` a viewer method, write the result into a signal. In a zoneless OnPush
  component nothing re-renders because a plain field changed after an `await`.

## 6. Call methods through `viewChild`

`viewChild.required<PdfJsViewerComponent>('viewer')` gives you the component instance, and its
methods return Promises. Add these to the `Reader` class, with three more signals for the results:

```typescript title="src/app/reader.ts (continued)"
  readonly hits = signal<number | null>(null);
  readonly firstWords = signal('');
  readonly savedBytes = signal(0);

  async find(term: string) {
    try {
      const result = await this.viewer().search(term);
      this.hits.set(result.total);
    } catch (error) {
      console.warn('Search failed', error);
    }
  }

  async readFirstPage() {
    const [first] = await this.viewer().getDocumentText(1, 1);
    this.firstWords.set(first.text.slice(0, 80));
  }

  async save() {
    const blob = await this.viewer().getDocumentAsBlob();
    this.savedBytes.set(blob.size);
  }
```

```html
<input #term placeholder="Find" />
<button (click)="find(term.value)">Find</button> {{ hits() }}
<button (click)="readFirstPage()">Read page 1</button> {{ firstWords() }}
<button (click)="save()">Save</button> {{ savedBytes() }}
```

The methods come in two families, and they fail differently.

| Family | Examples | On failure |
|---|---|---|
| Actions, typed `Promise<ActionExecutionResult>` | `setPage()`, `goToPage()`, `setZoom()`, `goToLastPage()`, `triggerPrint()`, `triggerDownload()` | Resolve with `success: false` and an `error` string. They do not reject. |
| Queries that return data | `search()`, `getDocumentText()`, `getDocumentAsBlob()` | Reject with an `Error`, so use `try`/`catch`. |

Things I would want to know before relying on them:

- **You don't have to wait for the document.** A call made early is queued and runs when the
  viewer is ready for it. If the document fails to load, queued calls that need it settle with a
  failure.
- **A call that can't do anything fails.** Since 26.8.0, `setPage(999)` on a 14-page document
  resolves with `success: false` and the error `Page 999 is out of range: valid pages are 1 to 14`.
  An invalid `setZoom()` value and an unknown `setCursor()`, `setScroll()` or `setSpread()` value
  fail the same way. In 26.7.0 the same
  `setPage(999)` resolved with `success: true` and the page did not move, so if your app may run on
  older versions, keep checking the range yourself, as `step()` does with `totalPages()`.
- **`search()` highlights as well as counts.** It resolves with `total`, `current`,
  `matchesPerPage` and `pagesWithMatches`. Searching the 14-page sample for "trace" gave a
  `total` of 416.
- **`getDocumentText(from, to)` takes 1-based page numbers** and resolves with an array of
  `{ page, text }`.
- **`getDocumentAsBlob()` includes annotation edits and filled form fields.** With nothing
  edited, PDF.js logs a console warning that its annotation storage is empty. In the test run
  the Blob was the same size as the source file, 1,016,315 bytes.

The complete list is in [Component methods](../api/component-methods).

## Other Angular versions

One package covers Angular 16 to 22. The two ends were checked: 22.3 with the code as written, and
a stock Angular 16.2 app (zone.js, `moduleResolution: node`) with these four changes:

| Angular 22 code on this page | On Angular 16 |
|---|---|
| `@Component({ imports: [...] })` | Add `standalone: true`. Angular 16 to 18 need it; from 19 it is the default. |
| `@if (...) { }` | `*ngIf`, with `NgIf` or `CommonModule` in `imports`. Block syntax arrived in Angular 17. |
| `viewChild.required<PdfJsViewerComponent>('viewer')` | `@ViewChild('viewer') viewer!: PdfJsViewerComponent;` and `this.viewer` without the call. |
| `[(zoom)]="zoom"` | `[zoom]="zoom()" (zoomChange)="zoom.set($event)"` |

Everything else carried over unchanged: `signal`, `computed`, `ngAfterViewInit` with the injector,
and the `ng2-pdfjs-viewer/signals` import, which has the same Angular 16 floor as the main package.
On Angular 16 the page indicator, `setPage()`, both zoom directions and `search()` behaved the
same as on 22.

Two more differences are about the app, not the code. Projects created before the `public` folder
existed keep static files in `src/assets`, which is served at the same `assets/` URL. And an app
that loads zone.js can ignore section 5.

## Next

- [Multiple viewers on one page](./multiple-viewers): two or more instances, side by side or in
  tabs.
- [Signals](../features/signals) lists all 20 signals and their types.
- [Loading documents](../features/loading-documents) covers progress events, errors and passwords.
- Try every input live in the [demo](https://demo.angularpdf.com/).
