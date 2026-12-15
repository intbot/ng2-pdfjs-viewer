# Component Inputs

Complete reference for all ng2-pdfjs-viewer component input properties.

As of 26.8.0 the component declares 107 `@Input()` properties. Thirteen of them are deprecated aliases, listed under [Deprecated Properties](#deprecated-properties).

## Basic Configuration

### Core Properties

#### `pdfSrc`
- **Type**: `string | Blob | Uint8Array | ArrayBuffer`
- **Default**: `undefined`
- **Description**: The source of the PDF document to display. A relative string URL is resolved against the app's base URL, the way `<img src>` is. A string is requested exactly as written, the way `fetch()` requests it: `+` stays `+` and `%26` stays `%26`. The one exception is a string that is entirely `encodeURIComponent()` output (with an escaped `:`, `/` or `?`), which is decoded once first, so 20.x code that encoded its URL still loads. A URL on another origin is downloaded by the component with `fetch()` and handed to the viewer as a blob: its server must send CORS headers, a strict CSP must allow its origin in `connect-src`, and the whole file downloads before the first page shows (25.0.0 to 26.7.0 refused such URLs). A `data:` URL is decoded in the browser with no network request. Changing a bound `[pdfSrc]` after load reloads the viewer with the new document. There is no `pdfSrcChange` output. See [Loading Documents](../features/loading-documents).

```typescript
// String URL
pdfSrc = "assets/sample.pdf";

// URL on another origin: its server must send Access-Control-Allow-Origin
pdfSrc = "https://my-bucket.s3.amazonaws.com/reports/q3.pdf";

// data: URL, decoded in the browser
pdfSrc = "data:application/pdf;base64,JVBERi0xLjcK...";

// Blob object
pdfSrc = new Blob([pdfData], { type: 'application/pdf' });

// Uint8Array
pdfSrc = new Uint8Array(pdfBuffer);

// ArrayBuffer
pdfSrc = await response.arrayBuffer();
```

The current source can also be read from a component reference. Assigning `pdfSrc` in code only stores the value; call `refresh()` to load it.

```typescript
// Get current PDF source
const currentSrc = this.pdfViewer.pdfSrc; // Returns current PDF source

// Set PDF source in code, then load it
this.pdfViewer.pdfSrc = 'assets/new-document.pdf';
this.pdfViewer.refresh();
```

#### `showSpinner`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Whether to show loading spinner while PDF loads. It shows from the moment a `pdfSrc` is set until the document loads or fails. With no `pdfSrc` the viewer area stays empty (26.x before 26.8.0 showed a "Loading PDF..." that never went away).

```html
<ng2-pdfjs-viewer [showSpinner]="true"></ng2-pdfjs-viewer>
```

#### `viewerId`
- **Type**: `string`
- **Default**: `'ng2-pdfjs-viewer-ID{increment}'`
- **Description**: Unique identifier for the viewer instance. It travels URL-encoded in the viewer URL, so any characters are safe (before 26.8.0 a `#` or `&` in it broke the file parameter).

```typescript
viewerId = 'my-custom-viewer-id';
```

#### `viewerFolder`
- **Type**: `string`
- **Default**: `undefined` (the viewer loads from `assets/pdfjs`)
- **Description**: Custom PDF.js folder path for custom builds. The viewer page is loaded from `{viewerFolder}/web/viewer.html`, which must be on your app's own origin. If nothing usable answers there, the load fails with a `ViewerAssetsError` (see [`viewerReadyTimeout`](#viewerreadytimeout)).

```typescript
viewerFolder = 'assets/custom-pdfjs';
```

#### `externalWindow`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Open PDF viewer in external window. Pair with [`target`](#target) and [`externalWindowOptions`](#externalwindowoptions). Since 26.8.0 inputs, outputs, methods and two-way bindings reach the pop-up through `window.opener` (in 26.x before that, nothing did). A method called while no window is open (before it opens, after the reader closes it, after the browser blocks it) resolves at once with `success: false` and a reason. With `noopener` or `noreferrer` in `externalWindowOptions` there is no channel, and only the options that fit in the viewer URL apply. Custom toolbar and sidebar templates, page overlays and the AI panel don't appear in a pop-up. See [External Window](../features/external-window).

```typescript
externalWindow = true;
```

#### `downloadFileName`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Custom filename for PDF downloads. `.pdf` is added when the name doesn't end in it, in any case: `"X.PDF"` stays `"X.PDF"` (before 26.8.0 it became `"X.PDF.pdf"`). Without this input, a document the component downloaded itself (a URL on another origin, or one loaded with `httpHeaders` or `withCredentials`) is named after the last segment of its URL when that ends in `.pdf` or has no extension, and a `data:` URL saves as `document.pdf`.

```typescript
downloadFileName = 'my-document.pdf';
```

#### `locale`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Language/locale setting for the viewer. PDF.js reads it only at startup, so changing it after load reloads the viewer.

```typescript
locale = 'en-US'; // or 'es-ES', 'fr-FR', etc.
```

#### `useOnlyCssZoom`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Use CSS-only zoom instead of canvas scaling

```typescript
useOnlyCssZoom = true;
```

#### `diagnosticLogs`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Enable diagnostic logging for debugging. Since 26.8.0 the viewer's own logging stays on after a reload, and the setting reaches an external window too.

```typescript
diagnosticLogs = true; // Enable in development
```

#### `viewerReadyTimeout`
- **Type**: `number`
- **Default**: `10000`
- **Description**: How long, in milliseconds, the viewer page may take to report ready before the load fails with an `onDocumentError` named `ViewerAssetsError`. `0` turns the check off. Added in 26.8.0; before that, missing or broken assets left a spinner that never stopped. The clock starts at the frame's load event, not when the page was requested, and the PDF download doesn't count (the viewer reports ready before it opens the document), so a slow network doesn't trip it. A page that plainly isn't the viewer (an HTTP error, your app's own `index.html` from a single-page-app fallback) fails at once without waiting. If the viewer reports ready after the timeout, the error is withdrawn. The error's `reason` says what was found; see [`onDocumentError`](./component-outputs#ondocumenterror).

```html
<!-- Give a slow kiosk device more time -->
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [viewerReadyTimeout]="30000"></ng2-pdfjs-viewer>
```

## Individual Control Properties

### Button Visibility Controls

#### `showOpenFile`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the open file button

```typescript
showOpenFile = false; // Hide open file button
```

#### `showDownload`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the download button. [`contentProtection`](#contentprotection) with `blockDownload: true` also hides it; whichever of the two hides the button wins.

```typescript
showDownload = true;
```

#### `showPrint`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the print button. [`contentProtection`](#contentprotection) with `blockPrint: true` also hides it; whichever of the two hides the button wins.

```typescript
showPrint = true;
```

#### `showFullScreen`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the fullscreen button

```typescript
showFullScreen = false; // Hide fullscreen button
```

#### `showFind`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the find/search button

```typescript
showFind = true;
```

#### `showViewBookmark`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the bookmark view button

```typescript
showViewBookmark = false; // Hide bookmark button
```

#### `showAnnotations`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the annotation editor buttons (highlight, text, draw and stamp, plus the opt-in signature and comment editors)

```typescript
showAnnotations = false; // Hide the editing buttons
```

## Auto-Action Properties

Auto actions are executed automatically when the PDF document loads successfully. They provide a way to trigger common actions without user interaction.

### When Auto Actions Execute
- **Trigger**: When `onDocumentLoad` event fires (PDF fully loaded)
- **Order**: Fixed by the component. Download and last-page run when the document has loaded; print waits until all pages have loaded
- **Timing**: After the PDF viewer is fully initialized and ready
- **One-time**: Each auto action executes only once per document load
- **Later changes**: `downloadOnLoad`, `printOnLoad` and `showLastPageOnLoad` are read at document load, so changing them afterwards takes effect at the next load

### Automatic Actions on Load

#### `downloadOnLoad`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Automatically trigger download when PDF loads

```typescript
downloadOnLoad = true; // Auto-download on load
```

#### `printOnLoad`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Automatically trigger print when PDF loads

```typescript
printOnLoad = true; // Auto-print on load
```

#### `rotateCW`
- **Type**: `boolean | string`
- **Default**: `false`
- **Description**: Automatically rotate clockwise on load. A static `rotateCW="true"` or a bare `rotateCW` attribute counts as `true`; reading the property gives a boolean. The 20.x name `rotatecw` is accepted as a deprecated alias.

```typescript
rotateCW = true; // Auto-rotate clockwise
```

#### `rotateCCW`
- **Type**: `boolean | string`
- **Default**: `false`
- **Description**: Automatically rotate counter-clockwise on load. Takes the same values as `rotateCW`. The 20.x name `rotateccw` is accepted as a deprecated alias.

```typescript
rotateCCW = true; // Auto-rotate counter-clockwise
```

#### `showLastPageOnLoad`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Show last page instead of first page on load. Since 26.8.0 it also wins over a page remembered from the last visit ([`rememberLastView`](#rememberlastview)).

```typescript
showLastPageOnLoad = true; // Start at last page
```

## Navigation Properties

### Document Navigation

#### `namedDest`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Navigate to a named destination in the PDF. A name the document doesn't have is ignored with a console warning. The 20.x name `nameddest` is accepted as a deprecated alias.

```typescript
namedDest = 'page.5'; // Go to page 5
namedDest = 'chapter.1'; // Go to chapter 1
```

## Error Handling Properties

### Custom Error Display

A document that fails to load is shown in the viewer area by default, with PDF.js's own message (for example "Missing PDF file."), and reported through [`onDocumentError`](./component-outputs#ondocumenterror). The inputs below change the text or turn the display off. They apply the same way to PDF.js load failures, a `FetchError` and a `ViewerAssetsError`. A password prompt is not an error.

#### `errorOverride`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: With `errorMessage` set, `true` replaces PDF.js's message with `errorMessage`, whatever `errorAppend` says. Without `errorMessage` it changes nothing. With both set, `onDocumentError.message` for a `FetchError` or `ViewerAssetsError` is your text. Changed in 26.8.0: in 26.x before that, this input was what switched the error overlay on, and `errorMessage` was appended even with it.

```typescript
errorOverride = true;
errorMessage = 'This document could not be opened.'; // replaces PDF.js's text
```

#### `errorAppend`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Only used when `errorMessage` is set and `errorOverride` is `false`. `true` appends `errorMessage` to PDF.js's message; `false` replaces the message with it.

```typescript
errorAppend = false; // Replace default error message
```

#### `errorMessage`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Your own error text. On its own it is appended to PDF.js's message ("Missing PDF file. Failed to load document. Please try again."). With `[errorOverride]="true"` or `[errorAppend]="false"` it replaces the message.

```typescript
errorMessage = 'Failed to load document. Please try again.';
```

#### `showErrorOverlay`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Whether a failed load is drawn in the viewer area. The overlay shows the error text (or your [`customErrorTpl`](#customerrortpl)), has `role="alert"`, follows the dark theme, and has a close button that calls [`dismissError()`](./component-methods#dismisserror). Set it to `false` when your app shows its own message from `onDocumentError`; nothing is drawn then, `customErrorTpl` included. In external-window mode it controls the error bar in the pop-up. Added in 26.8.0; in 26.x before that, nothing showed unless `errorOverride` was `true`.

```html
<ng2-pdfjs-viewer
  [pdfSrc]="src"
  [showErrorOverlay]="false"
  (onDocumentError)="showMyBanner($event)">
</ng2-pdfjs-viewer>
```

## Display Configuration

#### `chromeless`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Hide the toolbar and sidebar together so the iframe shows only
  the scrolling pages — an embedded/inline preview mode. Shorthand for
  `showToolbar=false` + `showSidebar=false`; it overrides both without mutating
  those bindings, so setting it back to `false` restores whatever they were. The
  pages still render inside an iframe with its own scroll container; use
  [`pageOverlayTpl`](#pageoverlaytpl) when you need per-page DOM in the host app.
  Since 26.8.0 a runtime change to `[showToolbar]` or `[showSidebar]` no longer
  brings the toolbar or sidebar back while `chromeless` is on.

```html
<ng2-pdfjs-viewer pdfSrc="assets/doc.pdf" [chromeless]="true"></ng2-pdfjs-viewer>
```

#### `showToolbar`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the entire viewer toolbar. Pair with
  `customToolbarTpl` to render your own toolbar above the iframe.

### Toolbar Controls


#### `showToolbarLeft`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide left toolbar section

#### `showToolbarMiddle`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide middle toolbar section

#### `showToolbarRight`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide right toolbar section

#### `showSecondaryToolbarToggle`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the button that opens the secondary toolbar (the tools menu)

### Sidebar Controls

#### `showSidebar`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the sidebar and its toggle button

#### `showSidebarLeft`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the view selector in the sidebar header

#### `showSidebarRight`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the current-outline-item button in the sidebar header

## Theming & Appearance

### Theme Configuration

#### `theme`
- **Type**: `'light' | 'dark' | 'auto'`
- **Default**: `'auto'`
- **Description**: Overall theme of the viewer

```typescript
theme = 'dark'; // Dark theme
theme = 'auto'; // Auto-detect based on system preference
```

#### `primaryColor`
- **Type**: `string`
- **Default**: `undefined` (the theme's own color)
- **Description**: Primary color for UI elements

```typescript
primaryColor = '#ff6b6b'; // Custom primary color
```

#### `backgroundColor`
- **Type**: `string`
- **Default**: `undefined` (the theme's own color)
- **Description**: Background color of the viewer

#### `textColor`
- **Type**: `string`
- **Default**: `undefined` (the theme's own color)
- **Description**: Text color for UI elements

#### `pageBorderColor`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Color of page borders

```typescript
pageBorderColor = '#cccccc'; // Light gray borders
```

#### `pageSpacing`
- **Type**: `{ margin?: string; spreadMargin?: string; border?: string }`
- **Default**: `undefined`
- **Description**: Control page spacing and margins (overrides PDF.js defaults)

```typescript
pageSpacing = {
  margin: '5px auto 10px',           // Page margins (top, horizontal, bottom)
  spreadMargin: '10px',              // Horizontal margin in spread mode
  border: '2px solid #cccccc'        // Page border
};

// Use clean appearance (recommended)
pageSpacing = {
  margin: '1px auto -8px',           // PDF.js default
  spreadMargin: '-3.5px',            // PDF.js default
  border: '9px solid transparent'    // Invisible borders for spacing
};

// Use PDF.js original with borders
pageSpacing = {
  margin: '1px auto -8px',           // PDF.js default
  spreadMargin: '-3.5px',            // PDF.js default
  border: '9px solid transparent'    // PDF.js original borders
};
```

#### `toolbarColor`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Background color of the toolbar

```typescript
toolbarColor = '#f5f5f5'; // Light gray toolbar
```

#### `borderRadius`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Border radius for UI elements

```typescript
borderRadius = '8px'; // Rounded corners
```

#### `customCSS`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Custom CSS styles to apply to the viewer

```typescript
customCSS = '.page { box-shadow: 0 4px 8px rgba(0,0,0,0.2); }';
```

#### `cspNonce`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: No longer needed, and ignored, since 26.5.0. Up to 26.4.x, `customCSS` went into an inline `<style>` element, and a strict CSP needed this nonce to allow it. From 26.5.0 `customCSS` is applied as a constructable stylesheet, which CSP doesn't restrict. The input stays so existing templates keep compiling.

:::info CSP Compliance
The viewer is CSP-compliant by default, including `customCSS`, with no nonce.
:::

#### `iframeTitle`

- **Type**: `string`
- **Default**: `undefined` (the iframe's title is then `'PDF document viewer'`)
- **Description**: Accessible title for the iframe element. Improves accessibility for screen readers.

```typescript
// Default accessible title
iframeTitle = undefined; // Uses 'PDF document viewer'

// Custom accessible title
iframeTitle = 'User Manual - Chapter 3';
```

### Advanced Theming

#### `themeConfig`
- **Type**: `ThemeConfig`
- **Default**: `undefined`
- **Description**: Advanced theme configuration object. Sets the individual theme inputs in one binding; keys you leave out are not changed. Since 26.8.0 the setter copies `iframeTitle` too (earlier releases skipped it).

```typescript
interface ThemeConfig {
  theme?: 'light' | 'dark' | 'auto';
  primaryColor?: string;
  backgroundColor?: string;
  pageBorderColor?: string;
  pageSpacing?: {
    margin?: string;
    spreadMargin?: string;
    border?: string;
  };
  toolbarColor?: string;
  textColor?: string;
  borderRadius?: string;
  customCSS?: string;
  cspNonce?: string;  // Ignored since 26.5.0
  iframeTitle?: string;  // Applied since 26.8.0
}

themeConfig: ThemeConfig = {
  theme: 'dark',
  primaryColor: '#3f51b5',
  backgroundColor: '#1e1e1e',
  textColor: '#ffffff',
  borderRadius: '8px'
};
```

## Convenience Configuration Objects

Each object input copies the keys you set onto the matching individual inputs. Keys you leave out keep their current value. These inputs are write-only: they have a setter and no getter. A `null` or `undefined` value, such as an `async` pipe before its first emission, is ignored and the individual inputs keep their values (before 26.8.0 it threw). The same holds for `themeConfig`, `errorHandling`, `viewerConfig` and `layoutConfig`.

### Group Visibility

#### `groupVisibility`
- **Type**: `GroupVisibilityConfig`
- **Default**: `undefined`
- **Description**: Control visibility of the toolbar and sidebar groups. Each key maps to the input of the same name with a `show` prefix (`toolbarLeft` sets `showToolbarLeft`).

```typescript
interface GroupVisibilityConfig {
  toolbarLeft?: boolean;
  toolbarMiddle?: boolean;
  toolbarRight?: boolean;
  secondaryToolbarToggle?: boolean;
  sidebar?: boolean;
  sidebarLeft?: boolean;
  sidebarRight?: boolean;
}

groupVisibility: GroupVisibilityConfig = {
  "toolbarLeft": true,
  "toolbarMiddle": true,
  "toolbarRight": true,
  "secondaryToolbarToggle": true,
  "sidebar": true,
  "sidebarLeft": true,
  "sidebarRight": true
};
```

### Control Visibility

#### `controlVisibility`
- **Type**: `ControlVisibilityConfig`
- **Default**: `undefined`
- **Description**: Fine-grained control over individual toolbar buttons. Each key maps to the input of the same name with a `show` prefix (`download` sets `showDownload`).

```typescript
interface ControlVisibilityConfig {
  openFile?: boolean;
  download?: boolean;
  print?: boolean;
  fullScreen?: boolean;
  find?: boolean;
  viewBookmark?: boolean;
  annotations?: boolean;
}

controlVisibility: ControlVisibilityConfig = {
  "download": true,
  "print": true,
  "find": true,
  "fullScreen": true,
  "openFile": true,
  "viewBookmark": true,
  "annotations": false
};
```

### Auto Actions

#### `autoActions`
- **Type**: `AutoActionConfig`
- **Default**: `undefined`
- **Description**: Configure automatic actions on document load

```typescript
interface AutoActionConfig {
  downloadOnLoad?: boolean;
  printOnLoad?: boolean;
  rotateCW?: boolean;
  rotateCCW?: boolean;
  showLastPageOnLoad?: boolean;
}

autoActions: AutoActionConfig = {
  "downloadOnLoad": false,
  "printOnLoad": false
};
```

## Template Configuration

### Custom Templates

#### `customSpinnerTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Custom Angular template for loading spinner

```html
<ng-template #loadingTemplate>
  <div class="custom-loader">
    <mat-spinner></mat-spinner>
    <p>Loading your document...</p>
  </div>
</ng-template>

<ng2-pdfjs-viewer [customSpinnerTpl]="loadingTemplate">
</ng2-pdfjs-viewer>
```

#### `customErrorTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Custom Angular template for error display, drawn in place of the built-in error overlay whenever a load fails. Since 26.8.0 it shows without `errorOverride` (26.7.0 and earlier needed `[errorOverride]="true"`); [`showErrorOverlay`](#showerroroverlay) set to `false` hides it. The template receives `errorMessage` (after `errorMessage`/`errorOverride`/`errorAppend` are applied), `errorName` (`UnsupportedBrowser`, `ViewerLoadError`, `ViewerAssetsError`, `FetchError`, or PDF.js's error name) and `errorClass`. The overlay's close button is part of the built-in display; a custom template that wants one calls [`dismissError()`](./component-methods#dismisserror).

```html
<ng-template #errorTemplate let-errorName="errorName" let-errorMessage="errorMessage">
  <div class="error-display">
    <mat-icon>error_outline</mat-icon>
    <h3 *ngIf="errorName === 'UnsupportedBrowser'; else failed">Please update your browser to view this PDF</h3>
    <ng-template #failed><h3>Failed to load PDF</h3></ng-template>
    <p>{{ errorMessage }}</p>
    <button mat-button (click)="retry()">Retry</button>
  </div>
</ng-template>

<ng2-pdfjs-viewer [customErrorTpl]="errorTemplate">
</ng2-pdfjs-viewer>
```

### Template Classes

#### `spinnerClass`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: CSS class for spinner container

#### `errorClass`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: CSS class for error container

## Advanced Configuration

### Error Handling

#### `errorHandling`
- **Type**: `ErrorConfig`
- **Default**: `undefined`
- **Description**: Sets [`errorMessage`](#errormessage), [`errorOverride`](#erroroverride) and [`errorAppend`](#errorappend) in one binding

```typescript
interface ErrorConfig {
  message?: string;    // sets errorMessage
  override?: boolean;  // sets errorOverride
  append?: boolean;    // sets errorAppend
}

errorHandling: ErrorConfig = {
  override: true,
  append: false,
  message: 'Failed to load document. Please try again.'
};
```

### Viewer Configuration

#### `viewerConfig`
- **Type**: `ViewerConfig`
- **Default**: `undefined`
- **Description**: Sets `showSpinner`, `useOnlyCssZoom`, `diagnosticLogs`, `locale`, `externalLinkTarget` and `rememberLastView` in one binding. For raw PDF.js options such as `maxCanvasPixels` or `textLayerMode`, use [`pdfJsOptions`](#pdfjsoptions).

```typescript
interface ViewerConfig {
  showSpinner?: boolean;
  useOnlyCssZoom?: boolean;
  diagnosticLogs?: boolean;
  locale?: string;
  externalLinkTarget?: ExternalLinkTarget;
  rememberLastView?: boolean;
}
```

### Layout Configuration

#### `toolbarDensity`
- **Type**: `ToolbarDensity` (`'default' | 'compact' | 'comfortable'`)
- **Default**: `'default'`
- **Description**: Density of toolbar buttons

```typescript
toolbarDensity = 'compact'; // Smaller buttons, more space
toolbarDensity = 'comfortable'; // Larger buttons, more padding
```

#### `sidebarWidth`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Width of the sidebar

```typescript
sidebarWidth = '280px'; // Fixed width
sidebarWidth = '25%'; // Percentage width
```

#### `toolbarPosition`
- **Type**: `ToolbarPosition` (`'top' | 'bottom'`)
- **Default**: `'top'`
- **Description**: Position of the toolbar

```typescript
toolbarPosition = 'bottom'; // Move toolbar to bottom
```

#### `sidebarPosition`
- **Type**: `SidebarPosition` (`'left' | 'right'`)
- **Default**: `'left'`
- **Description**: Position of the sidebar

```typescript
sidebarPosition = 'right'; // Move sidebar to right
```

#### `responsiveBreakpoint`
- **Type**: `string | number`
- **Default**: `undefined`
- **Description**: Breakpoint for responsive behavior

```typescript
responsiveBreakpoint = 768; // Mobile breakpoint
responsiveBreakpoint = '768px'; // CSS breakpoint
```

#### `layoutConfig`
- **Type**: `LayoutConfig`
- **Default**: `undefined`
- **Description**: Layout and responsive configuration object

```typescript
interface LayoutConfig {
  toolbarDensity?: 'default' | 'compact' | 'comfortable';
  sidebarWidth?: string;
  toolbarPosition?: 'top' | 'bottom';
  sidebarPosition?: 'left' | 'right';
  responsiveBreakpoint?: string | number;
}

layoutConfig: LayoutConfig = {
  toolbarDensity: 'compact',
  sidebarWidth: '280px',
  toolbarPosition: 'top',
  sidebarPosition: 'left',
  responsiveBreakpoint: 768
};
```

## Two-Way Bound Properties

These properties support two-way data binding with Angular's `[(property)]` syntax. Each one has a matching `...Change` output that emits when the user changes the value in the viewer. The five view-state inputs (`zoom`, `cursor`, `scroll`, `spread`, `pageMode`) also emit when you set a new value in code.

### Two-Way Binding Properties
- `page` - Current page with `pageChange` event (since 26.8.0; earlier releases had no `pageChange`, so `[(page)]` didn't compile)
- `zoom` - Zoom level with `zoomChange` event
- `cursor` - Cursor mode with `cursorChange` event  
- `scroll` - Scroll mode with `scrollChange` event
- `spread` - Spread mode with `spreadChange` event
- `pageMode` - Page mode with `pageModeChange` event
- `annotationEditor` - Active annotation editor with `annotationEditorChange` event
- `formData` - Form field values with `formDataChange` event

### One-Way Binding Properties
- `rotation` - Document rotation (one-way only, no change event; listen to `onRotationChange`)
- `pdfSrc` - PDF source (no change event)

## Getter/Setter Properties

### Current State Properties

#### `zoom` (getter/setter)
- **Type**: `string | number`
- **Default**: `'auto'`
- **Description**: Current zoom level of the PDF. Accepts `auto`, `page-fit`, `page-width`, `page-actual`, `page-height`, a scale factor such as `'1.5'` or `1.5`, a percentage such as `'150%'`, or a bare number above 25, which is read as a percentage: `zoom="150"` and `[zoom]="150"` are 150%. 25 is as far as PDF.js's own zoom controls go, so numbers up to 25 stay scale factors (`'2'` is 200%). A bare number is converted at once: after `zoom="150"` the getter gives `'1.5'`, and `zoomChange` emits `'1.5'` a microtask after the input is set, so `[(zoom)]` bound to `150` doesn't loop. A `'150%'` string is reported as given until the viewer applies it, then as `'1.5'`. Changed in 26.8.0: in 26.x before that, `"150"` meant 150x and showed a blank page, and a number threw.

```typescript
// Get current zoom
const currentZoom = this.pdfViewer.zoom; // Returns 'auto', 'page-width', '1.5', etc.

// Set zoom level
this.pdfViewer.zoom = '150%'; // Set to 150%
this.pdfViewer.zoom = 150; // Also 150% (a number above 25 is a percentage)
this.pdfViewer.zoom = 'page-width'; // Fit to page width
```

#### `rotation` (getter/setter)
- **Type**: `number`
- **Default**: `0`
- **Description**: Current rotation angle in degrees. Supports `0`, `90`, `180` and `270`; other multiples of 90 are normalized into that range (`-90` becomes `270`). An angle that isn't a multiple of 90 is not applied.

```typescript
// Get current rotation
const currentRotation = this.pdfViewer.rotation; // Returns 0, 90, 180, 270

// Set rotation
this.pdfViewer.rotation = 90; // Rotate 90 degrees clockwise
```

#### `cursor` (getter/setter)
- **Type**: `string`
- **Default**: `'select'`
- **Description**: Current cursor mode: `select` or `hand`, or the 20.x short forms `S` and `H` in either case (accepted again since 26.8.0; `cursorChange` carries the full name). `zoom` and `Z` are accepted, but PDF.js has no zoom tool, so the viewer stays on select, as it did in 20.0.1. Any other value falls back to `select`.

```typescript
// Get current cursor
const currentCursor = this.pdfViewer.cursor; // Returns 'select', 'hand' or 'zoom'

// Set cursor mode
this.pdfViewer.cursor = 'hand'; // Hand tool for panning
```

#### `scroll` (getter/setter)
- **Type**: `string`
- **Default**: `'vertical'`
- **Description**: Current scroll mode: `vertical`, `horizontal`, `wrapped` or `page`, or the short forms `V`, `H`, `W` and `P` in either case (since 26.8.0; `scrollChange` carries the full name). Any other value falls back to `vertical`.

```typescript
// Get current scroll
const currentScroll = this.pdfViewer.scroll; // Returns 'vertical', 'horizontal', etc.

// Set scroll mode
this.pdfViewer.scroll = 'vertical'; // Vertical scrolling only
```

#### `spread` (getter/setter)
- **Type**: `string`
- **Default**: `'none'`
- **Description**: Current spread mode: `none`, `odd` or `even`, or the short forms `N`, `O` and `E` in either case (since 26.8.0; `spreadChange` carries the full name). Any other value falls back to `none`.

```typescript
// Get current spread
const currentSpread = this.pdfViewer.spread; // Returns 'none', 'odd' or 'even'

// Set spread mode
this.pdfViewer.spread = 'odd'; // Two-page spreads that start on odd pages
```

#### `pageMode` (getter/setter)
- **Type**: `string`
- **Default**: `'none'`
- **Description**: Current page mode, which is the sidebar state: `none`, `thumbs`, `bookmarks` or `attachments`. Any other value falls back to `none`. The 20.x name `pagemode` is accepted as a deprecated alias.

```typescript
// Get current page mode
const currentPageMode = this.pdfViewer.pageMode; // Returns 'none', 'thumbs', 'bookmarks' or 'attachments'

// Set page mode
this.pdfViewer.pageMode = 'thumbs'; // Open the thumbnail sidebar
```

#### `page` (getter/setter)
- **Type**: `number`
- **Default**: `undefined` (the getter returns `1` until a page is known)
- **Description**: Current page number (1-based). Two-way bindable since 26.8.0: `[(page)]` follows the page the reader scrolls to through the [`pageChange`](./component-outputs#pagechange) output, and a new value navigates. Writing the page the viewer is already on does nothing, so the write-back of a two-way binding leaves the scroll position alone (before 26.8.0 it scrolled to the top of that page); call [`setPage()`](./component-methods#setpagepage-number) to jump to the top of a page. A value outside the document, or one that isn't a page number, is ignored with a console warning, and `null` is ignored.

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [(page)]="currentPage"></ng2-pdfjs-viewer>
```

```typescript
// Get current page
const currentPage = this.pdfViewer.page; // Returns 1, 2, 3, etc.

// Set current page
this.pdfViewer.page = 5; // Go to page 5
```

### External Window Properties

#### `externalWindowOptions`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Window features for external window (size, position, scrollbars, etc.)

```typescript
externalWindowOptions = 'width=1200,height=800,scrollbars=yes,resizable=yes';
```

#### `target`
- **Type**: `string`
- **Default**: `'_blank'`
- **Description**: Target name for external window (controls tab reuse behavior). Only used when `externalWindow` is `true`; the value is passed to `window.open` as the window name.

```typescript
// New tab (default)
target = '_blank';

// Always open new tab
target = 'pdf-viewer-' + Date.now();

// Named target (reuses if same name)
target = 'my-pdf-viewer';
```

**Tab Reuse Behavior:**
- **Same target name** → Reuses existing tab
- **Unique target name** → Always opens new tab
- **`_blank`** → Opens a new tab

Whatever the target, the component keeps a reference to the window it opened and reuses it on later `refresh()` calls until that window is closed. When two viewers share a named target, the one that loads last takes the window over, and the other viewer's method calls resolve with `success: false`. The loading spinner is only written into a new, blank window, never into one that already holds a page.

## Deprecated Properties

:::warning Deprecated
These properties are deprecated and will be removed in future versions. Use the recommended alternatives.
:::

Each deprecated input is an alias. Writing it sets the replacement input and logs one console warning per property name; reading it returns the replacement's current value (before 26.8.0 the aliases were write-only). The six button aliases follow runtime changes like the inputs they forward to.

### Deprecated Inputs

#### `startDownload` ⚠️
- **Deprecated**: Use `downloadOnLoad` instead
- **Type**: `boolean`
- **Migration**: 
  ```typescript
  // Old
  [startDownload]="true"
  
  // New
  [downloadOnLoad]="true"
  ```

#### `startPrint` ⚠️
- **Deprecated**: Use `printOnLoad` instead
- **Type**: `boolean`
- **Migration**: 
  ```typescript
  // Old
  [startPrint]="true"
  
  // New
  [printOnLoad]="true"
  ```

#### `lastPage` ⚠️
- **Deprecated**: Use `showLastPageOnLoad` instead
- **Type**: `boolean`
- **Migration**: 
  ```typescript
  // Old
  [lastPage]="true"
  
  // New
  [showLastPageOnLoad]="true"
  ```

#### `openFile` ⚠️
- **Deprecated**: Use `showOpenFile` instead
- **Type**: `boolean`

#### `download` ⚠️
- **Deprecated**: Use `showDownload` instead
- **Type**: `boolean`

#### `print` ⚠️
- **Deprecated**: Use `showPrint` instead
- **Type**: `boolean`

#### `fullScreen` ⚠️
- **Deprecated**: Use `showFullScreen` instead
- **Type**: `boolean`

#### `find` ⚠️
- **Deprecated**: Use `showFind` instead
- **Type**: `boolean`

#### `viewBookmark` ⚠️
- **Deprecated**: Use `showViewBookmark` instead
- **Type**: `boolean`

The six button aliases above migrate the same way:

```typescript
// Old
[openFile]="false" [download]="true" [print]="true" [fullScreen]="false" [find]="true" [viewBookmark]="false"

// New
[showOpenFile]="false" [showDownload]="true" [showPrint]="true" [showFullScreen]="false" [showFind]="true" [showViewBookmark]="false"
```

The next four are the 20.x spellings of inputs that 25.0.0 renamed. 25.0.0 to 26.7.0 didn't accept them; since 26.8.0 they work again as aliases.

#### `nameddest` ⚠️
- **Deprecated**: Use `namedDest` instead
- **Type**: `string`

#### `pagemode` ⚠️
- **Deprecated**: Use `pageMode` instead
- **Type**: `string`

#### `rotatecw` ⚠️
- **Deprecated**: Use `rotateCW` instead
- **Type**: `boolean | string` (`rotatecw="true"` and a bare `rotatecw` attribute count as `true`)

#### `rotateccw` ⚠️
- **Deprecated**: Use `rotateCCW` instead
- **Type**: `boolean | string`

```typescript
// Old
nameddest="chapter.1" pagemode="thumbs" rotatecw="true"

// New
namedDest="chapter.1" pageMode="thumbs" [rotateCW]="true"
```

## Type Definitions

### Common Types

These types are exported from `ng2-pdfjs-viewer`.

```typescript
// Layout types
type ToolbarDensity = 'default' | 'compact' | 'comfortable';
type ToolbarPosition = 'top' | 'bottom';
type SidebarPosition = 'left' | 'right';

// Where external links inside the PDF open
type ExternalLinkTarget = 'none' | 'self' | 'blank' | 'parent' | 'top';

// Annotation editor modes
type AnnotationEditorMode =
  | 'disable' | 'none' | 'freetext' | 'highlight'
  | 'stamp' | 'ink' | 'signature' | 'comment';

// Form field values keyed by field name
type FormDataMap = Record<string, string | boolean | null>;
```

### Configuration Interfaces

```typescript
interface GroupVisibilityConfig {
  toolbarLeft?: boolean;
  toolbarMiddle?: boolean;
  toolbarRight?: boolean;
  secondaryToolbarToggle?: boolean;
  sidebar?: boolean;
  sidebarLeft?: boolean;
  sidebarRight?: boolean;
}

interface ControlVisibilityConfig {
  openFile?: boolean;
  download?: boolean;
  print?: boolean;
  fullScreen?: boolean;
  find?: boolean;
  viewBookmark?: boolean;
  annotations?: boolean;
}

interface AutoActionConfig {
  downloadOnLoad?: boolean;
  printOnLoad?: boolean;
  rotateCW?: boolean;
  rotateCCW?: boolean;
  showLastPageOnLoad?: boolean;
}

interface ErrorConfig {
  message?: string;
  override?: boolean;
  append?: boolean;
}

interface ViewerConfig {
  showSpinner?: boolean;
  useOnlyCssZoom?: boolean;
  diagnosticLogs?: boolean;
  locale?: string;
  externalLinkTarget?: ExternalLinkTarget;
  rememberLastView?: boolean;
}

interface LayoutConfig {
  toolbarDensity?: ToolbarDensity;
  sidebarWidth?: string;
  toolbarPosition?: ToolbarPosition;
  sidebarPosition?: SidebarPosition;
  responsiveBreakpoint?: string | number;
}

interface ThemeConfig {
  theme?: 'light' | 'dark' | 'auto';
  primaryColor?: string;
  backgroundColor?: string;
  pageBorderColor?: string;
  pageSpacing?: { margin?: string; spreadMargin?: string; border?: string };
  toolbarColor?: string;
  textColor?: string;
  borderRadius?: string;
  customCSS?: string;
  cspNonce?: string;
  iframeTitle?: string;
}
```

## Examples

### Complete Configuration Example

```typescript
import {
  AutoActionConfig,
  ControlVisibilityConfig,
  GroupVisibilityConfig,
  ThemeConfig
} from 'ng2-pdfjs-viewer';

export class PdfViewerComponent {
  // Basic configuration
  pdfSrc = 'assets/sample.pdf';
  showSpinner = true;
  theme: 'light' | 'dark' | 'auto' = 'dark';

  // Convenience configuration
  controlVisibility: ControlVisibilityConfig = {
    download: true,
    print: true,
    find: true,
    fullScreen: true,
    openFile: false,
    viewBookmark: true,
    annotations: false
  };

  groupVisibility: GroupVisibilityConfig = {
    toolbarLeft: true,
    toolbarMiddle: true,
    toolbarRight: true,
    sidebar: true
  };

  autoActions: AutoActionConfig = {
    downloadOnLoad: false,
    printOnLoad: false
  };

  // Advanced theming
  themeConfig: ThemeConfig = {
    theme: 'dark',
    primaryColor: '#3f51b5',
    backgroundColor: '#1e1e1e',
    pageBorderColor: '#555555',
    pageSpacing: {
      margin: '1px auto -8px',           // PDF.js default
      spreadMargin: '-3.5px',            // PDF.js default
      border: '9px solid transparent'    // Invisible borders for spacing
    },
    textColor: '#ffffff'
  };
}
```

```html
<ng2-pdfjs-viewer
  [pdfSrc]="pdfSrc"
  [showSpinner]="showSpinner"
  [theme]="theme"
  [groupVisibility]="groupVisibility"
  [controlVisibility]="controlVisibility"
  [autoActions]="autoActions"
  [themeConfig]="themeConfig"
  [customSpinnerTpl]="loadingTemplate"
  [customErrorTpl]="errorTemplate">
</ng2-pdfjs-viewer>
```

## Security Properties

### `urlValidation`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Enable URL validation security feature to prevent file parameter manipulation

```typescript
// Enable URL validation (default)
urlValidation = true;

// Disable URL validation
urlValidation = false;
```

```html
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  [urlValidation]="true">
</ng2-pdfjs-viewer>
```

### `customSecurityTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Custom template for security warnings

```html
<ng2-pdfjs-viewer 
  #pdfViewer
  pdfSrc="document.pdf"
  [customSecurityTpl]="securityTemplate">
</ng2-pdfjs-viewer>

<ng-template #securityTemplate let-warning="securityWarning">
  <div class="security-warning" *ngIf="warning">
    <h4>⚠️ Security Warning</h4>
    <p>{{ warning.message }}</p>
    <button (click)="pdfViewer.dismissSecurityWarning()">Dismiss</button>
  </div>
</ng-template>
```

### `securityWarning` (Read-only)
- **Type**: `{ message: string; originalUrl: string; currentUrl: string } | null`
- **Description**: Current security warning data (read-only property). This is a public property of the component, not an `@Input()`. It is `null` until the viewer reports a URL-validation warning and again after `dismissSecurityWarning()`.

```typescript
// Shape of the value (declared inline on the component, not exported as a named type)
interface SecurityWarning {
  message: string;        // Warning message
  originalUrl: string;    // Original file URL
  currentUrl: string;     // Current (modified) file URL
}
```

### iframe Security (Built-in)

The iframe always carries a static set of sandbox attributes:

```html
<!-- Built-in sandbox (always enabled) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>
```

**Static Sandbox Attributes:**
- `allow-forms` - Required for PDF form functionality
- `allow-scripts` - Required for PDF.js JavaScript execution
- `allow-same-origin` - Required for loading PDF files and assets
- `allow-modals` - Required for PDF.js dialogs (print, download)
- `allow-downloads` - Allows downloads started from the viewer
- `allow-popups` and `allow-popups-to-escape-sandbox` - Let external PDF links open in a new, unsandboxed tab

**What the sandbox does and does not do:**
- It limits how links and navigation inside the viewer can affect the host page.
- It is not a containment boundary. The viewer is same-origin and needs `allow-scripts` plus `allow-same-origin`, so same-origin content can still reach the parent document. Protection against hostile documents comes from PDF.js's own parsing and rendering isolation.

> **Note**: The base attributes are fixed. To add `allow-top-navigation`, `allow-top-navigation-by-user-activation` or `allow-presentation`, use [`iframeSandbox`](#iframesandbox).

### `iframeBorder`
- **Type**: `string | number | boolean | null | undefined`
- **Default**: `"0"`
- **Description**: Border of the viewer iframe. The value is applied through a style binding, so it works under a Content-Security-Policy that forbids inline styles. Changed in 26.8.0: before that, every non-zero value (`"none"` included) gave a fixed `1px solid #ccc` border and the value itself was never applied as CSS.

```typescript
// Default (no border)
iframeBorder = "0";

// Border on (1px solid #ccc)
iframeBorder = 1;

// Your own border
iframeBorder = "2px solid #1976d2";
```

```html
<!-- Default (no border) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>

<!-- Your own border -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  iframeBorder="2px solid #1976d2">
</ng2-pdfjs-viewer>
```

**Border Values:**
- `0`, `"0"`, `false`, `"false"`, `"none"`, `""`, `null`, `undefined` - No border (default)
- `true`, `1`, `"1"`, `"true"` - `1px solid #ccc` border
- Any other string - used as the CSS `border` value, such as `"2px solid #1976d2"`
- Other numbers, and a string the browser doesn't accept as a border - `1px solid #ccc` border

## Annotation Editing & eSign

#### `annotationEditor`
- **Type**: `AnnotationEditorMode` (`'disable' | 'none' | 'freetext' | 'highlight' | 'stamp' | 'ink' | 'signature' | 'comment'`)
- **Default**: `'none'`
- **Description**: Active annotation editor mode. Supports two-way binding: user toolbar clicks update it back. `'none'` shows the editor buttons with no active tool; `'disable'` tears the editing UI down entirely

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [(annotationEditor)]="mode">
</ng2-pdfjs-viewer>
```

#### `highlightEditorColors`
- **Type**: `string`
- **Default**: `undefined` (PDF.js defaults)
- **Description**: Highlight color presets, e.g. `'yellow=#FFFF98,green=#53FFBC'`. Applied before the document opens

#### `enableSignatureEditor`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Opt-in signature editor (draw / type / upload). Saved as stamp-style annotations — an eSign convenience, **not** cryptographic signing. Init-time option: changing it after load reloads the viewer

#### `signatureStorage`
- **Type**: `PdfSignatureStorage` (`{ loadAll(): Promise<Record<string, unknown>>; save(uuid, data): Promise<void>; delete(uuid): Promise<void> }`)
- **Default**: `undefined` (signatures persist in the viewer's localStorage)
- **Description**: Host-side persistence for the signature editor's saved signatures (e.g. server-side, per user). Use with `enableSignatureEditor`

#### `enableCommentEditor`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Opt-in PDF.js comment editor (threaded comment popups on highlights). Init-time option

#### `enablePageEditing`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Opt-in page organization in the viewer's "Manage pages" panel: drag-drop reorder, delete, cut/copy/paste, extract, merge. Init-time option

## Forms

#### `formData`
- **Type**: `FormDataMap` (`Record<string, string | boolean | null>`)
- **Default**: `{}`
- **Description**: AcroForm field values. Supports two-way binding: user edits flow back. Text and dropdown fields are strings (a dropdown reports its export value and accepts its display text too), a checkbox is `true` or `false`, and a radio group is the selected export value or `null`. Values bound before the document loads are written once it has, including fields on later pages. Names the document doesn't have are skipped (with a console warning when [`diagnosticLogs`](#diagnosticlogs) is on). The values stay with their document: after `refresh()` or a new `pdfSrc` they are not written into the new one. Forms didn't work in 26.6.0 and 26.7.0; see [Forms](../features/forms).

```html
<ng2-pdfjs-viewer pdfSrc="assets/form.pdf" [(formData)]="fields">
</ng2-pdfjs-viewer>
```

## AI Assistant

#### `aiAssistantConfig`
- **Type**: `PdfAiPanelConfig | null` (`{ endpoint, apiKey?, model?, headers?, maxContextChars?, temperature?, stream?, title?, placeholder? }`)
- **Default**: `undefined` (no panel, no network activity)
- **Description**: Enables the built-in chat-with-the-document panel against **your** OpenAI-compatible endpoint (OpenAI, Azure, Ollama, vLLM…). Answers cite pages as `[p.3]`; citations click through to the page. The library never calls any AI service on its own

## Custom UI Templates

#### `customToolbarTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Host-side replacement toolbar rendered above the viewer. Template context: `let-viewer` (the component instance, with full API access). Pair with `[showToolbar]="false"` (see [`showToolbar`](#showtoolbar))

#### `customSidebarTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Host-side sidebar rendered beside the viewer (left). Same `let-viewer` context. Pair with `[groupVisibility]="{ sidebar: false }"`

#### `pageOverlayTpl`
- **Type**: `TemplateRef<any> | undefined`
- **Default**: `undefined`
- **Description**: Angular template projected onto every rendered page (watermark badges, stamps, review UI). Context: `let-page` (1-based page number). The overlay wrapper is `pointer-events: none` — re-enable on your own elements for interactive overlays

## Document Loading & Authentication

#### `httpHeaders`
- **Type**: `Record<string, string>`
- **Default**: `undefined`
- **Description**: Headers (e.g. `Authorization`) for loading the document. The component fetches the PDF itself and feeds the viewer a blob, so the whole file downloads before the first page shows and [`onProgress`](./component-outputs#onprogress) reports it. Applies when `pdfSrc` is a string URL. Since 26.8.0 a URL on another origin is fetched the same way with or without headers

#### `withCredentials`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Send cookies/credentials with the document request. Like `httpHeaders`, it makes the component fetch a string `pdfSrc` itself

#### `rememberLastView`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Restore the previous reading position (page/zoom/sidebar) when the same document reloads. Set `false` to always start at page 1

#### `externalLinkTarget`
- **Type**: `ExternalLinkTarget` (`'none' | 'self' | 'blank' | 'parent' | 'top'`)
- **Default**: `'blank'`
- **Description**: Where external links inside the PDF open. `'blank'` is the only target that works without granting the document navigation rights over the host page

#### `iframeSandbox`
- **Type**: `string`
- **Default**: `''`
- **Description**: Extra iframe sandbox tokens from an allowlist (`allow-top-navigation`, `allow-top-navigation-by-user-activation`, `allow-presentation`). Prefer the `-by-user-activation` variant; the stronger token lets a hostile document redirect the host page without a user gesture

## Content Protection & Rendering

#### `contentProtection`
- **Type**: `ContentProtectionConfig` (`{ blockPrint?, blockDownload?, disableTextSelection?, watermark? }`)
- **Default**: `{}`
- **Description**: Client-side content deterrence bundle (**not DRM**: the PDF remains retrievable by a determined user). `blockPrint` and `blockDownload` hide their buttons from the moment the viewer loads, and `blockDownload` stops every PDF.js save route, `triggerDownload()` and `downloadOnLoad` included (`getDocumentAsBlob()` still works). `triggerPrint()` and `triggerDownload()` resolve with `success: false` while blocked. `disableTextSelection` stops page text from being selected and copied. The flags stay in force after `refresh()` and a new `pdfSrc`. Content protection was broken in 26.7.0; see [Content Protection](../features/content-protection)

#### `pageColors`
- **Type**: `{ background: string; foreground: string } | null`
- **Default**: `undefined`
- **Description**: Re-render page **content** with custom colors (true dark mode for pages, not just chrome). Init-time option

#### `pdfJsOptions`
- **Type**: `Record<string, string | number | boolean>`
- **Default**: `undefined`
- **Description**: Raw allowlisted PDF.js `AppOptions` passthrough for init-time options (e.g. `{ printResolution: 300, sidebarViewOnLoad: 1 }`). Keys outside the allowlist are ignored with a console warning

## Next Steps

- 📤 [**Component Outputs**](./component-outputs) - Event handling
- 📚 [**Examples**](../examples/basic-usage) - Practical examples
- 🚀 [**Getting Started**](../getting-started) - Quick setup guide
- 📖 [**Features Overview**](../features/overview) - All features
