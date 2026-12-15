import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PdfJsViewerComponent } from "../src/ng2-pdfjs-viewer.component";
import {
  WRAPPER_ORIGIN,
  fakePeer,
  fakeViewerApp,
  loadWrapper,
  received,
} from "./wrapper-sandbox";

// Behaviour that 20.0.1 had and 26.7.0 lost: the onDocumentLoad payload and
// timing, a visible error for a failed load, no spinner without a source,
// the viewer URL parameters, and what a noopener window can still be told.
// Component half as a plain class with fakes; wrapper half as the real
// postmessage-wrapper.js in the sandbox.

function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

function attachIframe(comp: PdfJsViewerComponent, app: any = undefined, extra: object = {}) {
  const element: any = {
    contentWindow: { location: { replace: vi.fn() }, PDFViewerApplication: app, ...extra },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  (comp as any).iframe = { nativeElement: element };
  return element;
}

const microtasks = () => new Promise((r) => setTimeout(r, 0));

const COMPONENT_SOURCE = readFileSync(
  resolve(process.cwd(), "src/ng2-pdfjs-viewer.component.ts"),
  "utf8",
);

// The *ngIf of the first element with this class in the component template,
// as a function of the component instance
function templateCondition(className: string): (comp: PdfJsViewerComponent) => boolean {
  const match = new RegExp(`class="${className}"\\s*\\*ngIf="([^"]+)"`).exec(COMPONENT_SOURCE);
  expect(match, `*ngIf of .${className}`).not.toBeNull();
  const evaluate = new Function("c", `with (c) { return !!(${match![1]}); }`);
  return (comp) => evaluate(comp);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// onDocumentLoad: payload and timing
// ---------------------------------------------------------------------------
describe("onDocumentLoad: page count, after the initial view", () => {
  // Runs bindToPdfJsEventBus() against a fake viewer; the handlers stay bound
  async function boundViewer(appState: object = {}) {
    const comp = makeComponent();
    const handlers: Record<string, (e?: any) => void> = {};
    const app: any = {
      initialized: true,
      initializedPromise: Promise.resolve(),
      pagesCount: 5,
      isInitialViewSet: false,
      eventBus: { on: (name: string, fn: any) => (handlers[name] = fn), off: vi.fn() },
      ...appState,
    };
    const element = attachIframe(comp, app);
    (comp as any).bindToPdfJsEventBus();
    document.dispatchEvent(
      new CustomEvent("webviewerloaded", { detail: { source: element.contentWindow } }),
    );
    await microtasks();
    const seen: string[] = [];
    comp.onDocumentLoad.subscribe((n) => seen.push(`load ${typeof n} ${n}`));
    comp.onPagesInit.subscribe((e) => seen.push(`pagesInit ${e.pagesCount}`));
    comp.onPageChange.subscribe((n) => seen.push(`pageChange ${n}`));
    return { comp, app, handlers, seen };
  }

  it("emits the page count, a number (20.0.1 payload)", async () => {
    const { handlers, seen, comp } = await boundViewer({ isInitialViewSet: true });
    handlers.documentloaded();
    expect(seen).toEqual(["load number 5", "pagesInit 5"]);
    comp.ngOnDestroy();
  });

  it("waits for PDF.js's initial view when 'documentloaded' comes first", async () => {
    const { handlers, seen, app, comp } = await boundViewer();

    handlers.documentloaded();
    expect(seen).toEqual([]); // the initial view would overwrite a zoom set now

    // PDF.js sets the view (which moves to the bound page), then says so
    app.isInitialViewSet = true;
    handlers.pagechanging({ pageNumber: 2 });
    handlers.documentinit();
    expect(seen).toEqual(["pageChange 2", "load number 5", "pagesInit 5"]);

    // Once per document
    handlers.pagesloaded();
    handlers.documentinit();
    expect(seen).toHaveLength(3);
    comp.ngOnDestroy();
  });

  it("does not hold back what the component does itself on 'documentloaded'", async () => {
    const { handlers, comp, seen } = await boundViewer();
    comp.downloadOnLoad = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction");

    handlers.documentloaded();

    expect(seen).toEqual([]);
    expect((comp as any).documentLoaded).toBe(true);
    expect((comp as any).actionQueueManager.isDocumentLoaded).toBe(true);
    expect(dispatch).toHaveBeenCalledWith("trigger-download", true, "initial-load");
    comp.ngOnDestroy();
  });

  it("still fires when PDF.js never announces the initial view", async () => {
    const { handlers, seen, comp } = await boundViewer();
    handlers.documentloaded();
    handlers.pagesloaded(); // no 'documentinit' in between
    expect(seen).toEqual(["load number 5", "pagesInit 5"]);
    comp.ngOnDestroy();
  });

  it("fires at once for a document whose view was set before it finished downloading", async () => {
    // A document loaded in ranges: first page and view long before the last byte
    const { handlers, seen, comp } = await boundViewer({ isInitialViewSet: true });
    handlers.documentinit();
    handlers.pagesloaded();
    expect(seen).toEqual([]); // nothing was waiting
    handlers.documentloaded();
    expect(seen).toEqual(["load number 5", "pagesInit 5"]);
    comp.ngOnDestroy();
  });

  it("a viewer without the isInitialViewSet flag is not waited for", async () => {
    const { handlers, seen, comp } = await boundViewer({ isInitialViewSet: undefined });
    handlers.documentloaded();
    expect(seen).toEqual(["load number 5", "pagesInit 5"]);
    comp.ngOnDestroy();
  });

  it("a new load drops an emission still waiting for the previous document", async () => {
    const { handlers, seen, comp } = await boundViewer();
    comp.pdfSrc = "/assets/a.pdf";
    handlers.documentloaded();
    expect((comp as any).documentLoadPending).toBe(true);

    (comp as any).loadPdf();
    expect((comp as any).documentLoadPending).toBe(false);
    handlers.documentinit(); // from the document that was replaced
    expect(seen).toEqual([]);
    comp.ngOnDestroy();
  });

  it("emits 0 rather than undefined when the viewer reports no page count", async () => {
    const { handlers, seen, comp } = await boundViewer({ isInitialViewSet: true, pagesCount: undefined });
    handlers.documentloaded();
    expect(seen).toEqual(["load number 0"]);
    comp.ngOnDestroy();
  });

  it("onBeforePrint and onAfterPrint carry no payload, onPageChange the page number (as in 20.0.1)", async () => {
    const { handlers, comp } = await boundViewer({ isInitialViewSet: true });
    const payloads: unknown[][] = [];
    comp.onBeforePrint.subscribe((...args) => payloads.push(["before", ...args]));
    comp.onAfterPrint.subscribe((...args) => payloads.push(["after", ...args]));
    comp.onPageChange.subscribe((...args) => payloads.push(["page", ...args]));
    handlers.beforeprint({ source: {} });
    handlers.afterprint({ source: {} });
    handlers.pagechanging({ pageNumber: 4 });
    expect(payloads).toEqual([["before", undefined], ["after", undefined], ["page", 4]]);
    comp.ngOnDestroy();
  });
});

describe("page setter goes through the integration script", () => {
  function viewer(api: any) {
    const comp = makeComponent();
    const assigned: number[] = [];
    let current = 1;
    const app = {
      initialized: true,
      pagesCount: 6,
      get page() {
        return current;
      },
      set page(n: number) {
        assigned.push(n);
        current = n;
      },
    };
    attachIframe(comp, app, api ? { Ng2PdfJsViewerAPI: api } : {});
    return { comp, assigned };
  }

  it("hands the page to the wrapper, which knows whether the initial view is set", () => {
    const api = { updateControl: vi.fn() };
    const { comp, assigned } = viewer(api);
    comp.page = 3;
    expect(api.updateControl).toHaveBeenCalledWith("set-page", 3);
    expect(assigned).toEqual([]);
  });

  it("assigns directly when the wrapper is not up, or refuses", () => {
    const plain = viewer(undefined);
    plain.comp.page = 3;
    expect(plain.assigned).toEqual([3]);

    const refusing = viewer({
      updateControl: vi.fn(() => {
        throw new Error("Page 3 is out of range: no document is loaded");
      }),
    });
    refusing.comp.page = 3;
    expect(refusing.assigned).toEqual([3]);
  });

  it("queues behind the initial configuration while that still carries the [page] input", async () => {
    // [page]="2" bound; the viewer is up and the configuration is on its way
    const api = { updateControl: vi.fn() };
    const { comp, assigned } = viewer(api);
    (comp as any)._page = 2;
    const sent: Array<[string, any]> = [];
    let confirm!: (r: any) => void;
    vi.spyOn(comp as any, "dispatchAction").mockImplementation((action: any, payload: any) => {
      sent.push([action, payload]);
      return action === "configure" && (payload as any[]).some((s) => s.action === "set-page")
        ? new Promise((r) => (confirm = r))
        : Promise.resolve({ success: true });
    });
    (comp as any).queueAllConfigurations();

    comp.page = 3; // an (onDocumentLoad) handler
    comp.page = 1; // the page the viewer is on: the write-back of [(page)], still nothing to do
    expect(api.updateControl).not.toHaveBeenCalled();
    expect(assigned).toEqual([]);
    expect(sent.at(-1)).toEqual(["set-page", 3]);
    const pageBatch = sent.findIndex(([a, p]) => a === "configure" && p.some((s: any) => s.action === "set-page"));
    expect(pageBatch).toBeLessThan(sent.length - 1); // the stale page goes first
    expect(sent.filter(([a]) => a === "set-page")).toHaveLength(1);

    // Once the viewer has taken the configuration, the setter is direct again
    confirm({ success: true });
    await microtasks();
    comp.page = 4;
    expect(api.updateControl).toHaveBeenCalledWith("set-page", 4);
  });

  it("a viewer without a [page] input never queues", () => {
    const api = { updateControl: vi.fn() };
    const { comp } = viewer(api);
    vi.spyOn(comp as any, "dispatchAction").mockResolvedValue({ success: true });
    (comp as any).queueAllConfigurations();
    comp.page = 3;
    expect(api.updateControl).toHaveBeenCalledWith("set-page", 3);
  });

  it("still does nothing for the page the viewer is on, or one outside the document", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const api = { updateControl: vi.fn() };
    const { comp } = viewer(api);
    comp.page = 1;
    comp.page = 9;
    expect(api.updateControl).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// A failed load is visible
// ---------------------------------------------------------------------------
describe("error display: shown by default, errorMessage / errorOverride / errorAppend", () => {
  const errorOverlayShown = templateCondition("ng2-pdfjs-error-overlay");

  // The wrapper's two messages for a failed load, as the component gets them
  function failLoad(comp: PdfJsViewerComponent, raw = "Missing PDF file.") {
    (comp as any).handleStateChangeNotification({ property: "loading", value: false, source: "system" });
    (comp as any).handleStateChangeNotification({ property: "error", value: raw, source: "system" });
    (comp as any).handleEventNotification({
      eventName: "documentError",
      eventData: { message: raw, source: "PDFViewerApplication", name: "DocumentError" },
    });
  }

  it("shows PDF.js's own message with no error inputs set", () => {
    const comp = makeComponent();
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    expect(errorOverlayShown(comp)).toBe(false);

    failLoad(comp);

    expect(comp.errorOverride).toBe(false);
    expect(errorOverlayShown(comp)).toBe(true);
    expect(comp.currentErrorMessage).toBe("Missing PDF file.");
    expect(comp.isLoading).toBe(false);
    expect(errors).toEqual([
      { message: "Missing PDF file.", source: "PDFViewerApplication", name: "DocumentError" },
    ]);
  });

  it.each([
    // errorMessage, errorOverride, errorAppend, shown text
    [undefined, false, true, "Missing PDF file."],
    ["Call IT.", false, true, "Missing PDF file. Call IT."], // errorMessage alone: appended
    ["Call IT.", true, true, "Call IT."], // errorOverride wins over the default errorAppend
    ["Call IT.", true, false, "Call IT."],
    ["Call IT.", false, false, "Call IT."],
    [undefined, true, true, "Missing PDF file."], // nothing to replace it with
    ["", true, false, "Missing PDF file."],
  ])("errorMessage=%j errorOverride=%j errorAppend=%j shows %j", (message, override, append, shown) => {
    const comp = makeComponent();
    comp.errorMessage = message as string;
    comp.errorOverride = override;
    comp.errorAppend = append;
    failLoad(comp);
    expect(errorOverlayShown(comp)).toBe(true);
    expect(comp.currentErrorMessage).toBe(shown);
    expect(comp.errorTemplateData.errorMessage).toBe(shown);
  });

  it("the errorHandling object sets the same three inputs", () => {
    const comp = makeComponent();
    comp.errorHandling = { message: "Call IT.", override: true };
    failLoad(comp);
    expect(comp.currentErrorMessage).toBe("Call IT.");
  });

  it("is announced: the display is an alert, and the default one can be closed", () => {
    expect(COMPONENT_SOURCE).toMatch(
      /class="ng2-pdfjs-error-overlay"\s*\*ngIf="showErrorOverlay && hasError && !externalWindow"\s*\[ngClass\]="errorClass"\s*role="alert"/,
    );
    expect(COMPONENT_SOURCE).toMatch(/\(click\)="dismissError\(\)"\s*aria-label="Dismiss error"/);

    const comp = makeComponent();
    failLoad(comp);
    comp.dismissError();
    expect(errorOverlayShown(comp)).toBe(false);
    expect((comp as any).cdr.markForCheck).toHaveBeenCalled();

    failLoad(comp, "Invalid or corrupted PDF file."); // the next failure shows again
    expect(errorOverlayShown(comp)).toBe(true);
    expect(comp.currentErrorMessage).toBe("Invalid or corrupted PDF file.");
  });

  it("showErrorOverlay=false draws nothing and keeps onDocumentError", () => {
    const comp = makeComponent();
    comp.showErrorOverlay = false;
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    failLoad(comp);
    expect(errorOverlayShown(comp)).toBe(false);
    expect(errors).toHaveLength(1);
  });

  it("is hidden in external-window mode (the pop-up shows it) and while a new load starts", () => {
    const comp = makeComponent();
    failLoad(comp);
    comp.externalWindow = true;
    expect(errorOverlayShown(comp)).toBe(false);
    comp.externalWindow = false;

    (comp as any).handleStateChangeNotification({ property: "loading", value: true, source: "system" });
    expect(errorOverlayShown(comp)).toBe(false);
    expect(comp.currentErrorMessage).toBe("");
  });

  it("a password prompt is not an error", () => {
    const comp = makeComponent();
    const prompts: unknown[] = [];
    comp.onPasswordPrompt.subscribe(() => prompts.push(true));
    (comp as any).handleStateChangeNotification({ property: "loading", value: false, source: "system" });
    (comp as any).handleEventNotification({ eventName: "passwordPrompt", eventData: {} });
    expect(prompts).toHaveLength(1);
    expect(comp.hasError).toBe(false);
    expect(errorOverlayShown(comp)).toBe(false);
    expect(comp.isLoading).toBe(false); // the spinner does not cover the prompt
  });

  it("a FetchError follows the same rules", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 404, statusText: "Not Found" })));
    const run = async (inputs: Partial<PdfJsViewerComponent>) => {
      const comp = makeComponent();
      attachIframe(comp);
      comp.pdfSrc = "/files/missing.pdf";
      comp.httpHeaders = { Authorization: "Bearer x" };
      Object.assign(comp, inputs);
      (comp as any).loadPdf();
      await microtasks();
      await microtasks();
      return comp;
    };

    const plain = await run({});
    expect(errorOverlayShown(plain)).toBe(true);
    expect(plain.currentErrorName).toBe("FetchError");
    expect(plain.currentErrorMessage).toBe("Failed to fetch PDF: HTTP 404 Not Found");

    const appended = await run({ errorMessage: "Call IT." });
    expect(appended.currentErrorMessage).toBe("Failed to fetch PDF: HTTP 404 Not Found Call IT.");

    const replaced = await run({ errorMessage: "Call IT.", errorOverride: true });
    expect(replaced.currentErrorMessage).toBe("Call IT.");
  });

  it("a ViewerAssetsError follows the same rules", () => {
    const run = (inputs: Partial<PdfJsViewerComponent>) => {
      const comp = makeComponent();
      attachIframe(comp);
      Object.assign(comp, inputs);
      (comp as any).failViewerStart(
        "assets/pdfjs/web/viewer.html?file=a.pdf",
        { state: "http-error", status: 404, conclusive: true },
        10000,
      );
      return comp;
    };
    const plain = run({});
    expect(errorOverlayShown(plain)).toBe(true);
    expect(plain.currentErrorName).toBe("ViewerAssetsError");
    expect(plain.currentErrorMessage).toMatch(/^The PDF viewer did not start\. The server answered HTTP 404/);
    expect(run({ errorMessage: "Call IT." }).currentErrorMessage).toMatch(/^The PDF viewer did not start\..* Call IT\.$/);
    expect(run({ errorMessage: "Call IT.", errorOverride: true }).currentErrorMessage).toBe("Call IT.");
  });
});

