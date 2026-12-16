import { afterEach, describe, it, expect, vi } from "vitest";
import { SimpleChange } from "@angular/core";
import { PdfJsViewerComponent } from "../src/ng2-pdfjs-viewer.component";

// Same pattern as component-logic.spec.ts: the component as a plain class,
// with only the injectables the tested paths use faked.
function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

// A stand-in for the #iframe ViewChild that records where it was navigated.
function attachIframe(comp: PdfJsViewerComponent, app: any = undefined) {
  const replace = vi.fn();
  (comp as any).iframe = {
    nativeElement: {
      contentWindow: { location: { replace }, PDFViewerApplication: app },
    },
  };
  return replace;
}

const fileParam = (viewerUrl: string) =>
  new URL(viewerUrl, "http://viewer.test/").searchParams.get("file");

// jsdom has no object URLs; hand out predictable ones and record releases.
function stubObjectUrls() {
  const created: Blob[] = [];
  const revoked: string[] = [];
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  (URL as any).createObjectURL = (b: Blob) => {
    created.push(b);
    return `blob:${location.origin}/${created.length}`;
  };
  (URL as any).revokeObjectURL = (u: string) => revoked.push(u);
  return {
    created,
    revoked,
    restore() {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    },
  };
}

const pdfBlob = () => new Blob(["%PDF-"], { type: "application/pdf" });
const okResponse = (extra: object = {}) => ({
  ok: true,
  status: 200,
  statusText: "OK",
  headers: new Headers(),
  body: null,
  blob: async () => pdfBlob(),
  ...extra,
});

const OTHER_ORIGIN_PDF = "https://bucket.s3.amazonaws.com/file.pdf";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cross-origin pdfSrc: which sources the component downloads itself", () => {
  const isCrossOrigin = (src: string) =>
    (makeComponent() as any).isCrossOriginSrc(src) as boolean;

  it("flags only URLs that resolve to another origin", () => {
    expect(isCrossOrigin(OTHER_ORIGIN_PDF)).toBe(true);
    expect(isCrossOrigin("//cdn.test/a.pdf")).toBe(true); // protocol-relative
    // Same host, other port or scheme: still another origin
    expect(isCrossOrigin(`${location.protocol}//${location.hostname}:1/a.pdf`)).toBe(true);

    expect(isCrossOrigin(`${location.origin}/assets/a.pdf`)).toBe(false);
    expect(isCrossOrigin("assets/a.pdf")).toBe(false);
    expect(isCrossOrigin("../a.pdf#page=2")).toBe(false);
    expect(isCrossOrigin("/assets/a.pdf")).toBe(false);
    expect(isCrossOrigin("blob:https://elsewhere.test/1234")).toBe(false);
    expect(isCrossOrigin("data:application/pdf;base64,AA==")).toBe(false);
    expect(isCrossOrigin("http://[bad")).toBe(false); // unparseable: viewer reports it
  });

  it("leaves every URL to the viewer on a file:// page, where PDF.js skips its origin check", () => {
    const comp = makeComponent();
    vi.stubGlobal("window", { location: { href: "file:///C:/app/index.html" } });
    expect((comp as any).isCrossOriginSrc(OTHER_ORIGIN_PDF)).toBe(false);
    expect((comp as any).isCrossOriginSrc("assets/a.pdf")).toBe(false);
  });

  // loadPdf() either downloads the source itself or hands the URL to the viewer.
  function route(
    src: string | Blob,
    inputs: { httpHeaders?: Record<string, string>; withCredentials?: boolean } = {},
  ): "fetch" | "viewer" {
    const comp = makeComponent();
    const fetchPath = vi
      .spyOn(comp as any, "fetchPdfAsBlob")
      .mockResolvedValue(undefined);
    const viewerPath = vi
      .spyOn(comp as any, "navigateToViewer")
      .mockImplementation(() => {});
    const urls = stubObjectUrls();
    try {
      comp.pdfSrc = src;
      Object.assign(comp, inputs);
      (comp as any).loadPdf();
    } finally {
      urls.restore();
    }
    expect(fetchPath.mock.calls.length + viewerPath.mock.calls.length).toBe(1);
    return fetchPath.mock.calls.length === 1 ? "fetch" : "viewer";
  }

  it("leaves same-origin, relative, blob: and data: sources to the viewer's own request", () => {
    expect(route(`${location.origin}/assets/a.pdf`)).toBe("viewer");
    expect(route("assets/a.pdf")).toBe("viewer");
    expect(route("/assets/a.pdf")).toBe("viewer");
    expect(route("blob:https://elsewhere.test/1234")).toBe("viewer");
    expect(route("data:application/pdf;base64,AA==")).toBe("viewer");
    expect(route(pdfBlob())).toBe("viewer");
  });

  it("downloads a URL on another origin, with or without httpHeaders/withCredentials", () => {
    expect(route(OTHER_ORIGIN_PDF)).toBe("fetch");
    expect(route("//cdn.test/a.pdf")).toBe("fetch");
    expect(route(OTHER_ORIGIN_PDF, { httpHeaders: { Authorization: "Bearer x" } })).toBe("fetch");
    expect(route(OTHER_ORIGIN_PDF, { withCredentials: true })).toBe("fetch");
  });

  it("keeps downloading same-origin URLs when httpHeaders or withCredentials is set", () => {
    expect(route("assets/a.pdf", { httpHeaders: { Authorization: "Bearer x" } })).toBe("fetch");
    expect(route("/assets/a.pdf", { withCredentials: true })).toBe("fetch");
    // ...but never blob: or data: without them, and never a Blob source
    expect(route(pdfBlob(), { withCredentials: true })).toBe("viewer");
  });
});

