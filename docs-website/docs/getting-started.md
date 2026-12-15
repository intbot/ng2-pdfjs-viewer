---
description: "Add an Angular PDF viewer in minutes: install ng2-pdfjs-viewer, serve the bundled PDF.js assets via angular.json, and render your first document with one tag."
keywords: [angular pdf viewer setup, ng2-pdfjs-viewer install, pdf.js angular assets, angular pdf example]
---

# Getting Started

Three steps: install the package, serve the bundled PDF.js assets, and put one tag in a template.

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
prefer `npm install ng2-pdfjs-viewer --save`, add this entry yourself to the `assets` array of
your build target:

```json title="angular.json (build options)"
{
  "glob": "**/*",
  "input": "node_modules/ng2-pdfjs-viewer/pdfjs",
  "output": "/assets/pdfjs"
}
```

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

The `pdfSrc` property accepts a URL string, a `Blob`, a `Uint8Array` or an `ArrayBuffer`.

### Step 4: Add a PDF File

Where the file goes depends on when your app was created:

- **Created with Angular 18 or newer**: static files live in `public/`. Put the file at
  `public/assets/sample.pdf`. A new app has no `assets` folder there, so create it.
- **Created with Angular 17 or older**: put the file at `src/assets/sample.pdf`.

Both layouts serve it as `assets/sample.pdf`, the path used in step 3. If you are not sure which
one you have, look at the `assets` array of your build target in `angular.json`: it lists `public`
or `src/assets`. `ng add` appends the PDF.js entry to that same array and works with either
layout.

## That's It! 🎉

Your PDF viewer is now ready to use. The component will automatically:

- Load and display your PDF
- Show a loading spinner while loading
- Show PDF.js's message in an error box if the document can't load (`[showErrorOverlay]="false"` turns that off)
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
import { DocumentError } from 'ng2-pdfjs-viewer';

export class AppComponent {
  onDocumentLoad(pages: number) {
    console.log(`PDF loaded: ${pages} pages`);
  }

  onDocumentError(error: DocumentError) {
    console.error('Failed to load PDF:', error.name, error.message);
  }
}
```

```html title="app.component.html"
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  (onDocumentLoad)="onDocumentLoad($event)"
  (onDocumentError)="onDocumentError($event)">
</ng2-pdfjs-viewer>
```

`onDocumentLoad` carries the page count and fires once PDF.js has set the first view, so a page or zoom you set in the handler stays. Both are true since 26.8.0; 25.x to 26.7.0 emitted `undefined`.

## Common Issues

### PDF Not Loading?

1. **Check the file path**: Ensure your PDF is in the folder from step 4 (`public/assets/` or `src/assets/`) and that `pdfSrc` matches it
2. **Check browser console**: Look for any error messages
3. **Verify file size**: Large PDFs may take time to load
4. **A URL on another origin**: its server must send CORS headers that allow your app's origin. See [Loading documents](./features/loading-documents#url)

### Build Errors?

1. **Clear Angular cache**: `rm -rf .angular/cache`
2. **Reinstall dependencies**: `npm install`
3. **Check Angular version**: Ensure compatibility

### Production Issues?

**PDF viewer fails in production with `ViewerLoadError`**

This is caused by incorrect MIME types for `.mjs`, `.wasm` and `.ftl` files. Releases before 26.5.1 show it as a loading screen that never ends.

**Nginx configuration:**
```nginx
types {
    application/javascript  js mjs;
    application/wasm        wasm;
    text/plain             ftl;
}
```

**IIS configuration (web.config):**
```xml
<staticContent>
  <mimeMap fileExtension=".mjs" mimeType="application/javascript" />
  <mimeMap fileExtension=".wasm" mimeType="application/wasm" />
  <mimeMap fileExtension=".ftl" mimeType="text/plain" />
</staticContent>
```

**Why**: PDF.js 5 and later ships ES modules (`.mjs`), WebAssembly decoders (`.wasm`) and localization files (`.ftl`), and browsers refuse the first two when the server sends the wrong type. On IIS, a `mimeMap` for an extension the server already knows is an error: add a `<remove fileExtension=".wasm" />` line before it if yours does.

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
