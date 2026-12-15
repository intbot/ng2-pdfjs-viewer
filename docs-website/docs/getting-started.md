---
description: "Add an Angular PDF viewer in minutes: install ng2-pdfjs-viewer, serve the bundled PDF.js assets via angular.json, and render your first document with one tag."
keywords: [angular pdf viewer setup, ng2-pdfjs-viewer install, pdf.js angular assets, angular pdf example]
---

# Getting Started

Get ng2-pdfjs-viewer up and running in your Angular application in just a few minutes.

## Prerequisites

- **Angular**: 16.0+ (built and tested on Angular 22; also checked on a stock Angular 16 app)
- **Node.js**: 18.0+ (for your app's tooling; newer Angular versions require newer Node)
- **TypeScript**: 5.0+

:::note Browser support
The bundled PDF.js 6.x targets current browsers and uses JavaScript features that only arrived in Safari 18.4. The package fills those in with polyfills, so Safari and iOS 17 and later can run it (tested on real devices from iOS 17.0 to 18.5). Safari and iOS 16 or older can't run PDF.js 6.x at all (Mozilla's own legacy build needs Safari 17 too). There the viewer stops loading and fires `onDocumentError` with `name: 'UnsupportedBrowser'`, so your app decides what those users see; see [error handling](./features/loading-documents.md#error-handling).
:::

## Installation

### Step 1: Install the Package

```bash
ng add ng2-pdfjs-viewer
```

`ng add` installs the package and adds the PDF.js assets entry to your `angular.json`. If you
prefer `npm install ng2-pdfjs-viewer --save`, add the assets entry yourself (shown below).

### Step 2: Import the Module

Add `PdfJsViewerModule` to your Angular module:

```typescript title="app.module.ts"
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

import { AppComponent } from './app.component';

@NgModule({
  declarations: [AppComponent],
  imports: [
    BrowserModule,
    PdfJsViewerModule  // Add this line
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }
```

### Step 3: Use in Your Component

```html title="app.component.html"
<ng2-pdfjs-viewer 
  pdfSrc="assets/sample.pdf" 
  [showSpinner]="true">
</ng2-pdfjs-viewer>
```

The `pdfSrc` property accepts URLs (strings), Blob objects, or Uint8Array byte arrays.

### Step 4: Add a PDF File

Place a PDF file in your `src/assets/` folder (e.g., `sample.pdf`).

## That's It! 🎉

Your PDF viewer is now ready to use. The component will automatically:

- Load and display your PDF
- Show a loading spinner while loading
- Handle errors gracefully
- Provide full PDF.js functionality

## Next Steps

### Basic Configuration

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  [showSpinner]="true"
  [theme]="'light'"
  [showToolbar]="true"
  [showSidebar]="true">
</ng2-pdfjs-viewer>
```

### Event Handling

```typescript title="app.component.ts"
export class AppComponent {
  onDocumentLoad() {
    console.log('PDF loaded successfully!');
  }

  onDocumentError(error: any) {
    console.error('Failed to load PDF:', error);
  }
}
```

```html title="app.component.html"
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  (onDocumentLoad)="onDocumentLoad()"
  (onDocumentError)="onDocumentError($event)">
</ng2-pdfjs-viewer>
```

## Common Issues

### PDF Not Loading?

1. **Check the file path**: Ensure your PDF is in `src/assets/`
2. **Check browser console**: Look for any error messages
3. **Verify file size**: Large PDFs may take time to load
4. **CORS issues**: Ensure your server allows PDF access

### Build Errors?

1. **Clear Angular cache**: `rm -rf .angular/cache`
2. **Reinstall dependencies**: `npm install`
3. **Check Angular version**: Ensure compatibility

### Production Issues?

**PDF viewer stuck at loading screen in production**

This is caused by incorrect MIME types for `.mjs` and `.ftl` files.

**Nginx configuration:**
```nginx
types {
    application/javascript  js mjs;
    text/plain             ftl;
}
```

**IIS configuration (web.config):**
```xml
<staticContent>
  <mimeMap fileExtension=".mjs" mimeType="application/javascript" />
  <mimeMap fileExtension=".ftl" mimeType="text/plain" />
</staticContent>
```

**Why**: PDF.js v5+ uses ES modules (`.mjs`) and localization files (`.ftl`) that need proper MIME type configuration.

## What's Next?

- 🎨 [**Features Overview**](./features/overview) - Explore all available features
- 📚 [**Examples**](./examples/basic-usage) - See more code examples
- 🎨 [**Theming Guide**](./features/theming) - Customize appearance
- 📖 [**API Reference**](./api/component-inputs) - Complete API documentation

## Need Help?

- 🐛 [**Report Issues**](https://github.com/intbot/ng2-pdfjs-viewer/issues)
- 💬 [**Ask Questions**](https://github.com/intbot/ng2-pdfjs-viewer/discussions)
- 📧 [**Email the maintainer**](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer)
- 🎯 [**Live Demo**](https://demo.angularpdf.com/)