describe("cross-origin pdfSrc: the download itself", () => {
  it("fetches without credentials or headers and gives the viewer a blob URL", async () => {
    const urls = stubObjectUrls();
    try {
      const fetchMock = vi.fn(async () => okResponse());
      vi.stubGlobal("fetch", fetchMock);
      const comp = makeComponent();
      const replace = attachIframe(comp);
      comp.pdfSrc = OTHER_ORIGIN_PDF;

      (comp as any).loadPdf();
      await vi.waitFor(() => expect(replace).toHaveBeenCalledTimes(1));

      expect(fetchMock).toHaveBeenCalledWith(OTHER_ORIGIN_PDF, {
        headers: {},
        credentials: "same-origin",
      });
      expect(fileParam(replace.mock.calls[0][0])).toBe(`blob:${location.origin}/1`);
      expect(comp.pdfSrc).toBe(OTHER_ORIGIN_PDF); // the input is not rewritten

      // The object URL is released when the component goes away
      comp.ngOnDestroy();
      expect(urls.revoked).toEqual([`blob:${location.origin}/1`]);
    } finally {
      urls.restore();
    }
  });

  it("sends credentials only when withCredentials is set", async () => {
    const urls = stubObjectUrls();
    try {
      const fetchMock = vi.fn(async () => okResponse());
      vi.stubGlobal("fetch", fetchMock);
      const comp = makeComponent();
      const replace = attachIframe(comp);
      comp.pdfSrc = OTHER_ORIGIN_PDF;
      comp.withCredentials = true;
      comp.httpHeaders = { Authorization: "Bearer x" };

      (comp as any).loadPdf();
      await vi.waitFor(() => expect(replace).toHaveBeenCalledTimes(1));

      expect(fetchMock).toHaveBeenCalledWith(OTHER_ORIGIN_PDF, {
        headers: { Authorization: "Bearer x" },
        credentials: "include",
      });
    } finally {
      urls.restore();
    }
  });

  it("emits onProgress while downloading when someone listens", async () => {
    const urls = stubObjectUrls();
    try {
      const chunks = [new Uint8Array([37, 80]), new Uint8Array([68, 70, 45])];
      const body = {
        getReader: () => ({
          read: async () =>
            chunks.length
              ? { done: false, value: chunks.shift() }
              : { done: true, value: undefined },
        }),
      };
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          okResponse({ body, headers: new Headers({ "content-length": "5" }) }),
        ),
      );
      const comp = makeComponent();
      const replace = attachIframe(comp);
      const progress: unknown[] = [];
      comp.onProgress.subscribe((p) => progress.push(p));
      comp.pdfSrc = OTHER_ORIGIN_PDF;

      (comp as any).loadPdf();
      await vi.waitFor(() => expect(replace).toHaveBeenCalledTimes(1));

      expect(progress).toEqual([
        { loaded: 2, total: 5 },
        { loaded: 5, total: 5 },
      ]);
      expect(urls.created[0].size).toBe(5);
    } finally {
      urls.restore();
    }
  });

  it("reports a blocked cross-origin request through onDocumentError, naming CORS", async () => {
    // What a browser gives for a response without Access-Control-Allow-Origin
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const comp = makeComponent();
    const replace = attachIframe(comp);
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.pdfSrc = OTHER_ORIGIN_PDF;

    (comp as any).loadPdf();
    expect(comp.isLoading).toBe(true);
    await vi.waitFor(() => expect(errors.length).toBe(1));

    expect(errors[0].name).toBe("FetchError");
    expect(errors[0].source).toBe(OTHER_ORIGIN_PDF);
    expect(errors[0].message).toContain("cross-origin request to https://bucket.s3.amazonaws.com failed");
    expect(errors[0].message).toContain("Failed to fetch");
    expect(errors[0].message).toContain("Access-Control-Allow-Origin");
    expect(errors[0].message).toContain(location.origin);
    // Spinner off, error state on, error name available to customErrorTpl
    expect(comp.isLoading).toBe(false);
    expect(comp.hasError).toBe(true);
    expect(comp.currentErrorMessage).toBe(errors[0].message);
    expect(comp.errorTemplateData.errorName).toBe("FetchError");
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not blame CORS for an HTTP error the server was allowed to return", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => okResponse({ ok: false, status: 404, statusText: "Not Found" })),
    );
    const comp = makeComponent();
    attachIframe(comp);
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.pdfSrc = OTHER_ORIGIN_PDF;

    (comp as any).loadPdf();
    await vi.waitFor(() => expect(errors.length).toBe(1));

    expect(errors[0].message).toBe("Failed to fetch PDF: HTTP 404 Not Found");
  });

  it("keeps the same-origin (httpHeaders) failure message as it was", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const comp = makeComponent();
    attachIframe(comp);
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.pdfSrc = "/api/doc.pdf";
    comp.httpHeaders = { Authorization: "Bearer x" };

    (comp as any).loadPdf();
    await vi.waitFor(() => expect(errors.length).toBe(1));

    expect(errors[0]).toEqual({
      message: "Failed to fetch PDF: Failed to fetch",
      name: "FetchError",
      source: "/api/doc.pdf",
    });
  });

  it("drops a slow download when pdfSrc moves on to a source the viewer loads itself", async () => {
    const urls = stubObjectUrls();
    try {
      let finishDownload!: (r: unknown) => void;
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise((resolve) => (finishDownload = resolve))),
      );
      const comp = makeComponent();
      const replace = attachIframe(comp);
      const errors: unknown[] = [];
      comp.onDocumentError.subscribe((e) => errors.push(e));

      comp.pdfSrc = OTHER_ORIGIN_PDF;
      (comp as any).loadPdf(); // download starts
      comp.pdfSrc = "/assets/second.pdf";
      (comp as any).loadPdf(); // viewer loads this one directly
      expect(replace).toHaveBeenCalledTimes(1);
      expect(fileParam(replace.mock.calls[0][0])).toBe("/assets/second.pdf");

      finishDownload(okResponse());
      await new Promise((r) => setTimeout(r, 0));

      // The first document must not replace the second one
      expect(replace).toHaveBeenCalledTimes(1);
      expect(urls.created.length).toBe(0);
      expect(errors).toEqual([]);
    } finally {
      urls.restore();
    }
  });

  it("drops a download that finishes after the component is destroyed", async () => {
    const urls = stubObjectUrls();
    try {
      let finishDownload!: (r: unknown) => void;
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise((resolve) => (finishDownload = resolve))),
      );
      const comp = makeComponent();
      const replace = attachIframe(comp);
      comp.pdfSrc = OTHER_ORIGIN_PDF;
      (comp as any).loadPdf();

      comp.ngOnDestroy();
      finishDownload(okResponse());
      await new Promise((r) => setTimeout(r, 0));

      expect(replace).not.toHaveBeenCalled();
      expect(urls.created.length).toBe(0);
    } finally {
      urls.restore();
    }
  });
});

