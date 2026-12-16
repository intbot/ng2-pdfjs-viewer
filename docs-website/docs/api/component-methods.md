# Component Methods

Complete reference for all ng2-pdfjs-viewer component public methods.

As of 26.8.0 the component has 38 public methods, and 27 of them return a Promise. Call them on a component reference such as `@ViewChild('pdfViewer')`, or on the `let-viewer` context of a custom toolbar template.

Two things to know before you `await` one:

- Methods typed `Promise<ActionExecutionResult>` do not reject. They resolve with `{ actionId, success, error?, timestamp, data? }`, so check `result.success`. If the viewer is not ready yet, the action is queued and the Promise settles when it runs. When there is no viewer to run it at all (an external window that isn't open, or a viewer whose assets didn't load), it resolves at once with `success: false` and the reason in `error`, such as `"External window is not open"` or `"Viewer did not start"`.
- Since 26.8.0 a request the viewer can't carry out resolves with `success: false` instead of reporting success: a page outside the document, an unknown named destination, an invalid zoom, an unknown cursor, scroll, spread or page mode, a rotation that isn't a multiple of 90, printing or downloading blocked by `contentProtection`, or a form field the document doesn't have.
- Methods that return data (`getAnnotations()`, `setAnnotations()`, `getDocumentAsBlob()`, `search()`, `searchNext()`, `searchPrevious()`, `getDocumentText()`, `getFormData()`) reject with an `Error` when the viewer reports a failure.

## Core Methods

### `triggerDownload()`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Triggers PDF download
- **Returns**: Promise with execution result. With `contentProtection.blockDownload` on it resolves with `success: false` and `error: 'Download is blocked by contentProtection (blockDownload)'`

```typescript
async downloadPdf() {
  const result = await this.pdfViewer.triggerDownload();
  if (!result.success) {
    console.warn('Download not started:', result.error);
  }
}
```

### `triggerPrint()`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Triggers PDF print dialog
- **Returns**: Promise with execution result. With `contentProtection.blockPrint` on it resolves with `success: false` and `error: 'Printing is blocked by contentProtection (blockPrint)'`

```typescript
async printPdf() {
  const result = await this.pdfViewer.triggerPrint();
  if (!result.success) {
    console.warn('Print not started:', result.error);
  }
}
```

### `setPage(page: number)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Navigate to specific page. The viewer scrolls to the top of that page, even when it is the current one (the [`page`](./component-inputs#page-gettersetter) input leaves the current page alone)
- **Parameters**: `page` - Page number (1-based)
- **Returns**: Promise with execution result. A page outside the document resolves with `success: false` and an error such as `'Page 40 is out of range: valid pages are 1 to 12'` (since 26.8.0; earlier releases reported success)

```typescript
async goToPage(pageNumber: number) {
  const result = await this.pdfViewer.setPage(pageNumber);
  if (!result.success) {
    console.warn('Navigation failed:', result.error);
  }
}
```

### `goToPage(page: number)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Alias for `setPage()` for backward compatibility
- **Parameters**: `page` - Page number (1-based)
- **Returns**: Promise with execution result, the same as `setPage()`

```typescript
async navigateToPage(pageNumber: number) {
  try {
    const result = await this.pdfViewer.goToPage(pageNumber);
    console.log(`Navigated to page ${pageNumber}:`, result);
  } catch (error) {
    console.error('Navigation failed:', error);
  }
}
```

### `setZoom(zoom: string | number)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Set zoom level. It reads values the same way as the [`zoom`](./component-inputs#zoom-gettersetter) input
- **Parameters**: `zoom` - Zoom level: 'auto', 'page-width', 'page-height', 'page-fit', 'page-actual', a scale factor like '1.5' or `1.5`, a percentage like '150%', or a bare number above 25, which is a percentage (`setZoom(150)` and `setZoom('150')` are 150%). Numbers are accepted since 26.8.0; before that a number threw and left the viewer blank, and `'150'` meant 150x
- **Returns**: Promise with execution result. An invalid value such as `'banana'` resolves with `success: false`

