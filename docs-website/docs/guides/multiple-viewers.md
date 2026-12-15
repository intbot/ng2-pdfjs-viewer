---
title: Multiple PDF viewers on one Angular page
description: "Run multiple PDF viewers on one Angular page: isolated iframes, viewerId, template references, a side-by-side layout, a pop-out window and what each one costs."
sidebar_label: Multiple viewers on one page
keywords: [multiple pdf viewers angular, two pdf viewers one page angular, angular pdf compare side by side, angular pdf viewer viewerId, angular pdf viewer new tab, angular pdf viewer externalWindow, angular pdf viewer tabs]
---

# Multiple PDF viewers on one Angular page

Each `<ng2-pdfjs-viewer>` tag creates its own iframe and loads a complete copy of the PDF.js
viewer into it. Two tags give you two independent viewers, each with its own document, toolbar,
zoom and page position. You don't register or configure anything to make that work. The same
isolation is where the cost comes from, and it sets a few rules for `@if`, tabs and lists.

Every example here was run with ng2-pdfjs-viewer 26.7.0 in an Angular 22.3 app, in headless
Chrome. Where a statement comes from one of those test runs and not only from the source, the
text says so. 26.8.0 fixed several of the limits those runs found (pop-out windows, viewers
loaded in a hidden panel, reordered lists, out-of-range pages, `viewerId` characters); those
paragraphs say what 26.8.0 does and what 26.7.0 did. The code uses Angular 22 syntax.
[The Angular 22 guide](./angular-22-standalone-signals#other-angular-versions) lists the four
changes for Angular 16.

## Two viewers side by side

```typescript title="src/app/compare.ts"
import { Component, viewChild, viewChildren } from '@angular/core';
import { PdfJsViewerComponent, PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-compare',
  imports: [PdfJsViewerModule],
  template: `
    <header>
      <button (click)="fitBoth()">Fit width</button>
      <button (click)="lastPages()">Last pages</button>
    </header>

    <div class="compare">
      <div class="pane">
        <ng2-pdfjs-viewer
          #left
          viewerId="contract-v1"
          pdfSrc="assets/contract-v1.pdf"
          (onPageChange)="follow($event)">
        </ng2-pdfjs-viewer>
      </div>
      <div class="pane">
        <ng2-pdfjs-viewer
          #right
          viewerId="contract-v2"
          pdfSrc="assets/contract-v2.pdf">
        </ng2-pdfjs-viewer>
      </div>
    </div>
  `,
  styles: `
    .compare { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; height: 80vh; }
    .pane { min-width: 0; }
  `,
})
export class Compare {
  private readonly left = viewChild.required<PdfJsViewerComponent>('left');
  private readonly right = viewChild.required<PdfJsViewerComponent>('right');
  readonly viewers = viewChildren(PdfJsViewerComponent);

  // The left viewer leads, the right one follows.
  follow(page: number) {
    this.right().setPage(page);
  }

  fitBoth() {
    for (const viewer of [this.left(), this.right()]) {
      viewer.setZoom('page-width');
    }
  }

  async lastPages() {
    const results = await Promise.all(this.viewers().map((v) => v.goToLastPage()));
    console.log(results.map((r) => r.success));
  }
}
```

The layout is plain CSS. The viewer fills its parent, so give each one its own box with a real
height: here a two-column grid that is `80vh` tall, with one `.pane` per viewer.

The rest of this page takes that component apart.

## Why the instances don't interfere

Nothing in your app or in the library keeps a registry of viewers. The separation is structural:

- Each iframe is its own browsing context with its own `PDFViewerApplication` object, so the two
  PDF.js copies share no JavaScript state.
- The component and its frame talk over `postMessage`. On both sides a message is accepted only if
  it comes from the expected window: the component compares `event.source` with its own iframe's
  window, and the script in the frame compares it with its parent.
- PDF.js announces "viewer loaded" on the parent document, where every instance can hear it. Each
  component checks which frame sent the announcement and ignores the others.

In a test run with a 14-page file on the left and a 3-page file on the right, the left viewer
went to page 2 and the right one followed. Moving the right one to page 3 left the left one on 2.
`fitBoth()` set both to page width, and `lastPages()` put each on its own last page.

## What `viewerId` is for

Every instance already has an id. If you don't set one, the component generates
`ng2-pdfjs-viewer-ID1`, `ng2-pdfjs-viewer-ID2` and so on from a counter. The id is added to the
frame's URL as a `viewerId` query parameter and printed by `diagnosticLogs`.

That is all it does, in 26.7.0 and in 26.8.0. Messages are routed by window identity, as
described above, so events and methods work with or without it. Set a `viewerId` when you want to
tell the frames apart yourself: in the network panel, in the frames list of your dev tools, in
your own logging or in an end-to-end test that has to pick "the contract on the left".

```html
<ng2-pdfjs-viewer viewerId="contract-v1" pdfSrc="assets/contract-v1.pdf"></ng2-pdfjs-viewer>
```

Since 26.8.0 the id is URL-encoded, so any characters are safe. In 26.7.0 and earlier it went into
the URL as written, and a `#` or `&` in it broke the address the frame loads; there, keep it to
letters, digits, hyphens and underscores.

## Address each viewer from your component

A template reference on the tag is the component instance. That gives you three ways in, all
used above:

| You want | Use |
|---|---|
| One specific viewer in the class | `viewChild.required<PdfJsViewerComponent>('left')` |
| Every viewer in the template | `viewChildren(PdfJsViewerComponent)` |
| A viewer from a template expression | The reference itself, for example `(click)="right.setPage(1)"` |

`viewChildren` returns all of them, including a hidden pop-out viewer if you add one (see below).
Filter those out with `v.externalWindow` when a call is meant for the inline viewers. Since 26.8.0
a pop-out viewer whose window isn't open answers a call at once with `success: false`; in 26.7.0
its calls never settled, so a `Promise.all` over the list waited forever.

Methods such as `setPage()`, `setZoom()` and `goToLastPage()` return a Promise per viewer, so
`Promise.all` is the way to wait for several. They resolve with `success: false` when something
goes wrong; they do not reject.

## Keep two documents on the same page

For a comparison view I let one viewer lead: the left viewer's `(onPageChange)` calls
`setPage()` on the right one. That is the `follow()` method above, and it is deliberately one-way.

Two-way sync looks like a small step from there and isn't. `onPageChange` fires for every page
change, whether a person scrolled or your code called `setPage()`, and it carries only the page
number. If each viewer drives the other, every programmatic jump comes back as an event that asks
the first viewer to move again. No two-way version was built for this page, so there is none here
to copy. If you need one, your code has to know which pane the reader is using and ignore events
from the other pane.

Two smaller points:

- A page number the follower doesn't have is ignored. With the leader on page 9 of 14, the
  3-page follower in the test run stayed where it was. Since 26.8.0 the Promise resolves with
  `success: false` and the error `Page 9 is out of range: valid pages are 1 to 3`; in 26.7.0 the
  frame logged a warning and the Promise still resolved with `success: true`.
- To keep one viewer's page in a signal, use `[(page)]="page"` (26.8.0 and later). On 26.7.0 and
  earlier, don't bind `[page]` and `(onPageChange)` to the same signal on one viewer; the
  [Angular 22 guide](./angular-22-standalone-signals#the-page-trap) explains why.

## Open one in a new tab or window

`externalWindow` turns a viewer into a launcher. It shows nothing inline, and it loads nothing
until you call `refresh()`:

```html
<ng2-pdfjs-viewer
  #popout
  class="popout"
  viewerId="contract-v2-popout"
  pdfSrc="assets/contract-v2.pdf"
  [externalWindow]="true"
  externalWindowOptions="width=1100,height=800">
</ng2-pdfjs-viewer>

<button (click)="popout.refresh()">Open version 2 in a new window</button>
```

```css
.popout { display: none; }
```

How it behaves:

- **Call `refresh()` from a click.** The component opens the window with `window.open`, and
  browsers block that outside a user gesture. When `window.open` returns no window the component
  logs `ng2-pdfjs-viewer: 'externalWindow = true' requires pop-ups to be enabled.` and stops.
  Since 26.8.0 the next `refresh()` simply tries again.
- **`target` and `externalWindowOptions` go straight to `window.open`.** `target` defaults to
  `_blank`. Leave `externalWindowOptions` out for a normal tab; a size such as
  `width=1100,height=800` asks the browser for a separate window.
- **One window per viewer.** The component remembers the window it opened and loads into it again
  on the next `refresh()` while it is still open. In a test run the second click reused the
  window, and a second external viewer with the default `target` opened a window of its own.
- **Hide the host element.** An external viewer still has an element in your layout with nothing
  to show in it, hence the `display: none` rule.

Since 26.8.0 the pop-out is connected. The window talks to the component through
`window.opener`, and both sides check the sender, its origin and an id the component gives each
load. Inputs, outputs, methods and two-way bindings reach the pop-up: `theme`, the button
switches such as `[showDownload]="false"`, `page`, `zoom`, rotation and the view modes, `setPage()`,
`onDocumentLoad` and `onPageChange` were among the things checked on a pop-out. What stays in your
page is anything Angular renders there: custom toolbar and sidebar templates, page overlays and
the AI panel don't appear in the pop-up.

When there is no window to talk to (before the first `refresh()`, after the reader closed it, or
after `window.open` returned nothing), a method resolves at once with `success: false` and a reason
instead of waiting. Closing the window settles the calls that were still waiting, and the next
`refresh()` opens a new one that works. If two viewers share a named `target`, the one that loads
last takes the window over, and the other one's calls resolve with `success: false`.

With `noopener` or `noreferrer` in `externalWindowOptions` the browser gives the component no
handle to the window, so there is no channel: only the inputs that fit in the viewer URL apply,
when the window opens.

In 26.7.0 and earlier the channel connected only to the embedded iframe, never to the new window.
Three things were checked on a 26.7.0 pop-out: `theme="dark"` and `[showDownload]="false"` had no
effect, while `pageColors`, which travels in the viewer URL, was applied. A `setPage()` call on
that viewer was still pending after three seconds, and the component logged one console warning
about the missing channel for every external viewer. There, a pop-out is a stock PDF.js viewer
showing your file; keep a view inline if it has to be themed, controlled or listened to. Pop-outs
were run with a URL string and with a `Uint8Array` as `pdfSrc`.

[External window](../features/external-window) has the rest: window options, how `target` decides
reuse, switching one viewer between inline and external, and what to do when the pop-up is
blocked.

## What each extra viewer costs

All of this follows from "one iframe, one PDF.js" and is worth knowing before you put six viewers
on a dashboard.

**One worker each.** PDF.js parses documents in a dedicated worker, `pdf.worker.mjs`, and a worker
belongs to the frame that started it. With two viewers Chrome listed two workers; after one
viewer was removed with `@if` it listed one. PDF.js 6.5 also ships `pdf.renderer.mjs`, a second worker for
drawing pages off the main thread. The viewer leaves it switched off, so the count stays at one
per viewer.

**The scripts run once per frame.** In 26.7.0 that is about 2.1 MB of minified JavaScript before
compression: `pdf.worker.mjs` at 1.23 MB, `pdf.mjs` at 484 KB, `viewer.mjs` at 370 KB and a 37 KB
bridge script. 26.8.0 bundles the same PDF.js files; its bridge script is larger. The browser's
HTTP cache can spare the second frame the download. It cannot spare it the parsing and start-up.
In development the component adds a timestamp to the viewer page's URL, so that page is fetched
again on every load; production URLs are stable (since 26.8.0 they carry the package version, so
they change once per upgrade).

**Each viewer loads its own copy of the document.** A URL is fetched by each frame (a URL on
another origin, or one sent with `httpHeaders`, by each component in your page). A `Blob` is
passed as an object URL. A `Uint8Array` or `ArrayBuffer` is copied into a new Blob by every viewer
you bind it to, so one 50 MB buffer bound to two viewers is copied twice.

**Rendering is bounded per viewer, not per document.** PDF.js draws the pages near the viewport
and keeps a small buffer of rendered pages, 10 by default in the bundled build. A 500-page file
does not cost 500 canvases.

**Reading position is shared between viewers of the same file.** PDF.js remembers page and scroll
position per document in `localStorage`, and all viewer frames on your origin share that store.
Two viewers showing the same PDF read and write one record. It showed up in a test run: a
recreated viewer opened on the page the other viewer of that file had moved to. Set
`[rememberLastView]="false"` on viewers that should always open at the start.

There is no per-viewer memory figure here, because none would mean much for your documents. It
depends on page size, zoom and how much is on screen. The cost grows with the number of live viewers, so
a grid of twenty of them pays for twenty PDF.js instances and twenty workers. For a long list,
show names or thumbnails and keep one viewer for the selected document. Changing `pdfSrc` reloads
the same frame. `chromeless` hides the toolbar and sidebar for a compact preview, but it does not
make a viewer lighter: the iframe and the full PDF.js are still there.

## Lifecycle: `@if`, tabs and lists

### Destroying and recreating with `@if`

```html
<div class="pane">
  @if (showRight()) {
    <ng2-pdfjs-viewer #right viewerId="contract-v2" pdfSrc="assets/contract-v2.pdf"></ng2-pdfjs-viewer>
  }
</div>
```

```typescript
readonly showRight = signal(true);
private readonly right = viewChild<PdfJsViewerComponent>('right'); // undefined while hidden

follow(page: number) {
  this.right()?.setPage(page);
}
```

When the `@if` turns false Angular destroys the component and removes its iframe. The component
removes its window and document listeners, detaches from the PDF.js event bus, revokes the object
URL it made for a Blob or byte-array source and settles anything you were still awaiting. Calls in
flight end with the error `Viewer destroyed` and queued ones with `Action discarded: queue
cleared`: action methods resolve with `success: false`, and data methods such as `search()`
reject. The frame's worker goes with the frame. The other viewer is not touched; in a test run the
left one kept working and the follower picked up again once it was back.

Recreating is a full start: a new iframe, PDF.js boots again, the document loads again. One thing
softens that: the page comes back from the stored reading position, unless you turned
`rememberLastView` off. Zoom does not come back. The component applies its `zoom` input on every
load, and its default is `auto`.

A viewer reference is only valid while its viewer exists. That includes the signals from
`pdfViewerSignals()`, which stay subscribed to the instance they were created for. The simple way
to keep them in step is to put the viewer and its signals in one small component and wrap that
component in the `@if`.

### Tab panels

How you hide an inactive tab decides what the reader gets back.

| Approach | Switching back | Memory while hidden |
|---|---|---|
| `@if` per tab | Full reload, page restored | Freed |
| Keep in the DOM, hide with `[hidden]` | Instant, state untouched | Kept |
| Create on first open, then hide | Instant after the first visit | Kept once opened |

A frame inside `display: none` has no size, and PDF.js computes its zoom from that. In a 26.7.0
test run the document loaded, but the scale came out negative, no page was drawn, and PDF.js
logged `offsetParent is not set -- cannot scroll`. Once the panel was shown, pages appeared at an
`auto` zoom of 0.50, where the same file loaded visibly got 1.25. So on 26.7.0 and earlier the rule
is: **don't let a viewer load inside a hidden panel.**

Since 26.8.0 a viewer that loaded hidden (`display: none`, an inactive tab, a collapsed panel)
sets its zoom and page again when it is shown, and comes up the way a visible load does: in the
measurement behind that fix, the scale went from 0.72 to 1.25, the same as a visible load. Expect
an extra `onScaleChange` and `onPageChange` at that moment. PDF.js still logs `offsetParent is not
set` while the frame is hidden; it does no harm. A viewer that was hidden after it had loaded came
back exactly as it was in both versions.

Creating each viewer the first time its tab opens still saves loading documents nobody looks at,
and it is the way to go if you support 26.7.0:

```typescript title="src/app/tabs.ts"
import { Component, signal } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

type Tab = 'summary' | 'contract';

@Component({
  selector: 'app-tabs',
  imports: [PdfJsViewerModule],
  template: `
    <button (click)="open('summary')">Summary</button>
    <button (click)="open('contract')">Contract</button>

    <div class="panel" [hidden]="tab() !== 'summary'">
      <ng2-pdfjs-viewer viewerId="summary" pdfSrc="assets/report.pdf"></ng2-pdfjs-viewer>
    </div>

    <div class="panel" [hidden]="tab() !== 'contract'">
      @if (opened().has('contract')) {
        <ng2-pdfjs-viewer viewerId="contract" pdfSrc="assets/contract-v2.pdf"></ng2-pdfjs-viewer>
      }
    </div>
  `,
  styles: `
    .panel { height: 60vh; }
  `,
})
export class Tabs {
  readonly tab = signal<Tab>('summary');
  readonly opened = signal<ReadonlySet<Tab>>(new Set<Tab>(['summary']));

  open(tab: Tab) {
    this.tab.set(tab);
    this.opened.update((seen) => new Set(seen).add(tab));
  }
}
```

The second viewer is created in the same render that reveals its panel, so it measures a real
size. After that, switching tabs only toggles `hidden`. In a test run the contract viewer opened
at the normal zoom and was still on the same page after a round trip to the other tab.

If you use a tab component that keeps inactive panels in the DOM with `display: none`, check
whether it can create a panel's content on first activation. If it can't, use the `@if` approach.

### Lists with `@for`

```html
@for (doc of docs(); track doc.id) {
  <div class="cell">
    <ng2-pdfjs-viewer [viewerId]="doc.id" [pdfSrc]="doc.url" [chromeless]="true"></ng2-pdfjs-viewer>
  </div>
}
```

Track by a stable id so that replacing the array does not destroy and rebuild every viewer.

A browser reloads an iframe when its element is moved in the DOM, and the component navigates the
frame from code, so there is no `src` attribute for the frame to reload from: the moved frame comes
back as `about:blank`. Reversing a two-item list like this one in a 26.7.0 test run left the viewer
that Angular moved blank, and that version had no way to notice.

Since 26.8.0 the component notices the blank frame and loads the viewer again, on the same page,
zoom and rotation. A `Blob` or byte source, or a file the component downloaded itself, comes from
the object URL it already has, so nothing is downloaded twice. It is still a reload: the load
events (`onDocumentLoad` and the rest) fire again, and edits made in the viewer and not yet saved,
such as annotations or typed form values, are lost. The same goes for anything else that detaches
and re-attaches the element: an `@for` reorder, CDK drag-and-drop, portals, or moving a viewer
between containers.

So moving viewers works, but each move costs a reload. To avoid it (and on 26.7.0 and earlier,
where a moved viewer stays blank), keep the DOM order fixed and change what each viewer shows by
swapping `pdfSrc` values, or reorder visually with the CSS `order` property.

## Quick reference

| Situation | What to do |
|---|---|
| Two or three documents on screen | One tag each, each in a box with a height |
| Tell frames apart while debugging | Set `viewerId` |
| Call a method on one viewer | Template reference, or `viewChild` |
| Call a method on all of them | `viewChildren(PdfJsViewerComponent)` |
| Follow pages across panes | One viewer leads through `(onPageChange)` and `setPage()` |
| Second view in its own window | `[externalWindow]="true"`, `refresh()` from a click; inputs, events and methods reach it from 26.8.0 |
| Tabs | Create on first open, then hide; on 26.7.0 and earlier never load while hidden |
| Long list of documents | One viewer, swap `pdfSrc` |
| Sortable list of viewers | Moving reloads each moved viewer (26.8.0) or blanks it (26.7.0); to avoid that, swap sources |

## Next

- [Angular 22, standalone components and signals](./angular-22-standalone-signals) builds one
  viewer from `ng new`, with its state as signals.
- [Component methods](../api/component-methods) lists everything you can call on a reference.
- [Loading documents](../features/loading-documents) covers sources, headers and errors.
