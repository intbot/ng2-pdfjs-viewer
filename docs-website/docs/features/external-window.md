# External Window Features

With `[externalWindow]="true"` a viewer opens its PDF in a separate browser tab or window instead of inside your page. The tag shows nothing inline, and nothing opens until you call `refresh()` on it. Read [the limits](#limits) before you design around this mode: the new window is a stock viewer that your inputs, outputs and methods do not reach.

The code on this page was compiled and its behaviour checked with 26.7.0 in an Angular 22.3 app, in headless Chrome on a desktop. Window sizes and positions cannot be observed in a headless browser, so those are described from how `window.open` is specified.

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

## Limits

The component talks to its viewer over `postMessage`, and that channel connects only to the embedded iframe. It does not exist for an external window. In practice:

- **Inputs applied over that channel do not arrive.** In a test run `theme="dark"` and `[showDownload]="false"` had no effect on the external window. The same goes for the other toolbar, sidebar, zoom and page inputs.
- **No output fires.** `onDocumentLoad`, `onPageChange` and the rest stay silent.
- **Methods other than `refresh()` do nothing.** A `setPage()` call on an external viewer was still pending after three seconds. It is queued and never runs, so don't `await` it.
- **What does carry over** is what travels in the viewer URL: the file, `viewerId`, `urlValidation`, and the init-time options (`pdfJsOptions`, `pageColors`, `enableSignatureEditor`, `enableCommentEditor`, `enablePageEditing`). `pageColors` was applied in the same test run.
- **One console warning per external viewer** says the same thing: programmatic actions and event relays are not available in this mode.

`pdfSrc` can be a URL string, a `Blob`, a `Uint8Array` or an `ArrayBuffer`, as in inline mode. A URL and a `Uint8Array` were both run.

If the second view has to be themed, controlled or listened to, keep it inline. [Multiple viewers on one page](../guides/multiple-viewers) shows an inline viewer and a pop-out side by side.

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

Do not add `noopener` or `noreferrer`. With either one `window.open` returns `null`, and the component treats that as a blocked pop-up. In a test run `noopener` also left an empty tab behind.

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

`target` is the name of the browser window. Viewers that share a name share one window: in a test run a second viewer with the same `target` replaced the first viewer's document in that window.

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

When the browser blocks the window, `window.open` returns `null`. The component then logs `ng2-pdfjs-viewer: 'externalWindow = true' requires pop-ups to be enabled.` to the console, loads nothing and leaves `viewerTab` set to `null`:

```typescript
open() {
  if (this.popout.viewerTab === null) {
    this.popout.viewerTab = undefined; // clear a blocked attempt before trying again
  }
  this.popout.refresh();
  this.blocked = this.popout.viewerTab === null; // show "please allow pop-ups for this site"
}
```

The first two lines matter in 26.7.0. After a blocked attempt, calling `refresh()` again without clearing `viewerTab` throws a `TypeError`.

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

There is no "window closed" output. Poll `viewerTab.closed`, and stop the timer when your component is destroyed:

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

On every `refresh()` the component writes a `PdfJsViewer: loading viewer` entry to the console at debug level, with the viewer URL, `pdfSrc`, `externalWindow`, `viewerFolder` and `viewerId`. Open that URL by hand to see whether the viewer page and the file load.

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
| `viewerTab` | `Window`, `null` or `undefined` | The window this viewer opened. `undefined` before the first open, `null` after a blocked attempt |

### Methods

| Method | Description |
|--------|-------------|
| `refresh()` | Opens the window if needed and loads the current `pdfSrc` into it |