// ---------------------------------------------------------------------------
// No source, no spinner
// ---------------------------------------------------------------------------
describe("loading spinner: only while there is a source", () => {
  const spinnerShown = templateCondition("ng2-pdfjs-loading-overlay");

  it("is not shown for a viewer that has no pdfSrc yet", () => {
    const comp = makeComponent();
    attachIframe(comp);
    comp.ngOnInit();
    comp.ngAfterViewInit();
    expect(comp.pdfSrc).toBeUndefined();
    expect(spinnerShown(comp)).toBe(false);
    comp.ngOnDestroy();
  });

  it("shows from the moment a source is set until the document loads", () => {
    const comp = makeComponent();
    attachIframe(comp);
    comp.pdfSrc = "/assets/a.pdf";
    expect(spinnerShown(comp)).toBe(true); // before the first load starts: no flash of an empty frame
    comp.ngOnInit();
    comp.ngAfterViewInit();
    expect(spinnerShown(comp)).toBe(true);

    (comp as any).handleStateChangeNotification({ property: "loading", value: false, source: "system" });
    expect(spinnerShown(comp)).toBe(false);
    comp.ngOnDestroy();
  });

  it("shows for a source that arrives later, and stops when it fails", () => {
    const comp = makeComponent();
    attachIframe(comp);
    comp.ngOnInit();
    comp.ngAfterViewInit();
    expect(spinnerShown(comp)).toBe(false);

    comp.pdfSrc = "/assets/later.pdf";
    comp.ngOnChanges({ pdfSrc: { firstChange: false, previousValue: undefined, currentValue: "/assets/later.pdf", isFirstChange: () => false } });
    expect(spinnerShown(comp)).toBe(true);

    (comp as any).handleStateChangeNotification({ property: "loading", value: false, source: "system" });
    (comp as any).handleStateChangeNotification({ property: "error", value: "Missing PDF file.", source: "system" });
    expect(spinnerShown(comp)).toBe(false);

    // The source is taken away again
    comp.pdfSrc = undefined as any;
    comp.ngOnChanges({ pdfSrc: { firstChange: false, previousValue: "/assets/later.pdf", currentValue: undefined, isFirstChange: () => false } });
    expect(spinnerShown(comp)).toBe(false);
    comp.ngOnDestroy();
  });

  it("showSpinner=false and external-window mode never show it", () => {
    const comp = makeComponent();
    comp.pdfSrc = "/assets/a.pdf";
    comp.showSpinner = false;
    expect(spinnerShown(comp)).toBe(false);
    comp.showSpinner = true;
    comp.externalWindow = true;
    expect(spinnerShown(comp)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// noopener: what the viewer URL carries
// ---------------------------------------------------------------------------
describe("external window with noopener: inputs travel in the viewer URL", () => {
  function openedUrl(inputs: Partial<PdfJsViewerComponent>, options = "noopener"): URL {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.externalWindowOptions = options;
    comp.pdfSrc = "/assets/a.pdf";
    Object.assign(comp, inputs);
    comp.refresh();
    const url = new URL(open.mock.calls.at(-1)![0] as string, "http://app.test/");
    comp.ngOnDestroy();
    return url;
  }
  const LEGACY = [
    "openFile", "download", "print", "find", "fullScreen", "viewBookmark", "startDownload",
    "startPrint", "lastpage", "rotatecw", "rotateccw", "cursor", "scroll", "spread", "locale",
    "useOnlyCssZoom", "fileName", "errorMessage", "errorOverride", "errorAppend", "errorShow",
  ];
  const legacyOf = (url: URL) =>
    Object.fromEntries([...url.searchParams].filter(([name]) => LEGACY.includes(name)));

  it("writes nothing for a viewer left at its defaults", () => {
    const url = openedUrl({});
    expect(legacyOf(url)).toEqual({});
    expect(url.hash).toBe("");
    expect(url.searchParams.get("file")).toBe("/assets/a.pdf");
  });

  it("hidden buttons, auto actions, modes, locale and download name, under the 20.0.1 names", () => {
    const url = openedUrl({
      showOpenFile: false, showDownload: false, showPrint: false,
      showFind: false, showFullScreen: false, showViewBookmark: false,
      downloadOnLoad: true, printOnLoad: true, showLastPageOnLoad: true,
      rotateCW: true, cursor: "hand", scroll: "horizontal", spread: "odd",
      locale: "de", useOnlyCssZoom: true, downloadFileName: "Q3 report & more",
    });
    expect(legacyOf(url)).toEqual({
      openFile: "false", download: "false", print: "false",
      find: "false", fullScreen: "false", viewBookmark: "false",
      startDownload: "true", startPrint: "true", lastpage: "true",
      rotatecw: "true", cursor: "hand", scroll: "horizontal", spread: "odd",
      locale: "de", useOnlyCssZoom: "true", fileName: "Q3 report & more",
    });
    // The file stays the last parameter (its fragment must trail the URL)
    expect([...url.searchParams.keys()].pop()).toBe("file");
  });

  it("the deprecated input names feed the same parameters", () => {
    const url = openedUrl({ download: false, print: false, startPrint: true, lastPage: true, rotateccw: "true" } as any);
    expect(legacyOf(url)).toEqual({
      download: "false", print: "false", startPrint: "true", lastpage: "true", rotateccw: "true",
    });
  });

  it("page, zoom, pageMode and namedDest go in the fragment PDF.js reads", () => {
    const url = openedUrl({ page: 3, zoom: "150", pageMode: "thumbs", namedDest: "chapter 2" });
    expect(url.hash).toBe("#page=3&zoom=150&pagemode=thumbs&nameddest=chapter%202");

    expect(openedUrl({ zoom: "page-width" }).hash).toBe("#zoom=page-width");
    expect(openedUrl({ zoom: "1.1" }).hash).toBe("#zoom=110"); // a scale factor becomes PDF.js's percentage
    expect(openedUrl({ zoom: "auto" }).hash).toBe("");
  });

  it("adds to a fragment the document URL already has", () => {
    const url = openedUrl({ pdfSrc: "/assets/a.pdf#search=invoice", page: 2 });
    expect(url.hash).toBe("#search=invoice&page=2");
  });

  it("the error inputs", () => {
    expect(legacyOf(openedUrl({ errorMessage: "Call IT <now>" }))).toEqual({ errorMessage: "Call IT <now>" });
    expect(legacyOf(openedUrl({ errorMessage: "Call IT", errorOverride: true }))).toEqual({
      errorMessage: "Call IT", errorOverride: "true",
    });
    expect(legacyOf(openedUrl({ errorMessage: "Call IT", errorAppend: false }))).toEqual({
      errorMessage: "Call IT", errorAppend: "false",
    });
    expect(legacyOf(openedUrl({ errorMessage: "Call IT", showErrorOverlay: false }))).toEqual({ errorShow: "false" });
  });

  it("noreferrer counts as noopener", () => {
    expect(legacyOf(openedUrl({ showDownload: false }, "noreferrer"))).toEqual({ download: "false" });
  });

  it("is not written when there is a channel: embedded, or a pop-up with an opener", () => {
    const tab: any = { closed: false, postMessage: vi.fn(), document: { write: vi.fn() }, location: { href: "about:blank", search: "" } };
    vi.spyOn(window, "open").mockReturnValue(tab);
    const external = makeComponent();
    external.externalWindow = true;
    external.pdfSrc = "/assets/a.pdf";
    external.showDownload = false;
    external.page = 3;
    external.refresh();
    expect(tab.location.href).toContain("viewer.html");
    expect(tab.location.href).not.toContain("download=false");
    expect(tab.location.href).not.toContain("#");
    external.ngOnDestroy();

    const embedded = makeComponent();
    const frame = attachIframe(embedded);
    embedded.pdfSrc = "/assets/a.pdf";
    embedded.showDownload = false;
    (embedded as any).loadPdf();
    const url = frame.contentWindow.location.replace.mock.calls[0][0] as string;
    expect(url).not.toContain("download=false");
    embedded.ngOnDestroy();
  });

  it("tells the developer which inputs still apply", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(window, "open").mockReturnValue(null);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.externalWindowOptions = "noopener";
    comp.pdfSrc = "/assets/a.pdf";
    comp.refresh();
    expect(warn.mock.calls[0][0]).toMatch(/showDownload and showPrint.*downloadFileName.*page, zoom/);
    expect(warn.mock.calls[0][0]).toMatch(/theme and colors.*is not applied/);
    comp.ngOnDestroy();
  });
});

describe("external window: the loading spinner never lands in a page that is already there", () => {
  // Writing the spinner's inline <style> into the viewer page trips that
  // page's Content-Security-Policy. It goes into a new, blank window only.
  function popupWindow() {
    const writes: string[] = [];
    let href = "about:blank";
    const tab: any = {
      closed: false,
      postMessage: vi.fn(),
      document: { write: (html: string) => writes.push(html), body: { textContent: "" }, readyState: "loading" },
      location: {
        get href() {
          return href;
        },
        set href(value: string) {
          href = new URL(value, window.location.href).href;
        },
        get search() {
          return href === "about:blank" ? "" : new URL(href).search;
        },
      },
    };
    return { tab, writes, goTo: (url: string) => (href = url) };
  }

  it("first open writes it once; loading again into the same window writes nothing, wherever that window went", () => {
    vi.useFakeTimers();
    const { tab, writes, goTo } = popupWindow();
    const open = vi.spyOn(window, "open").mockReturnValue(tab);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.target = "docs";
    comp.pdfSrc = "/assets/a.pdf";

    comp.refresh();
    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain('class="loader"');
    expect(tab.location.href).toContain("viewer.html");

    comp.refresh(); // the window now holds the viewer page
    goTo("http://app.test/elsewhere.html"); // the reader took it to another page
    comp.refresh();
    goTo("about:blank");
    comp.refresh();

    expect(writes).toHaveLength(1);
    expect(open).toHaveBeenCalledTimes(1); // the component's own window is reused, never looked up again
    comp.ngOnDestroy();
  });

  it("a second viewer that finds the named window already in use writes nothing", () => {
    vi.useFakeTimers();
    const { tab, writes, goTo } = popupWindow();
    goTo("http://localhost:3000/assets/pdfjs/web/viewer.html?file=first.pdf");
    vi.spyOn(window, "open").mockReturnValue(tab); // window.open("", "docs") hands back the open window
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.target = "docs";
    comp.pdfSrc = "/assets/b.pdf";
    comp.refresh();
    expect(writes).toEqual([]);
    expect(tab.location.href).toContain("file=%2Fassets%2Fb.pdf");
    comp.ngOnDestroy();
  });

  it("showSpinner=false writes nothing at all", () => {
    vi.useFakeTimers();
    const { tab, writes } = popupWindow();
    vi.spyOn(window, "open").mockReturnValue(tab);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.showSpinner = false;
    comp.pdfSrc = "/assets/a.pdf";
    comp.refresh();
    expect(writes).toEqual([]);
    comp.ngOnDestroy();
  });
});

describe("external window with a channel: the pop-up is told how to show a failure", () => {
  it("the configuration snapshot carries the error inputs", () => {
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.errorMessage = "Call IT.";
    comp.errorOverride = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue({});
    (comp as any).queueAllConfigurations();
    const steps = dispatch.mock.calls.filter((c) => c[0] === "configure").flatMap((c) => c[1] as any[]);
    expect(steps).toContainEqual({
      action: "set-error-config",
      payload: { show: true, message: "Call IT.", override: true, append: true },
    });
  });

  it("an embedded viewer is not sent it (the overlay is drawn in the host page)", () => {
    const comp = makeComponent();
    comp.errorMessage = "Call IT.";
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue({});
    (comp as any).queueAllConfigurations();
    const steps = dispatch.mock.calls.filter((c) => c[0] === "configure").flatMap((c) => c[1] as any[]);
    expect(steps.some((s) => s.action === "set-error-config")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Wrapper: URL parameters, error bar, view requests around the initial view
// ---------------------------------------------------------------------------

const BUTTON_IDS = [
  "openFile", "secondaryOpenFile", "downloadButton", "secondaryDownload", "printButton",
  "secondaryPrint", "viewFindButton", "presentationMode", "viewBookmark",
];

// A real (jsdom) document standing in for viewer.html: the toolbar buttons
// and the container the error bar goes into
function viewerDom() {
  const real = document.implementation.createHTMLDocument("viewer");
  real.body.innerHTML =
    `<div id="outerContainer"><div id="mainContainer"></div></div>` +
    BUTTON_IDS.map((id) => `<button id="${id}"></button>`).join("");
  return {
    real,
    members: {
      getElementById: (id: string) => real.getElementById(id),
      createElement: (tag: string) => real.createElement(tag),
      body: real.body,
    },
    hidden: () =>
      BUTTON_IDS.filter((id) => real.getElementById(id)!.classList.contains("ng2-btn-hidden")),
    bar: () => real.getElementById("ng2ErrorBar"),
  };
}

// A PDFViewerApplication with a document open
function viewerApp(extra: object = {}): any {
  const app = fakeViewerApp();
  const assigned: number[] = [];
  let current = 1;
  Object.assign(app, {
    pdfDocument: {},
    pagesCount: 5,
    isInitialViewSet: true,
    pageAssignments: assigned,
    toolbar: {},
    pdfViewer: { hasEqualPageSizes: true, pagesPromise: Promise.resolve() },
  });
  Object.defineProperty(app, "page", {
    get: () => current,
    set: (n: number) => {
      assigned.push(n);
      current = n;
    },
  });
  return Object.assign(app, extra);
}

function appOptions() {
  const values: Record<string, any> = { maxCanvasPixels: 33554432 };
  return {
    values,
    get: (key: string) => values[key],
    set: (key: string, value: any) => {
      values[key] = value;
    },
  };
}

// The viewer page with this query string, PDF.js started and ready
async function startViewer(search: string, options: { parent?: any; opener?: any; app?: any } = {}) {
  const dom = viewerDom();
  const app = options.app ?? viewerApp();
  const opts = appOptions();
  const wrapper = loadWrapper({
    search,
    parent: options.parent,
    opener: options.opener,
    app,
    appOptions: opts,
    document: dom.members,
  });
  wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });
  await wrapper.settle();
  const dispatched = () => app.eventBus.dispatch.mock.calls.map((call: any[]) => [call[0], call[1]]);
  // The document's pages have loaded; the wrapper acts one timer turn later
  const pagesLoaded = async () => {
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("pagesloaded", { pagesCount: app.pagesCount });
    await vi.advanceTimersByTimeAsync(1);
  };
  const control = (peer: any, action: string, payload: any) =>
    wrapper.fireWindow("message", {
      source: peer,
      origin: WRAPPER_ORIGIN,
      data: { type: "control-update", action, payload, id: `m-${action}` },
    });
  return { ...wrapper, dom, app, opts, dispatched, pagesLoaded, control };
}

describe("viewer.html opened by a link: the 20.0.1 URL parameters (wrapper)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("button switches hide the primary and secondary buttons", async () => {
    const { dom } = await startViewer(
      "?file=a.pdf&openFile=false&download=false&print=false&find=false&fullScreen=false&viewBookmark=false",
    );
    expect(dom.hidden()).toEqual(BUTTON_IDS);
  });

  it("each switch hides its own button only", async () => {
    expect((await startViewer("?file=a.pdf&download=false")).dom.hidden()).toEqual(["downloadButton", "secondaryDownload"]);
    expect((await startViewer("?file=a.pdf&print=0")).dom.hidden()).toEqual(["printButton", "secondaryPrint"]);
    expect((await startViewer("?file=a.pdf&find=FALSE")).dom.hidden()).toEqual(["viewFindButton"]);
    expect((await startViewer("?file=a.pdf")).dom.hidden()).toEqual([]);
  });

  it("a switch can never show a button: true does nothing", async () => {
    const dom = viewerDom();
    dom.real.getElementById("downloadButton")!.classList.add("hidden", "ng2-btn-hidden");
    const wrapper = loadWrapper({
      search: "?file=a.pdf&download=true&print=true&openFile=1",
      app: viewerApp(),
      appOptions: appOptions(),
      document: dom.members,
    });
    wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });
    await wrapper.settle();
    expect(dom.hidden()).toEqual(["downloadButton"]);
  });

  it("locale and useOnlyCssZoom are set before PDF.js initializes", async () => {
    const { opts } = await startViewer("?file=a.pdf&locale=de-AT&useOnlyCssZoom=true");
    expect(opts.values.localeProperties).toEqual({ lang: "de-AT" });
    expect(opts.values.maxCanvasPixels).toBe(0);

    const plain = await startViewer("?file=a.pdf");
    expect(plain.opts.values.localeProperties).toBeUndefined();
    expect(plain.opts.values.maxCanvasPixels).toBe(33554432);
  });

  it("tools, modes, download name and the auto actions apply once the pages have loaded", async () => {
    const { app, dispatched, pagesLoaded } = await startViewer(
      "?file=a.pdf&cursor=H&scroll=H&spread=O&rotatecw=true&lastpage=true&startDownload=true&startPrint=true&fileName=direct-name",
    );
    expect(dispatched()).toEqual([]); // nothing before the document
    await pagesLoaded();
    expect(dispatched()).toEqual([
      ["switchcursortool", { tool: 1 }],
      ["switchscrollmode", { mode: 1 }],
      ["switchspreadmode", { mode: 1 }],
      ["rotatecw", undefined],
      ["download", undefined],
      ["print", undefined],
    ]);
    expect(app._contentDispositionFilename).toBe("direct-name.pdf");
    expect(app.pageAssignments).toEqual([5]); // lastpage

    // Once: a second document opened in the same viewer is left alone
    await pagesLoaded();
    expect(dispatched()).toHaveLength(6);
  });

  it("full words and the other letters", async () => {
    const { dispatched, pagesLoaded } = await startViewer(
      "?file=a.pdf&cursor=hand&scroll=wrapped&spread=EVEN&rotateccw=1",
    );
    await pagesLoaded();
    expect(dispatched()).toEqual([
      ["switchcursortool", { tool: 1 }],
      ["switchscrollmode", { mode: 2 }],
      ["switchspreadmode", { mode: 2 }],
      ["rotateccw", undefined],
    ]);
  });

  it("with no parameters the viewer is left as PDF.js starts it", async () => {
    const { app, dispatched, pagesLoaded, dom, opts } = await startViewer("?file=a.pdf");
    await pagesLoaded();
    expect(dispatched()).toEqual([]);
    expect(app.pageAssignments).toEqual([]);
    expect(app._contentDispositionFilename).toBeUndefined();
    expect(dom.hidden()).toEqual([]);
    expect(opts.values.localeProperties).toBeUndefined();
  });

  it("unknown parameters and PDF.js's own are ignored", async () => {
    const { app, dispatched, pagesLoaded, dom } = await startViewer(
      "?file=a.pdf&urlValidation=1&viewerId=x&pagesLoaded=true&beforePrint=true&whatever=false&showDownload=false&theme=dark",
    );
    await pagesLoaded();
    expect(dispatched()).toEqual([]);
    expect(app.pageAssignments).toEqual([]);
    expect(dom.hidden()).toEqual([]);
  });
});

describe("URL parameters: hostile values (wrapper)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  const fileNameFor = async (value: string) => {
    const { app, pagesLoaded } = await startViewer(`?file=a.pdf&fileName=${encodeURIComponent(value)}`);
    await pagesLoaded();
    return app._contentDispositionFilename;
  };

  it("fileName is reduced to a plain file name ending in .pdf", async () => {
    expect(await fileNameFor("report.pdf")).toBe("report.pdf");
    expect(await fileNameFor("report")).toBe("report.pdf");
    expect(await fileNameFor("Q3 report (final).PDF")).toBe("Q3 report (final).pdf");
    // Path separators: only the last segment survives
    expect(await fileNameFor("../../etc/passwd")).toBe("passwd.pdf");
    expect(await fileNameFor("..\\..\\windows\\system32\\evil.pdf")).toBe("evil.pdf");
    expect(await fileNameFor("C:\\Users\\me\\x.pdf")).toBe("x.pdf");
    expect(await fileNameFor("/absolute/path/")).toBeUndefined();
    // Markup and characters a file system refuses
    expect(await fileNameFor('<svg onload="alert(1)">.pdf')).toBe("svg onload=alert(1).pdf");
    expect(await fileNameFor('a<b>c:d"e|f?g*h.pdf')).toBe("abcdefgh.pdf");
    expect(await fileNameFor("javascript:alert(1)")).toBe("javascriptalert(1).pdf");
    // Control characters, bidi overrides (the "fdp.exe" spoof), leading dots
    expect(await fileNameFor("inv\u0000oice\r\n.pdf")).toBe("invoice.pdf");
    expect(await fileNameFor("invoice\u202Efdp.exe")).toBe("invoicefdp.exe.pdf");
    expect(await fileNameFor("...hidden")).toBe("hidden.pdf");
    expect(await fileNameFor("   ")).toBeUndefined();
    expect(await fileNameFor(".pdf")).toBe("pdf.pdf");
  });

  it("a very long fileName is cut, an absurdly long one is dropped", async () => {
    const cut = await fileNameFor("A".repeat(500) + ".pdf");
    expect(cut).toBe("A".repeat(146) + ".pdf");
    expect(await fileNameFor("A".repeat(5000))).toBeUndefined();
  });

  it("values outside the fixed sets do nothing", async () => {
    const { app, dispatched, pagesLoaded, dom, opts } = await startViewer(
      "?file=a.pdf" +
        "&cursor=" + encodeURIComponent("javascript:alert(1)") +
        "&scroll=" + encodeURIComponent("<script>alert(1)</script>") +
        "&spread=sideways&cursor=zoom" +
        "&download=" + encodeURIComponent("javascript:alert(1)") +
        "&print=" + encodeURIComponent("<b>false</b>") +
        "&find=no&openFile=off&fullScreen=&viewBookmark=falsey" +
        "&startPrint=yes&startDownload=truthy&lastpage=2&rotatecw=on&useOnlyCssZoom=TRUE!" +
        "&locale=" + encodeURIComponent('de"><script>alert(1)</script>'),
    );
    await pagesLoaded();
    expect(dispatched()).toEqual([]);
    expect(app.pageAssignments).toEqual([]);
    expect(dom.hidden()).toEqual([]);
    expect(opts.values.localeProperties).toBeUndefined();
    expect(opts.values.maxCanvasPixels).toBe(33554432);
  });

  it("locale takes a language tag and nothing else", async () => {
    const localeFor = async (value: string) =>
      (await startViewer(`?file=a.pdf&locale=${encodeURIComponent(value)}`)).opts.values.localeProperties;
    expect(await localeFor("fr")).toEqual({ lang: "fr" });
    expect(await localeFor("zh-Hant-TW")).toEqual({ lang: "zh-Hant-TW" });
    expect(await localeFor("../../locale")).toBeUndefined();
    expect(await localeFor("de;x")).toBeUndefined();
    expect(await localeFor("d")).toBeUndefined();
    expect(await localeFor("de-" + "x".repeat(40))).toBeUndefined();
  });

  it("very long values are not booleans or modes", async () => {
    const { dispatched, pagesLoaded, dom } = await startViewer(
      "?file=a.pdf&cursor=" + "H".repeat(5000) + "&download=" + "false".repeat(1000) + "&startPrint=" + "true".repeat(1000),
    );
    await pagesLoaded();
    expect(dispatched()).toEqual([]);
    expect(dom.hidden()).toEqual([]);
  });

  it("parameter names cannot reach object internals", async () => {
    const { dispatched, pagesLoaded } = await startViewer(
      "?file=a.pdf&__proto__=polluted&constructor=x&cursor=__proto__&scroll=constructor&spread=toString",
    );
    await pagesLoaded();
    expect(dispatched()).toEqual([]);
    expect(({} as any).polluted).toBeUndefined();
  });

  it("errorMessage is shown as text, never as markup", async () => {
    const hostile = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script><b>bold</b>';
    const { app, dom } = await startViewer(
      `?file=missing.pdf&errorOverride=true&errorMessage=${encodeURIComponent(hostile)}`,
    );
    app.eventBus.fire("documenterror", { message: "Missing PDF file." });

    const bar = dom.bar()!;
    expect(bar.querySelector("img, script, b")).toBeNull();
    expect(bar.firstChild!.childNodes).toHaveLength(1); // one text node
    expect(bar.firstChild!.textContent).toBe(hostile);
    expect((window as any).__xss).toBeUndefined();
  });

  it("a very long errorMessage is cut to 300 characters, control characters become spaces", async () => {
    const long = await startViewer(`?file=missing.pdf&errorOverride=true&errorMessage=${"x".repeat(20000)}`);
    long.app.eventBus.fire("documenterror", { message: "Missing PDF file." });
    const text = long.dom.bar()!.firstChild!.textContent!;
    expect(text).toHaveLength(300);
    expect(text.endsWith("\u2026")).toBe(true);

    const lines = await startViewer(
      `?file=missing.pdf&errorOverride=true&errorMessage=${encodeURIComponent("line one\r\n\tline\u0000two \u202Eevil")}`,
    );
    lines.app.eventBus.fire("documenterror", { message: "Missing PDF file." });
    expect(lines.dom.bar()!.firstChild!.textContent).toBe("line one line two evil");
  });
});

