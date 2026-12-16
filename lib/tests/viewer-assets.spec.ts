import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PdfJsViewerComponent } from "../src/ng2-pdfjs-viewer.component";
import { fakePeer, fakeViewerApp, loadWrapper, received } from "./wrapper-sandbox";

// Two checks on the pdfjs assets the app serves:
//  - they are missing or broken: the load fails with a 'ViewerAssetsError'
//    instead of a spinner that never stops;
//  - they come from another package version than the component: reported,
//    and the viewer is left running.

function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

// What the server answered for the viewer URL
interface Page {
  status?: number; // HTTP status, where the browser reports one
  viewerMarkup?: boolean; // the page is viewer.html (has #viewerContainer)
  app?: boolean; // PDF.js ran
  wrapper?: boolean; // postmessage-wrapper.js ran
  scripts?: string[]; // <script src> of the page
  title?: string;
  unreadable?: boolean; // another origin / a network-error page
}

// A stand-in for the #iframe ViewChild whose window swaps its document when
// navigated, and whose element fires 'load'.
function attachFrame(comp: PdfJsViewerComponent, served: Page) {
  const listeners = new Set<() => void>();
  const blankDocument = { title: "", scripts: [], getElementById: () => null };
  let href = "about:blank";
  let doc: any = blankDocument;
  let page: Page = {};
  const replaced: string[] = [];
  const win: any = {
    postMessage: vi.fn(),
    performance: {
      getEntriesByType: () => (page.status ? [{ responseStatus: page.status }] : [{}]),
    },
    get document() {
      if (page.unreadable) throw new DOMException("cross-origin", "SecurityError");
      return doc;
    },
    location: {
      get href() {
        if (page.unreadable) throw new DOMException("cross-origin", "SecurityError");
        return href;
      },
      replace(url: string) {
        replaced.push(url);
        href = url === "about:blank" ? url : new URL(url, window.location.href).href;
        page = url === "about:blank" ? {} : served;
        doc =
          url === "about:blank"
            ? blankDocument
            : {
                title: page.title ?? "",
                scripts: (page.scripts ?? []).map((src) => ({ src })),
                getElementById: (id: string) =>
                  page.viewerMarkup && id === "viewerContainer" ? {} : null,
              };
        win.PDFViewerApplication = page.app ? { initialized: false } : undefined;
        win.__ng2PdfJsViewerWrapper = page.wrapper ? { version: "x" } : undefined;
      },
    },
  };
  (comp as any).iframe = {
    nativeElement: {
      contentWindow: win,
      addEventListener: (_type: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_type: string, fn: () => void) => listeners.delete(fn),
    },
  };
  return {
    win,
    replaced,
    fireLoad: () => [...listeners].forEach((fn) => fn()),
    // Listeners of the start watch only: the component also keeps one load
    // listener for the whole life of the iframe (a DOM move re-creates it).
    listening: () =>
      [...listeners].filter((fn) => fn !== (comp as any).onIframeLoad).length,
    // The wrapper in the frame says something
    say: (data: Record<string, unknown>) =>
      (comp as any).messageHandler({ source: win, origin: window.location.origin, data }),
  };
}

function load(served: Page, inputs: Partial<PdfJsViewerComponent> = {}) {
  const comp = makeComponent();
  const errors: any[] = [];
  comp.onDocumentError.subscribe((e) => errors.push(e));
  Object.assign(comp, inputs);
  const frame = attachFrame(comp, served);
  comp.pdfSrc = "/assets/a.pdf";
  comp.ngOnInit();
  comp.ngAfterViewInit();
  return { comp, errors, frame };
}

const VIEWER_URL = `${window.location.origin}/assets/pdfjs/web/viewer.html`;
const VIEWER_PAGE: Page = { status: 200, viewerMarkup: true, app: true, wrapper: true };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.querySelectorAll("script[data-test]").forEach((s) => s.remove());
});

