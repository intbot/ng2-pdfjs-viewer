import FaqJsonLd from '@site/src/components/FaqJsonLd';

# Frequently Asked Questions (FAQ)

<FaqJsonLd />

Common questions and answers about ng2-pdfjs-viewer. This FAQ is compiled from recurring GitHub issues and Stack Overflow questions.

## 🔀 Choosing and switching

### How is ng2-pdfjs-viewer different from ng2-pdf-viewer?

They are two different packages with similar names. `ng2-pdf-viewer` renders pages onto a canvas inside your component and leaves the toolbar, search and sidebar to you; `ng2-pdfjs-viewer` embeds the full Mozilla PDF.js viewer, so the toolbar, thumbnails, search, form filling, annotation editor and printing come with it. Since December 2026 both ship PDF.js 6.5.438, so the engine is not what separates them. If you only need pages drawn inside your own UI, `ng2-pdf-viewer` is the smaller choice. If you want the viewer's interface, see [Coming from ng2-pdf-viewer](./migration/from-ng2-pdf-viewer) for the input and event mapping. For these two side by side with ngx-extended-pdf-viewer, EmbedPDF, `pdfjs-dist` and the commercial SDKs, see [Choosing an Angular PDF viewer](./guides/choosing-an-angular-pdf-viewer).

## 🔐 Authentication & CORS

### How do I handle CORS issues with AWS S3 or external domains?

**Problem**: A PDF on S3, a CDN, or any other domain does not load when its URL is passed to `pdfSrc`.

**Cause**: Since 26.8.0 the component downloads a URL on another origin itself, with `fetch()` from your page, and hands the viewer a blob. That is an ordinary cross-origin request, so it fails when the server sends no CORS headers for your app's origin: `(onDocumentError)` fires with `name: 'FetchError'` and a message naming the missing `Access-Control-Allow-Origin` header. A Content-Security-Policy on your app also has to allow that origin in `connect-src`. From 25.0.0 to 26.7.0 the bundled PDF.js viewer refuses any URL on another origin before making a request (the console shows `file origin does not match viewer's`), whatever headers the server sends, and a pre-signed URL is refused the same way.

**Solution**: Let the bucket allow `GET` from your app's origin, then pass the URL (pre-signed or not) to `pdfSrc` as it is. The whole file is downloaded before the viewer shows the first page, and `(onProgress)` reports the download. On 25.0.0 to 26.7.0, fetch the file in your app and pass the bytes as a `Blob`, `Uint8Array` or `ArrayBuffer`, as in the second snippet; the same CORS rule applies to that fetch.

```xml
<!-- S3 CORS Configuration -->
<CORSConfiguration>
  <CORSRule>
    <AllowedOrigin>https://your-domain.com</AllowedOrigin>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
  </CORSRule>