describe("URL parameters: a host component's configuration wins (wrapper)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  const HOSTILE_QUERY =
    "?ng2channel=c1&file=a.pdf&download=false&startPrint=true&startDownload=true&lastpage=true" +
    "&cursor=hand&scroll=horizontal&fileName=from-url.pdf&errorMessage=From+the+URL&errorOverride=true";
  const controlOnChannel = (wrapper: any, opener: any, action: string, payload: any) =>
    wrapper.fireWindow("message", {
      source: opener,
      origin: WRAPPER_ORIGIN,
      data: { type: "control-update", action, payload, id: `m-${action}`, channel: "c1" },
    });

  it("URL switches are applied before the host hears of the viewer, so its configuration lands on top", async () => {
    const opener = fakePeer();
    let hiddenWhenHostWasTold: string[] | null = null;
    const dom = viewerDom();
    opener.document.dispatchEvent.mockImplementation(() => {
      hiddenWhenHostWasTold = dom.hidden();
      return true;
    });
    const wrapper = loadWrapper({ search: HOSTILE_QUERY, opener, app: viewerApp(), appOptions: appOptions(), document: dom.members });
    wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });
    await wrapper.settle();
    expect(hiddenWhenHostWasTold).toEqual(["downloadButton", "secondaryDownload"]);

    // The host shows the button: its word is the last one
    controlOnChannel(wrapper, opener, "configure", [{ action: "show-download", payload: true }]);
    expect(dom.hidden()).toEqual([]);
  });

  it("the auto actions, modes and download name from the URL are skipped once a host has spoken", async () => {
    const opener = fakePeer();
    const { app, dispatched, pagesLoaded, fireWindow } = await startViewer(HOSTILE_QUERY, { opener });
    controlOnChannel({ fireWindow }, opener, "configure", [{ action: "show-print", payload: false }]);

    await pagesLoaded();

    expect(dispatched()).toEqual([]); // no print, no download, no tool or mode change
    expect(app.pageAssignments).toEqual([]);
    expect(app._contentDispositionFilename).toBeUndefined();
  });

  it("the host's error settings replace the URL's", async () => {
    const opener = fakePeer();
    const { app, dom, fireWindow } = await startViewer(HOSTILE_QUERY, { opener });
    controlOnChannel({ fireWindow }, opener, "configure", [
      { action: "set-error-config", payload: { show: true, message: "", override: false, append: true } },
    ]);
    app.eventBus.fire("documenterror", { message: "Missing PDF file." });
    expect(dom.bar()!.firstChild!.textContent).toBe("Missing PDF file.");
  });

  it("a message that is not from the host does not count as one", async () => {
    const opener = fakePeer();
    const { dispatched, pagesLoaded, fireWindow } = await startViewer(HOSTILE_QUERY, { opener });
    fireWindow("message", {
      source: fakePeer(), // some other window
      origin: WRAPPER_ORIGIN,
      data: { type: "control-update", action: "show-print", payload: true, id: "x", channel: "c1" },
    });
    await pagesLoaded();
    expect(dispatched().map((d: any[]) => d[0])).toContain("print"); // still a viewer on its own
  });
});