```typescript
async changeZoom(zoomLevel: string) {
  try {
    const result = await this.pdfViewer.setZoom(zoomLevel);
    console.log(`Zoom changed to ${zoomLevel}:`, result);
  } catch (error) {
    console.error('Zoom change failed:', error);
  }
}
```

### `goToLastPage()`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Navigate to the last page
- **Returns**: Promise with execution result

```typescript
async goToEnd() {
  try {
    const result = await this.pdfViewer.goToLastPage();
    console.log('Navigated to last page:', result);
  } catch (error) {
    console.error('Navigation to last page failed:', error);
  }
}
```

### `setCursor(cursor: string)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Set cursor mode
- **Parameters**: `cursor` - Cursor mode: 'select' or 'hand', or the short forms 'S' and 'H' in either case
- **Returns**: Promise with execution result. Since 26.8.0 any other value resolves with `success: false` and leaves the cursor as it was (before, it switched to the select tool and reported success). That includes 'zoom': PDF.js's viewer has no zoom tool

```typescript
async changeCursor(cursorMode: string) {
  try {
    const result = await this.pdfViewer.setCursor(cursorMode);
    console.log(`Cursor changed to ${cursorMode}:`, result);
  } catch (error) {
    console.error('Cursor change failed:', error);
  }
}
```

### `setScroll(scroll: string)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Set scroll mode
- **Parameters**: `scroll` - Scroll mode ('vertical', 'horizontal', 'wrapped', 'page'), or the short forms 'V', 'H', 'W', 'P' in either case
- **Returns**: Promise with execution result. An unknown mode resolves with `success: false`

```typescript
async changeScroll(scrollMode: string) {
  try {
    const result = await this.pdfViewer.setScroll(scrollMode);
    console.log(`Scroll changed to ${scrollMode}:`, result);
  } catch (error) {
    console.error('Scroll change failed:', error);
  }
}
```

### `setSpread(spread: string)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Set spread mode
- **Parameters**: `spread` - Spread mode ('none', 'odd', 'even'), or the short forms 'N', 'O', 'E' in either case
- **Returns**: Promise with execution result. An unknown mode resolves with `success: false`

```typescript
async changeSpread(spreadMode: string) {
  try {
    const result = await this.pdfViewer.setSpread(spreadMode);
    console.log(`Spread changed to ${spreadMode}:`, result);
  } catch (error) {
    console.error('Spread change failed:', error);
  }
}
```

### `triggerRotation(direction: 'cw' | 'ccw')`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Rotate the document
- **Parameters**: `direction` - Rotation direction ('cw' for clockwise, 'ccw' for counter-clockwise)
- **Returns**: Promise with execution result

```typescript
async rotateDocument(direction: 'cw' | 'ccw') {
  try {
    const result = await this.pdfViewer.triggerRotation(direction);
    console.log(`Document rotated ${direction}:`, result);
  } catch (error) {
    console.error('Rotation failed:', error);
  }
}
```

## Utility Methods

### `refresh()`
- **Type**: `void`
- **Description**: Refresh the viewer (useful for external window or when PDF needs to be reloaded). The reload discards queued actions; their Promises resolve with `success: false`. In external-window mode it opens a new window when the previous one was closed or blocked. On the server (SSR) it does nothing

```typescript
refreshViewer() {
  this.pdfViewer.refresh();
  console.log('Viewer refreshed');
}
```

### `sendViewerControlMessage(action: string, payload: any)`
- **Type**: `Promise<any>`
- **Description**: Send custom control message to the PDF viewer. The message is posted to the viewer iframe straight away, without the readiness queue the other methods use
- **Parameters**: 
  - `action` - Action name
  - `payload` - Action payload
- **Returns**: Promise with response. It rejects when the iframe is not available or the viewer answers with an error

```typescript
async sendCustomMessage(action: string, data: any) {
  try {
    const response = await this.pdfViewer.sendViewerControlMessage(action, data);
    console.log('Custom message sent:', response);
    return response;
  } catch (error) {
    console.error('Custom message failed:', error);
  }
}
```

## Queue Management Methods