</CORSConfiguration>
```

```typescript
const response = await fetch(signedUrl);
this.pdfViewer.pdfSrc = await response.blob();
this.pdfViewer.refresh();
```

**Alternatives**: Set `[httpHeaders]` on the tag when the request needs headers; the component does the same fetch with them, with the same CORS requirement. Or serve the file through your own backend, on your app's origin, which needs no CORS at all and lets the viewer stream it.

**References**: [#9](https://github.com/intbot/ng2-pdfjs-viewer/issues/9), [Stack Overflow](https://stackoverflow.com/questions/72260393/signed-url-from-s3-to-display-pdf-in-angular-using-ng2-pdfjs-viewer)

---

### How do I add authentication headers (JWT, Bearer tokens)?

**Problem**: PDF endpoint requires Authorization header, but can't pass headers directly to `pdfSrc`.

**Solution**: Fetch PDF through your HTTP client, then pass Blob:

```typescript
export class MyComponent {
  downloadPdf() {
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.token}`
    });
    
    this.http.get('https://api.example.com/pdf', { 
      headers, 
      responseType: 'blob' 
    }).subscribe(blob => {
      this.pdfViewer.pdfSrc = blob;
      this.pdfViewer.refresh();
    });
  }
}
```

**References**: [#121](https://github.com/intbot/ng2-pdfjs-viewer/issues/121), [#123](https://github.com/intbot/ng2-pdfjs-viewer/issues/123), [#94](https://github.com/intbot/ng2-pdfjs-viewer/issues/94)

---

### How do I enable fullscreen when viewer and PDF are from different domains?

**Problem**: Fullscreen doesn't work when using CDN for viewer files and different domain for PDF.

**Workaround**: Currently requires adding `allowfullscreen` attribute to iframe (feature request pending).

**References**: [#141](https://github.com/intbot/ng2-pdfjs-viewer/issues/141)

---

## 🎨 UI Customization

### How do I hide the toolbar completely?

**Problem**: Want to show only PDF content without any controls.

**Solution**: Use CSS to hide the toolbar:

```typescript
// Component
customCSS = `
  #toolbarContainer {
    display: none !important;
  }
  #viewerContainer {
    top: 0 !important;
  }
`;
```

```html
<ng2-pdfjs-viewer 
  [pdfSrc]="pdfSrc"
  [customCSS]="customCSS">
</ng2-pdfjs-viewer>
```

**Alternative**: Hide individual sections:
```html
<ng2-pdfjs-viewer 
  [showOpenFile]="false"
  [showDownload]="false"
  [showPrint]="false"
  [showViewBookmark]="false"
  [showFullScreen]="false">
</ng2-pdfjs-viewer>
```

**References**: [#133](https://github.com/intbot/ng2-pdfjs-viewer/issues/133), [#89](https://github.com/intbot/ng2-pdfjs-viewer/issues/89)

---

### How do I remove iframe border or make PDF full width?

**Solution 1** - Remove border:
```css
/* Global styles.css */
ng2-pdfjs-viewer iframe {
  border: none !important;
}
```

**Solution 2** - Full width:
```typescript
customCSS = `
  #mainContainer {
    min-width: unset !important;
  }
  .page {
    max-width: 100% !important;
  }
`;
```

**References**: [#116](https://github.com/intbot/ng2-pdfjs-viewer/issues/116), [#132](https://github.com/intbot/ng2-pdfjs-viewer/issues/132), [#136](https://github.com/intbot/ng2-pdfjs-viewer/issues/136)

---

### How do I prevent sidebar from opening/flickering randomly?

**Problem**: Sidebar sometimes opens automatically or flickers on load.

**Solution**: Control sidebar in `onDocumentLoad`:
```typescript
loadComplete() {
  this.pdfViewer.PDFViewerApplication.pdfSidebar.close();
}
```

```html
<ng2-pdfjs-viewer 
  (onDocumentLoad)="loadComplete()"
  viewerId="myViewer">
</ng2-pdfjs-viewer>
```

**References**: [#166](https://github.com/intbot/ng2-pdfjs-viewer/issues/166)

---

### How do I enable hand tool by default?

**Solution**:
```typescript
loadComplete() {
  const app = this.pdfViewer.PDFViewerApplication;
  app.pdfCursorTools.switchTool(1); // 0 = text selection, 1 = hand tool
}
```

**References**: [#163](https://github.com/intbot/ng2-pdfjs-viewer/issues/163)

---

## 🔄 Lifecycle & Initialization

### Why doesn't onDocumentLoad fire when viewer is hidden?

**Problem**: Using `*ngIf` or `[hidden]` prevents events from firing.

**Solutions**:

1. **Use visibility instead of display:none**:
```html
<div [style.visibility]="isLoading ? 'hidden' : 'visible'">
  <ng2-pdfjs-viewer (onDocumentLoad)="loadComplete()"></ng2-pdfjs-viewer>
</div>
```

2. **Use opacity**:
```html
<div [style.opacity]="isLoading ? 0 : 1">
  <ng2-pdfjs-viewer (onDocumentLoad)="loadComplete()"></ng2-pdfjs-viewer>
</div>
```

3. **Keep viewer mounted, hide with CSS**:
```css
.hidden-viewer {
  position: absolute;
  left: -9999px;
  visibility: hidden;
}
```

**Why**: iframe needs to be in DOM and visible for postMessage to work.

Since 26.8.0 a viewer that loads inside a `display: none` container (a closed tab, a collapsed panel) gets the right zoom and page when it is shown, and `onScaleChange` and `onPageChange` fire again at that moment. On 26.7.0 and earlier it came up at the wrong zoom.

**References**: [#167](https://github.com/intbot/ng2-pdfjs-viewer/issues/167), [Stack Overflow](https://stackoverflow.com/questions/70925900/angular-ng2-pdfjs-viewer-not-getting-initialized-when-used-within-ngif-div)

---

### How do I display an empty viewer when no file is provided?

**Solution**: Since 26.8.0, leave `pdfSrc` empty: the viewer area stays empty, with no spinner, and the document loads when you set a source. On 26.7.0 and earlier an empty `pdfSrc` shows a "Loading PDF..." spinner that never stops, so render the viewer only once you have a source:

```typescript
export class MyComponent {
  pdfSrc: string | Blob | null = null;
  showViewer = false;
  
  loadPdf(url: string) {
    this.pdfSrc = url;
    this.showViewer = true;
  }
}
```

```html
<ng2-pdfjs-viewer 
  *ngIf="showViewer && pdfSrc"
  [pdfSrc]="pdfSrc">
</ng2-pdfjs-viewer>
```

**References**: [Stack Overflow](https://stackoverflow.com/questions/58136515/how-to-display-empty-ng2-pdfjs-viewer-when-no-file-provided)

---

### How do I clear/reset the viewer or load a new PDF?

**Solution**: Update `pdfSrc` and call `refresh()`:

```typescript
loadNewPdf(newUrl: string) {
  this.pdfViewer.pdfSrc = newUrl;
  this.pdfViewer.refresh();
}

clearViewer() {
  this.pdfViewer.pdfSrc = null;
  // Or hide the component
  this.showViewer = false;
}
```

**References**: [#90](https://github.com/intbot/ng2-pdfjs-viewer/issues/90)

---

## 📱 Mobile & Print

### Why don't Print and Download work on mobile devices?

**Problem**: Print/Download buttons don't work on iPhone, iPad, or Android.

**Cause**: Browser limitations on mobile devices restrict iframe print/download functionality.

**Workarounds**:

1. **Download**: Use native download via anchor tag:
```typescript
downloadPdf() {
  const link = document.createElement('a');
  link.href = this.pdfUrl;
  link.download = 'document.pdf';
  link.click();
}
```

2. **Print**: Open the PDF in its own tab and print from there. An `externalWindow` viewer shows nothing inline and opens only when you call `refresh()` from a tap or click.
```html
<ng2-pdfjs-viewer #popout pdfSrc="assets/document.pdf" [externalWindow]="true"></ng2-pdfjs-viewer>
<button (click)="popout.refresh()">Open to print</button>
```

**References**: [#177](https://github.com/intbot/ng2-pdfjs-viewer/issues/177)

---

### How do I improve print quality (resolution)?

**Problem**: Printed PDFs have low quality (150 DPI).

**Solution**: The bundled PDF.js prints at 150 DPI by default. Raise it with the `pdfJsOptions` input, which passes `printResolution` to PDF.js when the viewer starts. There is no need to edit any PDF.js file.

```html
<ng2-pdfjs-viewer
  [pdfSrc]="pdfSrc"
  [pdfJsOptions]="{ printResolution: 300 }">
</ng2-pdfjs-viewer>
```

**References**: [#179](https://github.com/intbot/ng2-pdfjs-viewer/issues/179)

---

## 🎯 Advanced Features

### How do I trigger download from an external button?

**Problem**: Want custom download button without reload.

**Solution**: Access PDFViewerApplication directly:

```typescript
@ViewChild('pdfViewer') pdfViewer: PdfJsViewerComponent;

downloadPdf() {
  this.pdfViewer.PDFViewerApplication.download();
}
```

```html
<button (click)="downloadPdf()">Download</button>
<ng2-pdfjs-viewer 
  #pdfViewer
  [showDownload]="false"
  viewerId="myViewer">
</ng2-pdfjs-viewer>
```

**References**: [#103](https://github.com/intbot/ng2-pdfjs-viewer/issues/103)

---

### How do I capture click or mouse events on the PDF?

**Solution**: Access canvas elements after document loads:

```typescript
loadComplete() {
  const pages = this.pdfViewer.PDFViewerApplication.pdfViewer._pages;
  
  pages.forEach((page, index) => {
    page.canvas.addEventListener('click', (event) => {
      console.log(`Clicked on page ${index + 1}`, {
        x: event.offsetX,
        y: event.offsetY
      });
    });
  });
}
```

**Note**: Text layer sits above canvas by default. Disable it for better event handling:
```typescript
customCSS = `.textLayer { pointer-events: none; }`;
```

**References**: [#107](https://github.com/intbot/ng2-pdfjs-viewer/issues/107), [#153](https://github.com/intbot/ng2-pdfjs-viewer/issues/153), [#128](https://github.com/intbot/ng2-pdfjs-viewer/issues/128)

---

### How do I search content and navigate to results?

**Solution**: Use PDFViewerApplication's findController:

```typescript
searchPdf(query: string) {
  const app = this.pdfViewer.PDFViewerApplication;
  app.findController.executeCommand('find', {
    query: query,
    highlightAll: true,
    caseSensitive: false
  });
}

findNext() {
  this.pdfViewer.PDFViewerApplication.findController.executeCommand('findagain', {
    query: this.lastQuery,
    findPrevious: false
  });
}
```

**References**: [#113](https://github.com/intbot/ng2-pdfjs-viewer/issues/113)

---

### How do I remember the last page viewed (bookmarks)?

**Solution**: Listen to page changes and store in localStorage:

```typescript
loadComplete() {
  const app = this.pdfViewer.PDFViewerApplication;
  
  // Restore last page
  const lastPage = localStorage.getItem('pdf_last_page');
  if (lastPage) {
    app.page = parseInt(lastPage);
  }
  
  // Track page changes
  app.eventBus.on('pagechanging', (e) => {
    localStorage.setItem('pdf_last_page', e.pageNumber);
  });
}
```

**References**: [#138](https://github.com/intbot/ng2-pdfjs-viewer/issues/138)

---

### How do I open multiple PDFs side-by-side in new windows?

**Problem**: One `externalWindow` viewer keeps loading every PDF into the same window.

**Solution**: Use one `externalWindow` viewer per document and call `refresh()` on each from its own click. A viewer reuses the window it opened, so two viewers give you two windows. The window is named by `target`, not by `viewerId`: leave `target` unset or give each viewer its own name. Two viewers with the same `target` name share one window.

```html
<!-- First PDF -->
<ng2-pdfjs-viewer
  #first
  [pdfSrc]="pdf1"
  [externalWindow]="true"
  target="pdf-left">
</ng2-pdfjs-viewer>

<!-- Second PDF -->
<ng2-pdfjs-viewer
  #second
  [pdfSrc]="pdf2"
  [externalWindow]="true"
  target="pdf-right">
</ng2-pdfjs-viewer>

<button (click)="first.refresh()">Open first PDF</button>
<button (click)="second.refresh()">Open second PDF</button>
```

If two viewers do share a `target` name, the one that loads last takes the window over, and calls on the other resolve with `success: false`.

Since 26.8.0, inputs, outputs, methods and two-way bindings reach an external window (26.7.0 and earlier sent it nothing but the document). Custom toolbar and sidebar templates, page overlays and the AI panel still stay out of the pop-up. For two documents side by side inside your page, see [Multiple viewers on one page](./guides/multiple-viewers). Window options and reuse rules are in [External window](./features/external-window).

**References**: [#174](https://github.com/intbot/ng2-pdfjs-viewer/issues/174)

---

### How do I load password-protected PDFs?

**Problem**: PDFs with password protection don't load.

**Current Status**: Not directly supported via component attribute.

**Workaround**: PDF.js will show native password prompt. To pre-populate password, you'd need to modify PDF.js source or handle via backend (decrypt/proxy).

**References**: [#165](https://github.com/intbot/ng2-pdfjs-viewer/issues/165)

---

### How do I add a watermark to the PDF?

**Solution**: Add watermark overlay using CSS:

```typescript
customCSS = `
  .page::after {
    content: "CONFIDENTIAL";
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-45deg);
    font-size: 72px;
    color: rgba(255, 0, 0, 0.2);
    pointer-events: none;
    z-index: 9999;
  }
`;
```

**Note**: This is visual only - doesn't modify the actual PDF file.

**References**: [#104](https://github.com/intbot/ng2-pdfjs-viewer/issues/104)

---

### How do I load PDFs offline or from IndexedDB (PWA)?

**Problem**: Loading Blob from IndexedDB fails offline on iOS Safari.

**Solution**: Ensure you load as Uint8Array instead of Blob:

```typescript
// IndexedDB retrieval
const pdfData = await db.getPdf(id); // Returns ArrayBuffer
const uint8Array = new Uint8Array(pdfData);

this.pdfViewer.pdfSrc = uint8Array;
this.pdfViewer.refresh();
```

**References**: [#129](https://github.com/intbot/ng2-pdfjs-viewer/issues/129)

---

## 🐛 Common Errors & Troubleshooting

### What is `viewerId` and when do I need it?

**Answer**: You never need it for the viewer to work. Every viewer gets an id on its own (`ng2-pdfjs-viewer-ID1`, `ng2-pdfjs-viewer-ID2` and so on), and events such as `onDocumentLoad` and `onPageChange` fire with or without one.

```html
<!-- Both of these fire onDocumentLoad -->
<ng2-pdfjs-viewer
  pdfSrc="assets/a.pdf"
  (onDocumentLoad)="loadComplete()">
</ng2-pdfjs-viewer>

<ng2-pdfjs-viewer
  viewerId="contract"
  pdfSrc="assets/b.pdf"
  (onDocumentLoad)="loadComplete()">
</ng2-pdfjs-viewer>
```

**What it does**: The id is added to the viewer frame's URL as a `viewerId` query parameter and printed by `diagnosticLogs`. Set one when you want to tell viewers apart in the browser's dev tools, in your logs or in an end-to-end test. Since 26.8.0 the value is URL-encoded, so any characters work; on 26.7.0 and earlier it went into the URL as written and a `#` or `&` broke the viewer URL, so keep it to letters, digits, hyphens and underscores there. It does not name the window of an `externalWindow` viewer; `target` does.

**Why events don't need it**: The component and its iframe exchange `postMessage` messages and match them by window (`event.source`), not by id. That also keeps several viewers on one page apart; see [Multiple viewers on one page](./guides/multiple-viewers).

**References**: [#134](https://github.com/intbot/ng2-pdfjs-viewer/issues/134)

---

### Error: "offsetParent is not set -- cannot scroll"

**Problem**: Console shows scroll error, PDF may not display properly.

**Cause**: Viewer rendered in hidden container or Bootstrap/Material components with `display: none`.

PDF.js logs this message when it tries to scroll inside a viewer that has no layout yet. Since 26.8.0 the component sets the zoom and page again when the hidden viewer is shown, so the message alone is harmless. On 26.7.0 and earlier the viewer kept the wrong zoom; keep it out of `display: none` there.

**Solution** (26.7.0 and earlier):
```css
/* Don't use display: none, use visibility */
.pdf-container {
  visibility: visible; /* or hidden */
}

/* Ensure parent has layout */
.pdf-wrapper {
  position: relative;
  width: 100%;
  height: 600px;
}
```

**References**: [#171](https://github.com/intbot/ng2-pdfjs-viewer/issues/171)

---

### Why does viewer scroll vertically on load randomly?

**Problem**: PDF sometimes loads scrolled down instead of at top.

**Cause**: Browser scroll position restored or PDF has internal open action.

**Solution**: Force scroll to top after load:
```typescript
loadComplete() {
  const container = this.pdfViewer.PDFViewerApplication.pdfViewer.container;
  container.scrollTop = 0;
}
```

**References**: [#95](https://github.com/intbot/ng2-pdfjs-viewer/issues/95)

---

### Why does `diagnosticLogs="false"` still show logs?

**Problem**: Console still shows a line that ends with the PDF.js version, such as "(PDF.js: 6.5.438 [...])", for each document.

**Cause**: Some logs are from PDF.js core, not controlled by the component.

**Workaround**: These are informational and safe to ignore in production builds.

**References**: [#97](https://github.com/intbot/ng2-pdfjs-viewer/issues/97)

---

## 📄 Document Loading

### Why does my Blob/Uint8Array not load or show wrong PDF?

**Problem**: Loading PDF from Blob shows TypeError or loads wrong document.

**Solution** (Fixed in latest version): Ensure you're loading in `ngAfterViewInit`:

```typescript
@ViewChild('pdfViewer') pdfViewer: PdfJsViewerComponent;

ngAfterViewInit() {
  this.http.get(url, { responseType: 'blob' }).subscribe(blob => {
    this.pdfViewer.pdfSrc = blob;
    this.pdfViewer.refresh();
  });
}
```

**References**: [#283](https://github.com/intbot/ng2-pdfjs-viewer/issues/283)

---

### How do I load PDFs from Google Drive or redirect URLs?

**Problem**: Google Drive URLs return HTML redirect page instead of PDF.

**Solution**: Use direct download link format:
```typescript
// ❌ Wrong - Sharing link
const url = 'https://drive.google.com/file/d/FILE_ID/view';

// ✅ Correct - Direct download
const url = 'https://drive.google.com/uc?export=download&id=FILE_ID';
```

**Better**: Download via backend to avoid CORS:
```typescript
this.http.get('/api/proxy-drive-pdf?id=' + fileId, { 
  responseType: 'blob' 
}).subscribe(blob => {
  this.pdfViewer.pdfSrc = blob;
  this.pdfViewer.refresh();
});
```

**References**: [#175](https://github.com/intbot/ng2-pdfjs-viewer/issues/175)

---

## 🖨️ Print & Download

### How do I customize the download behavior or filename?

**Solution**: Intercept download and handle manually:

```typescript
@ViewChild('pdfViewer') pdfViewer: PdfJsViewerComponent;

customDownload() {
  const blob = new Blob([this.pdfData], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'my-custom-filename.pdf';
  link.click();
  URL.revokeObjectURL(link.href);
}
```

```html
<ng2-pdfjs-viewer 
  [showDownload]="false"
  [pdfSrc]="pdfSrc">
</ng2-pdfjs-viewer>
<button (click)="customDownload()">Download PDF</button>
```

**References**: [#103](https://github.com/intbot/ng2-pdfjs-viewer/issues/103), [Stack Overflow](https://stackoverflow.com/questions/56381542/print-preview-using-pdfjs-and-angular-7)

---

## 🎨 Customization Examples

### How do I customize icons or toolbar buttons?

**Solution**: Use `customCSS` to override button icons:

```typescript
customCSS = `
  #print::before {
    content: url('data:image/svg+xml;base64,YOUR_ICON_BASE64');
  }
  
  /* Or use Font Awesome */
  #download::before {
    content: "\f019"; /* FontAwesome download icon */
    font-family: "Font Awesome 5 Free";
  }
`;
```

**References**: [Stack Overflow](https://stackoverflow.com/questions/71859564/cannot-customize-the-icons-using-ng2-pdfjs-viewer)

---

### How do I use custom Worker URL?

**Problem**: Need to use custom or CDN-hosted PDF worker.

**Solution**: The current release has no separate setting for the worker. The viewer loads it from `build/pdf.worker.mjs` inside the viewer folder, and nothing in the package reads a `window.pdfWorkerSrc` variable. To serve your own copy, host a complete PDF.js folder on your app's origin and point `viewerFolder` at it:

```html
<ng2-pdfjs-viewer
  viewerFolder="assets/my-pdfjs"
  [pdfSrc]="pdfSrc">
</ng2-pdfjs-viewer>
```

The folder has to stay on the same origin as your app, so a worker on a CDN host is not supported.

**References**: [#101](https://github.com/intbot/ng2-pdfjs-viewer/issues/101)

---

## 🔧 Configuration & Setup

### Can I change the PDFJS folder location?

**Yes**: Use `viewerFolder` attribute:

```html
<ng2-pdfjs-viewer 
  [viewerFolder]="'/custom-path/pdfjs'"
  [pdfSrc]="pdfSrc">
</ng2-pdfjs-viewer>
```

**Important**: Ensure path is in `angular.json` assets:
```json
{
  "assets": [
    { "glob": "**/*", "input": "custom-path/pdfjs", "output": "/custom-path/pdfjs" }
  ]
}
```

**References**: [#120](https://github.com/intbot/ng2-pdfjs-viewer/issues/120)

---

### How do I disable text layer or annotation layer?

**Solution**: Use CSS to hide layers:

```typescript
customCSS = `
  .textLayer {
    display: none !important;
  }
  
  .annotationLayer {
    display: none !important;
  }
`;
```

**Why**: Reduces memory usage and improves performance for large PDFs.

**References**: [#85](https://github.com/intbot/ng2-pdfjs-viewer/issues/85)

---

## 🌐 Cross-Browser & Production

### Why doesn't PDF load in production (Nginx/IIS) but works locally?

**Problem**: PDFs work in `ng serve` but fail in production with 404 or MIME type errors.

**Solution**: Configure MIME types for `.mjs` and `.ftl` files. The component reports these failures through `(onDocumentError)`: `ViewerLoadError` for a script with the wrong MIME type (since 26.5.1), and, since 26.8.0, `ViewerAssetsError` with a `reason` when the viewer page itself is missing, which used to leave a spinner running.

**Nginx**:
```nginx
http {
  types {
    application/javascript mjs;
    text/plain ftl;
  }
}
```

**IIS** (`web.config`):
```xml
<staticContent>
  <mimeMap fileExtension=".mjs" mimeType="application/javascript" />
  <mimeMap fileExtension=".ftl" mimeType="text/plain" />
</staticContent>
```

**References**: [#276](https://github.com/intbot/ng2-pdfjs-viewer/issues/276), [Installation Guide](./installation#production-deployment)

---

### Why doesn't fullscreen work in Firefox?

**Problem**: Fullscreen button doesn't appear or doesn't work in Firefox.

**Cause**: Browser-specific fullscreen API differences.

**Workaround**: Ensure `showFullScreen` input is set and test with latest browser:
```html
<ng2-pdfjs-viewer [showFullScreen]="true"></ng2-pdfjs-viewer>
```

**References**: [#111](https://github.com/intbot/ng2-pdfjs-viewer/issues/111)

---

## 📚 Additional Resources

### Still need help?

- 🐛 [Report Issues](https://github.com/intbot/ng2-pdfjs-viewer/issues)
- 💬 [GitHub Discussions](https://github.com/intbot/ng2-pdfjs-viewer/discussions)
- 📧 [Email the maintainer](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer)
- 📖 [Full Documentation](./intro)
- 🎯 [Live Demo](https://demo.angularpdf.com/)
- 📚 [PDF.js Documentation](https://mozilla.github.io/pdf.js/)

---

### Common Stack Overflow Questions

- [Signed URL from S3](https://stackoverflow.com/questions/72260393/signed-url-from-s3-to-display-pdf-in-angular-using-ng2-pdfjs-viewer)
- [Cannot customize icons](https://stackoverflow.com/questions/71859564/cannot-customize-the-icons-using-ng2-pdfjs-viewer)
- [Viewer not initializing within ngIf](https://stackoverflow.com/questions/70925900/angular-ng2-pdfjs-viewer-not-getting-initialized-when-used-within-ngif-div)
- [IE11 unexpected server response](https://stackoverflow.com/questions/58292812/ng2-pdfjs-viewer-internet-explorer-11-unexpected-server-response-500-while-ret)
- [Display empty viewer](https://stackoverflow.com/questions/58136515/how-to-display-empty-ng2-pdfjs-viewer-when-no-file-provided)
- [Print preview](https://stackoverflow.com/questions/56381542/print-preview-using-pdfjs-and-angular-7)
- [Integrating PDFjs in Angular](https://stackoverflow.com/questions/54746448/integrating-pdfjs-in-angular)
