# Component Inputs

Complete reference for all ng2-pdfjs-viewer component input properties.

As of 26.7.0 the component declares 101 `@Input()` properties. Nine of them are deprecated aliases, listed under [Deprecated Properties](#deprecated-properties).

## Basic Configuration

### Core Properties

#### `pdfSrc`
- **Type**: `string | Blob | Uint8Array | ArrayBuffer`
- **Default**: `undefined`
- **Description**: The source of the PDF document to display. A relative string URL is resolved against the app's base URL, the way `<img src>` is. Changing a bound `[pdfSrc]` after load reloads the viewer with the new document. There is no `pdfSrcChange` output.

```typescript
// String URL
pdfSrc = "assets/sample.pdf";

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
- **Description**: Whether to show loading spinner while PDF loads

```html
<ng2-pdfjs-viewer [showSpinner]="true"></ng2-pdfjs-viewer>
```

#### `viewerId`
- **Type**: `string`
- **Default**: `'ng2-pdfjs-viewer-ID{increment}'`
- **Description**: Unique identifier for the viewer instance

```typescript
viewerId = 'my-custom-viewer-id';
```

#### `viewerFolder`
- **Type**: `string`
- **Default**: `undefined` (the viewer loads from `assets/pdfjs`)
- **Description**: Custom PDF.js folder path for custom builds. The viewer page is loaded from `{viewerFolder}/web/viewer.html`.

```typescript
viewerFolder = 'assets/custom-pdfjs';
```

#### `externalWindow`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Open PDF viewer in external window. Pair with [`target`](#target) and [`externalWindowOptions`](#externalwindowoptions). Programmatic actions (`setPage()`, `triggerPrint()` and the other queued methods) and relayed events are not available in this mode, because the message channel only connects to the embedded iframe viewer. The component logs one console warning when an action is attempted.

```typescript
externalWindow = true;
```

#### `downloadFileName`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Custom filename for PDF downloads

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
- **Description**: Enable diagnostic logging for debugging

```typescript
diagnosticLogs = true; // Enable in development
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
- **Description**: Show/hide the download button

```typescript
showDownload = true;
```

#### `showPrint`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the print button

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
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Automatically rotate clockwise on load

```typescript
rotateCW = true; // Auto-rotate clockwise
```

#### `rotateCCW`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Automatically rotate counter-clockwise on load

```typescript
rotateCCW = true; // Auto-rotate counter-clockwise
```

#### `showLastPageOnLoad`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Show last page instead of first page on load

```typescript
showLastPageOnLoad = true; // Start at last page
```

## Navigation Properties

### Document Navigation

#### `namedDest`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Navigate to a named destination in the PDF

```typescript
namedDest = 'page.5'; // Go to page 5
namedDest = 'chapter.1'; // Go to chapter 1
```

## Error Handling Properties

### Custom Error Display

#### `errorOverride`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Show the component's own error overlay when a document fails to load. The overlay renders `customErrorTpl` when one is set, otherwise a built-in message.

```typescript
errorOverride = true; // Show the component's error overlay
```

#### `errorAppend`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Only used when `errorMessage` is set. `true` appends `errorMessage` to the viewer's error text; `false` replaces the text with it.

```typescript
errorAppend = false; // Replace default error message
```

#### `errorMessage`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Custom error message to display

```typescript
errorMessage = 'Failed to load document. Please try again.';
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
- **Description**: Advanced theme configuration object. Sets the individual theme inputs in one binding; keys you leave out are not changed. The setter copies every key below except `iframeTitle`, so bind the [`iframeTitle`](#iframetitle) input directly.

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
  iframeTitle?: string;  // Declared on the type, not applied by the setter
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

Each object input copies the keys you set onto the matching individual inputs. Keys you leave out keep their current value. These inputs are write-only: they have a setter and no getter.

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
- **Description**: Custom Angular template for error display. Only shown when `errorOverride` is `true`. The template receives `errorMessage`, `errorName` (`UnsupportedBrowser`, `ViewerLoadError`, `FetchError`, or PDF.js's error name) and `errorClass`.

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

<ng2-pdfjs-viewer [errorOverride]="true" [customErrorTpl]="errorTemplate">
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
- `zoom` - Zoom level with `zoomChange` event
- `cursor` - Cursor mode with `cursorChange` event  
- `scroll` - Scroll mode with `scrollChange` event
- `spread` - Spread mode with `spreadChange` event
- `pageMode` - Page mode with `pageModeChange` event
- `annotationEditor` - Active annotation editor with `annotationEditorChange` event
- `formData` - Form field values with `formDataChange` event

### One-Way Binding Properties
- `rotation` - Document rotation (one-way only, no change event; listen to `onRotationChange`)
- `page` - Current page number (no change event; listen to `onPageChange`)
- `pdfSrc` - PDF source (no change event)

## Getter/Setter Properties

### Current State Properties

#### `zoom` (getter/setter)
- **Type**: `string`
- **Default**: `'auto'`
- **Description**: Current zoom level of the PDF. Accepts `auto`, `page-fit`, `page-width`, `page-actual`, a scale factor such as `'1.5'`, or a percentage such as `'150%'`.

```typescript
// Get current zoom
const currentZoom = this.pdfViewer.zoom; // Returns 'auto', 'page-width', etc.

// Set zoom level
this.pdfViewer.zoom = '150%'; // Set to 150%
this.pdfViewer.zoom = 'page-width'; // Fit to page width
```

#### `rotation` (getter/setter)
- **Type**: `number`
- **Default**: `0`
- **Description**: Current rotation angle in degrees. Supports `0`, `90`, `180` and `270`; other multiples of 90 are normalized into that range (`-90` becomes `270`).

```typescript
// Get current rotation
const currentRotation = this.pdfViewer.rotation; // Returns 0, 90, 180, 270

// Set rotation
this.pdfViewer.rotation = 90; // Rotate 90 degrees clockwise
```

#### `cursor` (getter/setter)
- **Type**: `string`
- **Default**: `'select'`
- **Description**: Current cursor mode: `select`, `hand` or `zoom`. Any other value falls back to `select`.

```typescript
// Get current cursor
const currentCursor = this.pdfViewer.cursor; // Returns 'select', 'hand' or 'zoom'

// Set cursor mode
this.pdfViewer.cursor = 'hand'; // Hand tool for panning
```

#### `scroll` (getter/setter)
- **Type**: `string`
- **Default**: `'vertical'`
- **Description**: Current scroll mode: `vertical`, `horizontal`, `wrapped` or `page`. Any other value falls back to `vertical`.

```typescript
// Get current scroll
const currentScroll = this.pdfViewer.scroll; // Returns 'vertical', 'horizontal', etc.

// Set scroll mode
this.pdfViewer.scroll = 'vertical'; // Vertical scrolling only
```

#### `spread` (getter/setter)
- **Type**: `string`
- **Default**: `'none'`
- **Description**: Current spread mode: `none`, `odd` or `even`. Any other value falls back to `none`.

```typescript
// Get current spread
const currentSpread = this.pdfViewer.spread; // Returns 'none', 'odd' or 'even'

// Set spread mode
this.pdfViewer.spread = 'odd'; // Two-page spreads that start on odd pages
```

#### `pageMode` (getter/setter)
- **Type**: `string`
- **Default**: `'none'`
- **Description**: Current page mode, which is the sidebar state: `none`, `thumbs`, `bookmarks` or `attachments`. Any other value falls back to `none`.

```typescript
// Get current page mode
const currentPageMode = this.pdfViewer.pageMode; // Returns 'none', 'thumbs', 'bookmarks' or 'attachments'

// Set page mode
this.pdfViewer.pageMode = 'thumbs'; // Open the thumbnail sidebar
```

#### `page` (getter/setter)
- **Type**: `number`
- **Default**: `undefined` (the getter returns `1` until a page is known)
- **Description**: Current page number (1-based). There is no `pageChange` output; listen to `onPageChange` to follow navigation.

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

Whatever the target, the component keeps a reference to the window it opened and reuses it on later `refresh()` calls until that window is closed.

## Deprecated Properties

:::warning Deprecated
These properties are deprecated and will be removed in future versions. Use the recommended alternatives.
:::

Each deprecated input is a write-only alias: it forwards its value to the replacement input and logs one console warning per property name.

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
  [errorOverride]="true"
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
- **Type**: `string | number`
- **Default**: `"0"`
- **Description**: Turns the iframe border on or off. With `"0"`, `0` or an empty value the iframe has no border. Any other value adds a fixed `1px solid #ccc` border; the value itself is not applied as CSS. For a different border style, use your own CSS on the host element.

```typescript
// Default (no border)
iframeBorder = "0";

// Border on (1px solid #ccc)
iframeBorder = 1;
```

```html
<!-- Default (no border) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>

<!-- Border on -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  [iframeBorder]="1">
</ng2-pdfjs-viewer>
```

**Border Values:**
- `"0"` or `0` - No border (default)
- Any other value, including `"none"` - `1px solid #ccc` border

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
- **Description**: AcroForm field values. Supports two-way binding — user edits flow back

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
- **Description**: Headers (e.g. `Authorization`) for loading the document. The component fetches the PDF itself and feeds the viewer a blob. Applies when `pdfSrc` is a string URL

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
- **Description**: Client-side content deterrence bundle (**not DRM** — the PDF remains retrievable by a determined user)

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