describe("viewer assets missing: pages that cannot be the viewer fail at once", () => {
  it("HTTP 404 for viewer.html: ViewerAssetsError naming the URL, the status and the usual causes", () => {
    const { comp, errors, frame } = load({ status: 404, title: "404 Not Found" });
    expect(comp.isLoading).toBe(true);
    expect(errors).toEqual([]);

    frame.fireLoad();

    expect(errors.length).toBe(1);
    const error = errors[0];
    expect(error.name).toBe("ViewerAssetsError");
    expect(error.reason).toBe("http-error");
    expect(error.source).toBe(VIEWER_URL);
    expect(error.message).toContain(`Requested: ${VIEWER_URL}.`);
    expect(error.message).toContain("HTTP 404");
    // The three usual causes are always spelled out
    expect(error.message).toContain("were not copied to that path");
    expect(error.message).toContain("the app's index.html");
    expect(error.message).toContain("wrong MIME type");
    // The file parameter is not dragged into the message
    expect(error.message).not.toContain("a.pdf");

    // Spinner off, error state on, for the existing error display
    expect(comp.isLoading).toBe(false);
    expect(comp.hasError).toBe(true);
    expect(comp.currentErrorName).toBe("ViewerAssetsError");
    expect(comp.currentErrorMessage).toBe(error.message);
    expect(comp.errorTemplateData).toMatchObject({
      errorName: "ViewerAssetsError",
      errorMessage: error.message,
    });
    expect(vi.getTimerCount()).toBe(0);
    comp.ngOnDestroy();
  });

  it("the app's own index.html (single-page fallback): says so and empties the frame", () => {
    const script = document.createElement("script");
    script.setAttribute("data-test", "");
    script.src = "https://localhost/main-ABC123.js";
    document.head.appendChild(script);

    const { comp, errors, frame } = load({
      status: 200,
      title: "My App",
      scripts: ["https://localhost/polyfills.js", "https://localhost/main-ABC123.js"],
    });
    frame.fireLoad();

    expect(errors.length).toBe(1);
    expect(errors[0].name).toBe("ViewerAssetsError");
    expect(errors[0].reason).toBe("app-index");
    expect(errors[0].message).toContain("this application's own index.html");
    // The copy of the app in the frame is stopped
    expect(frame.replaced[frame.replaced.length - 1]).toBe("about:blank");
    expect(comp.isLoading).toBe(false);
    comp.ngOnDestroy();
  });

  it("some other page (no status available, as in Safari): not-viewer, with its title", () => {
    const { comp, errors, frame } = load({ title: "Sign in", scripts: ["https://localhost/login.js"] });
    frame.fireLoad();

    expect(errors.length).toBe(1);
    expect(errors[0].reason).toBe("not-viewer");
    expect(errors[0].message).toContain('its title is "Sign in"');
    // Not the app's index.html: the frame is left as it is
    expect(frame.replaced).toHaveLength(1);
    comp.ngOnDestroy();
  });

  it("shows errorMessage through the existing error display rules", () => {
    const appended = load({ status: 404 }, { errorMessage: "Call IT." });
    appended.frame.fireLoad();
    expect(appended.comp.currentErrorMessage).toMatch(/^The PDF viewer did not start\..* Call IT\.$/);
    expect(appended.errors[0].message).toBe(appended.comp.currentErrorMessage);
    appended.comp.ngOnDestroy();

    const replacedText = load({ status: 404 }, { errorMessage: "Call IT.", errorAppend: false });
    replacedText.frame.fireLoad();
    expect(replacedText.comp.currentErrorMessage).toBe("Call IT.");
    expect(replacedText.comp.currentErrorName).toBe("ViewerAssetsError");
    replacedText.comp.ngOnDestroy();
  });

  it("ignores the load event of the blank page the frame starts on", () => {
    const comp = makeComponent();
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    const frame = attachFrame(comp, { status: 404 });
    // The navigation has been asked for but the frame still shows about:blank
    const realReplace = frame.win.location.replace;
    frame.win.location.replace = vi.fn();
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngOnInit();
    comp.ngAfterViewInit();

    frame.fireLoad(); // Firefox fires this for the initial about:blank
    vi.advanceTimersByTime(60_000);
    expect(errors).toEqual([]);
    expect(comp.isLoading).toBe(true);

    // Then the requested page arrives
    realReplace("assets/pdfjs/web/viewer.html?file=/assets/a.pdf");
    frame.fireLoad();
    expect(errors.length).toBe(1);
    comp.ngOnDestroy();
  });
});

