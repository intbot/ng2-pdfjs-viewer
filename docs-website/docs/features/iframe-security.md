# iframe Security

The component loads PDF.js in an iframe that carries a `sandbox` attribute. This page lists the tokens it sets, what the `iframeSandbox` input can add to them, and what the sandbox does and does not protect against.

## 🔒 Security Overview

Every viewer iframe gets the same seven sandbox tokens. They can't be removed. The `iframeSandbox` input can add up to three more from a fixed allowlist.

### Built-in Security Configuration

```html
<ng2-pdfjs-viewer pdfSrc="document.pdf"></ng2-pdfjs-viewer>
```

**Default sandbox tokens (always set):**
- `allow-forms`: form fields in a PDF
- `allow-scripts`: PDF.js is JavaScript, so the viewer page has to run scripts
- `allow-same-origin`: the component and the viewer page work together as same-origin documents
- `allow-modals`: the print dialog and other browser dialogs
- `allow-downloads`: the download button
- `allow-popups` and `allow-popups-to-escape-sandbox`: a link inside a PDF opens in a new tab that is not sandboxed

## 🛡️ What the Sandbox Does and Does Not Do

### It limits links and navigation
- Without a top-navigation token, a link or a navigation started inside the frame cannot replace the host page.
- Links inside a PDF open in a new tab by default (`externalLinkTarget` is `'blank'`).

### It is not a wall around the viewer code
- The viewer page is same-origin with your app and has both `allow-scripts` and `allow-same-origin`. Script running in that page can reach the parent document, so the sandbox is not a containment boundary against the PDF.js code itself.
- Chrome says the same in the console for every viewer: `An iframe which has both allow-scripts and allow-same-origin for its sandbox attribute can escape its sandboxing.` That warning is expected.

### Where protection against hostile PDFs comes from
- PDF.js's own parsing and rendering isolation. If that were bypassed, the sandbox attribute would not stop code in the viewer page from reaching your page.
- Keeping the package current, because each release bundles a specific PDF.js version. 26.5.0, for example, moved to a PDF.js with Mozilla's security fixes.

For Content Security Policy, see [Security Features](./security).

## ⚙️ Configuration Options

### Basic Usage

```html
<!-- Default sandbox tokens (always set) -->
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf">
</ng2-pdfjs-viewer>
```

### Adding Tokens with `iframeSandbox`

```html
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  iframeSandbox="allow-top-navigation-by-user-activation">
</ng2-pdfjs-viewer>
```

`iframeSandbox` takes a space-separated string and appends the tokens it accepts to the default seven. It accepts three: `allow-top-navigation-by-user-activation`, `allow-top-navigation` and `allow-presentation`. Every other token is ignored, including one that is already in the default list, and the console shows `ng2-pdfjs-viewer: ignoring sandbox tokens not in the allowlist:` followed by the names.

The value is read once, when the component's view is created. Set it in the template; changing it later does not update the iframe.

### iframe Border

```html
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  iframeBorder="2px solid #1976d2">
</ng2-pdfjs-viewer>
```

`iframeBorder` takes three kinds of value:

- `0`, `"0"`, `false`, `"false"`, `"none"`, `""`, `null` or `undefined`: no border. This is the default.
- `true`, `1`, `"1"` or `"true"`: the default border, `1px solid #ccc`.
- Any other string: used as the CSS `border` value, as in the example. A string the browser doesn't accept as a border, and any other number, falls back to `1px solid #ccc`.

The value is applied through a style binding, so it works under a Content-Security-Policy that blocks inline style attributes. Since 26.8.0; up to 26.7.0 `iframeBorder` was an on/off switch and a CSS string also gave the `1px solid #ccc` border.

> **Note**: The default sandbox tokens can't be reduced. `iframeSandbox` only adds to them.

## 📋 Sandbox Attributes Reference

### Default Tokens

