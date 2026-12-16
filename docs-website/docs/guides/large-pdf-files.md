---
title: "Large PDF files in Angular: range requests and measured load times"
description: "Angular PDF performance with large files: measured first-page times for a 50 MB, 500-page PDF with range requests, from another origin and as a Blob."
sidebar_label: Large PDF files
keywords: [angular pdf viewer large files, angular pdf performance, angular large pdf, angular pdf slow loading, pdf.js range requests angular, accept-ranges pdf, angular pdf streaming, pdf.js disableAutoFetch angular]
---

# Large PDF files in Angular: range requests and measured load times

For a big PDF, where the file comes from matters more than anything you set on the component.
Served from your app's own origin by a server that supports HTTP range requests, a 50.6 MB,
500-page test file showed its first page after 1.9 seconds on a 50 Mbit/s connection. The same
file from another origin, as a `Blob`, or from a server without range support took 9.5 to 10.3
seconds, because the whole file arrived first.

That speed has costs, and one of them depends on how the PDF was written. This page gives the
measurements first, then what to do with them.

## How it was measured

- **Files.** Two generated PDFs, each with 500 pages of text plus about 100 KB of image data per
  page: 50,580,404 bytes with the pages grouped in a page tree of 50 nodes of 10 pages, and
  50,575,064 bytes with all 500 pages listed in one flat `/Kids` array. Neither was linearized.
- **App.** An Angular 22.3 production build with ng2-pdfjs-viewer 26.8.0 from npm (PDF.js
  6.5.438) and `[rememberLastView]="false"`.
- **Server.** A Node server on the same machine, sending `Accept-Ranges: bytes` and no
  compression. "Another origin" was a second port with CORS headers.
- **Browser.** Headless Chrome through puppeteer, 1280 × 900, cache disabled, a fresh browser
  context for each run, three runs per case, median shown.
- **Network.** Unthrottled (local), and Chrome's network emulation at 50 Mbit/s down with 20 ms
  latency.
- **Timer.** From navigation start to PDF.js's `pagerendered` event for page 1. Bytes are
  Chrome's count for the PDF's URL.

It is one machine, a local server and a headless browser. Real networks add latency, proxies
and compression, so read the ratios, not the exact seconds.

## Results

At 50 Mbit/s with 20 ms latency, using the file with the grouped page tree unless noted:

| Source | First page | Downloaded before page 1 | Range requests before page 1 | Downloaded in total | `onDocumentLoad` |
|---|---|---|---|---|---|
| URL on your origin, server supports ranges | 1.9 s | 4.0 to 4.6 MB | 11 | 80.4 to 80.9 MB | 14.5 s |
| URL on your origin, no range support | 10.3 s | 50.6 MB | 0 | 50.6 MB | 10.1 s |
| URL on another origin (CORS) | 9.8 s | 50.6 MB | 0 | 50.6 MB | 9.7 s |
| `Blob` (the app fetched the file first) | 9.5 s | 50.6 MB | 0 | 50.6 MB | 9.5 s |
| URL on your origin with ranges, flat page tree | 9.6 s | 45.4 to 51.5 MB | 498 to 500 | 83.2 to 83.3 MB | 15.2 s |

Unthrottled, all on one machine:

| Source | First page |
|---|---|
| URL on your origin, server supports ranges | 1.14 s |
| URL on your origin, no range support | 1.48 s |
| URL on another origin (CORS) | 0.87 s |
| `Blob` | 1.10 s |
| URL on your origin with ranges, flat page tree | 2.77 s |

When the network is not the bottleneck, range requests buy nothing: the whole file came off the
local server in 0.3 to 0.5 seconds, and the cross-origin route was the quickest. At 50 Mbit/s it
is the other way round.

## Serve big files from your own origin, with range support

PDF.js only switches to range requests when it can see, on a URL the viewer loads itself:

- a `Content-Length` header,
- `Accept-Ranges: bytes`,
- no `Content-Encoding` (a gzip or brotli response is downloaded whole), and
- a file larger than 128 KB, twice its 64 KB request size.

Check a deployed file with curl. A server that supports ranges answers `206 Partial Content` with
a `Content-Range` header:

```bash
curl -sI -H "Range: bytes=0-99" https://your-app.example.com/files/report.pdf
```

"Loads itself" rules out three sources. A URL on another origin (loadable since 26.8.0), and any
URL loaded with `httpHeaders` or `withCredentials`, is downloaded by the component with `fetch()`
and handed to the viewer as a `Blob`; [Loading documents](../features/loading-documents) explains
why. A `Blob`, `Uint8Array` or `ArrayBuffer` you bind is already in memory. In all three cases
nothing is drawn until every byte has arrived.

If your files live in S3 or on a CDN, a path on your own origin that proxies the file and passes
the `Range` header through should behave like the first row of the table. That setup was not part
of this measurement; what matters is that the browser sees the headers above on your origin.

## What range loading costs