describe("viewer assets broken: the viewer page is there but never reports ready", () => {
  const cases: Array<[string, Page, string, string]> = [
    ["PDF.js did not run", { status: 200, viewerMarkup: true }, "engine-not-started", "PDF.js did not run within 10 s"],
    ["the wrapper did not run", { status: 200, viewerMarkup: true, app: true }, "wrapper-missing", "postmessage-wrapper.js did not run within 10 s"],
    ["everything loaded", VIEWER_PAGE, "not-ready", "did not report ready within 10 s"],
    ["the frame cannot be read", { unreadable: true }, "unreadable", "cannot be inspected"],
  ];
  for (const [label, page, reason, text] of cases) {
    it(`${label}: fails 10 s after the page loaded, not before (${reason})`, () => {
      const { comp, errors, frame } = load(page);
      vi.advanceTimersByTime(60_000); // the clock starts at the load event, not at navigation
      expect(errors).toEqual([]);

      frame.fireLoad();
      vi.advanceTimersByTime(9_999);
      expect(errors).toEqual([]);
      expect(comp.isLoading).toBe(true);

      vi.advanceTimersByTime(1);
      expect(errors.length).toBe(1);
      expect(errors[0].name).toBe("ViewerAssetsError");
      expect(errors[0].reason).toBe(reason);
      expect(errors[0].message).toContain(text);
      expect(errors[0].message).toContain(`Requested: ${VIEWER_URL}.`);
      expect(comp.isLoading).toBe(false);
      expect(comp.hasError).toBe(true);

      vi.advanceTimersByTime(60_000);
      expect(errors.length).toBe(1); // once
      comp.ngOnDestroy();
    });
  }

  it("viewerReadyTimeout changes the wait, and 0 switches the check off", () => {
    const short = load({ status: 200, viewerMarkup: true }, { viewerReadyTimeout: 2500 });
    short.frame.fireLoad();
    vi.advanceTimersByTime(2_499);
    expect(short.errors).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(short.errors.length).toBe(1);
    expect(short.errors[0].message).toContain("within 2.5 s");
    short.comp.ngOnDestroy();

    const off = load({ status: 404 }, { viewerReadyTimeout: 0 });
    expect(off.frame.listening()).toBe(0);
    off.frame.fireLoad();
    vi.advanceTimersByTime(600_000);
    expect(off.errors).toEqual([]);
    expect(off.comp.isLoading).toBe(true); // as before this check existed
    off.comp.ngOnDestroy();
  });

  it("settles what was waiting for the viewer, and later calls too", async () => {
    const { comp, frame } = load({ status: 404 });
    const queued = comp.setPage(2);
    const zoom = comp.setZoom("page-fit");

    frame.fireLoad();

    await expect(queued).resolves.toMatchObject({ success: false, error: "Viewer did not start" });
    await expect(zoom).resolves.toMatchObject({ success: false, error: "Viewer did not start" });
    await expect(comp.setPage(3)).resolves.toMatchObject({ success: false, error: "Viewer did not start" });
    expect(comp.getQueueStatus().queuedActions).toBe(0);
    comp.ngOnDestroy();
  });
});