describe("external-window mode", () => {
  // What window.open("", target) returns for a new pop-up
  const fakeTab = (): any => ({
    closed: false,
    location: { href: "about:blank" },
    document: { write: vi.fn(), body: { textContent: "spinner" } },
  });

  it("refresh() after a blocked pop-up does not throw and tries to open again", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.pdfSrc = "/assets/a.pdf";

    comp.refresh(); // pop-up blocked: viewerTab becomes null
    expect(comp.viewerTab).toBeNull();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("pop-ups"));

    // 26.7.0 threw "Cannot read properties of null (reading 'closed')" here
    expect(() => comp.refresh()).not.toThrow();
    expect(open).toHaveBeenCalledTimes(2);

    // Pop-ups allowed now: the same call opens the viewer
    const tab = fakeTab();
    open.mockReturnValue(tab as any);
    comp.refresh();
    expect(comp.viewerTab).toBe(tab);
    expect(fileParam(tab.location.href)).toBe("/assets/a.pdf");
    comp.ngOnDestroy();
  });

  it("downloads a cross-origin URL and opens the blob URL in the pop-up", async () => {
    const urls = stubObjectUrls();
    try {
      vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
      const tab = fakeTab();
      vi.spyOn(window, "open").mockReturnValue(tab as any);
      const comp = makeComponent();
      comp.externalWindow = true;
      comp.pdfSrc = OTHER_ORIGIN_PDF;

      comp.refresh();
      await vi.waitFor(() => expect(tab.location.href).not.toBe("about:blank"));

      expect(fileParam(tab.location.href)).toBe(`blob:${location.origin}/1`);
      comp.ngOnDestroy();
    } finally {
      urls.restore();
    }
  });

  it("replaces the pop-up's spinner with the message when the download fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const tab = fakeTab();
    vi.spyOn(window, "open").mockReturnValue(tab as any);
    const comp = makeComponent();
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.externalWindow = true;
    comp.pdfSrc = OTHER_ORIGIN_PDF;

    comp.refresh();
    await vi.waitFor(() => expect(errors.length).toBe(1));

    expect(tab.document.body.textContent).toBe(errors[0].message);
    expect(tab.document.body.textContent).toContain("Access-Control-Allow-Origin");
    expect(tab.location.href).toBe("about:blank");
    comp.ngOnDestroy();
  });

  it("leaves a pop-up that already shows a document alone when the next download fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const tab = fakeTab();
    tab.location.href = "http://localhost/assets/pdfjs/web/viewer.html?file=first.pdf";
    tab.PDFViewerApplication = { initialized: true };
    tab.document.body.textContent = "viewer";
    const comp = makeComponent();
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.externalWindow = true;
    comp.viewerTab = tab;
    comp.pdfSrc = OTHER_ORIGIN_PDF;

    comp.refresh();
    await vi.waitFor(() => expect(errors.length).toBe(1));

    expect(tab.document.body.textContent).toBe("viewer");
    comp.ngOnDestroy();
  });
});