| Token | What it allows |
|-----------|---------|
| `allow-forms` | Form fields in a PDF |
| `allow-scripts` | Scripts in the viewer page, which is how PDF.js runs |
| `allow-same-origin` | The viewer page keeps your app's origin, which the component relies on |
| `allow-modals` | The print dialog and other browser dialogs |
| `allow-downloads` | Downloads started from the viewer |
| `allow-popups` | Opening a new tab, used for links inside a PDF |
| `allow-popups-to-escape-sandbox` | That new tab is not sandboxed |

### Tokens `iframeSandbox` Accepts

| Token | What it allows | Note |
|-----------|---------|----------|
| `allow-top-navigation-by-user-activation` | The frame can navigate the host page after a user gesture such as a click | Prefer this one |
| `allow-top-navigation` | The frame can navigate the host page at any time | A document could redirect the whole page without a click. Use it with documents you fully trust |
| `allow-presentation` | The Presentation API | |

Anything else, `allow-pointer-lock` for example, is rejected.

## 🧪 Testing Security Configuration

To see what a viewer on your page ended up with, read the attribute in the browser console:

```typescript
document.querySelector('ng2-pdfjs-viewer iframe').getAttribute('sandbox');
```

With no `iframeSandbox` it returns the default list:

```text
allow-forms allow-scripts allow-same-origin allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox
```

Accepted extra tokens appear after it.

## 🚨 Common Issues and Solutions

### Issue: Forms, Download or Print Not Working

**Problem:** A form field, the download button or the print button does nothing.

**Solution:** The sandbox is not the cause. `allow-forms`, `allow-downloads` and `allow-modals` are in the default list, and `iframeSandbox` ignores them if you pass them again. Look at the browser console and at [Troubleshooting](../guides/troubleshooting) instead.

### Issue: A Link in the PDF Should Open in the Same Tab

**Problem:** Links inside the PDF open in a new tab, and you want them to navigate the host page.

**Solution:** Set `externalLinkTarget` to `'top'` and grant the matching sandbox token. Both are needed: the target tells PDF.js where to open the link, and the token lets the frame navigate the page.

```html
<ng2-pdfjs-viewer 
  pdfSrc="document.pdf"
  externalLinkTarget="top"
  iframeSandbox="allow-top-navigation-by-user-activation">
</ng2-pdfjs-viewer>
```

### Issue: "ignoring sandbox tokens not in the allowlist" in the Console

**Problem:** The console shows `ng2-pdfjs-viewer: ignoring sandbox tokens not in the allowlist:` and one or more token names.

**Solution:** Remove those names from `iframeSandbox`. Only the three tokens in the table above are accepted, and default tokens don't need to be repeated.

### Issue: "can escape its sandboxing" in the Console

**Problem:** Chrome warns that an iframe with both `allow-scripts` and `allow-same-origin` can escape its sandboxing.

**Solution:** Nothing to fix. The viewer needs both tokens, and the warning describes the limit explained near the top of this page: the sandbox is not a containment boundary against the viewer code.

## 🔍 Security Best Practices

### 1. Keep the Default
- The default tokens cover the stock viewer. Most apps never need `iframeSandbox`.

### 2. Add Top Navigation Only When You Need It
- Prefer `allow-top-navigation-by-user-activation`, which requires a click.
- Use `allow-top-navigation` only with documents you fully trust.

### 3. Don't Treat the Sandbox as Isolation
- Serve documents you are willing to hand to PDF.js, and control who can upload them on your server.

### 4. Stay Current
- Upgrade the package when a release bundles a newer PDF.js, and replace the `assets/pdfjs` folder with it.

## 📚 Related Documentation

- [Security Features Overview](./security) - Complete security guide
- [Component Inputs](../api/component-inputs) - All configuration options
- [Getting Started](../getting-started) - Quick setup guide
- [Examples](../examples/basic-usage) - Practical examples

## 🆘 Support

If you encounter security-related issues:

1. Check the [Common Issues](#-common-issues-and-solutions) section
2. Read the iframe's `sandbox` attribute in the browser console, as shown above
3. Check the console for the "ignoring sandbox tokens" warning
4. Open an issue on GitHub with details

Remember: Security is a shared responsibility. Always test your configuration and stay updated with security best practices.
