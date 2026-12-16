---
title: "Angular PDF viewer annotations: highlight, draw, sign and save"
description: "Angular PDF viewer annotations in one tested component: turn on the editor, export annotations as JSON, restore them on reload and download the edited PDF."
sidebar_label: Annotations in Angular
keywords: [angular pdf viewer annotations, angular pdf annotation, angular pdf highlight text, angular pdf signature, save pdf annotations angular, pdf.js annotation editor angular, getAnnotations, setAnnotations]
---

# Angular PDF viewer annotations: highlight, draw, sign and save

This guide builds one component that lets a reader highlight text, add a text box, draw and sign
a PDF, keeps those annotations between visits, and downloads a copy of the PDF with them written
in. The reference for each input and method is [Annotation editing](../features/annotation-editing);
this page is the task from start to finish, with the details that only show up when you run it.

The component below was built in an Angular 22.3 app with ng2-pdfjs-viewer 26.8.0 (PDF.js
6.5.438) and run in headless Chrome. The test created a highlight, a text box, a drawing and a
typed signature with the mouse and keyboard, saved them, reloaded the page, checked that all four
came back, then opened the downloaded PDF in a second viewer. The payloads and numbers quoted
below come from that run.

## The component

```typescript title="src/app/review.ts"
import { Component, signal, viewChild } from '@angular/core';
import {
  AnnotationEditorMode,
  AnnotationEditorState,
  PdfJsViewerComponent,
  PdfJsViewerModule,
} from 'ng2-pdfjs-viewer';

const STORAGE_KEY = 'annotations:review.pdf';

@Component({
  selector: 'app-review',
  imports: [PdfJsViewerModule],
  template: `
    <nav>
      @for (tool of tools; track tool.mode) {
        <button [class.active]="mode() === tool.mode" (click)="mode.set(tool.mode)">
          {{ tool.label }}
        </button>
      }
      <button [disabled]="!unsaved()" (click)="saveAnnotations()">Save annotations</button>
      <button (click)="downloadPdf()">Download PDF</button>
      <span>{{ status() }}</span>
    </nav>

    <div style="height: 80vh">
      <ng2-pdfjs-viewer
        #viewer
        pdfSrc="assets/review.pdf"
        [(annotationEditor)]="mode"
        [enableSignatureEditor]="true"
        [pdfJsOptions]="viewerOptions"
        (onAnnotationEditorStateChange)="editorState($event)"
        (onDocumentLoad)="restore()">
      </ng2-pdfjs-viewer>
    </div>
  `,
})
export class Review {
  private readonly viewer = viewChild.required<PdfJsViewerComponent>('viewer');

  readonly tools: { mode: AnnotationEditorMode; label: string }[] = [
    { mode: 'none', label: 'Select' },
    { mode: 'highlight', label: 'Highlight' },
    { mode: 'freetext', label: 'Text' },
    { mode: 'ink', label: 'Draw' },
    { mode: 'signature', label: 'Sign' },
  ];

  // Read once when the viewer starts. The first colour is the default.
  readonly viewerOptions = { highlightEditorColors: 'green=#53FFBC,yellow=#FFFF98,pink=#FFCBE6' };

  readonly mode = signal<AnnotationEditorMode>('none');
  readonly unsaved = signal(false);
  readonly status = signal('');

  editorState(state: AnnotationEditorState) {
    if (state.hasSomethingToUndo) this.unsaved.set(true);
  }

  // Runs once per loaded document. setAnnotations() adds to what is there,
  // so calling it twice for one load would draw everything twice.
  async restore() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const { restored, pending } = await this.viewer().setAnnotations(JSON.parse(saved));
    this.status.set(`Restored ${restored + pending} annotations`);
  }

  async saveAnnotations() {
    const annotations = await this.viewer().getAnnotations();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(annotations));
    this.unsaved.set(false);
    this.status.set(`Saved ${annotations.length} annotations`);
  }

  async downloadPdf() {
    const blob = await this.viewer().getDocumentAsBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'review-annotated.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
```