describe("server rendering: no window, no document", () => {
  // Bind the inputs a template would, the way Angular does before ngOnInit.
  function bindInputs(comp: PdfJsViewerComponent): void {
    comp.pdfSrc = OTHER_ORIGIN_PDF;
    comp.page = 3;
    comp.zoom = "page-fit";
    comp.pagemode = "thumbs";
    comp.diagnosticLogs = false;
    comp.viewerConfig = { locale: "de" };
    comp.pageOverlayTpl = {} as any;
    comp.pageOverlayTpl = undefined;
  }

  function runServerLifecycle(comp: PdfJsViewerComponent): void {
    bindInputs(comp);
    comp.ngOnChanges({ pdfSrc: new SimpleChange(undefined, OTHER_ORIGIN_PDF, true) });
    comp.ngOnInit();
    comp.ngAfterViewInit();
    // A later binding update during the same server render
    comp.pdfSrc = "/assets/second.pdf";
    comp.ngOnChanges({ pdfSrc: new SimpleChange(OTHER_ORIGIN_PDF, "/assets/second.pdf", false) });
    comp.ngOnChanges({ locale: new SimpleChange("en", "de", false) });
    comp.refresh();
    comp.reloadViewer();
    expect(comp.page).toBe(3);
    expect(comp.PDFViewerApplication).toBeNull();
    expect(comp.PDFViewerApplicationOptions).toBeNull();
    comp.ngOnDestroy();
  }

  it("runs the whole lifecycle with window and document really absent", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn();
    const comp = makeComponent();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("document", undefined);
    try {
      expect(typeof window).toBe("undefined");
      expect(typeof document).toBe("undefined");
      // Any unguarded window.x / document.x throws here, as it does in Node
      expect(() => runServerLifecycle(comp)).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(typeof window).toBe("object"); // restored for the other tests
  });

  it("touches no browser API and no iframe when isBrowser is false", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    Object.defineProperty(comp, "isBrowser", { get: () => false });
    const touched: string[] = [];
    (comp as any).iframe = new Proxy(
      {},
      { get: (_t, key) => (touched.push(String(key)), undefined) },
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const spies = [
      vi.spyOn(window, "addEventListener"),
      vi.spyOn(window, "removeEventListener"),
      vi.spyOn(window, "open"),
      vi.spyOn(document, "addEventListener"),
      vi.spyOn(document, "removeEventListener"),
    ];

    expect(() => runServerLifecycle(comp)).not.toThrow();

    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
    // The inputs still hold what the template bound
    expect(comp.pdfSrc).toBe("/assets/second.pdf");
    expect(comp.pageMode).toBe("thumbs");
  });

  it("still settles queued actions on destroy, so awaited calls do not hang", async () => {
    const comp = makeComponent();
    Object.defineProperty(comp, "isBrowser", { get: () => false });
    const pending = comp.setPage(2);
    comp.ngOnDestroy();
    expect((await pending).success).toBe(false);
  });
});

