# Component Inputs

Complete reference for all ng2-pdfjs-viewer component input properties.

## Basic Configuration

### Core Properties

#### `pdfSrc`
- **Type**: `string | Blob | Uint8Array | ArrayBuffer`
- **Default**: `undefined`
- **Description**: The source of the PDF document to display

```typescript
// String URL
pdfSrc = "assets/sample.pdf";

// Blob object
pdfSrc = new Blob([pdfData], { type: 'application/pdf' });

// Uint8Array
pdfSrc = new Uint8Array(pdfBuffer);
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
- **Default**: `undefined`
- **Description**: Custom PDF.js folder path for custom builds

```typescript
viewerFolder = 'assets/custom-pdfjs';
```

#### `externalWindow`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Open PDF viewer in external window

```typescript
externalWindow = true;
```

#### `target`
- **Type**: `string`
- **Default**: `'_blank'`
- **Description**: Target for external window (when externalWindow is true)

```typescript
target = '_blank'; // or '_self', '_parent', '_top'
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
- **Description**: Language/locale setting for the viewer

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
- **Default**: `false`
- **Description**: Show/hide the annotations button

```typescript
showAnnotations = true; // Show annotations button
```

## Auto-Action Properties

Auto actions are executed automatically when the PDF document loads successfully. They provide a way to trigger common actions without user interaction.

### When Auto Actions Execute
- **Trigger**: When `onDocumentLoad` event fires (PDF fully loaded)
- **Order**: Actions execute in the order they are defined
- **Timing**: After the PDF viewer is fully initialized and ready
- **One-time**: Each auto action executes only once per document load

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
- **Description**: Override default error display with custom template

```typescript
errorOverride = true; // Use custom error template
```

#### `errorAppend`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Append custom message to default error message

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

### Sidebar Controls

#### `showSidebar`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the sidebar

#### `showSidebarLeft`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide left sidebar content

#### `showSidebarRight`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide right sidebar content

## Theming & Appearance

### Theme Configuration

#### `theme`
- **Type**: `'light' | 'dark' | 'auto'`
- **Default**: `'light'`
- **Description**: Overall theme of the viewer

```typescript
theme = 'dark'; // Dark theme
theme = 'auto'; // Auto-detect based on system preference
```

#### `primaryColor`
- **Type**: `string`
- **Default**: `'#3f51b5'`
- **Description**: Primary color for UI elements

```typescript
primaryColor = '#ff6b6b'; // Custom primary color
```

#### `backgroundColor`
- **Type**: `string`
- **Default**: `'#ffffff'`
- **Description**: Background color of the viewer

#### `textColor`
- **Type**: `string`
- **Default**: `'#333333'`
- **Description**: Text color for UI elements

#### `pageBorderColor`
- **Type**: `string`
- **Default**: `undefined`
- **Description**: Color of page borders

```typescript
pageBorderColor = '#cccccc'; // Light gray borders
```

#### `pageSpacing`
- **Type**: `object`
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
- **Default**: `'PDF document viewer'`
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
- **Description**: Advanced theme configuration object

```typescript
interface ThemeConfig {
  theme?: 'light' | 'dark' | 'auto';
  primaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: string;
  customCSS?: string;
  cspNonce?: string;  // Optional CSP nonce
  iframeTitle?: string;  // Optional iframe title for accessibility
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

### Group Visibility

#### `groupVisibility`
- **Type**: `GroupVisibilityConfig`
- **Default**: `undefined`
- **Description**: Control visibility of toolbar button groups

```typescript
interface GroupVisibilityConfig {
  download?: boolean;
  print?: boolean;
  find?: boolean;
  fullScreen?: boolean;
  openFile?: boolean;
  viewBookmark?: boolean;
  annotations?: boolean;
}

groupVisibility: GroupVisibilityConfig = {
  "download": true,
  "print": true,
  "find": true,
  "fullScreen": true,
  "openFile": true,
  "viewBookmark": true,
  "annotations": false
};
```

### Control Visibility

#### `controlVisibility`
- **Type**: `ControlVisibilityConfig`
- **Default**: `undefined`
- **Description**: Fine-grained control over individual UI elements

```typescript
interface ControlVisibilityConfig {
  showToolbarLeft?: boolean;
  showToolbarMiddle?: boolean;
  showToolbarRight?: boolean;
  showSecondaryToolbarToggle?: boolean;
  showSidebar?: boolean;
  showSidebarLeft?: boolean;
  showSidebarRight?: boolean;
}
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
- **Description**: Advanced error handling configuration

```typescript
interface ErrorConfig {
  showErrors?: boolean;
  customErrorMessages?: { [key: string]: string };
  retryAttempts?: number;
  retryDelay?: number;
}
```

