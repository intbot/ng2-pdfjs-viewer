# Security Features

ng2-pdfjs-viewer v25.x includes built-in security features to protect against common vulnerabilities in PDF viewer applications.

## 🔒 URL Validation

### Overview

The URL validation feature prevents unauthorized file parameter manipulation in external viewer mode. This addresses security concerns where users might modify the `file` parameter in the viewer URL to access arbitrary documents.

### How It Works

1. **Initial Load**: The component stores the original file URL when the viewer first loads
2. **Validation**: On subsequent page loads or URL changes, it compares the current file parameter with the stored original
3. **Protection**: If the URLs don't match, a security warning is triggered

### Basic Usage

```html
<!-- URL validation enabled by default -->
<ng2-pdfjs-viewer 
  pdfSrc="assets/document.pdf"
  [urlValidation]="true">
</ng2-pdfjs-viewer>
```

### Disable URL Validation

```html
<!-- Disable URL validation if needed -->
<ng2-pdfjs-viewer 
  pdfSrc="assets/document.pdf"
  [urlValidation]="false">
</ng2-pdfjs-viewer>
```

## 🎨 Custom Security Templates

### Overview

When URL manipulation is detected, you can display custom security warnings using Angular templates instead of default browser alerts.

### Basic Security Template

```html
<ng2-pdfjs-viewer 
  pdfSrc="assets/document.pdf"
  [urlValidation]="true"
  [customSecurityTpl]="securityTemplate">
</ng2-pdfjs-viewer>

<ng-template #securityTemplate let-warning="securityWarning">
  <div class="alert alert-warning" *ngIf="warning">
    <h4>⚠️ Security Warning</h4>
    <p>{{ warning.message }}</p>
    <p><strong>Original URL:</strong> {{ warning.originalUrl }}</p>
    <p><strong>Current URL:</strong> {{ warning.currentUrl }}</p>
    <button (click)="pdfViewer.dismissSecurityWarning()" class="btn btn-primary">
      Dismiss
    </button>
  </div>
</ng-template>
```

### Advanced Security Template

```html
<ng-template #advancedSecurityTemplate let-warning="securityWarning">
  <div class="security-overlay" *ngIf="warning">
    <div class="security-modal">
      <div class="security-header">
        <i class="fas fa-shield-alt"></i>
        <h3>Security Alert</h3>
      </div>
      <div class="security-body">
        <p>{{ warning.message }}</p>
        <div class="url-comparison">
          <div class="url-item">
            <label>Original:</label>
            <code>{{ warning.originalUrl }}</code>
          </div>
          <div class="url-item">
            <label>Current:</label>
            <code>{{ warning.currentUrl }}</code>
          </div>
        </div>
      </div>
      <div class="security-footer">
        <button (click)="pdfViewer.dismissSecurityWarning()" class="btn btn-secondary">
          Continue Anyway
        </button>
        <button (click)="reloadOriginalDocument()" class="btn btn-primary">
          Reload Original
        </button>
      </div>
    </div>
  </div>
</ng-template>
```

## 🔧 Programmatic Control

### Enable/Disable URL Validation

```typescript
import { Component, ViewChild } from '@angular/core';
import { PdfJsViewerComponent } from 'ng2-pdfjs-viewer';

@Component({
  template: `
    <ng2-pdfjs-viewer #pdfViewer pdfSrc="document.pdf"></ng2-pdfjs-viewer>
    <button (click)="toggleSecurity()">Toggle Security</button>
  `
})
export class MyComponent {
  @ViewChild('pdfViewer') pdfViewer!: PdfJsViewerComponent;

  async toggleSecurity() {
    // Toggle URL validation
    await this.pdfViewer.setUrlValidation(false);
  }
}
```

### Handle Security Warnings

```typescript
export class MyComponent {
  securityWarning: any = null;

  onSecurityWarning(warning: any) {
    this.securityWarning = warning;
    // Log to security monitoring system
    console.warn('Security violation detected:', warning);
  }

  dismissWarning() {
    this.pdfViewer.dismissSecurityWarning();
    this.securityWarning = null;
  }
}
```