`localStorage` stands in for your API so the example runs on its own. In a real app,
`saveAnnotations()` sends the array to your server and `restore()` reads it back; nothing else
changes. The setup is the one from [Display a PDF in Angular](./display-pdf-in-angular): the
assets entry in `angular.json`, a PDF at `public/assets/review.pdf`, and a parent with a height.
For Angular 16 to 18 changes (`standalone: true`, `*ngFor` instead of `@for`), see the table in
the [Angular 22 guide](./angular-22-standalone-signals#other-angular-versions).

## Turning the editor on

PDF.js's own editor buttons are in the viewer toolbar from the start: highlight, text, draw and
image. `showAnnotations` defaults to `true`, so you don't need to set anything to get them. Your
own buttons are optional. The sample has them because most apps want the tools next to their
Save button, not only inside the PDF toolbar.

`[(annotationEditor)]` is two-way. Setting the signal selects a tool in the viewer, and when the
reader picks a tool from PDF.js's toolbar, `annotationEditorChange` updates the signal. In the test
run, a click on PDF.js's pen button made the sample's own Draw button active.

| Value | Tool | Needs |
|---|---|---|
| `'none'` | No tool selected; the editor buttons stay in the toolbar | |
| `'highlight'` | Select text to highlight it | |
| `'freetext'` | Click to place a text box, then type | |
| `'ink'` | Freehand drawing | |
| `'stamp'` | Pick an image file and place it | |
| `'signature'` | Draw, type or upload a signature | `[enableSignatureEditor]="true"` |
| `'comment'` | Comments on annotations | `[enableCommentEditor]="true"` |

The type also has `'disable'`. In 26.8.0 setting it changes nothing (PDF.js refuses that mode and
the editor stays as it was), so don't use it to lock editing. See
[Showing annotations read-only](#showing-annotations-read-only) for what works.

`enableSignatureEditor` and `enableCommentEditor` are read once, when the viewer starts. Changing
either after the document has loaded reloads the viewer, and edits that weren't saved are lost.
Each one adds its button to PDF.js's toolbar: with `enableCommentEditor` on, the comment button
appeared in the test run, and with it off it didn't.

### Highlight colours

Pass the palette through `pdfJsOptions`, as the sample does. The list uses PDF.js's
`name=#hex` format, and the first colour is the one a new highlight gets: with green first, the
test run's highlight came back as `"color": [83, 255, 188]`, which is `#53FFBC`.

There is also a `highlightEditorColors` input. In 26.8.0 it reaches PDF.js after the viewer has
read its options: with the same list bound to that input, the palette stayed PDF.js's default
and the highlight came out yellow. Use `pdfJsOptions` until that changes.

Like the two `enable` inputs, `pdfJsOptions` is read at start-up, and the component compares it
by reference: a new object, even one with the same keys, reloads the viewer. Keep it in a field
or a constant, as the sample does, rather than returning a fresh object from a getter.

## What `getAnnotations()` returns

An array of plain objects, one per annotation the reader created or changed in the editor.
Typed arrays are converted to plain arrays, so `JSON.stringify` works on it directly. This is the
text box from the test run, exactly as exported:

```json
{
  "annotationType": 3,
  "pageIndex": 0,
  "rect": [336.80998535156255, 723.3302459716797, 423.2287353515626, 743.2239959716796],
  "rotation": 0,
  "structTreeParentId": null,
  "popupRef": "",
  "color": [0, 0, 0],
  "fontSize": 10,
  "value": "Approved by legal",
  "id": null
}
```

`pageIndex` counts from 0. `rect` is `[x1, y1, x2, y2]` in PDF points measured from the page's
bottom-left corner: the sample page is 792 points tall and the text box sits near its top.
`annotationType` is PDF.js's number for the tool. The four annotations in the test run had these
fields:

| Tool | `annotationType` | Fields beyond the common ones |
|---|---|---|
| Highlight | `9` | `color`, `opacity`, `thickness`, `quadPoints`, `outlines` |
| Text box | `3` | `color`, `fontSize`, `value` |
| Drawing | `15` | `color`, `opacity`, `thickness`, `paths` |
| Signature | `101` | `isSignature: true`, `lines`, `areContours`, `color`, `thickness`, `accessibilityData` |

The common fields are `annotationType`, `pageIndex`, `rect`, `rotation`, `popupRef` and
`structTreeParentId`. Treat each object as opaque data that you store and hand back to
`setAnnotations()`; the field names belong to PDF.js and can change when the engine is upgraded.
`id` was `null` on the new highlight, text box and drawing and absent on the signature, so if you
store annotations one row at a time, give them your own keys.

What the array leaves out:

- **Annotations that were already in the file.** The downloaded PDF from the test run, opened
  again, showed all four annotations, and `getAnnotations()` on it returned `[]`.
- **Form field values.** Those come from the [forms API](../features/forms).
- **Images placed with the image tool.** The image itself is dropped from the export (its bitmap
  can't be serialized), so a placed image does not come back through `setAnnotations()`. To keep
  one, save the PDF instead.

## Restoring with `setAnnotations()`

```typescript
const { restored, pending, rejected } = await this.viewer().setAnnotations(saved);
```

Call it from `(onDocumentLoad)`, which fires once for each document the viewer loads, including
after a new `pdfSrc` or `refresh()`. Each annotation is rebuilt on its page. `restored` counts the
ones drawn straight away, `pending` the ones whose page hasn't rendered yet (they appear when it
does), and `rejected` the ones whose `pageIndex` doesn't exist in this document. In the test run
the status line read "Restored 4 annotations", and the highlight, text box, drawing and signature
were all back on page 1.

Restoring adds; it doesn't replace. Calling `setAnnotations()` twice with the same array draws
everything twice, which is why the sample calls it only from `(onDocumentLoad)`.

On a large file served with range requests, `(onDocumentLoad)` waits for the whole file to
download, not just the first page. The [large files guide](./large-pdf-files) has the measured
difference.

## Saving the edited PDF

`getDocumentAsBlob()` asks PDF.js to write the annotations and any filled form fields into the
PDF and returns the bytes as a `Blob`. The sample turns it into a download; to upload it instead,
append the Blob to a `FormData` as in the
[feature page example](../features/annotation-editing#uploading-the-edited-document).

In the test run the 3-page source file was 2,458 bytes and the downloaded copy 19,738 bytes.
Opened in a second viewer, PDF.js drew the text box, highlight and drawing as FreeText, Highlight
and Ink annotations, and the signature as a Stamp annotation.

Whether to store the JSON, the PDF or both depends on what you need afterwards. The JSON keeps
annotations editable in this viewer. The PDF is the version anyone can open in any PDF reader,
but the annotations in it are no longer returned by `getAnnotations()`.

Don't assume the JSON is the smaller of the two. In the test run it was 61,405 bytes for four
annotations, three times the size of the PDF: the typed signature's outline alone took 48,212
bytes and the drawing 15,868, while the text box took 261.

## Listening for changes

`(onAnnotationEditorStateChange)` emits an `AnnotationEditorState` whenever the editor's state
changes: `isEditing`, `isEmpty`, `hasSomethingToUndo`, `hasSomethingToRedo` and
`hasSelectedEditor`. The sample uses `hasSomethingToUndo` to enable its Save button.

A text box counts once it is committed, for example when the reader switches to another tool. In
the test run, while "Typed then saved" was still being typed into a new text box, Save stayed
disabled.

`(annotationEditorChange)` is the other event, and `[(annotationEditor)]` already wires it up. It
reports the tool, not the annotations.

## Showing annotations read-only

To show a PDF with its annotations but no editing tools, hide the editor buttons and leave
`annotationEditor` unbound:

```html
<ng2-pdfjs-viewer [pdfSrc]="signedCopy" [showAnnotations]="false"></ng2-pdfjs-viewer>
```

With the downloaded file from the test run, the editor buttons were gone and the highlight, text
box, drawing and signature were all drawn on the page.

`showAnnotations` hides buttons; it is not a lock. When the same read-only viewer was given
`annotationEditor = 'ink'`, the drawing tool turned on, and the four annotations saved in the
file became editor objects again (the test counted a highlight, a text box, a drawing and a stamp
editor on the page). If readers must not change a document, make sure nothing in your app sets
`annotationEditor`, and keep the authoritative copy on your server.

## Limits

- **The tools are PDF.js 6.5's.** Its editor types are free text, highlight, image, drawing,
  signature and comment. There is no shape tool (rectangle, arrow, line) and no underline or
  strike-out tool. A highlight drawn freehand, rather than over selected text, is saved as an Ink
  annotation.
- **A signature is a picture, not a digital signature.** The reader draws, types or uploads a
  signature, and PDF.js saves what it looks like as a Stamp annotation. There is no certificate,
  no signer identity and no tamper evidence. For a legally binding signature, sign the PDF on a
  server with a signing service after you collect it.
- **No real-time collaboration.** The component never sends annotations anywhere.
  `getAnnotations()` is a snapshot and `setAnnotations()` only adds, so two people editing the same
  document need your server to merge their arrays and your app to reload the result.
- **The browser asks before leaving.** While the document holds any annotation, including restored
  ones, PDF.js asks the browser to confirm before the page unloads. In the test run, reloading the
  page after saving triggered that confirmation. Saving the JSON doesn't clear it.
- **Image annotations don't round-trip through JSON** (see above).

## Next

- [Annotation editing](../features/annotation-editing) is the reference for these inputs and
  methods, including `signatureStorage` for keeping saved signatures on your server.
- [Forms](../features/forms) covers form field values, which `getAnnotations()` leaves out.
- [Component methods](../api/component-methods) lists every method and what it returns.
