# Content Protection

Discourage casual copying of documents: block the print and download paths, disable text selection, and stamp a watermark on every page — all from a single `[contentProtection]` input.

:::warning Deterrence, not DRM
Content protection is **client-side deterrence, not digital rights management**. The PDF bytes still travel to the user's browser, and a determined user can always retrieve them — from the network tab, devtools, or a script. Use these options to discourage casual copying and to mark documents as confidential, not to enforce access control. Real protection happens on the server: authentication, time-limited signed URLs, and not serving the document to users who shouldn't have it.
:::

## The contentProtection Input

`[contentProtection]` takes a `ContentProtectionConfig`:

```typescript
interface ContentProtectionConfig {
  blockPrint?: boolean;
  blockDownload?: boolean;
  disableTextSelection?: boolean;
  watermark?: WatermarkConfig | null;
}
```

```typescript
export class MyComponent {
  protection: ContentProtectionConfig = {
    blockPrint: true,
    blockDownload: true,
    disableTextSelection: true,
    watermark: {
      text: 'CONFIDENTIAL',
    },
  };
}
```

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/confidential.pdf"
  [contentProtection]="protection">
</ng2-pdfjs-viewer>
```

:::note Version
This page describes 26.8.0 and later. In 26.7.0 content protection was incomplete: the flags didn't hide the print and download buttons at load or stay in force after a reload, and `blockDownload` left some save routes open.
:::

### Blocking print and download

- **`blockPrint: true`** hides the print button from the moment the document loads, and blocks the print path inside the viewer: Ctrl+P (Cmd+P on a Mac) and the viewer's `window.print` route.
- **`blockDownload: true`** hides the download button and stops every route PDF.js saves the document by: the toolbar buttons, Ctrl+S, a save action inside the PDF, `triggerDownload()` and `[downloadOnLoad]`.

While a flag is on, `triggerPrint()` or `triggerDownload()` resolves with `success: false` and an `error` that names the flag, so your own print or download button can tell the user why nothing happened:

```typescript
const result = await this.viewer.triggerDownload();
if (!result.success) {
  console.warn(result.error); // "Download is blocked by contentProtection (blockDownload)"
}
```

`getDocumentAsBlob()` isn't affected. It is your app's own call, so you can still save the document (with its annotations and form values) to your server while the reader can't download it.

Setting either flag hides the matching toolbar button; you don't need to set `showPrint`/`showDownload` as well. The two inputs don't override each other: a button shows only when both allow it, so `blockPrint: false` doesn't bring back a print button that `[showPrint]="false"` hides, and the reverse.

### Disabling text selection

`disableTextSelection: true` prevents selecting page text, and a copy or cut of whatever is still selected in the pages (select-all, for example) is stopped as well. Text in the toolbar, in form fields and in dialogs copies as usual. Note this also affects legitimate uses of selection, and screen readers that rely on the text layer still read the document. It stops the casual select-and-copy, nothing more.

### After a reload

All three flags and the watermark stay in force after `refresh()` and after a new `pdfSrc`: every load of the viewer gets the current `contentProtection` value again. Changing `[showToolbar]` or `[showSidebar]` at runtime doesn't undo `[chromeless]` either.

## Watermarks

The `watermark` field renders a repeating text watermark on every page, including pages that render lazily as the user scrolls:

```typescript
interface WatermarkConfig {
  text: string;        // required
  color?: string;      // CSS color, default '#888888'
  opacity?: number;    // 0..1, default 0.25
  fontSize?: string;   // CSS font-size, default '48px'
  rotation?: number;   // degrees, default -35
}
```

```typescript
protection: ContentProtectionConfig = {
  watermark: {
    text: `CONFIDENTIAL — ${this.user.email}`,
    color: '#c0392b',
    opacity: 0.15,
    fontSize: '36px',
    rotation: -30,
  },
};
```

Per-user watermarks (name, email, timestamp) are a classic deterrent for leaked screenshots. To remove the watermark at runtime, set `watermark: null` in a new config object.

The watermark is drawn in the viewer UI — it is **not baked into the PDF bytes**, so a downloaded copy of the original file does not carry it (another reason to pair it with `blockDownload`).

## Lighter Option: Hiding Toolbar Buttons

If you only want a cleaner UI — not active blocking — hide the buttons individually instead:

```html
<ng2-pdfjs-viewer
  pdfSrc="assets/sample.pdf"
  [showDownload]="false"
  [showPrint]="false">
</ng2-pdfjs-viewer>
```

This removes the affordances but doesn't block keyboard shortcuts or programmatic paths the way `contentProtection` does: `triggerPrint()` and `triggerDownload()` still work. Both `showDownload` and `showPrint` default to `true`.

## Related

- [Loading Documents](./loading-documents) — authenticated loading and signed URLs (the server-side half of protection)
- [Security Features](./security)
- [iframe Security](./iframe-security)
- [Component Inputs](../api/component-inputs)
