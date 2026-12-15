# Installation

This guide covers different ways to install and set up ng2-pdfjs-viewer in your Angular project.

## NPM Installation (Recommended)

### Install the Package

```bash
npm install ng2-pdfjs-viewer --save
```

### Verify Installation

Check that the package is installed correctly:

```bash
npm list ng2-pdfjs-viewer
```

You should see output similar to:
```
your-app@1.0.0 /path/to/your-app
└── ng2-pdfjs-viewer@26.8.0
```

## Production Deployment

### Nginx Configuration

For production deployments using nginx, configure MIME types for PDF.js ES modules:

```nginx
# Add to your nginx.conf or site configuration
types {
    application/javascript  js mjs;
    text/plain             ftl;
}
```

### IIS Configuration (Windows Server)

For production deployments using IIS, add to your `web.config`:

```xml
<configuration>
  <system.webServer>
    <staticContent>
      <mimeMap fileExtension=".mjs" mimeType="application/javascript" />
      <mimeMap fileExtension=".ftl" mimeType="text/plain" />
    </staticContent>
  </system.webServer>
</configuration>
```

**Why this is needed**: PDF.js v5+ uses `.mjs` files (ES modules) and `.ftl` files (localization). Without proper MIME type configuration, web servers serve these files with incorrect content-type headers, causing the PDF viewer to crash during loading in production environments.

**Symptoms**: Everything works locally but the viewer fails in production. Since 26.5.1 the component stops the spinner and reports it through `(onDocumentError)` with `name: 'ViewerLoadError'` (26.8.0 adds the likely cause to the message); earlier releases stay stuck at the loading screen.

## Angular Version Compatibility

The current release, 26.8.0, needs Angular 16 or newer. Its peer range is `>=16`, and npm stops the install on anything older.

| Your Angular | What to install | PDF.js engine |
|----------------|---------------|-------|
| **16 to 22** | `ng2-pdfjs-viewer@latest` | 6.5.438 |
| **15** | `ng2-pdfjs-viewer@15.0.0`, or upgrade Angular first | 2.2.171 |
| **14** | `ng2-pdfjs-viewer@14.0.0`, or upgrade Angular first | 2.2.171 |
| **13** | `ng2-pdfjs-viewer@13.2.2`, or upgrade Angular first | 2.2.171 |

:::note
The library is built and tested on Angular 22, and checked on a stock Angular 16 app. The three older releases in the table keep an old app building on the 2019 PDF.js 2.2.171 engine, nothing more: new fixes go into the current release. [Upgrading from 20.x](./migration/overview) covers the move.
:::

## Module Import

### Standard Import

```typescript title="app.module.ts"
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@NgModule({
  imports: [
    BrowserModule,
    PdfJsViewerModule
  ],
  // ... rest of your module
})
export class AppModule { }
```

### Standalone Components

```typescript title="app.component.ts"
import { Component } from '@angular/core';
import { PdfJsViewerModule } from 'ng2-pdfjs-viewer';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PdfJsViewerModule],
  template: `
    <ng2-pdfjs-viewer pdfSrc="assets/sample.pdf">
    </ng2-pdfjs-viewer>
  `
})
export class AppComponent { }
```

## Alternative Installation Methods

### Yarn

```bash
yarn add ng2-pdfjs-viewer
```

### PNPM

```bash
pnpm add ng2-pdfjs-viewer
```

## Development Setup

If you're contributing to the library or want to use the latest development version:

### Clone the Repository

```bash
git clone https://github.com/intbot/ng2-pdfjs-viewer.git
cd ng2-pdfjs-viewer
```

### Install Dependencies

```bash
npm install
```

### Build the Library

```bash
cd lib
npm run build
```

### Link for Local Development

```bash
# In the lib directory
npm link

# In your project directory
npm link ng2-pdfjs-viewer
```

## Troubleshooting Installation

### Common Issues

#### Peer Dependency Warnings

If you see peer dependency warnings:

```bash
npm install --legacy-peer-deps
```

#### Angular Version Conflicts

For older Angular versions, you might need to use the `--force` flag:

```bash
npm install ng2-pdfjs-viewer --force
```

#### TypeScript Errors

Ensure you're using a compatible TypeScript version:

```bash
npm install typescript@~5.0.0 --save-dev
```

### Clear Cache

If you encounter build issues:

```bash
# Clear npm cache
npm cache clean --force

# Clear Angular cache
rm -rf .angular/cache

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

## Verification

### Test Installation

Create a simple test to verify everything is working:

```typescript title="test.component.ts"
import { Component } from '@angular/core';

@Component({
  selector: 'app-test',
  template: `
    <ng2-pdfjs-viewer 
      pdfSrc="assets/sample.pdf"
      [showSpinner]="true">
    </ng2-pdfjs-viewer>
  `
})
export class TestComponent { }
```

Put any PDF at that path in your app first. A file on your own origin keeps the test free of CORS: a URL on another site only loads when that server sends CORS headers for your origin (since 26.8.0; 25.0.0 to 26.7.0 refuse it either way).

### Check Browser Console

Open your browser's developer tools and check for:
- ✅ No error messages
- ✅ PDF loads successfully
- ✅ All resources load correctly

## Next Steps

Once installation is complete:

1. 🚀 [**Getting Started**](./getting-started) - Basic usage
2. 📚 [**Examples**](./examples/basic-usage) - Code examples
3. ⚙️ [**Configuration**](./features/overview) - Customization options
4. 📖 [**API Reference**](./api/component-inputs) - Complete API

## Need Help?

- 🐛 [**Installation Issues**](https://github.com/intbot/ng2-pdfjs-viewer/issues)
- 💬 [**Community Support**](https://github.com/intbot/ng2-pdfjs-viewer/discussions)
- 📧 [**Email the maintainer**](mailto:codehippie1@gmail.com?subject=ng2-pdfjs-viewer)
- 📚 [**Documentation**](./intro) - Full documentation