### Viewer Configuration

#### `viewerConfig`
- **Type**: `ViewerConfig`
- **Default**: `undefined`
- **Description**: PDF.js viewer configuration options

```typescript
interface ViewerConfig {
  defaultZoomValue?: string;
  maxCanvasPixels?: number;
  textLayerMode?: number;
  annotationMode?: number;
  imageResourcesPath?: string;
  cMapUrl?: string;
  cMapPacked?: boolean;
}
```

### Layout Configuration

#### `toolbarDensity`
- **Type**: `'compact' | 'normal' | 'comfortable'`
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
- **Type**: `'top' | 'bottom'`
- **Default**: `'top'`
- **Description**: Position of the toolbar

```typescript
toolbarPosition = 'bottom'; // Move toolbar to bottom
```

#### `sidebarPosition`
- **Type**: `'left' | 'right'`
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
  toolbarDensity?: 'compact' | 'normal' | 'comfortable';
  sidebarWidth?: string;
  toolbarPosition?: 'top' | 'bottom';
  sidebarPosition?: 'left' | 'right';
  responsiveBreakpoint?: number;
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

These properties support two-way data binding with Angular's `[(property)]` syntax. They automatically emit change events when modified programmatically or by user interaction.

### Two-Way Binding Properties
- `zoom` - Zoom level with `zoomChange` event
- `cursor` - Cursor mode with `cursorChange` event  
- `scroll` - Scroll mode with `scrollChange` event
- `spread` - Spread mode with `spreadChange` event
- `pageMode` - Page mode with `pageModeChange` event
- `page` - Current page number (read-only, no change event)
- `pdfSrc` - PDF source (read-only, no change event)

### One-Way Binding Properties
- `rotation` - Document rotation (one-way only, no change event)

## Getter/Setter Properties

### Current State Properties

#### `zoom` (getter/setter)
- **Type**: `string`
- **Description**: Current zoom level of the PDF

```typescript
// Get current zoom
const currentZoom = this.pdfViewer.zoom; // Returns 'auto', 'page-width', etc.

// Set zoom level
this.pdfViewer.zoom = '150%'; // Set to 150%
this.pdfViewer.zoom = 'page-width'; // Fit to page width
```

#### `rotation` (getter/setter)
- **Type**: `number`
- **Description**: Current rotation angle in degrees

```typescript
// Get current rotation
const currentRotation = this.pdfViewer.rotation; // Returns 0, 90, 180, 270

// Set rotation
this.pdfViewer.rotation = 90; // Rotate 90 degrees clockwise
```

#### `cursor` (getter/setter)
- **Type**: `string`
- **Description**: Current cursor mode

```typescript
// Get current cursor
const currentCursor = this.pdfViewer.cursor; // Returns 'grab', 'grabbing', etc.

// Set cursor mode
this.pdfViewer.cursor = 'grab'; // Hand cursor for panning
```

#### `scroll` (getter/setter)
- **Type**: `string`
- **Description**: Current scroll mode

```typescript
// Get current scroll
const currentScroll = this.pdfViewer.scroll; // Returns 'vertical', 'horizontal', etc.

// Set scroll mode
this.pdfViewer.scroll = 'vertical'; // Vertical scrolling only
```

#### `spread` (getter/setter)
- **Type**: `string`
- **Description**: Current spread mode

```typescript
// Get current spread
const currentSpread = this.pdfViewer.spread; // Returns 'none', 'odd', 'even', etc.

// Set spread mode
this.pdfViewer.spread = 'odd'; // Show odd pages only
```

#### `pageMode` (getter/setter)
- **Type**: `string`
- **Description**: Current page mode

```typescript
// Get current page mode
const currentPageMode = this.pdfViewer.pageMode; // Returns 'single', 'book', etc.

// Set page mode
this.pdfViewer.pageMode = 'book'; // Book-like page layout
```

#### `page` (getter/setter)
- **Type**: `number`
- **Description**: Current page number (1-based)

```typescript
// Get current page
const currentPage = this.pdfViewer.page; // Returns 1, 2, 3, etc.

// Set current page
this.pdfViewer.page = 5; // Go to page 5
```

#### `pdfSrc` (getter/setter)
- **Type**: `string | Blob | Uint8Array | ArrayBuffer`
- **Description**: Current PDF source

```typescript
// Get current PDF source
const currentSrc = this.pdfViewer.pdfSrc; // Returns current PDF source

// Set PDF source
this.pdfViewer.pdfSrc = 'assets/new-document.pdf'; // Load new PDF
this.pdfViewer.pdfSrc = new Blob([pdfData], { type: 'application/pdf' }); // Load from Blob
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
- **Description**: Target name for external window (controls tab reuse behavior)

```typescript
// Reuse same tab (default)
target = '_blank';

