import { afterEach, describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SimpleChange } from "@angular/core";
import { PdfJsViewerComponent } from "../src/ng2-pdfjs-viewer.component";

// Same pattern as the other specs: the component as a plain class, with only
// the injectables the tested paths use faked.
function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

// A stand-in for the #iframe ViewChild. Returns the element so a test can
// swap its contentWindow, the way the browser does after a DOM move.
function attachIframe(comp: PdfJsViewerComponent, app: any = undefined) {
  const element: any = {
    contentWindow: { location: { replace: vi.fn() }, PDFViewerApplication: app },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  (comp as any).iframe = { nativeElement: element };
  return element;
}

const freshWindow = (app: any = undefined) => ({
  location: { replace: vi.fn() },
  PDFViewerApplication: app,
});

const microtasks = () => new Promise((r) => setTimeout(r, 0));

// The wrapper is a plain script; a region of it is evaluated against fakes,
// the way component-logic.spec.ts runs updateZoom.
const WRAPPER = readFileSync(
  resolve(process.cwd(), "pdfjs/web/postmessage-wrapper.js"),
  "utf8",
);
function wrapperRegion(name: string): string {
  const start = WRAPPER.indexOf(`// #region ${name}`);
  expect(start, `wrapper region "${name}"`).toBeGreaterThan(-1);
  return WRAPPER.slice(start, WRAPPER.indexOf("// #endregion", start));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("zoom input: a bare number above PDF.js's maximum scale is a percentage", () => {
  function zoomSpy(comp: PdfJsViewerComponent) {
    const sent: unknown[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation(
      (action: any, payload: any) => (sent.push([action, payload]), Promise.resolve()),
    );
    const emitted: string[] = [];
    comp.zoomChange.subscribe((v) => emitted.push(v));
    return { sent, emitted };
  }

  it('reads zoom="150" as 150% and sends the viewer a scale factor', async () => {
    const comp = makeComponent();
    const { sent, emitted } = zoomSpy(comp);

    comp.zoom = "150";

    expect(comp.zoom).toBe("1.5");
    expect(sent).toEqual([["set-zoom", "1.5"]]);
    // The write-back is not emitted inside the setter (the input is being
    // delivered by change detection), but right after it
    expect(emitted).toEqual([]);
    await microtasks();
    expect(emitted).toEqual(["1.5"]);
  });

  it("writing the emitted value back in is a no-op, so [(zoom)] does not loop", async () => {
    const comp = makeComponent();
    const { sent, emitted } = zoomSpy(comp);
    comp.zoom = "150";
    await microtasks();

    comp.zoom = emitted[0]; // what a two-way binding does
    comp.zoom = "150"; // and the parent re-sending its original value
    await microtasks();

    expect(sent).toEqual([["set-zoom", "1.5"]]);
    expect(emitted).toEqual(["1.5"]);
  });

  it("accepts a number where a string is declared: [zoom]=\"150\" and [zoom]=\"1.5\"", async () => {
    const comp = makeComponent();
    const { sent, emitted } = zoomSpy(comp);

    comp.zoom = 150;
    expect(comp.zoom).toBe("1.5");
    comp.zoom = 1.5; // same zoom: nothing more to do
    comp.zoom = 2;
    expect(comp.zoom).toBe("2");
    await microtasks();

    expect(sent).toEqual([["set-zoom", "1.5"], ["set-zoom", "2"]]);
    expect(emitted).toEqual(["2"]); // the superseded "1.5" write-back is dropped
  });

  it("leaves scale factors, percent strings and named values as they were", () => {
    const comp = makeComponent();
    const { sent, emitted } = zoomSpy(comp);

    for (const value of ["1.5", "10", "25", "150%", "page-width", "page-height"]) {
      comp.zoom = value;
      expect(comp.zoom).toBe(value);
    }

    expect(sent.map((s: any) => s[1])).toEqual(["1.5", "10", "25", "150%", "page-width", "page-height"]);
    // Emitted inside the setter, as before
    expect(emitted).toEqual(["1.5", "10", "25", "150%", "page-width", "page-height"]);
  });

  it("the viewer reporting the scale it was given does not emit again", async () => {
    const comp = makeComponent();
    const handlers = await bindEventBus(comp);
    const emitted: string[] = [];
    comp.zoom = "150";
    await microtasks();
    comp.zoomChange.subscribe((v) => emitted.push(v));

    handlers.scalechanging({ scale: 1.5 });
    expect(emitted).toEqual([]);

    handlers.scalechanging({ scale: 1.7 }); // the user zooms in
    expect(emitted).toEqual(["1.7"]);
    expect(comp.zoom).toBe("1.7");
  });

  it("setZoom() reads its argument the same way", () => {
    const comp = makeComponent();
    const { sent } = zoomSpy(comp);
    comp.setZoom("150");
    comp.setZoom(175);
    comp.setZoom("2");
    comp.setZoom("page-fit");
    expect(sent.map((s: any) => s[1])).toEqual(["1.5", "1.75", "2", "page-fit"]);
  });
});

// Runs bindToPdfJsEventBus() against a fake viewer and returns the handlers
// the component registered on its event bus.
async function bindEventBus(comp: PdfJsViewerComponent) {
  const handlers: Record<string, (e?: any) => void> = {};
  const app = {
    initialized: true,
    initializedPromise: Promise.resolve(),
    eventBus: { on: (name: string, fn: any) => (handlers[name] = fn), off: vi.fn() },
  };
  const element = attachIframe(comp, app);
  (comp as any).bindToPdfJsEventBus();
  document.dispatchEvent(
    new CustomEvent("webviewerloaded", { detail: { source: element.contentWindow } }),
  );
  await microtasks();
  (comp as any).teardownPdfJsEventBindings();
  return handlers;
}

describe("[(page)]: pageChange, and no navigation for the page the viewer is on", () => {
  it("emits pageChange alongside onPageChange when the viewer's page changes", async () => {
    const comp = makeComponent();
    const handlers = await bindEventBus(comp);
    const seen: string[] = [];
    comp.onPageChange.subscribe((n) => seen.push(`onPageChange ${n}`));
    comp.pageChange.subscribe((n) => seen.push(`pageChange ${n}`));

    handlers.pagechanging({ pageNumber: 4 });

    expect(seen).toEqual(["onPageChange 4", "pageChange 4"]);
  });

  // PDF.js scrolls to the top of a page whenever its page is assigned, also
  // when it is the current one. Record the assignments.
  function viewerOnPage(current: number, pagesCount = 6) {
    const assigned: unknown[] = [];
    const app = {
      initialized: true,
      pagesCount,
      get page() {
        return current;
      },
      set page(n: number) {
        assigned.push(n);
        current = n;
      },
    };
    return { app, assigned };
  }

  it("writing the current page back does not assign it, so the scroll position stays", () => {
    const comp = makeComponent();
    const { app, assigned } = viewerOnPage(3);
    attachIframe(comp, app);

    comp.page = 3; // the write-back of [(page)] or of (onPageChange) -> [page]

    expect(assigned).toEqual([]);
  });

  it("a different page still navigates", () => {
    const comp = makeComponent();
    const { app, assigned } = viewerOnPage(3);
    attachIframe(comp, app);

    comp.page = 5;
    comp.page = "2" as any; // a static page="2" attribute is a string

    expect(assigned).toEqual([5, 2]);
  });

  it("ignores a page outside the document with a warning, without throwing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    const { app, assigned } = viewerOnPage(3);
    attachIframe(comp, app);

    expect(() => {
      comp.page = 999;
      comp.page = 0;
      comp.page = null as any;
      comp.page = undefined as any;
      comp.page = "abc" as any;
    }).not.toThrow();

    expect(assigned).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("page 999 is outside this document (1 to 6)"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('page "abc" is not a page number'));
  });
});

describe("setPage() / goToPage() outside the document", () => {
  function loadSetPageNumber(app: any) {
    return new Function(
      "PDFViewerApplication", "log",
      `${wrapperRegion("Page Navigation")}; return setPageNumber;`,
    )(app, () => {});
  }

  it("the wrapper rejects a page outside 1..pagesCount and names the range", () => {
    const assigned: number[] = [];
    const app = { pagesCount: 3, isInitialViewSet: true, set page(n: number) { assigned.push(n); } };
    const setPageNumber = loadSetPageNumber(app);

    for (const bad of [999, 0, -1, "abc", null]) {
      expect(() => setPageNumber(bad), String(bad)).toThrow(/out of range: valid pages are 1 to 3/);
    }
    setPageNumber(2);
    setPageNumber("3");
    expect(assigned).toEqual([2, 3]);
  });

  it("before the first view it still goes through PDF.js's initial bookmark", () => {
    const app: any = { pagesCount: 3, isInitialViewSet: false };
    loadSetPageNumber(app)(2);
    expect(app.initialBookmark).toBe("page=2");
  });

  it("the configure batch (the page input at load) skips a bad page and applies the rest", () => {
    const applied: string[] = [];
    const src = WRAPPER.slice(
      WRAPPER.indexOf("case 'configure': {"),
      WRAPPER.indexOf("default: {", WRAPPER.indexOf("case 'configure': {")),
    );
    const run = new Function("updateControl", "payload", `switch ('configure') { ${src} }`);
    const updateControl = (action: string) => {
      if (action === "set-page") throw new Error("Page 999 is out of range");
      applied.push(action);
    };
    expect(() =>
      run(updateControl, [{ action: "set-zoom" }, { action: "set-page" }, { action: "set-cursor" }]),
    ).toThrow("configure failed for: set-page");
    expect(applied).toEqual(["set-zoom", "set-cursor"]);
  });

  it("setPage() resolves success: false with the wrapper's error text", async () => {
    const comp = makeComponent();
    const posted: any[] = [];
    const element = attachIframe(comp);
    element.contentWindow.postMessage = (m: any) => posted.push(m);
    const queue = (comp as any).actionQueueManager;
    queue.setPostMessageExecutor((a: any) => (comp as any).sendControlMessageWithRequeue(a));
    queue.updateReadiness(5);
    queue.isDocumentLoaded = true;
    (comp as any).isPostMessageReady = true;
    (comp as any).postMessageReadiness = 5;

    const pending = comp.goToPage(999);
    expect(posted[0]).toMatchObject({ action: "set-page", payload: 999 });
    (comp as any).handleControlResponse({
      type: "control-response",
      id: posted[0].id,
      success: false,
      error: "Error processing set-page: Page 999 is out of range: valid pages are 1 to 3",
    });

    const result = await pending;
    expect(result.success).toBe(false);
    expect(result.error).toContain("valid pages are 1 to 3");
  });
});

describe("iframeBorder", () => {
  const border = (value: any) => {
    const comp = makeComponent();
    comp.iframeBorder = value;
    return { css: comp.iframeBorderCss, hasDefault: comp.getIframeClasses().includes("has-border") };
  };

  it("has no border by default", () => {
    const comp = makeComponent();
    expect(comp.iframeBorder).toBe("0");
    expect(comp.iframeBorderCss).toBeNull();
    expect(comp.getIframeClasses()).toBe("ng2-pdfjs-viewer-iframe");
  });

  it("turns the border off for every 'no' value, including \"none\" and \"false\"", () => {
    for (const off of [0, "0", false, "false", "none", "None", "", "  ", null, undefined]) {
      expect(border(off), JSON.stringify(off)).toEqual({ css: null, hasDefault: false });
    }
  });

  it("keeps the default border for the 'yes' values", () => {
    for (const on of [true, 1, "1", "true", "TRUE", 2, "2"]) {
      expect(border(on), JSON.stringify(on)).toEqual({ css: null, hasDefault: true });
    }
  });

  it("uses any other string as the CSS border", () => {
    vi.stubGlobal("CSS", { supports: (_p: string, v: string) => v !== "banana" });
    expect(border("2px solid #1976d2")).toEqual({ css: "2px solid #1976d2", hasDefault: false });
    expect(border(" 3px dashed red ")).toEqual({ css: "3px dashed red", hasDefault: false });
    // Not a border the browser understands: the default one, as before
    expect(border("banana")).toEqual({ css: null, hasDefault: true });
  });

  it("is applied with a style binding, not an inline style attribute", () => {
    const template = readFileSync(
      resolve(process.cwd(), "src/ng2-pdfjs-viewer.component.ts"),
      "utf8",
    );
    const iframeTag = template.slice(template.indexOf("<iframe"), template.indexOf("></iframe>"));
    expect(iframeTag).toContain('[style.border]="iframeBorderCss"');
    expect(iframeTag).not.toMatch(/\sstyle="/);
  });

  it("the getter returns what was bound", () => {
    const comp = makeComponent();
    comp.iframeBorder = "2px solid red";
    expect(comp.iframeBorder).toBe("2px solid red");
  });
});

describe("iframe re-created by a DOM move", () => {
  function loadedViewer(src: any = "/assets/a.pdf") {
    const comp = makeComponent();
    const element = attachIframe(comp);
    comp.pdfSrc = src;
    (comp as any).loadPdf();
    return { comp, element, firstReplace: element.contentWindow.location.replace as ReturnType<typeof vi.fn> };
  }
  const fireLoad = (comp: PdfJsViewerComponent) => (comp as any).onIframeLoad();

  it("navigates the new document to the viewer again, with the same URL", async () => {
    const { comp, element, firstReplace } = loadedViewer();
    const viewerUrl = firstReplace.mock.calls[0][0];
    (comp as any).isPostMessageReady = true;
    (comp as any).initialConfigQueued = true;

    element.contentWindow = freshWindow(); // the browser's new about:blank document
    fireLoad(comp);
    await microtasks();

    expect(element.contentWindow.location.replace.mock.calls).toEqual([[viewerUrl]]);
    expect(firstReplace).toHaveBeenCalledTimes(1);
    // Readiness starts over, so the configuration snapshot is sent again
    expect((comp as any).isPostMessageReady).toBe(false);
    expect((comp as any).initialConfigQueued).toBe(false);
    expect(comp.isLoading).toBe(true);
  });

  it("does nothing for the load of the window it navigated itself: not on first load, no loop", async () => {
    const { comp, element, firstReplace } = loadedViewer();

    fireLoad(comp); // the viewer (or the initial about:blank) finishing in the same window
    await microtasks();
    expect(firstReplace).toHaveBeenCalledTimes(1);

    element.contentWindow = freshWindow();
    fireLoad(comp);
    await microtasks();
    const secondReplace = element.contentWindow.location.replace;
    fireLoad(comp); // the reloaded viewer finishing
    fireLoad(comp);
    await microtasks();
    expect(secondReplace).toHaveBeenCalledTimes(1);
  });

  it("folds several moves in one turn into one reload", async () => {
    const { comp, element } = loadedViewer();
    element.contentWindow = freshWindow();
    fireLoad(comp);
    element.contentWindow = freshWindow();
    fireLoad(comp);
    const last = (element.contentWindow = freshWindow());
    fireLoad(comp);
    await microtasks();
    expect(last.location.replace).toHaveBeenCalledTimes(1);
  });

  it("does nothing before the viewer was ever navigated", async () => {
    const comp = makeComponent();
    const element = attachIframe(comp);
    element.contentWindow = freshWindow();
    fireLoad(comp);
    await microtasks();
    expect(element.contentWindow.location.replace).not.toHaveBeenCalled();
  });

  it("does nothing in external-window mode", async () => {
    const { comp, element } = loadedViewer();
    comp.externalWindow = true;
    element.contentWindow = freshWindow();
    fireLoad(comp);
    await microtasks();
    expect(element.contentWindow.location.replace).not.toHaveBeenCalled();
  });

  it("leaves it to a pdfSrc change or refresh() that already navigated the new window", async () => {
    const { comp, element } = loadedViewer();
    element.contentWindow = freshWindow();
    fireLoad(comp);
    comp.pdfSrc = "/assets/b.pdf";
    (comp as any).loadPdf(); // navigates the new window before the queued reload runs
    await microtasks();
    expect(element.contentWindow.location.replace).toHaveBeenCalledTimes(1);
    expect(element.contentWindow.location.replace.mock.calls[0][0]).toContain("b.pdf");
  });

  it("listens from ngAfterViewInit and is torn down on destroy", async () => {
    const comp = makeComponent();
    const element = attachIframe(comp);
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngAfterViewInit();
    expect(element.addEventListener).toHaveBeenCalledWith("load", (comp as any).onIframeLoad);

    element.contentWindow = freshWindow();
    fireLoad(comp);
    comp.ngOnDestroy(); // destroyed with a reload still queued
    await microtasks();

    expect(element.removeEventListener).toHaveBeenCalledWith("load", (comp as any).onIframeLoad);
    expect(element.contentWindow.location.replace).not.toHaveBeenCalled();
  });

  it("brings back the page, zoom and rotation the viewer was on", async () => {
    const { comp, element } = loadedViewer();
    // Where the user had got to: the component follows the viewer's events
    (comp as any)._page = 4;
    (comp as any)._zoom = "1.7";
    (comp as any)._rotation = 90;
    comp.contentProtection = { blockPrint: true };
    const sent: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation(
      (action: any, payload: any) => (sent.push([action, payload]), Promise.resolve()),
    );

    element.contentWindow = freshWindow();
    fireLoad(comp);
    await microtasks();
    (comp as any).queueAllConfigurations(); // what the new viewer's ready message triggers

    const steps = sent.filter((s) => s[0] === "configure").flatMap((s) => s[1]);
    const payloadOf = (action: string) => steps.find((s: any) => s.action === action)?.payload;
    expect(payloadOf("set-page")).toBe(4);
    expect(payloadOf("set-zoom")).toBe("1.7");
    // Setter-dispatched state is not in the snapshot; it is queued again
    expect(sent).toContainEqual(["set-rotation", 90]);
    expect(sent).toContainEqual(["show-print", false]);
  });

  it("re-uses the blob of a document it downloaded instead of fetching it again", async () => {
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;
    const revoked: string[] = [];
    (URL as any).createObjectURL = () => `blob:${location.origin}/1`;
    (URL as any).revokeObjectURL = (u: string) => revoked.push(u);
    try {
      const fetchMock = vi.fn(async () => ({
        ok: true, status: 200, statusText: "OK", headers: new Headers(), body: null,
        blob: async () => new Blob(["%PDF-"]),
      }));
      vi.stubGlobal("fetch", fetchMock);
      const { comp, element, firstReplace } = loadedViewer("https://bucket.s3.amazonaws.com/file.pdf");
      await vi.waitFor(() => expect(firstReplace).toHaveBeenCalledTimes(1));

      element.contentWindow = freshWindow();
      fireLoad(comp);
      await microtasks();

      expect(element.contentWindow.location.replace.mock.calls[0][0]).toBe(firstReplace.mock.calls[0][0]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(revoked).toEqual([]);
    } finally {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    }
  });
});

describe("view restore after a hidden load (wrapper)", () => {
  // A fake PDF.js viewer: scale assignments and page assignments are recorded,
  // and the container's size is whatever the test says.
  function setup(initial: { width: number; height: number }) {
    const listeners: Record<string, Array<(e?: any) => void>> = {};
    const size = { ...initial };
    const log: string[] = [];
    let scaleValue = "auto";
    let scale = 1.25;
    let page = 1;
    const viewer = {
      container: { get clientWidth() { return size.width; }, get clientHeight() { return size.height; } },
      pagesCount: 6,
      get currentScale() { return scale; },
      get currentScaleValue() { return scaleValue; },
      set currentScaleValue(v: string) {
        log.push(`zoom=${v}`);
        scaleValue = v;
        // Like PDF.js: a fit mode computed from a zero-size container is negative
        scale = parseFloat(v) > 0 ? parseFloat(v) : size.width === 0 ? -0.049 : 1.25;
        app.eventBus.dispatch("scalechanging", { scale });
      },
      get currentPageNumber() { return page; },
      set currentPageNumber(n: number) {
        log.push(`page=${n}`);
        const changed = n !== page;
        page = n;
        if (changed) app.eventBus.dispatch("pagechanging", { pageNumber: n });
      },
    };
    const app: any = {
      pdfDocument: {},
      pdfViewer: viewer,
      eventBus: {
        on: (name: string, fn: any) => (listeners[name] ||= []).push(fn),
        dispatch: (name: string, e: any) => (listeners[name] || []).forEach((fn) => fn(e)),
      },
    };
    const windowListeners: Array<() => void> = [];
    const fakeWindow = {
      addEventListener: (_n: string, fn: any) => windowListeners.push(fn),
      removeEventListener: (_n: string, fn: any) => windowListeners.splice(windowListeners.indexOf(fn), 1),
    };
    const observers: Array<{ cb: () => void; connected: boolean }> = [];
    class FakeResizeObserver {
      private entry: { cb: () => void; connected: boolean };
      constructor(cb: () => void) { observers.push((this.entry = { cb, connected: false })); }
      observe() { this.entry.connected = true; }
      disconnect() { this.entry.connected = false; }
    }
    new Function(
      "window", "ResizeObserver", "app",
      `${wrapperRegion("View Restore After A Hidden Spell")}; installHiddenViewRestore(app);`,
    )(fakeWindow, FakeResizeObserver, app);
    return {
      viewer, log, size, windowListeners,
      armed: () => windowListeners.length > 0 || observers.some((o) => o.connected),
      resize: () => [...windowListeners].forEach((fn) => fn()),
      observe: () => observers.filter((o) => o.connected).forEach((o) => o.cb()),
    };
  }

  it("re-applies the zoom and the page when a viewer loaded at zero size gets a size", () => {
    const v = setup({ width: 0, height: 0 });
    v.viewer.currentScaleValue = "auto"; // PDF.js's initial view, computed from nothing
    v.viewer.currentPageNumber = 3; // the page input
    expect(v.viewer.currentScale).toBeLessThan(0);
    expect(v.armed()).toBe(true);
    v.log.length = 0;

    Object.assign(v.size, { width: 1200, height: 800 }); // the tab is shown
    v.resize();

    // 'auto' twice: the first assignment gives the pages a real size, the
    // second lets it read their orientation
    expect(v.log).toEqual(["zoom=auto", "zoom=auto", "page=3"]);
    expect(v.viewer.currentScale).toBe(1.25);
    expect(v.armed()).toBe(false);
  });

  it("runs once: later resizes and the user's own zooming are left alone", () => {
    const v = setup({ width: 0, height: 0 });
    v.viewer.currentScaleValue = "auto";
    Object.assign(v.size, { width: 1200, height: 800 });
    v.resize();
    v.log.length = 0;

    v.viewer.currentScaleValue = "2"; // the user zooms
    v.viewer.currentPageNumber = 5;
    v.log.length = 0;
    v.resize();
    v.observe();

    expect(v.log).toEqual([]);
    expect(v.armed()).toBe(false);
  });

  it("does nothing for a viewer that was visible from the start", () => {
    const v = setup({ width: 1200, height: 800 });
    v.viewer.currentScaleValue = "auto";
    v.viewer.currentPageNumber = 4;
    expect(v.armed()).toBe(false);
    v.log.length = 0;
    v.resize();
    expect(v.log).toEqual([]);
  });

  it("waits while the viewer is still hidden", () => {
    const v = setup({ width: 0, height: 0 });
    v.viewer.currentScaleValue = "page-fit";
    v.log.length = 0;
    v.resize(); // some other resize; still no size
    expect(v.log).toEqual([]);
    expect(v.armed()).toBe(true);
  });

  it("a visible viewer sent to a page while hidden is scrolled there when it comes back", () => {
    const v = setup({ width: 1200, height: 800 });
    v.viewer.currentScaleValue = "1.5";
    Object.assign(v.size, { width: 0, height: 0 }); // tab switched away
    v.viewer.currentPageNumber = 5; // setPage(5)
    expect(v.armed()).toBe(true);
    v.log.length = 0;

    Object.assign(v.size, { width: 1200, height: 800 });
    v.observe(); // it comes back at its old size: no resize event, only the observer

    expect(v.log).toEqual(["zoom=1.5", "page=5"]);
    expect(v.armed()).toBe(false);
  });

  it("a zoom change while hidden does not move the page", () => {
    const v = setup({ width: 1200, height: 800 });
    Object.assign(v.size, { width: 0, height: 0 });
    v.viewer.currentScaleValue = "page-width";
    v.log.length = 0;
    Object.assign(v.size, { width: 1200, height: 800 });
    v.observe();
    expect(v.log).toEqual(["zoom=page-width", "zoom=page-width"]);
  });
});

describe("event payloads filled from the document (wrapper)", () => {
  function load() {
    return new Function(
      `${wrapperRegion("Outline And Find Payloads")}; return { resolveDestPageNumber, serializeOutline, buildFindData };`,
    )();
  }

  // Page references as PDF.js hands them out, and a document that resolves them
  const ref = (num: number) => ({ num, gen: 0 });
  const pdfDocument = {
    numPages: 6,
    cachedPageNumber: (r: any) => (r.num === 5 ? 1 : null),
    getPageIndex: async (r: any) => {
      const index = ({ 7: 1, 9: 2, 15: 5 } as Record<number, number>)[r.num];
      if (index === undefined) throw new Error("no such page");
      return index;
    },
    getDestination: async (name: string) =>
      name === "chapter2" ? [ref(9), { name: "XYZ" }, 0, 792, null] : null,
  };

  it("resolves named and explicit destinations to 1-based page numbers", async () => {
    const { resolveDestPageNumber } = load();
    expect(await resolveDestPageNumber(pdfDocument, [ref(5), { name: "Fit" }])).toBe(1); // cached
    expect(await resolveDestPageNumber(pdfDocument, [ref(7), { name: "Fit" }])).toBe(2);
    expect(await resolveDestPageNumber(pdfDocument, "chapter2")).toBe(3);
    expect(await resolveDestPageNumber(pdfDocument, [5, { name: "Fit" }])).toBe(6); // page index
    expect(await resolveDestPageNumber(pdfDocument, "missing")).toBeUndefined();
    expect(await resolveDestPageNumber(pdfDocument, [ref(99), { name: "Fit" }])).toBeUndefined();
    expect(await resolveDestPageNumber(pdfDocument, [40, { name: "Fit" }])).toBeUndefined();
  });

  it("turns getOutline() into plain items with page numbers and children", async () => {
    const { serializeOutline } = load();
    const outline = [
      {
        title: "Chapter 1", bold: false, italic: false, color: new Uint8ClampedArray([0, 0, 0]),
        dest: [ref(5), { name: "XYZ" }, 0, 792, null], url: null, unsafeUrl: undefined, newWindow: undefined, count: 1,
        items: [{ title: "Section 1.1", dest: [ref(7), { name: "Fit" }], url: null, items: [] }],
      },
      { title: "Chapter 2", dest: "chapter2", url: null, bold: true, italic: true, items: [] },
      { title: "Project site", dest: null, url: "https://example.com/docs", items: [] },
      { title: "Next page", dest: null, url: null, action: "NextPage", items: [] },
      { title: "Dangling", dest: "missing", url: null, items: [] },
    ];

    const items = await serializeOutline(pdfDocument, outline);

    expect(items).toEqual([
      {
        title: "Chapter 1", dest: [ref(5), { name: "XYZ" }, 0, 792, null], pageNumber: 1,
        items: [{ title: "Section 1.1", dest: [ref(7), { name: "Fit" }], pageNumber: 2, items: [] }],
      },
      { title: "Chapter 2", dest: "chapter2", pageNumber: 3, bold: true, italic: true, items: [] },
      { title: "Project site", url: "https://example.com/docs", items: [] },
      { title: "Next page", action: "NextPage", items: [] },
      { title: "Dangling", dest: "missing", items: [] },
    ]);
    // postMessage clones the payload: it has to survive that unchanged
    expect(structuredClone(items)).toEqual(items);
    expect(JSON.parse(JSON.stringify(items))).toEqual(items);
  });

  it("gives an empty array for a document without an outline", async () => {
    const { serializeOutline } = load();
    expect(await serializeOutline(pdfDocument, null)).toEqual([]);
    expect(await serializeOutline(pdfDocument, undefined)).toEqual([]);
  });

  it("onFind: phraseSearch follows the kind of query", () => {
    const { buildFindData } = load();
    // The find bar and search(): one string, matched as a phrase
    expect(buildFindData({ query: "alpha beta", caseSensitive: true, entireWord: false, highlightAll: true, findPrevious: false }))
      .toEqual({ query: "alpha beta", phraseSearch: true, caseSensitive: true, entireWord: false, highlightAll: true, findPrevious: false });
    // A #search= URL without phrase=true: separate terms
    expect(buildFindData({ query: ["gamma", "page"], highlightAll: true }))
      .toMatchObject({ query: "gamma page", phraseSearch: false });
    // A PDF.js that still sends the flag is believed
    expect(buildFindData({ query: "x", phraseSearch: false })).toMatchObject({ phraseSearch: false });
    expect(buildFindData({})).toMatchObject({ query: "", phraseSearch: true });
  });

  it("the outline and bookmark relays use them", () => {
    expect(WRAPPER).toContain("serializeOutline(pdfDocument, outline)");
    expect(WRAPPER).toContain("resolveDestPageNumber(pdfDocument, params.dest)");
    expect(WRAPPER).toContain("sendEventNotification('find', buildFindData(event))");
    expect(WRAPPER).not.toContain("items: [], // Outline items are not available");
  });
});

describe("a document the component downloads keeps its name and its URL fragment", () => {
  const nameFor = (url: string) => (makeComponent() as any).fileNameFromUrl(url);

  it("takes the download name from the last path segment, decoded", () => {
    expect(nameFor("https://cdn.test/files/Annual%20Report%202026.pdf")).toBe("Annual Report 2026.pdf");
    expect(nameFor("https://cdn.test/files/REPORT.PDF?sig=abc#page=2")).toBe("REPORT.PDF");
    expect(nameFor("docs/a.pdf")).toBe("a.pdf");
    expect(nameFor("https://cdn.test/files/report")).toBe("report"); // the wrapper appends .pdf
  });

  it("falls back to the viewer's own name when the segment is not a PDF name", () => {
    expect(nameFor("https://api.test/export.php?id=3")).toBeUndefined();
    expect(nameFor("https://api.test/download.aspx")).toBeUndefined();
    expect(nameFor("https://api.test/")).toBeUndefined();
    expect(nameFor("https://api.test/files/%E0%A4%A.pdf")).toBeUndefined(); // malformed escape
  });

  function snapshotSteps(comp: PdfJsViewerComponent): any[] {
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
  const filenameStep = (steps: any[]) =>
    steps.find((s) => s.action === "set-download-filename")?.payload;

  async function fetchedViewer(src: string, inputs: object = {}) {
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;
    (URL as any).createObjectURL = () => `blob:${location.origin}/1`;
    (URL as any).revokeObjectURL = () => {};
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true, status: 200, statusText: "OK", headers: new Headers(), body: null,
      blob: async () => new Blob(["%PDF-"]),
    })));
    const comp = makeComponent();
    const element = attachIframe(comp);
    const replace = element.contentWindow.location.replace;
    comp.pdfSrc = src;
    Object.assign(comp, inputs);
    try {
      (comp as any).loadPdf();
      await vi.waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
    } finally {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    }
    return { comp, viewerUrl: replace.mock.calls[0][0] as string };
  }

  it("sends the derived name the way downloadFileName is sent", async () => {
    const { comp } = await fetchedViewer("https://cdn.test/files/Annual%20Report%202026.pdf");
    expect(filenameStep(snapshotSteps(comp))).toBe("Annual Report 2026.pdf");
  });

  it("downloadFileName wins over the derived name", async () => {
    const { comp } = await fetchedViewer("https://cdn.test/files/a.pdf", { downloadFileName: "mine" });
    expect(filenameStep(snapshotSteps(comp))).toBe("mine");
  });

  it("sends nothing when no name can be derived, and forgets the name on the next load", async () => {
    const none = await fetchedViewer("https://api.test/export.php?id=3");
    expect(filenameStep(snapshotSteps(none.comp))).toBeUndefined();

    const { comp } = await fetchedViewer("https://cdn.test/files/a.pdf");
    comp.pdfSrc = new Blob(["%PDF-"]);
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;
    (URL as any).createObjectURL = () => `blob:${location.origin}/2`;
    (URL as any).revokeObjectURL = () => {};
    try {
      (comp as any).loadPdf();
    } finally {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    }
    expect(filenameStep(snapshotSteps(comp))).toBeUndefined();
  });

  it("the wrapper does not double a .PDF extension", () => {
    const app: any = {};
    const fn = WRAPPER.slice(
      WRAPPER.indexOf("function setDownloadFilename"),
      WRAPPER.indexOf("// #endregion", WRAPPER.indexOf("function setDownloadFilename")),
    );
    const setDownloadFilename = new Function("PDFViewerApplication", "log", `${fn}; return setDownloadFilename;`)(app, () => {});
    for (const [given, expected] of [["REPORT.PDF", "REPORT.PDF"], ["a.pdf", "a.pdf"], ["report", "report.pdf"]]) {
      setDownloadFilename(given);
      expect(app._contentDispositionFilename).toBe(expected);
    }
  });

  it("puts the URL's fragment back at the end of the viewer URL", async () => {
    const { viewerUrl } = await fetchedViewer("https://cdn.test/files/a.pdf#page=2");
    expect(viewerUrl.endsWith(`&file=${encodeURIComponent(`blob:${location.origin}/1`)}#page=2`)).toBe(true);
    const parsed = new URL(viewerUrl, "http://viewer.test/");
    expect(parsed.searchParams.get("file")).toBe(`blob:${location.origin}/1`);
    expect(parsed.hash).toBe("#page=2");
  });

  it("adds nothing when the URL has no fragment", async () => {
    const { viewerUrl } = await fetchedViewer("/assets/a.pdf", { httpHeaders: { Authorization: "Bearer x" } });
    expect(viewerUrl).not.toContain("#");
  });
});

describe("older deprecated aliases react to runtime changes", () => {
  function readyComponent() {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);
    return { comp, dispatch };
  }

  const VISIBILITY: Array<[string, string, string]> = [
    ["openFile", "showOpenFile", "show-openfile"],
    ["download", "showDownload", "show-download"],
    ["print", "showPrint", "show-print"],
    ["find", "showFind", "show-find"],
    ["fullScreen", "showFullScreen", "show-fullscreen"],
    ["viewBookmark", "showViewBookmark", "show-bookmark"],
  ];

  for (const [alias, current, action] of VISIBILITY) {
    it(`[${alias}] is dispatched as ${action}`, () => {
      const { comp, dispatch } = readyComponent();
      (comp as any)[alias] = false; // Angular writes the input...
      comp.ngOnChanges({ [alias]: new SimpleChange(true, false, false) }); // ...then reports it
      expect((comp as any)[current]).toBe(false);
      expect(dispatch.mock.calls).toEqual([[action, false, "property-change"]]);
    });
  }

  it("startDownload, startPrint and lastPage set the value for the next load and dispatch nothing", () => {
    const { comp, dispatch } = readyComponent();
    comp.startDownload = true;
    comp.startPrint = true;
    comp.lastPage = true;
    comp.ngOnChanges({
      startDownload: new SimpleChange(false, true, false),
      startPrint: new SimpleChange(false, true, false),
      lastPage: new SimpleChange(false, true, false),
    });
    expect([comp.downloadOnLoad, comp.printOnLoad, comp.showLastPageOnLoad]).toEqual([true, true, true]);
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe("rotateCW / rotateCCW take the strings a static attribute delivers", () => {
  it('reads "true" and a bare attribute ("") as true, on the inputs and their aliases', () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [value, expected] of [
      [true, true], ["true", true], ["", true],
      [false, false], ["false", false], [undefined, false], [null, false], ["yes", false],
    ] as Array<[any, boolean]>) {
      const comp = makeComponent();
      comp.rotateCW = value;
      comp.rotateccw = value;
      expect(comp.rotateCW, `rotateCW=${JSON.stringify(value)}`).toBe(expected);
      expect(comp.rotateCCW, `rotateccw=${JSON.stringify(value)}`).toBe(expected);
    }
  });

  it("rotates at load: the snapshot carries boolean true", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    comp.rotatecw = "true";
    comp.rotateCCW = "";
    const steps: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation((action: any, payload: any) => {
      if (action === "configure") steps.push(...payload);
      return Promise.resolve();
    });
    (comp as any).queueAllConfigurations();
    expect(steps).toContainEqual({ action: "trigger-rotate-cw", payload: true });
    expect(steps).toContainEqual({ action: "trigger-rotate-ccw", payload: true });
  });

  it("does not rotate for \"false\"", () => {
    const comp = makeComponent();
    comp.rotateCW = "false";
    const steps: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation((action: any, payload: any) => {
      if (action === "configure") steps.push(...payload);
      return Promise.resolve();
    });
    (comp as any).queueAllConfigurations();
    expect(steps.some((s) => s.action === "trigger-rotate-cw")).toBe(false);
  });

  it("a runtime change to the string \"true\" reaches the viewer as boolean true", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);

    comp.rotatecw = "true";
    comp.ngOnChanges({ rotatecw: new SimpleChange(false, "true", false) });

    expect(dispatch).toHaveBeenCalledWith("trigger-rotate-cw", true, "property-change");
  });

  it("autoActions still sets them", () => {
    const comp = makeComponent();
    comp.autoActions = { rotateCW: true };
    expect(comp.rotateCW).toBe(true);
    expect(comp.rotateCCW).toBe(false);
  });
});