describe("error bar in a window of its own (wrapper)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  const fail = (app: any, message = "Missing PDF file.") => app.eventBus.fire("documenterror", { message });

  it("shows PDF.js's message as an alert under the toolbar", async () => {
    const { app, dom } = await startViewer("?file=missing.pdf");
    expect(dom.bar()).toBeNull();
    fail(app);
    const bar = dom.bar()!;
    expect(bar.getAttribute("role")).toBe("alert");
    expect(bar.parentElement!.id).toBe("mainContainer");
    expect(bar.firstChild!.textContent).toBe("Missing PDF file.");
    expect(bar.querySelector("button")!.getAttribute("aria-label")).toBe("Close");
  });

  it.each([
    ["errorMessage=Call+IT.", "Missing PDF file. Call IT."],
    ["errorMessage=Call+IT.&errorAppend=true", "Missing PDF file. Call IT."],
    ["errorMessage=Call+IT.&errorOverride=true", "Call IT."],
    ["errorMessage=Call+IT.&errorOverride=true&errorAppend=true", "Call IT."],
    ["errorMessage=Call+IT.&errorAppend=false", "Call IT."],
    ["errorOverride=true", "Missing PDF file."],
    // What a 20.0.1 component wrote into every URL without a message
    ["errorMessage=undefined&errorAppend=true", "Missing PDF file."],
  ])("%s shows %j", async (query, shown) => {
    const { app, dom } = await startViewer(`?file=missing.pdf&${query}`);
    fail(app);
    expect(dom.bar()!.firstChild!.textContent).toBe(shown);
  });

  it("goes away with its close button, and when another document comes up", async () => {
    const first = await startViewer("?file=missing.pdf");
    fail(first.app);
    first.dom.bar()!.querySelector("button")!.click();
    expect(first.dom.bar()).toBeNull();

    const second = await startViewer("?file=missing.pdf");
    fail(second.app);
    second.app.eventBus.fire("pagesinit");
    expect(second.dom.bar()).toBeNull();

    fail(second.app, "Invalid or corrupted PDF file.");
    expect(second.dom.bar()!.firstChild!.textContent).toBe("Invalid or corrupted PDF file.");
  });

  it("pop-up of a component: takes the component's error inputs, also when they arrive after the failure", async () => {
    const opener = fakePeer();
    const { app, dom, fireWindow } = await startViewer("?ng2channel=c1&file=missing.pdf", { opener });
    const configure = (payload: object) =>
      fireWindow("message", {
        source: opener,
        origin: WRAPPER_ORIGIN,
        data: { type: "control-update", action: "set-error-config", payload, id: "e", channel: "c1" },
      });

    fail(app);
    expect(dom.bar()!.firstChild!.textContent).toBe("Missing PDF file.");
    configure({ show: true, message: "Call IT.", override: true, append: true });
    expect(dom.bar()!.firstChild!.textContent).toBe("Call IT.");
    configure({ show: true, message: "Call IT.", override: false, append: true });
    expect(dom.bar()!.firstChild!.textContent).toBe("Missing PDF file. Call IT.");
    // showErrorOverlay=false in the component
    configure({ show: false, message: "Call IT.", override: false, append: true });
    expect(dom.bar()).toBeNull();
    // The failure is still reported to the component
    expect(received(opener, "event-notification").some((m) => m.eventName === "documentError")).toBe(true);
  });

  it("errorShow=false in the URL (a noopener window of a component that draws nothing)", async () => {
    const { app, dom } = await startViewer("?file=missing.pdf&errorShow=false&errorMessage=x");
    fail(app);
    expect(dom.bar()).toBeNull();
  });

  it("embedded in a component: no bar, the component shows the failure", async () => {
    const parent = fakePeer();
    const { app, dom, control } = await startViewer("?file=missing.pdf", { parent });
    control(parent, "configure", []);
    fail(app);
    await vi.advanceTimersByTimeAsync(1000);
    expect(dom.bar()).toBeNull();
    expect(received(parent, "state-change").some((m) => m.property === "error" && m.value === "Missing PDF file.")).toBe(true);
  });

  it("embedded, failure before the component's first message: the bar is withdrawn when it speaks", async () => {
    const parent = fakePeer();
    const { app, dom, control } = await startViewer("?file=missing.pdf", { parent });
    fail(app);
    expect(dom.bar()).toBeNull(); // waits a moment for the component
    control(parent, "configure", []);
    await vi.advanceTimersByTimeAsync(1000);
    expect(dom.bar()).toBeNull();
  });

  it("viewer.html in a hand-made iframe, no component: the bar appears", async () => {
    const parent = fakePeer();
    const { app, dom } = await startViewer("?file=missing.pdf&errorMessage=Call+IT.", { parent });
    fail(app);
    await vi.advanceTimersByTimeAsync(400);
    expect(dom.bar()!.firstChild!.textContent).toBe("Missing PDF file. Call IT.");
  });

  it("PDF.js could not start: shown in a window of its own", async () => {
    const dom = viewerDom();
    const wrapper = loadWrapper({ search: "?file=a.pdf", document: dom.members });
    wrapper.fireDocument("DOMContentLoaded");
    await vi.advanceTimersByTimeAsync(1100);
    expect(dom.bar()!.firstChild!.textContent).toBe("The PDF viewer couldn't start (PDF.js did not start)");
  });
});