describe("viewer assets fine: the check stays out of the way", () => {
  it("never fires once the viewer has reported ready", () => {
    const { comp, errors, frame } = load(VIEWER_PAGE);
    frame.fireLoad();
    vi.advanceTimersByTime(300);
    frame.say({ type: "postmessage-ready", readiness: 3 });
    expect(vi.getTimerCount()).toBe(0);
    expect(frame.listening()).toBe(0);

    vi.advanceTimersByTime(600_000);
    expect(errors).toEqual([]);
    comp.ngOnDestroy();
  });

  it("is not fooled by a readiness message that beats the load event", () => {
    const { comp, errors, frame } = load(VIEWER_PAGE);
    frame.say({ type: "postmessage-ready", readiness: 3 });
    frame.fireLoad(); // nobody is listening any more
    vi.advanceTimersByTime(600_000);
    expect(errors).toEqual([]);
    comp.ngOnDestroy();
  });

  it("a slow PDF download is not an assets failure", () => {
    const { comp, errors, frame } = load(VIEWER_PAGE);
    frame.fireLoad();
    // The viewer is ready long before the document is
    frame.say({ type: "postmessage-ready", readiness: 3 });
    frame.say({ type: "postmessage-ready", readiness: 4 });
    frame.say({ type: "state-change", property: "loading", value: true, source: "system" });

    vi.advanceTimersByTime(45_000); // several times the timeout, still downloading
    expect(errors).toEqual([]);
    expect(comp.isLoading).toBe(true);
    expect(comp.hasError).toBe(false);

    frame.say({ type: "postmessage-ready", readiness: 5 });
    frame.say({ type: "state-change", property: "loading", value: false, source: "system" });
    expect(comp.isLoading).toBe(false);
    expect(errors).toEqual([]);
    comp.ngOnDestroy();
  });

  it("is cancelled by ngOnDestroy", () => {
    const { comp, errors, frame } = load({ status: 200, viewerMarkup: true });
    frame.fireLoad();
    vi.advanceTimersByTime(5_000);

    comp.ngOnDestroy();

    expect(vi.getTimerCount()).toBe(0);
    expect(frame.listening()).toBe(0);
    vi.advanceTimersByTime(600_000);
    expect(errors).toEqual([]);
  });

  it("is cancelled by a new load, which is then watched on its own clock", () => {
    const { comp, errors, frame } = load({ status: 200, viewerMarkup: true });
    frame.fireLoad();
    vi.advanceTimersByTime(8_000);

    comp.pdfSrc = "/assets/b.pdf";
    comp.refresh();
    expect(frame.listening()).toBe(1);
    vi.advanceTimersByTime(8_000); // 16 s after the first load event: nothing
    expect(errors).toEqual([]);

    frame.fireLoad();
    vi.advanceTimersByTime(9_999);
    expect(errors).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(errors.length).toBe(1);
    comp.ngOnDestroy();
  });

  it("leaves a failure the wrapper reports itself as the only error", () => {
    // .mjs refused for its MIME type: postmessage-wrapper.js (a classic
    // script) runs and reports 'ViewerLoadError'
    const { comp, errors, frame } = load({ status: 200, viewerMarkup: true, wrapper: true });
    frame.fireLoad();
    const reported = {
      message: "The PDF viewer couldn't start (Failed to load http://app.test/assets/pdfjs/build/pdf.mjs)",
      source: "viewer",
      name: "ViewerLoadError",
    };
    frame.say({ type: "state-change", property: "loading", value: false, source: "system" });
    frame.say({ type: "state-change", property: "error", value: reported.message, source: "system" });
    frame.say({ type: "event-notification", eventName: "documentError", eventData: reported });

    vi.advanceTimersByTime(600_000);

    expect(errors).toEqual([reported]);
    expect(comp.currentErrorName).toBe("ViewerLoadError");
    comp.ngOnDestroy();
  });

  it("withdraws the error if the viewer reports ready after all", async () => {
    const { comp, errors, frame } = load(VIEWER_PAGE, { viewerReadyTimeout: 1000 });
    frame.fireLoad();
    vi.advanceTimersByTime(1_000);
    expect(errors.length).toBe(1);
    expect(comp.hasError).toBe(true);

    frame.say({ type: "postmessage-ready", readiness: 3 }); // a very slow device

    expect(comp.hasError).toBe(false);
    expect(comp.currentErrorName).toBe("");
    expect(comp.currentErrorMessage).toBe("");
    // The viewer is configured and takes actions again
    const sent = frame.win.postMessage.mock.calls.map((c: any[]) => c[0]);
    expect(sent.some((m: any) => m.action === "configure")).toBe(true);
    frame.say({ type: "postmessage-ready", readiness: 4 });
    frame.win.postMessage.mockClear();
    void comp.setZoom("page-fit");
    expect(frame.win.postMessage.mock.calls[0][0]).toMatchObject({ action: "set-zoom" });
    comp.ngOnDestroy();
  });
});

