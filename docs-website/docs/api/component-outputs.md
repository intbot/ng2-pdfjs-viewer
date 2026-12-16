# Component Outputs (Events)

Complete reference for all ng2-pdfjs-viewer component output events.

As of 26.8.0 the component declares 37 `@Output()` events. The payload types named below are exported from `ng2-pdfjs-viewer`.

## Document Events

### `onDocumentLoad`
- **Type**: `EventEmitter<number>`
- **Description**: Fired when the PDF document has loaded, with its page count. It fires after PDF.js has set the initial view (its `documentinit`, a few milliseconds after `documentloaded`), so a zoom or page you set in the handler, by method or through a bound input, is not overwritten by that view. The initial view's `onScaleChange` and `zoomChange` come before it, and `onPagesInit` follows it directly. A start page set through `[page]` is applied just after it, so a handler that reads the page there sees 1. Changed in 26.8.0: 25.x and 26.x emitted `undefined` (typed `EventEmitter<void>`) and fired before the initial view was set. A handler that takes no argument still works.

```typescript
onDocumentLoad(pageCount: number) {
  console.log(`PDF loaded: ${pageCount} pages`);
  this.isLoading = false;
}
```

```html
<ng2-pdfjs-viewer 
  (onDocumentLoad)="onDocumentLoad($event)">
</ng2-pdfjs-viewer>
```

