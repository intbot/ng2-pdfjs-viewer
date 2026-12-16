# External Window Features

With `[externalWindow]="true"` a viewer opens its PDF in a separate browser tab or window instead of inside your page. The tag shows nothing inline, and nothing opens until you call `refresh()` on it. Since 26.8.0 your inputs, outputs, methods and two-way bindings reach that window. Up to 20.0.1 the options travelled in the window's URL; from 25.0.0 to 26.7.0 the window was a stock viewer that none of them reached. [The limits](#limits) lists what still stays behind in your page.

The code on this page was compiled and checked in headless Chrome on a desktop, in an Angular 22.3 app: the window options and tab reuse with 26.7.0, everything that talks to the window with 26.8.0. Window sizes and positions cannot be observed in a headless browser, so those are described from how `window.open` is specified. Real pop-up blockers were not part of those runs.

## 🪟 Basic External Window

### Simple External Window

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true">
</ng2-pdfjs-viewer>

<button (click)="popout.refresh()">Open PDF in a new tab</button>
```

```css
.pdf-popout { display: none; }
```

Three things to know:

- **Nothing opens on its own.** In external mode the component does not load at startup and does not react to a new `pdfSrc`. It loads when you call `refresh()`.
- **Call `refresh()` from a click or tap.** The component uses `window.open`, which browsers block outside a user gesture.
- **Hide the tag.** An external viewer has no inline content, so `display: none` keeps the empty element out of your layout.

## What reaches the window

The component talks to the pop-up over `postMessage`, the same channel it uses for the embedded iframe, with `window.opener` as the way back. Both sides check every message: it has to come from that exact window, from your app's origin, and carry an id that is new for each load. With that in place the inputs, outputs, methods and two-way bindings work as they do inline:

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true"
  theme="dark"
  [showDownload]="false"
  zoom="150"
  [(page)]="page"
  (onDocumentLoad)="pages = $event">
</ng2-pdfjs-viewer>

<button (click)="popout.refresh()">Open</button>
<button (click)="popout.setPage(1)">Back to page 1</button>
<span>Page {{ page }} of {{ pages }}</span>
```

These were checked against a pop-up: the six button switches (`showOpenFile`, `showDownload`, `showPrint`, `showFind`, `showFullScreen`, `showViewBookmark`), `printOnLoad`, `downloadOnLoad` with `downloadFileName`, `page`, `zoom` (including `"150"`), `showLastPageOnLoad`, rotation, `cursor`, `scroll`, `spread`, `pageMode`, `locale`, `theme`, `setPage()`, `onDocumentLoad`, `onPageChange` and a custom `errorMessage`. The other inputs and methods use the same channel. `[diagnosticLogs]="true"` switches on the viewer's own logging too, which writes to the pop-up's console.

A failed load is shown in the pop-up, not in your page. The pop-up's viewer shows its error bar with the text that `errorMessage`, `errorOverride` and `errorAppend` give it, and `[showErrorOverlay]="false"` turns the bar off. When the viewer never started (a `FetchError` while the component downloads the file, or a `ViewerAssetsError`), the message replaces the loading spinner in the pop-up. `onDocumentError` fires in your page either way.

### When there is no window

A call that needs the viewer settles at once when there is no window to run it in. It resolves with `success: false` and the reason in `error`:

| Situation | `error` |
|---|---|
| Before the first `refresh()`, or after a blocked pop-up | `External window is not open` |
| The reader closed the window | `External window closed` |
| Another viewer loaded its document into the same named window | `External window now shows another page` |
| The reader took the window to another site | `External window navigated to another site` |
| `externalWindowOptions` contains `noopener` or `noreferrer` | `External window opened with noopener: no channel to it` |

```typescript
async firstPage() {
  const result = await this.popout.setPage(1);
  if (!result.success) {
    this.status = result.error; // "External window closed", for example
  }
}
```

Methods that return data, such as `search()`, `getFormData()` and `getDocumentAsBlob()`, reject with the same text instead. Calls still waiting when the window goes away settle the same way. The component checks the window every half second and again when your page gets the focus back, which is what closing a pop-up usually leads to. The next `refresh()` opens a new window, and everything works again. From 25.0.0 to 26.7.0 such a call stayed pending for good.