**More bytes, not fewer.** PDF.js keeps a normal download of the whole file running and adds range
requests for the parts it needs sooner. After the first page, the viewer also sets up every page,
and page objects the main download hasn't reached yet are fetched by range too. At 50 Mbit/s the
grouped file used 455 to 463 range requests in all, and the browser downloaded about 80 MB for a
50.6 MB file. If your users pay for data, that is the trade.

PDF.js has options to change this (`disableAutoFetch`, `disableStream`, `disableRange`), but
26.8.0 doesn't pass them on. They are not in the `pdfJsOptions` allowlist, and a test with
`[pdfJsOptions]="{ disableAutoFetch: true }"` left PDF.js's own value at `false`, without a
console message.

**`onDocumentLoad` waits for the whole file.** It fires on PDF.js's `documentloaded` event, which
comes only after the download completes: 14.5 s in the first row, against 1.9 s for the first page.
Calls that need the document wait for the same moment, because the component queues them until
then. That includes `setPage()`, `search()`, `getAnnotations()` and the `[page]` input.

For a start page, put it in the URL instead. PDF.js reads a `#page=` fragment when it sets up the
first view:

```html
<!-- page 250 appeared at 2.9 to 3.4 s in two runs at 50 Mbit/s -->
<ng2-pdfjs-viewer pdfSrc="/files/report.pdf#page=250"></ng2-pdfjs-viewer>

<!-- page 250 appeared at 15.1 s, after the whole file -->
<ng2-pdfjs-viewer pdfSrc="/files/report.pdf" [page]="250"></ng2-pdfjs-viewer>
```

**Page-render events start late, too.** The component begins relaying PDF.js's render events at the
same `documentloaded` moment. In the runs above, `(onPageRendered)` never reported page 1 for a
range-loaded file (12 runs), and it missed page 1 in 7 of the 18 other runs. Don't use it to time
the first page.

## How the file is built matters

The flat-tree row is the surprise in the table: range support, yet no faster than downloading the
whole file. The reason is in PDF.js. Before it opens a document it checks that the last page can
be read, and to find the last page it walks the page tree. When all 500 pages hang off one
`/Kids` array, it has to read every page object on the way, and those objects are spread across
the file. That was 472 to 477 range requests (about 31 MB) before the first page without
throttling, and 498 to 500 (32.6 to 32.8 MB) at 50 Mbit/s. With the pages grouped ten to a node,
PDF.js skips whole groups using each node's `/Count`, and the first page needed 11 range requests
(0.71 MB) in all.

If your own code generates the PDFs, write the page tree in groups like that. Linearized ("fast
web view") files were not part of this test. In the PDF.js source, linearization supplies the page
count, but the last-page check still runs.

## Rendering and memory

PDF.js draws the pages you can see and keeps a buffer of recently drawn ones. The buffer holds 10
pages, or twice the number of visible pages plus one if that is more. Pages pushed out of it are
destroyed, canvas included. Scrolling the 500-page file one page at a time through pages 1 to 80
never left more than 10 page canvases in the viewer.

The other limit is per page. PDF.js caps the pixels it draws for one page at the smaller of two
numbers: `maxCanvasPixels` (33,554,432 by default on desktop browsers, 5,242,880 on iOS and
Android) and about three times the screen's own pixel count. A page that would need more is
rendered at a lower resolution. `maxCanvasPixels` is in the `pdfJsOptions` allowlist, and a value
set there reached PDF.js's page viewer in a test run:

```html
<ng2-pdfjs-viewer
  pdfSrc="/files/drawings.pdf"
  [pdfJsOptions]="{ maxCanvasPixels: 4194304 }">
</ng2-pdfjs-viewer>
```

On a typical desktop screen the screen-based cap is already the lower one, so the option only
changes something when you set it below that. I would only do so if memory is a measured problem
on your users' devices; the price is softer pages at high zoom.

Two thresholds in PDF.js apply to very long documents. Above 5,000 pages it stops setting up
every page in advance, and above 10,000 pages it switches to showing one page at a time.

## When range loading isn't an option

Sometimes it isn't: the PDF needs a bearer token, or it sits behind a signed URL on another host.
Then the whole file downloads before the first page, and these help:

- **Show progress.** `(onProgress)` emits `{ loaded, total }` while the component downloads a
  cross-origin, `httpHeaders` or `withCredentials` source. `total` is 0 when the server sends no
  `Content-Length`.
- **Make the file smaller.** At 50 Mbit/s, each extra 10 MB adds about 1.6 s before anything shows.
- **Use a cookie instead of a header** when the server allows it. A same-origin route that your
  session cookie authorizes can be range-loaded, because the viewer's own request sends same-origin
  cookies. [Loading documents](../features/loading-documents#authenticated-loading) covers the
  options.

The upside of a full download is that it is one plain request of exactly the file's size. In the
table, those rows moved 50.6 MB; the range-loaded rows moved 80 MB or more.

## Next

- [Loading documents](../features/loading-documents): every source type, progress, errors and
  passwords.
- [Server-side examples](https://github.com/intbot/ng2-pdfjs-viewer/blob/master/Server-Side-Examples.md):
  serving files and authenticated routes.
- [Annotations in Angular](./annotations-in-angular): saving and restoring edits, which also wait
  for `onDocumentLoad`.