### `getActionStatus(actionId: string)`
- **Type**: `'pending' | 'executing' | 'completed' | 'failed' | 'not-found'`
- **Description**: Get the status of a specific action
- **Parameters**: `actionId` - Action identifier, as returned in `ActionExecutionResult.actionId`
- **Returns**: Action status. `'pending'` means queued until the viewer is ready for it, `'executing'` means sent to the viewer with the answer not back yet (a search, a save), `'completed'` and `'failed'` come from the recorded result, and `'not-found'` covers unknown ids and results that have aged out (the component keeps the last 100). `'executing'` is reported since 26.8.0; earlier releases never returned it

```typescript
checkActionStatus(actionId: string) {
  const status = this.pdfViewer.getActionStatus(actionId);
  console.log(`Action ${actionId} status:`, status);
  return status;
}
```

### `getQueueStatus()`
- **Type**: `{ queuedActions: number; executedActions: number }`
- **Description**: Get current queue status
- **Returns**: Object with queue statistics: `queuedActions` is the number of actions waiting to run, `executedActions` the number of recorded results (at most 100)

```typescript
getQueueInfo() {
  const status = this.pdfViewer.getQueueStatus();
  console.log(`Queue status - Queued: ${status.queuedActions}, Executed: ${status.executedActions}`);
  return status;
}
```

### `clearActionQueue()`
- **Type**: `void`
- **Description**: Clear all queued actions and the recorded results. Promises of the dropped actions resolve with `success: false`

```typescript
clearQueue() {
  this.pdfViewer.clearActionQueue();
  console.log('Action queue cleared');
}
```

## Security Methods

### `setUrlValidation(enabled: boolean)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Enable or disable URL validation security feature
- **Parameters**: 
  - `enabled` - Whether to enable URL validation (default: true)
- **Returns**: Promise with execution result

```typescript
async toggleSecurity() {
  await this.pdfViewer.setUrlValidation(false);
  console.log('URL validation disabled');
}
```

### `dismissSecurityWarning()`
- **Type**: `void`
- **Description**: Dismiss the current security warning

```typescript
dismissWarning() {
  this.pdfViewer.dismissSecurityWarning();
  console.log('Security warning dismissed');
}
```

## Template Methods

### `getErrorTemplateData()`
- **Type**: `any`
- **Description**: Get data for error template context
- **Returns**: Error template data object: `{ errorMessage, errorName, errorClass }`, the same object `customErrorTpl` receives as its context

```typescript
getErrorData() {
  const errorData = this.pdfViewer.getErrorTemplateData();
  console.log('Error template data:', errorData);
  return errorData;
}
```

### `dismissError()`
- **Type**: `void`
- **Description**: Takes the error overlay away after a failed load, so the viewer underneath is usable again, for example to open another file. The built-in overlay's close button calls it; a [`customErrorTpl`](./component-inputs#customerrortpl) can call it too. The next failed load shows the overlay again. Added in 26.8.0

```html
<ng-template #errorTemplate let-errorMessage="errorMessage">
  <p>{{ errorMessage }}</p>
  <button (click)="pdfViewer.dismissError()">Close</button>
</ng-template>

<ng2-pdfjs-viewer #pdfViewer [pdfSrc]="src" [customErrorTpl]="errorTemplate"></ng2-pdfjs-viewer>
```

### `reloadViewer()`
- **Type**: `void`
- **Description**: Reload the viewer (alias for refresh)

```typescript
reload() {
  this.pdfViewer.reloadViewer();
  console.log('Viewer reloaded');
}
```

### `goBack()`
- **Type**: `void`
- **Description**: Go back in browser history. When there is no history entry to go back to, it calls `window.close()` instead

```typescript
navigateBack() {
  this.pdfViewer.goBack();
  console.log('Navigated back');
}
```

### `closeViewer()`
- **Type**: `void`
- **Description**: Close the viewer window by calling `window.close()`. Browsers only honor that for windows a script opened

```typescript
close() {
  this.pdfViewer.closeViewer();
  console.log('Viewer closed');
}
```