describe("viewer assets missing: external window", () => {
  it("polls the pop-up for the loaded page and puts the message in it", () => {
    const body = { textContent: "" };
    let href = "about:blank";
    const tab: any = {
      closed: false,
      postMessage: vi.fn(),
      document: { write: vi.fn(), body: { textContent: "spinner" }, readyState: "loading" },
      performance: { getEntriesByType: () => [{ responseStatus: 404 }] },
    };
    tab.location = {
      get href() {
        return href;
      },
      set href(value: string) {
        href = new URL(value, window.location.href).href;
        // Still loading at first
        tab.document = { readyState: "loading", body, title: "", scripts: [], getElementById: () => null };
      },
      get search() {
        return href === "about:blank" ? "" : new URL(href).search;
      },
    };
    vi.spyOn(window, "open").mockReturnValue(tab);
    const comp = makeComponent();
    const errors: any[] = [];
    comp.onDocumentError.subscribe((e) => errors.push(e));
    comp.externalWindow = true;
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngOnInit();
    comp.refresh();

    vi.advanceTimersByTime(2_000);
    expect(errors).toEqual([]); // the page has not finished loading

    tab.document.readyState = "complete";
    vi.advanceTimersByTime(500);

    expect(errors.length).toBe(1);
    expect(errors[0].name).toBe("ViewerAssetsError");
    expect(errors[0].reason).toBe("http-error");
    expect(body.textContent).toBe(errors[0].message);
    comp.ngOnDestroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("assets version: what the component does with the version the wrapper reports", () => {
  const hello = (version?: string) => ({
    type: "postmessage-ready",
    readiness: 3,
    ...(version === undefined ? {} : { version }),
  });
  // A component built from a released package. Each test uses its own viewer
  // folder: a mismatch is logged once per page per folder and version pair.
  let folderSeq = 0;
  function released(version = "26.8.0") {
    const { comp, errors, frame } = load(VIEWER_PAGE, { viewerFolder: `assets/pdfjs-test-${++folderSeq}` });
    (comp as any).packageVersion = version;
    const mismatches: any[] = [];
    comp.onViewerAssetsMismatch.subscribe((m) => mismatches.push(m));
    return { comp, errors, frame, mismatches };
  }

  it("matching versions: silent", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { comp, errors, frame, mismatches } = released();
    frame.say(hello("26.8.0"));

    expect(mismatches).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
    comp.ngOnDestroy();
  });

  it("different versions: one console.error naming both and the fix, an event, and the viewer keeps running", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { comp, errors, frame, mismatches } = released();
    frame.say(hello("26.5.0"));
    frame.say({ ...hello("26.5.0"), readiness: 4 }); // every readiness message carries it

    expect(error).toHaveBeenCalledTimes(1);
    const text = error.mock.calls[0][0] as string;
    expect(text).toContain("26.5.0");
    expect(text).toContain("26.8.0");
    expect(text).toContain(comp.viewerFolder);
    expect(text).toContain("node_modules/ng2-pdfjs-viewer");
    expect(text).toContain("caches");
    expect(mismatches).toEqual([
      { componentVersion: "26.8.0", assetsVersion: "26.5.0", message: text },
    ]);
    // Not fatal
    expect(errors).toEqual([]);
    expect(comp.hasError).toBe(false);
    expect((comp as any).isPostMessageReady).toBe(true);
    expect(frame.win.postMessage.mock.calls.some((c: any[]) => c[0].action === "configure")).toBe(true);
    comp.ngOnDestroy();
  });

  it("a wrapper that reports no version is older than the check: reported", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { comp, frame, mismatches } = released();
    frame.say(hello());

    expect(mismatches.length).toBe(1);
    expect(mismatches[0].assetsVersion).toBeNull();
    expect(mismatches[0].message).toContain("older than this check");
    expect(error).toHaveBeenCalledTimes(1);
    comp.ngOnDestroy();
  });

  it("an unstamped side is 'unknown' and never warns (local development)", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    // The component as the unit tests and a source checkout have it
    const dev = load(VIEWER_PAGE);
    const devMismatches: any[] = [];
    dev.comp.onViewerAssetsMismatch.subscribe((m) => devMismatches.push(m));
    expect((dev.comp as any).packageVersion).toBe("__NG2_PDFJS_VIEWER_VERSION__");
    dev.frame.say(hello("26.5.0"));
    dev.comp.refresh();
    dev.frame.say(hello());
    expect(devMismatches).toEqual([]);
    dev.comp.ngOnDestroy();

    // A released component against assets straight from a source checkout
    const { comp, frame, mismatches } = released();
    frame.say(hello("__NG2_PDFJS_VIEWER_VERSION__"));
    expect(mismatches).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    comp.ngOnDestroy();
  });

  it("logs once per page for the same folder and versions, and tells every load", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const first = released();
    first.frame.say(hello("26.5.0"));
    first.comp.refresh(); // a new load of the same viewer
    first.frame.say(hello("26.5.0"));
    // A second viewer on the page using the same folder
    const second = released();
    second.comp.viewerFolder = first.comp.viewerFolder;
    second.frame.say(hello("26.5.0"));

    expect(error).toHaveBeenCalledTimes(1);
    expect(first.mismatches.length).toBe(2);
    expect(second.mismatches.length).toBe(1);
    first.comp.ngOnDestroy();
    second.comp.ngOnDestroy();
  });
});