describe("pre-25 input names forward to the renamed inputs", () => {
  function steps(comp: PdfJsViewerComponent): any[] {
    const all: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation(
      (action: any, payload: any) => {
        if (action === "configure") all.push(...payload);
        return Promise.resolve();
      },
    );
    (comp as any).queueAllConfigurations();
    return all;
  }
  const payloadOf = (all: any[], action: string) =>
    all.find((s) => s.action === action)?.payload;

  it("nameddest, rotatecw and rotateccw set the current inputs and reach the viewer at load", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    comp.nameddest = "chapter-2";
    comp.rotatecw = true;
    comp.rotateccw = true;

    expect(comp.namedDest).toBe("chapter-2");
    expect(comp.rotateCW).toBe(true);
    expect(comp.rotateCCW).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nameddest" is deprecated'));

    const all = steps(comp);
    expect(payloadOf(all, "go-to-named-dest")).toBe("chapter-2");
    expect(payloadOf(all, "trigger-rotate-cw")).toBe(true);
    expect(payloadOf(all, "trigger-rotate-ccw")).toBe(true);
  });

  it("pagemode goes through the pageMode setter: normalized, dispatched, two-way emit", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    const queue = (comp as any).actionQueueManager;
    const emitted: string[] = [];
    comp.pageModeChange.subscribe((v) => emitted.push(v));

    comp.pagemode = "thumbs";
    expect(comp.pageMode).toBe("thumbs");
    expect(emitted).toEqual(["thumbs"]);
    expect(queue.getQueueStatus().queuedActions).toBe(1);

    comp.pagemode = "thumbs"; // unchanged: no second dispatch or emit
    expect(queue.getQueueStatus().queuedActions).toBe(1);
    expect(emitted).toEqual(["thumbs"]);

    comp.pagemode = "not-a-mode"; // same fallback as [pageMode]
    expect(comp.pageMode).toBe("none");

    // ...and the value is part of the snapshot sent at every (re)load
    comp.pagemode = "bookmarks";
    expect(payloadOf(steps(comp), "update-page-mode")).toBe("bookmarks");
  });

  it("a runtime change bound through an old name is dispatched under the current one", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    const dispatch = vi
      .spyOn(comp as any, "dispatchAction")
      .mockResolvedValue(undefined);

    // Angular writes the input, then reports the change under the bound name
    comp.nameddest = "appendix";
    comp.ngOnChanges({ nameddest: new SimpleChange("chapter-2", "appendix", false) });
    expect(dispatch).toHaveBeenCalledWith("go-to-named-dest", "appendix", "property-change");

    comp.rotatecw = true;
    comp.ngOnChanges({ rotatecw: new SimpleChange(false, true, false) });
    expect(dispatch).toHaveBeenCalledWith("trigger-rotate-cw", true, "property-change");

    comp.rotateccw = true;
    comp.ngOnChanges({ rotateccw: new SimpleChange(false, true, false) });
    expect(dispatch).toHaveBeenCalledWith("trigger-rotate-ccw", true, "property-change");

    // pageMode dispatches from its own setter; ngOnChanges must not send it twice
    dispatch.mockClear();
    comp.pagemode = "attachments";
    comp.ngOnChanges({ pagemode: new SimpleChange("none", "attachments", false) });
    expect(dispatch.mock.calls).toEqual([
      ["update-page-mode", "attachments", "property-change"],
    ]);
  });

  it("a change made before the viewer is ready is replayed under the current name", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    comp.nameddest = "appendix";
    comp.ngOnChanges({ nameddest: new SimpleChange("chapter-2", "appendix", false) });

    const dispatch = vi
      .spyOn(comp as any, "dispatchAction")
      .mockResolvedValue(undefined);
    (comp as any).isPostMessageReady = true;
    (comp as any).applyPendingChanges();

    expect(dispatch).toHaveBeenCalledWith("go-to-named-dest", "appendix", "property-change");
  });
});