## Limits

Some features live in your page, next to the inline frame, and do not move to a pop-up:

- `customToolbarTpl`, `customSidebarTpl` and `pageOverlayTpl`.
- The AI panel from `aiAssistantConfig`.
- The overlays the component draws over the inline frame: the loading spinner and `customSpinnerTpl`, the error box and `customErrorTpl`, the security warning and `customSecurityTpl`. The pop-up shows a plain spinner while it loads and the viewer's error bar when a load fails.

When your component is destroyed, the pop-up stays open with its document, but nothing connects it to your app any more, and the object URL of a `Blob` source is revoked.

`pdfSrc` can be a URL string, a `Blob`, a `Uint8Array` or an `ArrayBuffer`, as in inline mode. A URL and a `Uint8Array` were both run. A URL on another origin is downloaded by the component first, as it is inline (see [Loading documents](./loading-documents)).

[Multiple viewers on one page](../guides/multiple-viewers) shows an inline viewer and a pop-out side by side.

## ⚙️ Window Configuration

### Custom Window Options

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true"
  externalWindowOptions="width=1200,height=800">
</ng2-pdfjs-viewer>
```

`externalWindowOptions` is handed to `window.open` unchanged as its features string. The component does not parse it.

### Available Window Options

These are the browser's options, not the library's. Current browsers act on a short list:

| Option | Description | Example |
|--------|-------------|---------|
| `width` | Width of the content area in pixels | `width=1200` |
| `height` | Height of the content area in pixels | `height=800` |
| `left` | Distance from the left edge of the screen | `left=100` |
| `top` | Distance from the top edge of the screen | `top=100` |
| `popup` | Ask for a separate window instead of a tab | `popup=yes` |

Leave the string out and you get a normal tab. Asking for a size is how you get a separate window. Older tokens such as `scrollbars`, `resizable`, `toolbar`, `menubar`, `location` and `status` no longer switch those parts on or off in current browsers.

### `noopener` and `noreferrer`

Leave both out unless you need them. Either one tells the browser to give your page no handle to the new window, so there is no channel to it. Since 26.8.0 the component then opens the viewer URL directly, in one tab, and writes into that URL what fits there: the six button switches, `page`, `zoom`, `rotateCW` and `rotateCCW`, `cursor`, `scroll`, `spread`, `pageMode`, `namedDest`, `locale`, `useOnlyCssZoom`, `downloadFileName`, `showLastPageOnLoad`, `printOnLoad`, `downloadOnLoad` and the error inputs (`errorMessage`, `errorOverride`, `errorAppend`, `showErrorOverlay`). It logs one console warning, and `viewerTab` stays `undefined`.

Nothing else reaches such a window: not `theme`, the colour inputs or `customCSS`, not `showAnnotations`, the toolbar and sidebar group inputs, `chromeless` or the layout inputs, and not `contentProtection`, `externalLinkTarget`, `rememberLastView`, `annotationEditor`, `formData` or `signatureStorage`. Later changes to any input are not applied, methods resolve with `success: false`, and no output fires.

A source the component downloads first (a URL on another origin, or one with `httpHeaders`) opens the window when the download has finished. A browser may block it at that point, because the click that started it is no longer recent.

In 26.7.0, `noopener` was treated as a blocked pop-up and left an empty tab behind.

### Complete Example

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true"
  target="contract-preview"
  externalWindowOptions="width=1200,height=800,left=100,top=100">
</ng2-pdfjs-viewer>

<button (click)="popout.refresh()">Open contract</button>
```

## 🔄 Tab Reuse Behavior

### How Tab Reuse Works

Each viewer keeps a reference to the window it opened, in its `viewerTab` property:

1. **First `refresh()`**: opens a new window or tab.
2. **Later `refresh()` calls on the same viewer**: load into that same window while it is still open.
3. **After the reader closes it**: the next `refresh()` opens a new one.

`target` and `externalWindowOptions` are read only at the moment a window is opened. Changing them while the window is open has no effect.

### Controlling Tab Reuse