## 🛡️ Security Best Practices

### 1. Enable URL Validation

Always enable URL validation for external viewer mode:

```html
<ng2-pdfjs-viewer 
  [externalWindow]="true"
  [urlValidation]="true">
</ng2-pdfjs-viewer>
```

### 2. Use Custom Templates

Provide user-friendly security warnings instead of relying on browser alerts:

```html
<ng2-pdfjs-viewer 
  [customSecurityTpl]="securityTemplate">
</ng2-pdfjs-viewer>
```

### 3. Monitor Security Events

Log security violations for monitoring and analysis:

```typescript
onSecurityWarning(warning: any) {
  // Send to security monitoring service
  this.securityService.logViolation(warning);
}
```

### 4. Validate File Sources

Always validate PDF sources on the server side:

```typescript
// Server-side validation
if (!isValidPdfSource(requestedFile)) {
  throw new Error('Invalid PDF source');
}
```

## 🔍 Debugging Security Issues

### Console Warnings

When URL validation fails, check the browser console for warnings:

```
🚨 Security Warning: Unauthorized file access detected. The file URL has been tampered with.
```

### Security Warning Data

The security warning object contains:

```typescript
interface SecurityWarning {
  message: string;        // Human-readable warning message
  originalUrl: string;    // The original file URL
  currentUrl: string;     // The current (modified) file URL
}
```

## 📋 API Reference

### Inputs

| Input | Type | Default | Description |
|-------|------|---------|-------------|
| `urlValidation` | `boolean` | `true` | Enable/disable URL validation |
| `customSecurityTpl` | `TemplateRef<any>` | `undefined` | Custom security warning template |

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `setUrlValidation(enabled: boolean)` | `Promise<ActionExecutionResult>` | Enable/disable URL validation |
| `dismissSecurityWarning()` | `void` | Dismiss the current security warning |

### Properties

| Property | Type | Description |
|----------|------|-------------|
| `securityWarning` | `SecurityWarning \| null` | Current security warning data |

## 🚨 Security Considerations

### What URL Validation Protects Against

- ✅ **File Parameter Manipulation** - Prevents users from changing the `file` parameter
- ✅ **Unauthorized Document Access** - Blocks access to documents not intended for the user
- ✅ **Phishing Attacks** - Prevents malicious URLs from being loaded

### What URL Validation Doesn't Protect Against

- ❌ **Server-Side Vulnerabilities** - Always validate file access on the server
- ❌ **XSS Attacks** - Use proper Angular sanitization
- ❌ **CSRF Attacks** - Implement proper CSRF protection
- ❌ **File Content Validation** - Validate PDF content separately

### Additional Security Measures

1. **Server-Side Validation** - Always validate file access permissions
2. **Content Security Policy** - Implement CSP headers (see the CSP section below for what the component needs)
3. **HTTPS Only** - Use HTTPS in production
4. **File Type Validation** - Validate PDF files on upload
5. **Access Control** - Implement proper user authentication and authorization

## 🔐 Content Security Policy (CSP) Compliance

### Overview

Two documents are involved, and a strict policy treats them differently.

The **viewer page** inside the iframe works under `style-src 'self'`. Its styles come from external CSS files, class toggles, `element.style.setProperty()` and, for `customCSS`, a constructable stylesheet.

The **component in your page** needs a nonce. Like every Angular component with styles, it has its container, spinner and overlay styles added to your page as a `<style>` element. Under `style-src 'self'` without a nonce the browser blocks that element, the console shows `Applying inline style violates the following Content Security Policy directive`, and the viewer collapses to 150 pixels tall, the default height of an iframe. The PDF still loads inside it.

### CSP Compliance Features