describe("viewerId on the viewer URL", () => {
  it("is encoded, so '#' and '&' in it do not cut off the file parameter", () => {
    const comp = makeComponent();
    comp.viewerId = "invoice#12&copy=1";
    const url = (comp as any).buildViewerUrl("doc.pdf") as string;

    const params = new URL(url, "http://viewer.test/").searchParams;
    expect(params.get("viewerId")).toBe("invoice#12&copy=1");
    expect(params.get("file")).toBe("doc.pdf");
    expect(params.get("copy")).toBeNull();
    expect(url.endsWith("&file=doc.pdf")).toBe(true);
  });

  it("leaves the generated default id as it was", () => {
    const comp = makeComponent();
    const url = (comp as any).buildViewerUrl("doc.pdf") as string;
    expect(url).toContain(`&viewerId=${comp.viewerId}&`);
    expect(comp.viewerId).toMatch(/^ng2-pdfjs-viewer-ID\d+$/);
  });
});

describe("config-object inputs accept null and undefined", () => {
  const CONFIG_INPUTS = [
    "controlVisibility",
    "autoActions",
    "errorHandling",
    "viewerConfig",
    "themeConfig",
    "groupVisibility",
    "layoutConfig",
  ] as const;

  for (const name of CONFIG_INPUTS) {
    it(`${name}: a null or undefined binding does not throw`, () => {
      const comp = makeComponent();
      expect(() => ((comp as any)[name] = null)).not.toThrow();
      expect(() => ((comp as any)[name] = undefined)).not.toThrow();
    });
  }

  it("keeps the values a previous object set, and still applies the next object", () => {
    const comp = makeComponent();
    comp.controlVisibility = { download: false };
    (comp as any).controlVisibility = null;
    expect(comp.showDownload).toBe(false);
    expect(comp.showPrint).toBe(true);

    comp.controlVisibility = { print: false };
    expect(comp.showPrint).toBe(false);
  });

  it("a null config arriving through ngOnChanges does not throw either", () => {
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);

    for (const name of CONFIG_INPUTS) {
      (comp as any)[name] = null;
      expect(() =>
        comp.ngOnChanges({ [name]: new SimpleChange({}, null, false) }),
      ).not.toThrow();
    }
  });
});