describe("zoom and page asked for around PDF.js's initial view (wrapper)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  function unevenDocument() {
    let resolvePages!: () => void;
    const pagesPromise = new Promise<void>((r) => (resolvePages = r));
    const app = viewerApp({ pdfViewer: { hasEqualPageSizes: false, pagesPromise } });
    return { app, resolvePages };
  }
  const zooms = (dispatched: any[][]) =>
    dispatched.filter((d) => d[0] === "scalechanged").map((d) => d[1].value);

  it("pages of different sizes: what the host asked for after the first view is applied again after the second", async () => {
    const parent = fakePeer();
    const { app, resolvePages } = unevenDocument();
    const { control, dispatched } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("documentinit"); // first initial view is set

    control(parent, "set-zoom", "2"); // an (onDocumentLoad) handler
    control(parent, "set-page", 3);
    expect(zooms(dispatched())).toEqual(["2"]);
    expect(app.pageAssignments).toEqual([3]);

    resolvePages(); // PDF.js now sets its initial view a second time
    await vi.advanceTimersByTimeAsync(1);

    expect(zooms(dispatched())).toEqual(["2", "2"]);
    expect(app.pageAssignments).toEqual([3, 3]);

    // Only once: a later zoom is the reader's business
    control(parent, "set-zoom", "1.5");
    await vi.advanceTimersByTimeAsync(11000);
    expect(zooms(dispatched())).toEqual(["2", "2", "1.5"]);
  });

  it("pages of one size: there is no second pass, nothing is applied twice", async () => {
    const parent = fakePeer();
    const app = viewerApp();
    const { control, dispatched } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("documentinit");
    control(parent, "set-zoom", "2");
    control(parent, "set-page", 3);
    await vi.advanceTimersByTimeAsync(11000);
    expect(zooms(dispatched())).toEqual(["2"]);
    expect(app.pageAssignments).toEqual([3]);
  });

  it("pages that never finish loading: applied again after PDF.js's own 10 second limit", async () => {
    const parent = fakePeer();
    const { app } = unevenDocument(); // the pages promise stays pending
    const { control, dispatched } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("documentinit");
    control(parent, "set-zoom", "page-width");
    await vi.advanceTimersByTimeAsync(9000);
    expect(zooms(dispatched())).toEqual(["page-width"]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(zooms(dispatched())).toEqual(["page-width", "page-width"]);
  });

  it("a request made before the first view goes to PDF.js as the initial page, and is not repeated", async () => {
    const parent = fakePeer();
    const { app, resolvePages } = unevenDocument();
    app.isInitialViewSet = false;
    const { control } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    control(parent, "set-page", 4);
    expect(app.initialBookmark).toBe("page=4");
    expect(app.pageAssignments).toEqual([]);

    app.isInitialViewSet = true;
    app.eventBus.fire("documentinit");
    resolvePages();
    await vi.advanceTimersByTimeAsync(1);
    expect(app.pageAssignments).toEqual([]);
  });

  it("go-to-last-page before the first view is handed to PDF.js the same way", async () => {
    const parent = fakePeer();
    const app = viewerApp({ isInitialViewSet: false });
    const { control } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("documentloaded");
    control(parent, "go-to-last-page", true);
    expect(app.initialBookmark).toBe("page=5");
    expect(app.pageAssignments).toEqual([]);
  });

  it("a handler that runs before the wrapper hears of the first view is covered too", async () => {
    // The component's own 'documentinit' listener can come first, and an
    // (onDocumentLoad) handler in it sets the page through the wrapper's API
    const parent = fakePeer();
    const { app, resolvePages } = unevenDocument();
    app.isInitialViewSet = false;
    const { control, win } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.isInitialViewSet = true; // PDF.js: first pass done, 'documentinit' being dispatched
    win.Ng2PdfJsViewerAPI.updateControl("set-page", 3);
    app.eventBus.fire("documentinit");
    expect(app.pageAssignments).toEqual([3]);

    resolvePages();
    await vi.advanceTimersByTimeAsync(1);
    expect(app.pageAssignments).toEqual([3, 3]);
    void control;
  });

  it("pages loaded before the first view (a tab in the background): still applied again after the second pass", async () => {
    const parent = fakePeer();
    const { app, resolvePages } = unevenDocument();
    app.isInitialViewSet = false;
    const { control, dispatched } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    resolvePages();
    await vi.advanceTimersByTimeAsync(50); // nothing to finish yet: no first pass
    app.isInitialViewSet = true;
    control(parent, "set-zoom", "2");
    app.eventBus.fire("documentinit");
    await vi.advanceTimersByTimeAsync(1);
    expect(zooms(dispatched())).toEqual(["2", "2"]);
  });

  it("page then zoom from one handler: PDF.js is shown where the view is before it zooms", async () => {
    const parent = fakePeer();
    const order: string[] = [];
    const app = viewerApp();
    app.pdfViewer.update = vi.fn(() => order.push("update"));
    app.eventBus.dispatch.mockImplementation((name: string) => order.push(name));
    const { control } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("documentinit");

    control(parent, "set-page", 3);
    control(parent, "set-zoom", "2");
    expect(order).toEqual(["update", "scalechanged"]);

    // A zoom on its own keeps the reader's position: nothing extra
    control(parent, "set-zoom", "1.5");
    expect(order).toEqual(["update", "scalechanged", "scalechanged"]);

    // PDF.js has caught up by itself ('updateviewarea' after the scroll)
    control(parent, "set-page", 4);
    app.eventBus.fire("updateviewarea", {});
    control(parent, "set-zoom", "1");
    expect(order.filter((o) => o === "update")).toHaveLength(1);
  });

  it("another document opened in the meantime is not touched", async () => {
    const parent = fakePeer();
    const { app, resolvePages } = unevenDocument();
    const { control, dispatched } = await startViewer("?file=a.pdf", { parent, app });
    app.eventBus.fire("pagesinit");
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("documentinit");
    control(parent, "set-zoom", "2");
    app.pdfDocument = {}; // the reader opened another file
    resolvePages();
    await vi.advanceTimersByTimeAsync(1);
    expect(zooms(dispatched())).toEqual(["2"]);
  });
});