describe("assets version: the viewer URL", () => {
  const urlOf = (comp: PdfJsViewerComponent) =>
    (comp as any).buildViewerUrl("/assets/a.pdf") as string;

  it("production build of a released package: the version rides the viewer.html URL, before file", () => {
    vi.stubGlobal("ngDevMode", false);
    const comp = makeComponent();
    (comp as any).packageVersion = "26.8.0";

    const url = urlOf(comp);
    expect(url).toContain("&v=26.8.0&file=/assets/a.pdf");
    expect(url).not.toContain("_t=");
  });

  it("dev mode keeps the timestamp; an unstamped build adds nothing", () => {
    const dev = makeComponent();
    (dev as any).packageVersion = "26.8.0";
    expect(urlOf(dev)).toMatch(/&_t=\d+&file=/);
    expect(urlOf(dev)).not.toContain("&v=");

    vi.stubGlobal("ngDevMode", false);
    const unstamped = makeComponent();
    expect(urlOf(unstamped)).not.toContain("&v=");
    expect(urlOf(unstamped)).not.toContain("_t=");
  });
});

describe("assets version: the wrapper's side", () => {
  it("reports its version and a page instance id in every readiness message", async () => {
    const parent = fakePeer();
    const wrapper = loadWrapper({ parent, app: fakeViewerApp() });
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();

    const hello = received(parent, "postmessage-ready");
    expect(hello.length).toBe(2);
    for (const message of hello) {
      // Unstamped in the source tree; the build writes the package version here
      expect(message.version).toBe("__NG2_PDFJS_VIEWER_VERSION__");
      expect(message.instanceId).toBe(hello[0].instanceId);
    }
    expect(hello[0].instanceId).toBeTruthy();
    expect(wrapper.win.__ng2PdfJsViewerWrapper).toEqual({
      version: "__NG2_PDFJS_VIEWER_VERSION__",
      instanceId: hello[0].instanceId,
    });
  });

  // PDF.js did not start: the wrapper reports it, and says why when a HEAD
  // request for the failed script can tell
  async function engineFailure(fetchImpl: any) {
    const parent = fakePeer();
    const wrapper = loadWrapper({ parent, fetch: fetchImpl });
    wrapper.fireWindow("error", {
      target: { tagName: "SCRIPT", src: "http://app.test/assets/pdfjs/build/pdf.mjs" },
    });
    wrapper.fireDocument("DOMContentLoaded");
    await vi.advanceTimersByTimeAsync(1_000);
    await wrapper.settle();
    const [event] = received(parent, "event-notification");
    return { event, parent };
  }
  const headers = (type: string | null) => ({ get: () => type });

  it("names a wrong MIME type for a module script", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, headers: headers("text/plain; charset=utf-8") }));
    const { event, parent } = await engineFailure(fetchMock);

    expect(fetchMock).toHaveBeenCalledWith("http://app.test/assets/pdfjs/build/pdf.mjs", { method: "HEAD", cache: "no-store" });
    expect(event.eventName).toBe("documentError");
    expect(event.eventData.name).toBe("ViewerLoadError");
    expect(event.eventData.message).toBe(
      "The PDF viewer couldn't start (Failed to load http://app.test/assets/pdfjs/build/pdf.mjs: " +
        'the server sent it with MIME type "text/plain", and browsers only run module scripts served as text/javascript)',
    );
    // The spinner is released and the same text goes to the error display
    expect(received(parent, "state-change")).toEqual([
      expect.objectContaining({ property: "loading", value: false }),
      expect.objectContaining({ property: "error", value: event.eventData.message }),
    ]);
  });

  it("names a missing file and an index.html fallback", async () => {
    const missing = await engineFailure(vi.fn(async () => ({ ok: false, status: 404, headers: headers("text/html") })));
    expect(missing.event.eventData.message).toContain("pdf.mjs: the server answered HTTP 404)");

    const fallback = await engineFailure(vi.fn(async () => ({ ok: true, status: 200, headers: headers("text/html") })));
    expect(fallback.event.eventData.message).toContain('an HTML page (MIME type "text/html")');
    expect(fallback.event.eventData.message).toContain("index.html");
  });

  it("keeps the plain message when the probe learns nothing, fails or hangs", async () => {
    const plain = "The PDF viewer couldn't start (Failed to load http://app.test/assets/pdfjs/build/pdf.mjs)";

    const fine = await engineFailure(vi.fn(async () => ({ ok: true, status: 200, headers: headers("text/javascript") })));
    expect(fine.event.eventData.message).toBe(plain);
    const failed = await engineFailure(vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    expect(failed.event.eventData.message).toBe(plain);
    const hangs = await engineFailure(vi.fn(() => new Promise(() => {})));
    expect(hangs.event.eventData.message).toBe(plain);
    expect(hangs.event.eventData.name).toBe("ViewerLoadError");
  });

  it("still reports an unsupported browser without a probe", async () => {
    const parent = fakePeer();
    const fetchMock = vi.fn();
    const wrapper = loadWrapper({ parent, fetch: fetchMock });
    wrapper.fireWindow("error", { target: null, message: "Uncaught SyntaxError: Unexpected token" });
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();

    const [event] = received(parent, "event-notification");
    expect(event.eventData).toMatchObject({
      name: "UnsupportedBrowser",
      message: "This browser can't run the PDF viewer (Uncaught SyntaxError: Unexpected token)",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("assets version: the build stamps both sides", () => {
  const TOKEN = "__NG2_PDFJS_VIEWER_VERSION__";
  const libFile = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

  it("the checked-in sources carry the token exactly once each, never a version", () => {
    expect(libFile("src/ng2-pdfjs-viewer.component.ts").split(TOKEN).length - 1).toBe(1);
    expect(libFile("pdfjs/web/postmessage-wrapper.js").split(TOKEN).length - 1).toBe(1);
    expect(libFile("package.json")).toContain("node scripts/stamp-version.mjs");
  });

  // Runs the real script against a throwaway package folder
  function sandbox(files: Record<string, string>, version = "26.8.0") {
    const root = mkdtempSync(join(tmpdir(), "ng2-stamp-"));
    mkdirSync(join(root, "scripts"));
    cpSync(resolve(process.cwd(), "scripts/stamp-version.mjs"), join(root, "scripts/stamp-version.mjs"));
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "ng2-pdfjs-viewer", version }));
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    const run = () =>
      execFileSync(process.execPath, [join(root, "scripts/stamp-version.mjs")], { cwd: root, encoding: "utf8", stdio: "pipe" });
    const read = (path: string) => readFileSync(join(root, path), "utf8");
    return { root, run, read };
  }
  const FESM = "dist/fesm2022/ng2-pdfjs-viewer.mjs";
  const WRAPPER = "dist/pdfjs/web/postmessage-wrapper.js";

  it("writes the package.json version into the compiled component and the wrapper in dist", () => {
    vi.useRealTimers();
    const box = sandbox({
      [FESM]: `const PACKAGE_VERSION = "${TOKEN}";\nexport { PACKAGE_VERSION };\n`,
      [WRAPPER]: `const WRAPPER_VERSION = '${TOKEN}';\n`,
    });
    try {
      const output = box.run();
      expect(box.read(FESM)).toBe('const PACKAGE_VERSION = "26.8.0";\nexport { PACKAGE_VERSION };\n');
      expect(box.read(WRAPPER)).toBe("const WRAPPER_VERSION = '26.8.0';\n");
      expect(output).toContain("version 26.8.0 stamped");
    } finally {
      rmSync(box.root, { recursive: true, force: true });
    }
  });

  it("fails the build when a side has nothing to stamp", () => {
    vi.useRealTimers();
    const box = sandbox({
      [FESM]: `const PACKAGE_VERSION = "${TOKEN}";\n`,
      [WRAPPER]: "const WRAPPER_VERSION = '26.7.0';\n", // someone hard-coded it
    });
    try {
      expect(() => box.run()).toThrowError(/no __NG2_PDFJS_VIEWER_VERSION__ in dist\/pdfjs\/web\/postmessage-wrapper\.js/);
    } finally {
      rmSync(box.root, { recursive: true, force: true });
    }
  });
});