// Always open new tab
target = 'pdf-viewer-' + Date.now();

// Named target (reuses if same name)
target = 'my-pdf-viewer';
```

**Tab Reuse Behavior:**
- **Same target name** → Reuses existing tab
- **Unique target name** → Always opens new tab
- **`_blank`** → Browser decides (usually reuses)

## Deprecated Properties

:::warning Deprecated
These properties are deprecated and will be removed in future versions. Use the recommended alternatives.
:::

### Deprecated Inputs

#### `startDownload` ⚠️
- **Deprecated**: Use `downloadOnLoad` in `autoActions` instead
- **Type**: `boolean`
- **Migration**: 
  ```typescript
  // Old
  [startDownload]="true"
  
  // New
  autoActions = { downloadOnLoad: true };
  [autoActions]="autoActions"
  ```

#### `startPrint` ⚠️
- **Deprecated**: Use `printOnLoad` in `autoActions` instead
- **Type**: `boolean`
- **Migration**: 
  ```typescript
  // Old
  [startPrint]="true"
  
  // New
  autoActions = { printOnLoad: true };
  [autoActions]="autoActions"
  ```

#### `errorHtml` ⚠️
- **Deprecated**: Use `customErrorTpl` instead
- **Type**: `string`
- **Migration**: 
  ```typescript
  // Old
  [errorHtml]="'<div>Error</div>'"
  
  // New
  [errorOverride]="true" [customErrorTpl]="errorTemplate"
  ```

#### `spinnerHtml` ⚠️
- **Deprecated**: Use `customSpinnerTpl` instead
- **Type**: `string`
- **Migration**: 
  ```typescript
  // Old
  [spinnerHtml]="'<div>Loading...</div>'"
  
  // New
  [customSpinnerTpl]="loadingTemplate"
  ```

## Type Definitions

### Common Types

```typescript
// Theme types
type Theme = 'light' | 'dark' | 'auto';

// Source types
type PdfSource = string | Blob | Uint8Array | ArrayBuffer;

// Zoom types
type ZoomValue = string | number;

// Page fit types
type PageFit = 'auto' | 'page-width' | 'page-height' | 'page-fit' | 'actual';
```

### Configuration Interfaces

```typescript
interface GroupVisibilityConfig {
  download?: boolean;
  print?: boolean;
  find?: boolean;
  fullScreen?: boolean;
  openFile?: boolean;
  viewBookmark?: boolean;
  annotations?: boolean;
}

interface ControlVisibilityConfig {
  showToolbarLeft?: boolean;
  showToolbarMiddle?: boolean;
  showToolbarRight?: boolean;
  showSecondaryToolbarToggle?: boolean;
  showSidebar?: boolean;
  showSidebarLeft?: boolean;
  showSidebarRight?: boolean;
}

interface AutoActionConfig {
  downloadOnLoad?: boolean;
  printOnLoad?: boolean;
  rotateCW?: boolean;
  rotateCCW?: boolean;
  showLastPageOnLoad?: boolean;
}

interface ThemeConfig {
  theme?: 'light' | 'dark' | 'auto';
  primaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: string;
  customCSS?: string;
}
```

## Examples

### Complete Configuration Example

```typescript
export class PdfViewerComponent {
  // Basic configuration
  pdfSrc = 'assets/sample.pdf';
  showSpinner = true;
  theme = 'dark';

  // Convenience configuration
  groupVisibility = {
    download: true,
    print: true,
    find: true,
    fullScreen: true,
    openFile: false,
    viewBookmark: true,
    annotations: false
  };

  controlVisibility = {
    showToolbarLeft: true,
    showToolbarMiddle: true,
    showToolbarRight: true,
    showSidebar: true
  };

  autoActions = {
    downloadOnLoad: false,
    printOnLoad: false
  };