#### Default Behavior (One Window per Viewer)

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true">
</ng2-pdfjs-viewer>
```

`target` defaults to `_blank`, so there is nothing to set. Two viewers with the default target opened two separate windows in a test run.

#### Always Open New Tab

The component reuses its window for as long as it stays open. To get a new one on every click, clear the reference first:

```typescript
openFresh() {
  this.popout.viewerTab = undefined;
  this.popout.refresh();
}
```

The window opened earlier stays open; the component just stops tracking it.

#### Named Target (Reuse if Same Name)

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true"
  target="my-pdf-viewer">
</ng2-pdfjs-viewer>
```

`target` is the name of the browser window. Viewers that share a name share one window: in a test run a second viewer with the same `target` replaced the first viewer's document in that window. Since 26.8.0 the second viewer takes the window over cleanly. The first viewer's calls resolve with `success: false` (`External window now shows another page`) until its own next `refresh()` loads its document there again. The loading spinner is only written into a new, blank window, never over a page the named window already shows.

### Target Name Behavior

| Target Value | Behavior |
|--------------|----------|
| `_blank` (default) | A new window for each viewer, reused by that viewer while it stays open |
| A name such as `my-pdf-viewer` | One window per name, shared by every viewer that uses the name |
| `_self` | Navigates your app's own tab to the viewer. The app is gone until the reader goes back |
| `_parent`, `_top` | The same as `_self` unless your app itself runs inside a frame |

`viewerId` plays no part in this. It labels the viewer's URL and does not name the window.

## 🎯 Programmatic Control

### Opening External Window Programmatically

```typescript
import { Component, ViewChild } from '@angular/core';
import { PdfJsViewerComponent, PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [PdfJsViewerModule],
  template: `
    <ng2-pdfjs-viewer #popout class="pdf-popout" [externalWindow]="true"></ng2-pdfjs-viewer>

    <button (click)="open('assets/invoice-41.pdf')">Invoice 41</button>
    <button (click)="open('assets/invoice-42.pdf')">Invoice 42</button>
  `,
  styles: [`.pdf-popout { display: none; }`],
})
export class InvoicesComponent {
  @ViewChild('popout') popout!: PdfJsViewerComponent;

  open(url: string) {
    this.popout.pdfSrc = url;
    this.popout.refresh(); // has to run inside the click handler
  }
}
```

Set `pdfSrc` on the component and call `refresh()` in the same handler. With no `pdfSrc`, `refresh()` does nothing. The second button loads its invoice into the window the first one opened, if it is still open.

### Dynamic Window Configuration

```typescript
openCentered() {
  const width = 1200;
  const height = 800;
  const left = Math.round((screen.width - width) / 2);
  const top = Math.round((screen.height - height) / 2);

  this.popout.externalWindowOptions = `width=${width},height=${height},left=${left},top=${top}`;
  this.popout.refresh();
}
```

Set the options before the window exists. They are ignored while the viewer's window is open.

## 🔧 Advanced Configuration

### Multiple PDF Viewers

```html
<!-- One external viewer per document; each opens its own window -->
<ng2-pdfjs-viewer
  #first
  class="pdf-popout"
  pdfSrc="assets/document1.pdf"
  [externalWindow]="true"
  target="viewer-1">
</ng2-pdfjs-viewer>

<ng2-pdfjs-viewer
  #second
  class="pdf-popout"
  pdfSrc="assets/document2.pdf"
  [externalWindow]="true"
  target="viewer-2">
</ng2-pdfjs-viewer>

<button (click)="first.refresh()">Open document 1</button>
<button (click)="second.refresh()">Open document 2</button>
```

Different names keep the two windows apart. So does leaving `target` out on both.

### Conditional External Window

You can switch one viewer between inline and external, but each switch needs a `refresh()`:

```typescript
popOut() {
  this.viewer.externalWindow = true;
  this.viewer.refresh(); // hides the inline frame and opens the window
}

bringBack() {
  this.viewer.externalWindow = false;
  this.viewer.refresh(); // reloads the document inline
}
```

```html
<div style="height: 80vh">
  <ng2-pdfjs-viewer #viewer pdfSrc="assets/document.pdf"></ng2-pdfjs-viewer>
</div>

<button (click)="popOut()">Pop out</button>
<button (click)="bringBack()">Show inline</button>
```