- ✅ **External Stylesheets** - The viewer page's static styles are loaded from external CSS files
- ✅ **CSS Custom Properties** - Dynamic styling via `element.style.setProperty()`
- ✅ **CSS Classes** - Visibility and layout via class toggles
- ✅ **Constructable stylesheet for `customCSS`** - CSP doesn't restrict it, so no nonce is needed (since 26.5.0)

The one exception is the component's own styles in your page: Angular adds them as a `<style>` element, so a strict `style-src` needs Angular's `ngCspNonce`.

### Using with Strict CSP

Put the same nonce in `style-src` and in Angular's `ngCspNonce` attribute on your root element. Your server has to generate a new nonce for each response:

```html
<!-- Your index.html -->
<meta http-equiv="Content-Security-Policy" 
      content="default-src 'self'; 
               style-src 'self' 'nonce-RANDOM'; 
               script-src 'self';">

<app-root ngCspNonce="RANDOM"></app-root>
```

With that in place the component's styles apply and the viewer keeps its height. The same policy without the nonce is the collapsed case described above.

An inline `style` attribute is blocked by a strict `style-src` too, nonce or not. Give the viewer's wrapper its height from a class in a stylesheet:

```html
<div class="pdf-box">
  <ng2-pdfjs-viewer pdfSrc="document.pdf"></ng2-pdfjs-viewer>
</div>
```

```css
/* styles.css */
.pdf-box { height: 800px; }
```

A `pdfSrc` URL on another origin is downloaded by the component from your page (since 26.8.0), so `connect-src`, or `default-src` when there is no `connect-src`, has to list that origin. A same-origin URL and a `data:` URL need nothing extra.

A policy in a `<meta>` tag covers your page only. If you send the policy as an HTTP header on every response, the viewer page receives it as well, on top of the policy PDF.js ships in that page. [Troubleshooting](../guides/troubleshooting#content-security-policy) lists what the header then has to allow.

### Custom CSS with CSP

Since 26.5.0, `customCSS` works under a strict CSP with no extra setup. The viewer applies it
as a constructable stylesheet (`document.adoptedStyleSheets`), the same way PDF.js 6.4 adds its
own print styles, and CSP doesn't restrict those. The `cspNonce` input is ignored now.

```typescript
customCSS = '.page { box-shadow: 0 4px 8px rgba(0,0,0,0.2); }';
```

Up to 26.4.x, `customCSS` used an inline `<style>` element, so a strict CSP needed a matching
`cspNonce`. One limit of constructable stylesheets: `@import` rules inside `customCSS` don't load.

:::tip
Check the browser console for CSP violations after you change your policy, and check that the viewer still has its full height.
:::

## 🚨 Reporting Security Vulnerabilities

We take security seriously and encourage responsible disclosure of security vulnerabilities.

### 🔒 Private Vulnerability Reporting

**Please do NOT report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

Instead, please report security vulnerabilities privately by:

- **📧 Email**: [codehippie1@gmail.com](mailto:codehippie1@gmail.com)
- **🔒 GitHub Security**: [Report a vulnerability](https://github.com/intbot/ng2-pdfjs-viewer/security/policy)
- **📋 Security Policy**: [Full Security Policy](https://github.com/intbot/ng2-pdfjs-viewer/security/policy)

### 📝 What to Include

When reporting a vulnerability, please include:

- **Description**: Clear description of the vulnerability
- **Steps to Reproduce**: Detailed steps to reproduce the issue
- **Impact Assessment**: Potential impact and affected components
- **Environment**: Browser, Angular version, ng2-pdfjs-viewer version
- **Proof of Concept**: If applicable, include a minimal reproduction case
- **Suggested Fix**: If you have ideas for a fix, please share them

### 🏆 Security Hall of Fame

We recognize security researchers who help improve ng2-pdfjs-viewer security. Contributors will be acknowledged in our security policy and documentation.

For complete security guidelines and reporting procedures, see our [Security Policy](https://github.com/intbot/ng2-pdfjs-viewer/security/policy).