  // Advanced theming
  themeConfig = {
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
- **Type**: `SecurityWarning | null`
- **Description**: Current security warning data (read-only property)

```typescript
interface SecurityWarning {
  message: string;        // Warning message
  originalUrl: string;    // Original file URL
  currentUrl: string;     // Current (modified) file URL
}
```

### iframe Security (Built-in)

The iframe includes built-in security with static sandbox attributes for enhanced protection:

```html
<!-- Built-in security (always enabled) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>
```

**Static Sandbox Attributes:**
- `allow-forms` - Required for PDF form functionality
- `allow-scripts` - Required for PDF.js JavaScript execution
- `allow-same-origin` - Required for loading PDF files and assets
- `allow-modals` - Required for PDF.js dialogs (print, download)

**Security Benefits:**
- **XSS Prevention** - Prevents malicious scripts from affecting parent page
- **CSP Compliance** - Meets Content Security Policy requirements
- **Data Protection** - Limits iframe access to parent window context
- **Enterprise Ready** - Suitable for corporate security environments

> **Note**: Sandbox attributes are fixed for security and Angular compliance. They cannot be customized dynamically.

### `iframeBorder`
- **Type**: `string | number`
- **Default**: `"0"`
- **Description**: iframe border style for visual customization

```typescript
// Default (no border)
iframeBorder = "0";

// Custom border style
iframeBorder = "2px solid #ccc";

// Numeric border (pixels)
iframeBorder = 1;

// No border (explicit)
iframeBorder = "none";
```

```html
<!-- Default (no border) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>

<!-- Custom border -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  iframeBorder="2px solid #ccc">
</ng2-pdfjs-viewer>

<!-- Numeric border -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  [iframeBorder]="1">
</ng2-pdfjs-viewer>
```

**Border Values:**
- `"0"` or `0` - No border (default)
- `"none"` - No border (explicit)
- `"1px solid #000"` - 1px solid black border
- `"2px dashed #ccc"` - 2px dashed gray border
- `"3px solid #007acc"` - 3px solid blue border
- Any valid CSS border value

## Annotation Editing & eSign

#### `annotationEditor`
- **Type**: `AnnotationEditorMode` (`'none' | 'freetext' | 'ink' | 'highlight' | 'stamp' | 'signature' | 'comment'`)
- **Default**: `'none'`
- **Description**: Active annotation editor mode. Supports two-way binding — user toolbar clicks update it back

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [(annotationEditor)]="mode">
</ng2-pdfjs-viewer>
```

#### `highlightEditorColors`
- **Type**: `string`
- **Default**: PDF.js defaults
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
- **Type**: `PdfAiPanelConfig | null` (`{ endpoint, apiKey?, model?, headers?, maxContextChars?, temperature?, title?, placeholder? }`)
- **Default**: `undefined` (no panel, no network activity)
- **Description**: Enables the built-in chat-with-the-document panel against **your** OpenAI-compatible endpoint (OpenAI, Azure, Ollama, vLLM…). Answers cite pages as `[p.3]`; citations click through to the page. The library never calls any AI service on its own

## Custom UI Templates

#### `customToolbarTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Host-side replacement toolbar rendered above the viewer. Template context: `let-viewer` (the component instance — full API access). Pair with `[showToolbar]="false"`

#### `showToolbar`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Show/hide the entire built-in viewer toolbar

#### `customSidebarTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Host-side sidebar rendered beside the viewer (left). Same `let-viewer` context. Pair with `[groupVisibility]="{ sidebar: false }"`

#### `pageOverlayTpl`
- **Type**: `TemplateRef<any>`
- **Default**: `undefined`
- **Description**: Angular template projected onto every rendered page (watermark badges, stamps, review UI). Context: `let-page` (1-based page number). The overlay wrapper is `pointer-events: none` — re-enable on your own elements for interactive overlays

## Document Loading & Authentication

#### `httpHeaders`
- **Type**: `Record<string, string>`
- **Default**: `undefined`
- **Description**: Headers (e.g. `Authorization`) for loading the document. The component fetches the PDF itself and feeds the viewer a blob

#### `withCredentials`
- **Type**: `boolean`
- **Default**: `false`
- **Description**: Send cookies/credentials with the document request

#### `rememberLastView`
- **Type**: `boolean`
- **Default**: `true`
- **Description**: Restore the previous reading position (page/zoom/sidebar) when the same document reloads. Set `false` to always start at page 1

#### `externalLinkTarget`
- **Type**: `'blank' | 'self' | 'parent' | 'top' | 'none'`
- **Default**: `'blank'`
- **Description**: Where external links inside the PDF open. `'blank'` is the only target that works without granting the document navigation rights over the host page

#### `iframeSandbox`
- **Type**: `string`
- **Default**: `''`
- **Description**: Extra iframe sandbox tokens from an allowlist (`allow-top-navigation`, `allow-top-navigation-by-user-activation`, `allow-presentation`). Prefer the `-by-user-activation` variant; the stronger token lets a hostile document redirect the host page without a user gesture

## Content Protection & Rendering

#### `contentProtection`
- **Type**: `ContentProtectionConfig` (`{ blockPrint?, blockDownload?, disableTextSelection?, watermark? }`)
- **Default**: `undefined`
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