Set the property on the component as shown. A template binding such as `[externalWindow]="flag"` is only applied after your click handler returns, so a `refresh()` in the same handler would still see the old value.

Both directions are full loads, and the window you popped out stays open until the reader closes it. If you want both views at once, use two tags: one inline, one external.

## 🚨 Common Issues

### Pop-up Blockers

When the browser blocks the window, `window.open` returns `null`. The component then logs `ng2-pdfjs-viewer: 'externalWindow = true' requires pop-ups to be enabled.` to the console, loads nothing and leaves `viewerTab` set to `null`. Method calls resolve with `success: false` until a window is open:

```typescript
open() {
  this.popout.refresh();
  this.blocked = this.popout.viewerTab === null; // show "please allow pop-ups for this site"
}
```

The next `refresh()`, from a click once the reader has allowed pop-ups, tries again. In 26.7.0 that second `refresh()` threw a `TypeError`; there, set `this.popout.viewerTab = undefined` before calling it.

### Window Focus

`refresh()` loads the document but does not bring the window to the front. Ask the browser yourself:

```typescript
focusPopout() {
  const tab = this.popout.viewerTab;
  if (tab && !tab.closed) {
    tab.focus();
  }
}
```

### Window State Monitoring

There is no "window closed" output. The component notices a closed window for its own calls (see [When there is no window](#when-there-is-no-window)), but to update your own UI, poll `viewerTab.closed` and stop the timer when your component is destroyed:

```typescript
private watcher = setInterval(() => {
  const tab = this.popout?.viewerTab;
  if (tab && tab.closed) {
    console.log('External window was closed');
  }
}, 1000);

ngOnDestroy() {
  clearInterval(this.watcher);
}
```

## 📱 Mobile Considerations

### Mobile External Window Behavior

The component does nothing device-specific. It calls `window.open` with your `target` and `externalWindowOptions` and leaves the rest to the browser.

- Phone browsers have tabs, not separate windows, so expect a new tab whatever size you ask for.
- The user-gesture rule applies everywhere: call `refresh()` from a tap handler.
- This page's examples were not run on mobile browsers or inside a WebView.

### Responsive Window Sizing

```typescript
openSized() {
  const isMobile = window.innerWidth < 768;
  this.popout.externalWindowOptions = isMobile ? '' : 'width=1200,height=800,left=100,top=100';
  this.popout.refresh();
}
```

An empty options string asks for a normal tab.

## 🔍 Debugging

### Enable Diagnostic Logs

```html
<ng2-pdfjs-viewer
  #popout
  class="pdf-popout"
  pdfSrc="assets/document.pdf"
  [externalWindow]="true"
  [diagnosticLogs]="true">
</ng2-pdfjs-viewer>
```

On every `refresh()` the component writes a `PdfJsViewer: loading viewer` entry to the console at debug level, with the viewer URL, `pdfSrc`, `externalWindow`, `viewerFolder` and `viewerId`. Open that URL by hand to see whether the viewer page and the file load. Since 26.8.0 the setting also reaches the pop-up, so the viewer's own log lines appear in the pop-up's console.

### Check Window State

```typescript
debugPopout() {
  const tab = this.popout.viewerTab;
  console.log('Opened yet:', tab !== undefined);
  console.log('Blocked:', tab === null);
  console.log('Closed:', tab ? tab.closed : 'n/a');
  console.log('URL:', tab && !tab.closed ? tab.location.href : 'n/a');
}
```

## 📋 API Reference

### Inputs

| Input | Type | Default | Description |
|-------|------|---------|-------------|
| `externalWindow` | `boolean` | `false` | Open in a separate window on `refresh()` instead of rendering inline |
| `externalWindowOptions` | `string` | `undefined` | Features string passed to `window.open` |
| `target` | `string` | `'_blank'` | Name of the window passed to `window.open` |

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `viewerTab` | `Window`, `null` or `undefined` | The window this viewer opened. `undefined` before the first open and with `noopener`, `null` after a blocked attempt |

### Methods

| Method | Description |
|--------|-------------|
| `refresh()` | Opens the window if needed and loads the current `pdfSrc` into it |