### `onDocumentError`
- **Type**: `EventEmitter<DocumentError>`
- **Description**: Fired when the PDF document fails to load. By default the failure is also drawn in the viewer area; set [`showErrorOverlay`](./component-inputs#showerroroverlay) to `false` if you show your own message from this event. `name` is one of:
  - `UnsupportedBrowser` or `ViewerLoadError` when PDF.js itself could not start (`ViewerLoadError` covers `.mjs` files served with the wrong MIME type, and the message says so);
  - `ViewerAssetsError` when the viewer page didn't start at all (since 26.8.0): the pdfjs assets are missing, or something else answered at their URL. `reason` says what was found: `http-error`, `app-index` (your app's own `index.html` from a single-page-app fallback), `not-viewer`, `engine-not-started`, `wrapper-missing`, `not-ready` or `unreadable`. The message names the viewer URL that was requested and the usual causes. See [`viewerReadyTimeout`](./component-inputs#viewerreadytimeout);
  - `FetchError` when the component's own download failed: a URL on another origin, or one loaded with `httpHeaders`/`withCredentials`. When the server sends no CORS headers, the message says so and names the origin that must be allowed;
  - otherwise the error name PDF.js reports (`DocumentError` when it gives none).

  With [`errorOverride`](./component-inputs#erroroverride) and [`errorMessage`](./component-inputs#errormessage) set, `message` for a `FetchError` or `ViewerAssetsError` is your text. A password prompt is not an error; see [`onPasswordPrompt`](#onpasswordprompt).

```typescript
interface DocumentError {
  message: string;
  source?: any;
  name?: string;
  // Set on 'ViewerAssetsError' (since 26.8.0)
  reason?: string;
}

onDocumentError(error: DocumentError) {
  console.error('Failed to load PDF:', error);
  if (error.name === 'ViewerAssetsError') {
    this.reportDeploymentProblem(error.reason, error.message);
  }
  this.showErrorMessage = true;
}
```

### `onViewerAssetsMismatch`
- **Type**: `EventEmitter<ViewerAssetsMismatch>`
- **Description**: Fired once per load when the pdfjs assets being served come from a different release of the package than the installed component: a stale browser, CDN or service-worker cache after an upgrade, or a `pdfjs` folder copied by hand. Assets from 26.7.0 or earlier report no version and count as a mismatch (`assetsVersion` is `null`). The same text goes to `console.error` once per page. The viewer is left running, but it can misbehave until both sides are the same version. Added in 26.8.0 ([#466](https://github.com/intbot/ng2-pdfjs-viewer/issues/466)).

```typescript
interface ViewerAssetsMismatch {
  componentVersion: string;      // the installed ng2-pdfjs-viewer
  assetsVersion: string | null;  // what the served assets report; null for 26.7.0 or earlier
  message: string;               // the console text, with the fix
}

onViewerAssetsMismatch(event: ViewerAssetsMismatch) {
  this.telemetry.warn('pdf-viewer-assets', event.message);
}
```

### `onDocumentInit`
- **Type**: `EventEmitter<void>`
- **Description**: Fired when document initialization begins

```typescript
onDocumentInit() {
  console.log('Document initialization started');
  this.isInitializing = true;
}
```

### `onBeforePrint`
- **Type**: `EventEmitter<void>`
- **Description**: Fired before print dialog opens

```typescript
onBeforePrint() {
  console.log('About to print document');
  this.isPrinting = true;
}
```

### `onAfterPrint`
- **Type**: `EventEmitter<void>`
- **Description**: Fired after print dialog closes

```typescript
onAfterPrint() {
  console.log('Print dialog closed');
  this.isPrinting = false;
}
```

## Page Events

### `onPageChange`
- **Type**: `EventEmitter<ChangedPage>` (`ChangedPage` is `number`)
- **Description**: Fired when the current page changes, with the 1-based page number. [`pageChange`](#pagechange) fires at the same moment with the same number.

```typescript
onPageChange(pageNumber: number) {
  console.log(`Page changed to: ${pageNumber}`);
  this.currentPage = pageNumber;
}
```

### `pageChange`
- **Type**: `EventEmitter<number>`
- **Description**: The `[(page)]` half of the [`page`](./component-inputs#page-gettersetter) input: emits the 1-based page number whenever the viewer's page changes, together with `onPageChange`. Added in 26.8.0; before that `[(page)]` didn't compile. Writing back the page the viewer is already on doesn't scroll it.

```html
<ng2-pdfjs-viewer pdfSrc="assets/sample.pdf" [(page)]="currentPage"></ng2-pdfjs-viewer>
```

### `onPagesInit`
- **Type**: `EventEmitter<PagesInfo>`
- **Description**: Fired when pages are initialized, with the document's page count

```typescript
interface PagesInfo {
  pagesCount: number;
}

onPagesInit(event: PagesInfo) {
  console.log(`Pages initialized: ${event.pagesCount} pages`);
  this.totalPages = event.pagesCount;
}
```

### `onPageRendered`
- **Type**: `EventEmitter<PageRenderInfo>`
- **Description**: Fired when a page finishes rendering

```typescript
interface PageRenderInfo {
  pageNumber: number;
  source?: string;
  timestamp?: number; // Epoch milliseconds (Date.now())
}

onPageRendered(event: PageRenderInfo) {
  console.log(`Page ${event.pageNumber} rendered`);
}
```

## View Events

### `onScaleChange`
- **Type**: `EventEmitter<ChangedScale>` (`ChangedScale` is `number`)
- **Description**: Fired when scale/zoom changes, with the scale factor (`1.5` is 150%). The initial view's scale arrives before `onDocumentLoad`. A viewer that loaded inside a hidden container fires it again, with the corrected scale, when the container is shown.

```typescript
onScaleChange(scale: number) {
  console.log(`Scale changed to: ${scale}x`);
  this.currentScale = scale;
}
```

### `onRotationChange`
- **Type**: `EventEmitter<ChangedRotation>`
- **Description**: Fired when document rotation changes

```typescript
interface ChangedRotation {
  rotation: number;
  page: number;
}

onRotationChange(event: ChangedRotation) {
  console.log(`Document rotated: ${event.rotation}° on page ${event.page}`);
  this.currentRotation = event.rotation;
}
```

### `onPresentationModeChanged`
- **Type**: `EventEmitter<PresentationMode>`
- **Description**: Fired when presentation mode changes

```typescript
interface PresentationMode {
  active: boolean;
  switchInProgress?: boolean;
}

onPresentationModeChanged(event: PresentationMode) {
  console.log(`Presentation mode: ${event.active ? 'active' : 'inactive'}`);
  this.isPresentationMode = event.active;
}
```

## Search Events

### `onFind`
- **Type**: `EventEmitter<FindOperation>`
- **Description**: Fired when find/search operation occurs. `phraseSearch` is `true` for an ordinary search (the find bar, `search()`), where the query is matched as one phrase, and `false` for a list of separate terms, which arrives in `query` joined by spaces. Up to 26.7.0 it was `false` for ordinary searches too.

```typescript
interface FindOperation {
  query: string;
  phraseSearch: boolean;
  caseSensitive: boolean;
  entireWord?: boolean;
  highlightAll?: boolean;
  findPrevious?: boolean;
}

onFind(event: FindOperation) {
  console.log(`Find operation: "${event.query}"`);
  this.isSearching = true;
}
```

### `onUpdateFindMatchesCount`
- **Type**: `EventEmitter<FindMatchesCount>`
- **Description**: Fired when find matches count updates

```typescript
interface FindMatchesCount {
  current: number;
  total: number;
}

onUpdateFindMatchesCount(event: FindMatchesCount) {
  console.log(`Match ${event.current} of ${event.total}`);
  this.searchResults = event;
}
```

## User Interaction Events

### `onOpenFile`
- **Type**: `EventEmitter<void>`
- **Description**: Fired when the user picks a file through the viewer's open file button

```typescript
onOpenFile() {
  console.log('File picked with the open file button');
  // Handle file opening logic
}
```

### `onAnnotationLayerRendered`
- **Type**: `EventEmitter<AnnotationLayerRenderEvent>`
- **Description**: Fired when annotation layer is rendered

```typescript
interface AnnotationLayerRenderEvent {
  pageNumber: number;
  error?: Error;
  timestamp: number; // Epoch milliseconds (Date.now())
}

onAnnotationLayerRendered(event: AnnotationLayerRenderEvent) {
  console.log(`Annotation layer rendered for page ${event.pageNumber}`);
}
```

### `onBookmarkClick`
- **Type**: `EventEmitter<BookmarkClick>`
- **Description**: Fired when a bookmark (outline item) is clicked. `pageNumber` is the 1-based page the bookmark points at, when its destination resolves to a page (since 26.8.0; it was `undefined` before). `dest` is a named destination (a string), the explicit destination array stored in the PDF, or `null` for an entry that is an external link or a named action. The array form is new in the 26.8.0 type: code that assigns `dest` to a `string | null` needs a check first.

```typescript
interface BookmarkClick {
  title: string;
  dest: string | any[] | null;
  action?: string;
  url?: string;
  pageNumber?: number;
  isCurrentItem: boolean;
}

onBookmarkClick(event: BookmarkClick) {
  console.log(`Bookmark clicked: ${event.title}, page ${event.pageNumber ?? '?'}`);
  const named = typeof event.dest === 'string' ? event.dest : null;
}
```

### `onIdle`
- **Type**: `EventEmitter<void>`
- **Description**: Fired when viewer becomes idle: 30 seconds without mouse, keyboard, scroll or touch activity inside the viewer. Idle tracking is only switched on when a handler is bound to `(onIdle)` at the time the viewer loads

```typescript
onIdle() {
  console.log('Viewer is now idle');
  // Handle idle state
}
```

## Metadata Events

### `onMetadataLoaded`
- **Type**: `EventEmitter<DocumentMetadata>`
- **Description**: Fired when document metadata is loaded

```typescript
interface DocumentMetadata {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  pdfFormatVersion?: string;
  isLinearized?: boolean;
  isAcroFormPresent?: boolean;
  isXFAPresent?: boolean;
  isCollectionPresent?: boolean;
}

onMetadataLoaded(event: DocumentMetadata) {
  console.log('Document metadata loaded:', event);
  this.documentTitle = event.title;
  this.documentAuthor = event.author;
}
```

### `onOutlineLoaded`
- **Type**: `EventEmitter<DocumentOutline>`
- **Description**: Fired when document outline/bookmarks are loaded. `items` carries the outline tree as `DocumentOutlineItem` objects, empty when the document has none. Since 26.8.0; up to 26.7.0 `items` was always an empty array. The event now arrives slightly later than before, once the page numbers have been looked up.

```typescript
interface DocumentOutline {
  items?: DocumentOutlineItem[];
  hasOutline: boolean;
}

interface DocumentOutlineItem {
  title: string;
  dest?: string | any[];   // named destination or explicit destination array
  pageNumber?: number;     // 1-based, when the destination resolves to a page
  url?: string;            // entries that open a URL
  action?: string;         // entries that trigger a named action
  bold?: boolean;
  italic?: boolean;
  items: DocumentOutlineItem[];  // children; empty for a leaf
}

onOutlineLoaded(event: DocumentOutline) {
  console.log('Document outline loaded:', event.hasOutline);
  this.hasOutline = event.hasOutline;
  this.chapters = (event.items ?? []).map((item) => ({ title: item.title, page: item.pageNumber }));
}
```

## Property Change Events

### `zoomChange`
- **Type**: `EventEmitter<string>`
- **Description**: Fired when zoom level changes, with a named value (`page-fit`, `page-width`, `auto`) or a scale factor as a string (`'1.5'`). After `zoom="150"` (a bare number above 25 is a percentage) it emits `'1.5'`, a microtask after the input is set, so `[(zoom)]` doesn't loop.

```typescript
zoomChange(zoom: string) {
  console.log(`Zoom changed to: ${zoom}`);
  this.currentZoom = zoom;
}
```

### `cursorChange`
- **Type**: `EventEmitter<string>`
- **Description**: Fired when cursor mode changes. A short form you set (`H`, `S`) is reported by its full name (`hand`, `select`); the same goes for `scrollChange` and `spreadChange`

```typescript
cursorChange(cursor: string) {
  console.log(`Cursor changed to: ${cursor}`);
  this.currentCursor = cursor;
}
```

### `scrollChange`
- **Type**: `EventEmitter<string>`
- **Description**: Fired when scroll mode changes

```typescript
scrollChange(scroll: string) {
  console.log(`Scroll changed to: ${scroll}`);
  this.currentScroll = scroll;
}
```

### `spreadChange`
- **Type**: `EventEmitter<string>`
- **Description**: Fired when spread mode changes

```typescript
spreadChange(spread: string) {
  console.log(`Spread changed to: ${spread}`);
  this.currentSpread = spread;
}
```

### `pageModeChange`
- **Type**: `EventEmitter<string>`
- **Description**: Fired when page mode changes

```typescript
pageModeChange(pageMode: string) {
  console.log(`Page mode changed to: ${pageMode}`);
  this.currentPageMode = pageMode;
}
```

## Complete Event List

Here's the complete list of all available events:

### Document Events (6)
- `onDocumentLoad` - Document loaded, with its page count
- `onDocumentError` - Document load failed
- `onViewerAssetsMismatch` - Served pdfjs assets are from another release
- `onDocumentInit` - Document initialization started
- `onBeforePrint` - Before print dialog opens
- `onAfterPrint` - After print dialog closes

### Page Events (4)
- `onPageChange` - Current page changed
- `pageChange` - Current page changed (the `[(page)]` output)
- `onPagesInit` - Pages initialized
- `onPageRendered` - Page finished rendering

### View Events (3)
- `onScaleChange` - Scale/zoom changed
- `onRotationChange` - Rotation changed
- `onPresentationModeChanged` - Presentation mode changed

### Search Events (2)
- `onFind` - Find operation performed
- `onUpdateFindMatchesCount` - Find matches count updated

### User Interaction Events (4)
- `onOpenFile` - File picked with the open file button
- `onAnnotationLayerRendered` - Annotation layer rendered
- `onBookmarkClick` - Bookmark clicked
- `onIdle` - Viewer became idle

### Metadata Events (2)
- `onMetadataLoaded` - Document metadata loaded
- `onOutlineLoaded` - Document outline loaded

### Property Change Events (5)
- `zoomChange` - Zoom level changed
- `cursorChange` - Cursor mode changed
- `scrollChange` - Scroll mode changed
- `spreadChange` - Spread mode changed
- `pageModeChange` - Page mode changed

### Annotation & Editing Events (3)
- `onAnnotationEditorStateChange` - Annotation editor state changed
- `annotationEditorChange` - Annotation editor mode changed
- `onPagesEdited` - Pages reordered, deleted, extracted or merged

### Forms & Loading Events (3)
- `formDataChange` - Form field values changed
- `onProgress` - Download progress when the component fetches the file (authenticated or another origin)
- `onPasswordPrompt` - Password dialog shown

### Read Aloud Events (1)
- `onReadAloudStateChange` - Read-aloud progress

### Viewer State Events (4)
- `onSidebarViewChanged` - Sidebar panel switched
- `onLayersChanged` - Layers loaded or toggled
- `onNamedAction` - Named action triggered inside the document
- `onDocumentProperties` - Document-properties dialog opened

The groups above cover all 37 outputs. The last four groups are described under [Annotation & Editing Events](#annotation--editing-events), [Forms & Loading Events](#forms--loading-events), [Read Aloud Events](#read-aloud-events) and [Viewer State Events](#viewer-state-events).

## Complete Event Handling Example

```typescript
export class PdfViewerComponent {
  // State management
  isLoading = true;
  currentPage = 1;
  totalPages = 0;
  currentScale = 1;
  isSearching = false;
  searchResults: any = null;
  documentTitle = '';
  hasOutline = false;

  // Document events
  onDocumentLoad(pageCount: number) {
    console.log(`📄 Document loaded: ${pageCount} pages`);
    this.isLoading = false;
  }

  onDocumentError(error: DocumentError) {
    console.error('❌ Document load error:', error);
    this.isLoading = false;
  }

  onDocumentInit() {
    console.log('🔄 Document initialization started');
  }

  onBeforePrint() {
    console.log('🖨️ About to print document');
  }

  onAfterPrint() {
    console.log('✅ Print dialog closed');
  }

  // Page events
  onPageChange(pageNumber: number) {
    console.log(`📖 Page changed to: ${pageNumber}`);
    this.currentPage = pageNumber;
  }

  onPagesInit(event: PagesInfo) {
    console.log(`📚 Pages initialized: ${event.pagesCount} pages`);
    this.totalPages = event.pagesCount;
  }

  onPageRendered(event: PageRenderInfo) {
    console.log(`🎨 Page ${event.pageNumber} rendered`);
  }

  // View events
  onScaleChange(scale: number) {
    console.log(`🔍 Scale changed to: ${scale}x`);
    this.currentScale = scale;
  }

  onRotationChange(event: ChangedRotation) {
    console.log(`🔄 Rotation changed: ${event.rotation}° on page ${event.page}`);
  }

  onPresentationModeChanged(event: PresentationMode) {
    console.log(`📺 Presentation mode: ${event.active ? 'active' : 'inactive'}`);
  }

  // Search events
  onFind(event: FindOperation) {
    console.log(`🔎 Find operation: "${event.query}"`);
    this.isSearching = true;
  }

  onUpdateFindMatchesCount(event: FindMatchesCount) {
    console.log(`🎯 Match ${event.current} of ${event.total}`);
    this.searchResults = event;
  }

  // User interaction events
  onOpenFile() {
    console.log('📁 File picked with the open file button');
  }

  onAnnotationLayerRendered(event: AnnotationLayerRenderEvent) {
    console.log(`📝 Annotation layer rendered for page ${event.pageNumber}`);
  }

  onBookmarkClick(event: BookmarkClick) {
    console.log(`🔖 Bookmark clicked: ${event.title}`);
  }

  onIdle() {
    console.log('😴 Viewer is now idle');
  }

  // Metadata events
  onMetadataLoaded(event: DocumentMetadata) {
    console.log('📋 Document metadata loaded:', event);
    this.documentTitle = event.title || 'Untitled Document';
  }

  onOutlineLoaded(event: DocumentOutline) {
    console.log('📑 Document outline loaded');
    this.hasOutline = event.hasOutline;
  }

  // Property change events
  zoomChange(zoom: string) {
    console.log(`🔍 Zoom changed to: ${zoom}`);
  }

  cursorChange(cursor: string) {
    console.log(`🖱️ Cursor changed to: ${cursor}`);
  }

  scrollChange(scroll: string) {
    console.log(`📜 Scroll changed to: ${scroll}`);
  }

  spreadChange(spread: string) {
    console.log(`📖 Spread changed to: ${spread}`);
  }

  pageModeChange(pageMode: string) {
    console.log(`📄 Page mode changed to: ${pageMode}`);
  }
}
```

```html
<!-- Bindings are grouped in the same order as the sections above:
     document, page, view, search, user interaction, metadata, property change -->
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"

  (onDocumentLoad)="onDocumentLoad($event)"
  (onDocumentError)="onDocumentError($event)"
  (onDocumentInit)="onDocumentInit()"
  (onBeforePrint)="onBeforePrint()"
  (onAfterPrint)="onAfterPrint()"

  (onPageChange)="onPageChange($event)"
  (onPagesInit)="onPagesInit($event)"
  (onPageRendered)="onPageRendered($event)"

  (onScaleChange)="onScaleChange($event)"
  (onRotationChange)="onRotationChange($event)"
  (onPresentationModeChanged)="onPresentationModeChanged($event)"

  (onFind)="onFind($event)"
  (onUpdateFindMatchesCount)="onUpdateFindMatchesCount($event)"

  (onOpenFile)="onOpenFile()"
  (onAnnotationLayerRendered)="onAnnotationLayerRendered($event)"
  (onBookmarkClick)="onBookmarkClick($event)"
  (onIdle)="onIdle()"

  (onMetadataLoaded)="onMetadataLoaded($event)"
  (onOutlineLoaded)="onOutlineLoaded($event)"

  (zoomChange)="zoomChange($event)"
  (cursorChange)="cursorChange($event)"
  (scrollChange)="scrollChange($event)"
  (spreadChange)="spreadChange($event)"
  (pageModeChange)="pageModeChange($event)">
</ng2-pdfjs-viewer>

<!-- Status Display -->
<div class="status-bar">
  <span *ngIf="isLoading">Loading...</span>
  <span *ngIf="!isLoading">Page {{ currentPage }} of {{ totalPages }}</span>
  <span *ngIf="currentScale !== 1">Scale: {{ (currentScale * 100) | number:'1.0-0' }}%</span>
  <span *ngIf="isSearching">Searching...</span>
  <span *ngIf="searchResults">{{ searchResults.total }} matches found</span>
  <span *ngIf="documentTitle">Title: {{ documentTitle }}</span>
  <span *ngIf="hasOutline">📑 Has outline</span>
</div>
```

## Event Categories

### Essential Events
Events you'll most commonly use:
- `onDocumentLoad` - Document ready
- `onDocumentError` - Handle errors
- `onPageChange` - Track navigation
- `onPagesInit` - Get page count

### User Interaction Events
Events for interactive features:
- `onOpenFile` - Handle a file picked in the viewer
- `onBookmarkClick` - Handle bookmark navigation
- `onAnnotationLayerRendered` - Handle annotations
- `onIdle` - Handle idle state

### Search Events
Events for search functionality:
- `onFind` - Find operation performed
- `onUpdateFindMatchesCount` - Search results updated

### Advanced Events
Events for advanced use cases:
- `onScaleChange` - Zoom tracking
- `onRotationChange` - Rotation tracking
- `onPresentationModeChanged` - Presentation mode
- `onMetadataLoaded` - Document metadata
- `onOutlineLoaded` - Document outline

### Property Change Events
Events for property changes:
- `zoomChange` - Zoom level changes
- `cursorChange` - Cursor mode changes
- `scrollChange` - Scroll mode changes
- `spreadChange` - Spread mode changes
- `pageModeChange` - Page mode changes

## Annotation & Editing Events

### `onAnnotationEditorStateChange`
- **Type**: `EventEmitter<AnnotationEditorState>` (`{ isEditing, isEmpty, hasSomethingToUndo, hasSomethingToRedo, hasSelectedEditor }`)
- **Description**: Annotation editor undo/redo/dirty state — drive "unsaved changes" UX

```typescript
onEditorState(state: AnnotationEditorState) {
  this.hasUnsavedAnnotations = !state.isEmpty;
}
```

### `annotationEditorChange`
- **Type**: `EventEmitter<AnnotationEditorMode>`
- **Description**: Two-way companion of `[(annotationEditor)]` — fires when the user switches editor modes in the toolbar

### `onPagesEdited`
- **Type**: `EventEmitter<PagesEditedEvent>` (`{ operation, pagesCount }`)
- **Description**: Page organization changes (reorder/delete/extract/merge) when `enablePageEditing` is on

## Forms & Loading Events

### `formDataChange`
- **Type**: `EventEmitter<FormDataMap>`
- **Description**: Two-way companion of `[(formData)]`: fires when the user edits form fields. Checkboxes report `true`/`false` and a radio group its selected export value or `null`. Forms didn't work in 26.6.0 and 26.7.0; since 26.8.0 the viewer's own report is no longer sent back to it through the binding

### `onProgress`
- **Type**: `EventEmitter<{ loaded: number; total: number }>`
- **Description**: Download progress while the component fetches the document itself: with `httpHeaders` or `withCredentials`, and since 26.8.0 for a URL on another origin. `total` is `0` when the server sends no `content-length`. A same-origin URL without either input is loaded by the viewer and doesn't emit this

### `onPasswordPrompt`
- **Type**: `EventEmitter<void>`
- **Description**: Fired when PDF.js shows its password dialog for a protected document (the built-in spinner is dropped automatically so the dialog is usable)

## Read Aloud Events

### `onReadAloudStateChange`
- **Type**: `EventEmitter<ReadAloudState>` (`{ status: 'reading' | 'paused' | 'stopped' | 'finished' | 'error'; page; sentence? }`)
- **Description**: Read-aloud progress. `'reading'` fires once per sentence with the sentence text; the viewer highlights that sentence in the page text layer

## Viewer State Events

### `onSidebarViewChanged`
- **Type**: `EventEmitter<SidebarViewChange>` (`{ view: 'none' | 'thumbs' | 'outline' | 'attachments' | 'layers' | 'unknown' }`)
- **Description**: Sidebar panel switches

### `onLayersChanged`
- **Type**: `EventEmitter<LayersChange>` (`{ reason: 'loaded' | 'changed'; layersCount? }`)
- **Description**: Optional-content layers loaded for the document, or layer visibility toggled

### `onNamedAction`
- **Type**: `EventEmitter<NamedActionEvent>` (`{ action: string }`)
- **Description**: Named actions triggered from inside the document (GoToPage, Print, …)

### `onDocumentProperties`
- **Type**: `EventEmitter<void>`
- **Description**: User opened the document-properties dialog

## Next Steps

- ⚙️ [**Component Inputs**](./component-inputs) - Configuration options
- 📚 [**Examples**](../examples/basic-usage) - Practical examples
- 🚀 [**Getting Started**](../getting-started) - Quick setup guide
- 📖 [**Features Overview**](../features/overview) - All features