### `getIframeClasses()`
- **Type**: `string`
- **Description**: Returns the CSS class string for the viewer iframe: `ng2-pdfjs-viewer-iframe`, plus `has-border` when [`iframeBorder`](./component-inputs#iframeborder) asks for the default `1px solid #ccc` border (`true`, `1`, `"1"`, `"true"`, other numbers, or a string that isn't a valid CSS border). A custom border string such as `"2px solid #1976d2"` is applied as a style instead, without `has-border`. It is public because the component's own template calls it; applications rarely need it

```typescript
getClasses() {
  const classes = this.pdfViewer.getIframeClasses();
  console.log('Iframe classes:', classes);
  return classes;
}
```

## Complete Usage Example

```typescript
export class PdfViewerComponent {
  @ViewChild('pdfViewer') pdfViewer: any;

  // Core functionality
  async downloadPdf() {
    try {
      const result = await this.pdfViewer.triggerDownload();
      console.log('Download successful:', result);
    } catch (error) {
      console.error('Download failed:', error);
    }
  }

  async printPdf() {
    try {
      const result = await this.pdfViewer.triggerPrint();
      console.log('Print successful:', result);
    } catch (error) {
      console.error('Print failed:', error);
    }
  }

  async navigateToPage(pageNumber: number) {
    try {
      const result = await this.pdfViewer.setPage(pageNumber);
      console.log(`Navigated to page ${pageNumber}:`, result);
    } catch (error) {
      console.error('Navigation failed:', error);
    }
  }

  async changeZoom(zoomLevel: string) {
    try {
      const result = await this.pdfViewer.setZoom(zoomLevel);
      console.log(`Zoom changed to ${zoomLevel}:`, result);
    } catch (error) {
      console.error('Zoom change failed:', error);
    }
  }

  async rotateDocument(direction: 'cw' | 'ccw') {
    try {
      const result = await this.pdfViewer.triggerRotation(direction);
      console.log(`Document rotated ${direction}:`, result);
    } catch (error) {
      console.error('Rotation failed:', error);
    }
  }

  // Utility functions
  refreshViewer() {
    this.pdfViewer.refresh();
  }

  async sendCustomMessage(action: string, data: any) {
    try {
      const response = await this.pdfViewer.sendViewerControlMessage(action, data);
      return response;
    } catch (error) {
      console.error('Custom message failed:', error);
    }
  }

  // Queue management
  getQueueInfo() {
    const status = this.pdfViewer.getQueueStatus();
    console.log(`Queue: ${status.queuedActions} queued, ${status.executedActions} executed`);
    return status;
  }

  clearQueue() {
    this.pdfViewer.clearActionQueue();
  }
}
```

```html
<ng2-pdfjs-viewer
  #pdfViewer
  pdfSrc="assets/sample.pdf"
  (onDocumentLoad)="onDocumentLoad()"
  (onPageChange)="onPageChange($event)">
</ng2-pdfjs-viewer>

<!-- Control buttons -->
<div class="controls">
  <button (click)="downloadPdf()">Download</button>
  <button (click)="printPdf()">Print</button>
  <button (click)="navigateToPage(5)">Go to Page 5</button>
  <button (click)="changeZoom('150%')">Zoom 150%</button>
  <button (click)="rotateDocument('cw')">Rotate CW</button>
  <button (click)="refreshViewer()">Refresh</button>
  <button (click)="clearQueue()">Clear Queue</button>
</div>
```

## Method Categories

### Essential Methods
Methods you'll most commonly use:
- `triggerDownload()` - Download PDF
- `triggerPrint()` - Print PDF
- `setPage()` - Navigate pages
- `setZoom()` - Change zoom

### Navigation Methods
Methods for document navigation:
- `goToPage()` - Go to specific page
- `goToLastPage()` - Go to last page
- `triggerRotation()` - Rotate document

### View Methods
Methods for view customization:
- `setCursor()` - Change cursor mode
- `setScroll()` - Change scroll mode
- `setSpread()` - Change spread mode

### Utility Methods
Methods for advanced functionality:
- `refresh()` - Refresh viewer
- `sendViewerControlMessage()` - Send custom messages
- `getActionStatus()` - Check action status
- `getQueueStatus()` - Get queue info
- `clearActionQueue()` - Clear queue

## Annotation Persistence

### `getAnnotations()`
- **Type**: `Promise<any[]>`
- **Description**: Serialized state of every annotation created or modified in the editor — JSON-safe, ready to persist server-side

### `setAnnotations(annotations: any[])`
- **Type**: `Promise<{ restored: number; pending: number; rejected: number }>`
- **Description**: Restore annotations previously exported with `getAnnotations()`. Annotations for not-yet-rendered pages apply as those pages render (`pending`); items with an invalid `pageIndex` are skipped (`rejected`). Restore is additive — calling twice duplicates

```typescript
// Persist on save…
const annotations = await this.pdfViewer.getAnnotations();
await this.api.saveAnnotations(docId, annotations);

// …restore on reload
const saved = await this.api.loadAnnotations(docId);
const result = await this.pdfViewer.setAnnotations(saved);
console.log(`${result.restored} restored, ${result.pending} pending`);
```

### `getDocumentAsBlob()`
- **Type**: `Promise<Blob>`
- **Description**: The current document, including annotation edits and filled form fields, as a Blob, ready for upload or download. `contentProtection.blockDownload` doesn't affect it: it blocks the viewer's own save routes, not your code

## Search

### `search(query: string, options?: SearchOptions)`
- **Type**: `Promise<SearchResult>`
- **Description**: Programmatic full-text search. Resolves with totals, per-page match counts and pages containing matches; matches highlight in the viewer
- **Parameters**: `options` - `SearchOptions`: `{ caseSensitive?, entireWord?, highlightAll?, matchDiacritics? }`. `highlightAll` defaults to `true`
- **Returns**: `SearchResult`: `{ total, current: { page, matchIndex } | null, matchesPerPage, pagesWithMatches }`. `matchesPerPage[0]` is page 1; `pagesWithMatches` holds 1-based page numbers

### `searchNext()` / `searchPrevious()`
- **Type**: `Promise<SearchResult>`
- **Description**: Step through matches of the active search. Each call resolves with the updated `SearchResult`

### `clearSearch()`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Clear the active search and its highlights

## Forms

### `getFormData()`
- **Type**: `Promise<FormDataMap>`
- **Description**: Current AcroForm field values (field name → value), reflecting user edits. Resolves with `{}` for documents without form fields. Text fields and dropdowns are strings (a dropdown gives its export value), a checkbox is `true` or `false`, and a radio group is the export value of the selected button or `null`; parent nodes and push buttons are not keys. A multi-select list box returns an array, although `FormDataMap` says `string`. Forms didn't work in 26.6.0 and 26.7.0; this is the 26.8.0 behaviour

### `setFormField(name: string, value: string | boolean | null)`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Set a single form field programmatically. Use `true`/`false` for a checkbox, the export value for a radio group, and the export value or the display text for a dropdown. A name the document doesn't have resolves with `success: false` and `error: 'Unknown form field: <name>'`

## Text & AI

### `getDocumentText(from?: number, to?: number)`
- **Type**: `Promise<DocumentPageText[]>` (`{ page, text }[]`)
- **Description**: Extracted text per page (1-based, clamped). The foundation for bring-your-own-AI integrations. If the document is still loading, the call waits for it (up to 15 seconds) before extracting

### `aiAsk(question: string)`
- **Type**: `Promise<void>`
- **Description**: Ask the built-in AI panel a question programmatically. Requires `[aiAssistantConfig]`. The call does nothing when the question is blank, when a request is already running, or when no config is set. The answer appears in the panel; the Promise carries no value

## Read Aloud

### `startReadAloud(options?: { fromPage?: number; rate?: number })`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Read the document aloud with browser speech synthesis, sentence by sentence with in-page highlighting, from the given (or current) page

### `pauseReadAloud()` / `resumeReadAloud()` / `stopReadAloud()`
- **Type**: `Promise<ActionExecutionResult>`
- **Description**: Pause, resume, or stop reading. Progress arrives via `(onReadAloudStateChange)`

## Next Steps

- ⚙️ [**Component Inputs**](./component-inputs) - Configuration options
- 📤 [**Component Outputs**](./component-outputs) - Event handling
- 📚 [**Examples**](../examples/basic-usage) - Practical examples
- 🚀 [**Getting Started**](../getting-started) - Quick setup guide
