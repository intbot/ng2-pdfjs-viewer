import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { PdfJsViewerComponent } from "../src/ng2-pdfjs-viewer.component";
import {
  WRAPPER_ORIGIN,
  fakePeer,
  fakeViewerApp,
  loadWrapper,
  received,
} from "./wrapper-sandbox";

// External-window mode: the component and the viewer in the pop-up talk over
// postMessage, as they do for the embedded iframe. Component half first, then
// the wrapper half (the real postmessage-wrapper.js in a sandbox).

function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

// What window.open("", target) returns. Navigating it swaps the document, as
// a browser does, and location.search reflects the viewer URL.
function fakeTab(): any {
  let href = "about:blank";
  const newDocument = () => ({
    write: vi.fn(),
    body: { textContent: "" },
    readyState: "loading",
  });
  const tab: any = {
    closed: false,
    postMessage: vi.fn(),
    document: newDocument(),
  };
  tab.location = {
    get href() {
      return href;
    },
    set href(value: string) {
      href = new URL(value, window.location.href).href;
      tab.document = newDocument();
    },
    get search() {
      return href === "about:blank" ? "" : new URL(href).search;
    },
  };
  return tab;
}

const channelOf = (tab: any) =>
  new URLSearchParams(tab.location.search).get("ng2channel");

// Hand the component a message the way the browser would deliver it
function deliver(
  comp: PdfJsViewerComponent,
  tab: any,
  data: Record<string, unknown>,
  overrides: { source?: any; origin?: string; channel?: string | null } = {},
): void {
  const channel =
    overrides.channel === undefined ? channelOf(tab) : overrides.channel;
  (comp as any).messageHandler({
    source: overrides.source ?? tab,
    origin: overrides.origin ?? window.location.origin,
    data: channel === null ? data : { ...data, channel },
  });
}

const ready = (
  comp: PdfJsViewerComponent,
  tab: any,
  readiness: number,
  instanceId = "page-1",
) => deliver(comp, tab, { type: "postmessage-ready", readiness, instanceId });

const posted = (tab: any): any[] =>
  tab.postMessage.mock.calls.map((call: any[]) => call[0]);

// Every step of every 'configure' batch the pop-up was sent
const configured = (tab: any): Array<{ action: string; payload: any }> =>
  posted(tab)
    .filter((m) => m.action === "configure")
    .flatMap((m) => m.payload);

// Answer the control messages the pop-up was sent, like the wrapper does
function answerAll(comp: PdfJsViewerComponent, tab: any): void {
  for (const message of posted(tab)) {
    deliver(comp, tab, {
      type: "control-response",
      id: message.id,
      success: true,
      action: message.action,
    });
  }
}

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

// An external viewer after refresh(): the pop-up is open and navigated
function openExternal(inputs: Partial<PdfJsViewerComponent> = {}) {
  const tab = fakeTab();
  const open = vi.spyOn(window, "open").mockReturnValue(tab);
  const comp = makeComponent();
  comp.externalWindow = true;
  comp.pdfSrc = "/assets/a.pdf";
  Object.assign(comp, inputs);
  comp.ngOnInit();
  comp.refresh();
  return { comp, tab, open };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("external window: component to pop-up", () => {
  it("sends the configuration to the pop-up once it reports ready", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { comp, tab } = openExternal({ showDownload: false, showPrint: false, theme: "dark" });
    expect(tab.location.href).toContain("viewer.html");
    expect(channelOf(tab)).toBeTruthy();
    expect(posted(tab)).toEqual([]); // nothing before the handshake

    ready(comp, tab, 3);
    ready(comp, tab, 4);

    const steps = configured(tab);
    expect(steps).toContainEqual({ action: "show-download", payload: false });
    expect(steps).toContainEqual({ action: "show-print", payload: false });
    expect(steps).toContainEqual({ action: "set-theme", payload: "dark" });
    expect(steps).toContainEqual({ action: "set-zoom", payload: "auto" });
    // Posted to our own origin only, and tagged with this load's channel
    for (const call of tab.postMessage.mock.calls) {
      expect(call[1]).toBe("/");
      expect(call[0].channel).toBe(channelOf(tab));
    }
    // 26.7.0 warned here that the channel does not exist
    expect(warn).not.toHaveBeenCalled();
    comp.ngOnDestroy();
  });

  it("resolves a method call when the pop-up answers it", async () => {
    const { comp, tab } = openExternal();
    ready(comp, tab, 3);
    ready(comp, tab, 4);
    tab.postMessage.mockClear();

    const result = comp.setZoom("page-fit");
    const sent = posted(tab).find((m) => m.action === "set-zoom");
    expect(sent.payload).toBe("page-fit");
    deliver(comp, tab, { type: "control-response", id: sent.id, success: true, action: "set-zoom" });

    await expect(result).resolves.toMatchObject({ success: true });
    comp.ngOnDestroy();
  });

  it("sends input changes made after the pop-up is up", () => {
    const { comp, tab } = openExternal();
    tab.PDFViewerApplication = { initialized: true };
    ready(comp, tab, 3);
    ready(comp, tab, 4);
    tab.postMessage.mockClear();

    comp.showDownload = false;
    comp.ngOnChanges({
      showDownload: { currentValue: false, previousValue: true, firstChange: false, isFirstChange: () => false },
    });

    expect(posted(tab)).toContainEqual(
      expect.objectContaining({ action: "show-download", payload: false }),
    );
    comp.ngOnDestroy();
  });

  it("turns on the wrapper's diagnostic logging in the pop-up when diagnosticLogs is set", () => {
    vi.spyOn(console, "debug").mockImplementation(() => {});
    const { comp, tab } = openExternal({ diagnosticLogs: true });
    ready(comp, tab, 3);
    ready(comp, tab, 4);

    const sent = posted(tab).filter((m) => m.action === "set-diagnostic-logs");
    expect(sent.map((m) => m.payload)).toEqual([true]); // once per page, not per readiness message
    comp.ngOnDestroy();
  });

  it("answers a request from the pop-up (signature storage) into the pop-up", async () => {
    const { comp, tab } = openExternal();
    comp.signatureStorage = { loadAll: async () => ({ a: "sig" }), save: async () => {}, delete: async () => {} } as any;
    ready(comp, tab, 3);
    tab.postMessage.mockClear();

    deliver(comp, tab, { type: "host-request", requestId: "host-1", action: "signature-storage-get-all" });
    await flush();

    expect(posted(tab)).toContainEqual({
      type: "host-response",
      requestId: "host-1",
      data: { a: "sig" },
      error: null,
      channel: channelOf(tab),
    });
    comp.ngOnDestroy();
  });
});

describe("external window: which messages the component accepts", () => {
  it("needs the pop-up as source, this page's origin and this load's channel", () => {
    const { comp, tab } = openExternal();
    const isReady = () => (comp as any).isPostMessageReady as boolean;
    const hello = { type: "postmessage-ready", readiness: 3 };

    deliver(comp, tab, hello, { source: fakeTab() }); // some other window
    expect(isReady()).toBe(false);
    // The reader took the pop-up to another site; same window object
    deliver(comp, tab, hello, { origin: "https://evil.test" });
    expect(isReady()).toBe(false);
    deliver(comp, tab, hello, { channel: null }); // untagged
    expect(isReady()).toBe(false);
    deliver(comp, tab, hello, { channel: "another-load" });
    expect(isReady()).toBe(false);
    // The hidden iframe is not the viewer in this mode
    (comp as any).iframe = { nativeElement: { contentWindow: { name: "frame" } } };
    deliver(comp, tab, hello, { source: (comp as any).iframe.nativeElement.contentWindow });
    expect(isReady()).toBe(false);

    deliver(comp, tab, hello);
    expect(isReady()).toBe(true);
    comp.ngOnDestroy();
  });

  it("embedded mode still matches on the iframe's window alone", () => {
    const comp = makeComponent();
    const frameWindow = { postMessage: vi.fn(), location: { replace: vi.fn() } };
    (comp as any).iframe = { nativeElement: { contentWindow: frameWindow } };
    comp.ngOnInit();

    (comp as any).messageHandler({ source: {}, origin: window.location.origin, data: { type: "postmessage-ready", readiness: 3 } });
    expect((comp as any).isPostMessageReady).toBe(false);
    (comp as any).messageHandler({ source: frameWindow, origin: window.location.origin, data: { type: "postmessage-ready", readiness: 3 } });
    expect((comp as any).isPostMessageReady).toBe(true);
    // ...and its control messages carry no channel tag
    expect(frameWindow.postMessage.mock.calls.length).toBeGreaterThan(0);
    for (const call of frameWindow.postMessage.mock.calls) {
      expect(call[0].channel).toBeUndefined();
    }
    comp.ngOnDestroy();
  });
});

describe("external window: outputs and document-level actions", () => {
  // A PDF.js application in the pop-up whose event bus the component binds to
  function popupApp() {
    const handlers = new Map<string, Array<(e?: any) => void>>();
    return {
      initialized: true,
      initializedPromise: Promise.resolve(),
      pagesCount: 3,
      eventBus: {
        on: (name: string, fn: (e?: any) => void) =>
          handlers.set(name, [...(handlers.get(name) ?? []), fn]),
        off: (name: string, fn: (e?: any) => void) =>
          handlers.set(name, (handlers.get(name) ?? []).filter((h) => h !== fn)),
        fire: (name: string, event?: any) =>
          (handlers.get(name) ?? []).forEach((fn) => fn(event)),
        count: (name: string) => (handlers.get(name) ?? []).length,
      },
    };
  }
  // The wrapper in the pop-up hands 'webviewerloaded' to the opener's document
  const viewerLoaded = (tab: any) =>
    document.dispatchEvent(new CustomEvent("webviewerloaded", { detail: { source: tab } }));

  it("binds to the pop-up's event bus: onDocumentLoad, onPagesInit and onPageChange fire", async () => {
    const { comp, tab } = openExternal();
    const seen: string[] = [];
    comp.onDocumentLoad.subscribe(() => seen.push("load"));
    comp.onPagesInit.subscribe((e) => seen.push(`pages:${e.pagesCount}`));
    comp.onPageChange.subscribe((p) => seen.push(`page:${p}`));
    const app = (tab.PDFViewerApplication = popupApp());

    viewerLoaded(tab);
    await flush();
    app.eventBus.fire("documentloaded");
    app.eventBus.fire("pagechanging", { pageNumber: 2 });

    expect(seen).toEqual(["load", "pages:3", "page:2"]);

    // Destroying the component unbinds from the pop-up and leaves it alone
    comp.ngOnDestroy();
    expect(app.eventBus.count("pagechanging")).toBe(0);
    expect(tab.closed).toBe(false);
    expect(tab.location.href).toContain("viewer.html");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores 'webviewerloaded' from a window that is not its own load", async () => {
    const { comp, tab } = openExternal();
    const seen: string[] = [];
    comp.onDocumentLoad.subscribe(() => seen.push("load"));

    // Another viewer's pop-up
    const other = fakeTab();
    other.location.href = "/assets/pdfjs/web/viewer.html?ng2channel=other&file=b.pdf";
    const otherApp = (other.PDFViewerApplication = popupApp());
    viewerLoaded(other);
    await flush();
    otherApp.eventBus.fire("documentloaded");
    expect(seen).toEqual([]);

    // Our window, but showing a document someone else loaded into it
    const app = (tab.PDFViewerApplication = popupApp());
    const ownUrl = tab.location.href;
    tab.location.href = ownUrl.replace(/ng2channel=[^&]+/, "ng2channel=other");
    viewerLoaded(tab);
    await flush();
    expect(app.eventBus.count("documentloaded")).toBe(0);
    comp.ngOnDestroy();
  });

  it("holds setPage() until the document has loaded, then sends it", async () => {
    const { comp, tab } = openExternal();
    const app = (tab.PDFViewerApplication = popupApp());
    viewerLoaded(tab);
    await flush();
    ready(comp, tab, 3);
    ready(comp, tab, 4);
    tab.postMessage.mockClear();

    const result = comp.setPage(3);
    expect(posted(tab).some((m) => m.action === "set-page")).toBe(false);

    app.eventBus.fire("documentloaded");
    ready(comp, tab, 5);
    const sent = posted(tab).find((m) => m.action === "set-page");
    expect(sent.payload).toBe(3);
    deliver(comp, tab, { type: "control-response", id: sent.id, success: true, action: "set-page" });

    await expect(result).resolves.toMatchObject({ success: true });
    comp.ngOnDestroy();
  });

  it("applies two-way state the reader changes in the pop-up", () => {
    const { comp, tab } = openExternal();
    const cursors: string[] = [];
    comp.cursorChange.subscribe((c) => cursors.push(c));
    ready(comp, tab, 3);

    deliver(comp, tab, { type: "state-change", property: "cursor", value: "hand", source: "user" });

    expect(comp.cursor).toBe("hand");
    expect(cursors).toEqual(["hand"]);
    comp.ngOnDestroy();
  });
});

describe("external window: the pop-up goes away", () => {
  it("settles in-flight and queued actions when the reader closes it", async () => {
    const { comp, tab } = openExternal();
    ready(comp, tab, 3);
    ready(comp, tab, 4);

    const inFlight = comp.setZoom("page-fit"); // sent, never answered
    const queued = comp.setPage(2); // waits for a document that will not load
    tab.closed = true;
    await vi.advanceTimersByTimeAsync(500);

    await expect(inFlight).resolves.toMatchObject({ success: false, error: "External window closed" });
    await expect(queued).resolves.toMatchObject({ success: false, error: "External window closed" });
    // Later calls settle at once instead of queueing
    await expect(comp.setPage(1)).resolves.toMatchObject({ success: false, error: "External window closed" });
    expect(comp.getQueueStatus().queuedActions).toBe(0);
    expect((comp as any).isPostMessageReady).toBe(false);
    comp.ngOnDestroy();
  });

  it("notices the closed pop-up as soon as the page is focused again", async () => {
    const { comp, tab } = openExternal();
    ready(comp, tab, 3);
    const queued = comp.setPage(2);

    tab.closed = true;
    window.dispatchEvent(new Event("focus")); // no timer has run

    await expect(queued).resolves.toMatchObject({ success: false, error: "External window closed" });
    comp.ngOnDestroy();
  });

  it("refresh() after that opens a new window and the handshake repeats", async () => {
    const { comp, tab, open } = openExternal({ showDownload: false });
    ready(comp, tab, 3);
    tab.closed = true;
    await vi.advanceTimersByTimeAsync(500);

    const second = fakeTab();
    open.mockReturnValue(second);
    comp.refresh();

    expect(open).toHaveBeenCalledTimes(2);
    expect(comp.viewerTab).toBe(second);
    expect(channelOf(second)).not.toBe(channelOf(tab));
    ready(comp, second, 3);
    ready(comp, second, 4);
    expect(configured(second)).toContainEqual({ action: "show-download", payload: false });
    // Actions run again
    second.postMessage.mockClear();
    const result = comp.setZoom("2");
    answerAll(comp, second);
    await expect(result).resolves.toMatchObject({ success: true });
    comp.ngOnDestroy();
  });

  it("settles actions when the reader takes the pop-up to another site", async () => {
    const { comp, tab } = openExternal();
    ready(comp, tab, 3);
    const queued = comp.setPage(2);

    // A cross-origin window: reading its location or globals throws
    const blocked = () => {
      throw new DOMException("Blocked a frame with origin", "SecurityError");
    };
    Object.defineProperty(tab, "location", { get: blocked });
    Object.defineProperty(tab, "PDFViewerApplication", { get: blocked });
    await vi.advanceTimersByTimeAsync(500);

    await expect(queued).resolves.toMatchObject({
      success: false,
      error: "External window navigated to another site",
    });
    expect(comp.PDFViewerApplication).toBeNull(); // does not throw
    expect(() => comp.ngOnDestroy()).not.toThrow();
  });

  it("stops listening to a pop-up that another viewer loaded its document into", async () => {
    const { comp, tab } = openExternal();
    ready(comp, tab, 3);
    await vi.advanceTimersByTimeAsync(500); // the pop-up was seen with our document
    const queued = comp.setPage(2);

    // A second viewer with the same target navigates the shared window
    const ownChannel = channelOf(tab);
    tab.location.href = "/assets/pdfjs/web/viewer.html?ng2channel=theirs&file=b.pdf";
    deliver(comp, tab, { type: "postmessage-ready", readiness: 3 }, { channel: "theirs" });
    expect(posted(tab).every((m) => m.channel === ownChannel)).toBe(true);
    await vi.advanceTimersByTimeAsync(500);

    await expect(queued).resolves.toMatchObject({
      success: false,
      error: "External window now shows another page",
    });
    comp.ngOnDestroy();
  });
});

describe("external window: a second document, and a reloaded pop-up", () => {
  it("reuses the open window for the next refresh() under a new channel", () => {
    const { comp, tab, open } = openExternal();
    const first = channelOf(tab);
    ready(comp, tab, 3);
    ready(comp, tab, 4);

    comp.pdfSrc = "/assets/b.pdf";
    comp.refresh();

    expect(open).toHaveBeenCalledTimes(1);
    expect(tab.location.href).toContain("b.pdf");
    const second = channelOf(tab);
    expect(second).not.toBe(first);

    // The outgoing document is still unloading and says something: ignored
    tab.postMessage.mockClear();
    deliver(comp, tab, { type: "postmessage-ready", readiness: 5 }, { channel: first });
    expect((comp as any).isPostMessageReady).toBe(false);
    // The new one reports ready: configured from scratch
    ready(comp, tab, 3, "page-2");
    ready(comp, tab, 4, "page-2");
    expect(configured(tab).some((s) => s.action === "show-download")).toBe(true);
    comp.ngOnDestroy();
  });

  it("does not write the spinner into a window that already holds a page", () => {
    // window.open("", name) returned an existing named window
    const tab = fakeTab();
    tab.location.href = "/assets/pdfjs/web/viewer.html?ng2channel=theirs&file=b.pdf";
    const existingDocument = tab.document;
    vi.spyOn(window, "open").mockReturnValue(tab);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.target = "shared";
    comp.pdfSrc = "/assets/a.pdf";

    comp.refresh();

    expect(existingDocument.write).not.toHaveBeenCalled();
    expect(tab.location.href).toContain("a.pdf");
    comp.ngOnDestroy();
  });

  it("still writes the spinner into a new blank window", () => {
    const tab = fakeTab();
    const blank = tab.document;
    vi.spyOn(window, "open").mockReturnValue(tab);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.pdfSrc = "/assets/a.pdf";

    comp.refresh();

    expect(blank.write).toHaveBeenCalledTimes(1);
    comp.ngOnDestroy();
  });

  it("configures the viewer again when the reader reloads the pop-up", async () => {
    const { comp, tab } = openExternal({ showDownload: false });
    ready(comp, tab, 3, "page-1");
    ready(comp, tab, 4, "page-1");
    const inFlight = comp.setZoom("page-fit");
    tab.postMessage.mockClear();

    // Same URL, same channel, a new page instance
    ready(comp, tab, 3, "page-2");
    ready(comp, tab, 4, "page-2");

    await expect(inFlight).resolves.toMatchObject({ success: false, error: "External window reloaded" });
    expect(configured(tab)).toContainEqual({ action: "show-download", payload: false });
    comp.ngOnDestroy();
  });
});

describe("external window: noopener and blocked pop-ups", () => {
  it("noopener: opens the viewer URL itself, leaves no blank tab, warns once, settles actions", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const open = vi.spyOn(window, "open").mockReturnValue(null); // what noopener returns
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.externalWindowOptions = "width=900,noopener";
    comp.target = "contract";
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngOnInit();

    comp.refresh();

    expect(open).toHaveBeenCalledTimes(1);
    const [url, target, features] = open.mock.calls[0] as string[];
    expect(url).toContain("assets/pdfjs/web/viewer.html");
    expect(url).toContain("file=%2Fassets%2Fa.pdf");
    expect(target).toBe("contract");
    expect(features).toBe("width=900,noopener");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("noopener");
    expect(warn.mock.calls[0][0]).toContain("channel");
    expect(error).not.toHaveBeenCalled(); // not reported as a blocked pop-up
    expect(comp.isLoading).toBe(false);
    await expect(comp.setPage(2)).resolves.toMatchObject({
      success: false,
      error: expect.stringContaining("noopener"),
    });

    comp.refresh();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0); // nothing to watch
    comp.ngOnDestroy();
  });

  it("reads the features string the way window.open does", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const firstUrl = (options: string) => {
      open.mockClear();
      const comp = makeComponent();
      comp.externalWindow = true;
      comp.externalWindowOptions = options;
      comp.pdfSrc = "/assets/a.pdf";
      comp.refresh();
      return open.mock.calls[0][0] as string;
    };

    expect(firstUrl("noopener")).toContain("viewer.html");
    expect(firstUrl("popup=yes, NoOpener=1")).toContain("viewer.html");
    expect(firstUrl("noreferrer")).toContain("viewer.html"); // implies noopener
    // Not asked for: the blank window is opened first, as before
    expect(firstUrl("noopener=0")).toBe("");
    expect(firstUrl("width=900,height=700")).toBe("");
    expect(firstUrl("")).toBe("");
  });

  it("blocked pop-up: same console message as before, and actions settle", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(window, "open").mockReturnValue(null);
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngOnInit();

    comp.refresh();

    expect(error).toHaveBeenCalledWith(
      "ng2-pdfjs-viewer: 'externalWindow = true' requires pop-ups to be enabled.",
    );
    expect(warn).not.toHaveBeenCalled();
    expect(comp.viewerTab).toBeNull();
    await expect(comp.setPage(2)).resolves.toMatchObject({
      success: false,
      error: "External window is not open",
    });
    comp.ngOnDestroy();
  });

  it("before the first refresh() a method call settles instead of waiting", async () => {
    const comp = makeComponent();
    comp.externalWindow = true;
    comp.pdfSrc = "/assets/a.pdf";
    comp.ngOnInit();

    await expect(comp.setPage(2)).resolves.toMatchObject({
      success: false,
      error: "External window is not open",
    });
    comp.ngOnDestroy();
  });
});

describe("wrapper: who it talks to", () => {
  const start = async (options: Parameters<typeof loadWrapper>[0]) => {
    const wrapper = loadWrapper(options);
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();
    return wrapper;
  };

  it("embedded: reports ready to the page holding the iframe, as before", async () => {
    const parent = fakePeer();
    const opener = fakePeer(); // must be ignored when there is a parent
    await start({ parent, opener, app: fakeViewerApp() });

    const hello = received(parent, "postmessage-ready");
    expect(hello.map((m) => m.readiness)).toEqual([3, 4]);
    expect(hello[0].channel).toBeUndefined();
    expect(parent.postMessage.mock.calls[0][1]).toBe("/");
    expect(opener.postMessage).not.toHaveBeenCalled();
  });

  it("embedded: takes control messages from the parent, with no channel involved", async () => {
    const parent = fakePeer();
    const wrapper = await start({ parent, app: fakeViewerApp() });
    const control = (source: any) =>
      wrapper.fireWindow("message", {
        source,
        origin: WRAPPER_ORIGIN,
        data: { type: "control-update", action: "set-diagnostic-logs", payload: false, id: "m1" },
      });

    control(fakePeer());
    await wrapper.settle();
    expect(received(parent, "control-response")).toEqual([]);

    control(parent);
    await wrapper.settle();
    const [answer] = received(parent, "control-response");
    expect(answer).toMatchObject({ id: "m1", success: true });
    expect(answer.channel).toBeUndefined();
  });

  it("top-level window opened by the component: reports ready to its opener, tagged with the channel", async () => {
    const opener = fakePeer();
    await start({ opener, app: fakeViewerApp(), search: "?ng2channel=abc123&file=a.pdf" });

    const hello = received(opener, "postmessage-ready");
    expect(hello.map((m) => m.readiness)).toEqual([3, 4]);
    expect(hello.every((m) => m.channel === "abc123")).toBe(true);
    expect(opener.postMessage.mock.calls[0][1]).toBe("/");
  });

  it("hands 'webviewerloaded' to the opener's document, once, with itself as the source", async () => {
    const opener = fakePeer();
    const wrapper = loadWrapper({ opener, app: fakeViewerApp() });

    // PDF.js dispatches it on parent.document, which here is this document
    wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });
    wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });

    expect(opener.document.dispatchEvent).toHaveBeenCalledTimes(1);
    const event = opener.document.dispatchEvent.mock.calls[0][0];
    expect(event.type).toBe("webviewerloaded");
    expect(event.detail.source).toBe(wrapper.win);
  });

  it("embedded: does not re-dispatch 'webviewerloaded' anywhere", async () => {
    const parent = fakePeer();
    const wrapper = loadWrapper({ parent, app: fakeViewerApp() });
    parent.document.dispatchEvent({ type: "webviewerloaded", detail: { source: wrapper.win } });
    expect(parent.document.dispatchEvent).toHaveBeenCalledTimes(1); // only ours
  });

  it("takes control messages only from the opener, from this origin, for this channel", async () => {
    const opener = fakePeer();
    const app = fakeViewerApp();
    const wrapper = await start({ opener, app, search: "?ng2channel=abc123&file=a.pdf" });
    const control = (overrides: Record<string, unknown> = {}, data: Record<string, unknown> = {}) =>
      wrapper.fireWindow("message", {
        source: opener,
        origin: WRAPPER_ORIGIN,
        data: { type: "control-update", action: "set-diagnostic-logs", payload: false, id: "m1", channel: "abc123", ...data },
        ...overrides,
      });
    const answers = () => received(opener, "control-response").length;

    control({ source: fakePeer() });
    control({ origin: "https://evil.test" });
    control({}, { channel: "another-load" });
    control({ source: wrapper.win }); // the page messaging itself
    await wrapper.settle();
    expect(answers()).toBe(0);

    control();
    await wrapper.settle();
    expect(answers()).toBe(1);
    expect(received(opener, "control-response")[0]).toMatchObject({ id: "m1", success: true, channel: "abc123" });
  });

  it("keeps running with no peer: opener gone, closed, or on another site", async () => {
    const closed = fakePeer();
    closed.closed = true;
    const elsewhere = fakePeer("https://other.test");
    const unreadable = fakePeer();
    Object.defineProperty(unreadable, "location", {
      get() {
        throw new DOMException("cross-origin", "SecurityError");
      },
    });

    for (const opener of [null, closed, elsewhere, unreadable]) {
      const app = fakeViewerApp();
      const wrapper = await start({ opener, app });
      // Every kind of outgoing message, none of which may throw
      expect(() => {
        wrapper.fireDocument("webviewerloaded", { detail: { source: wrapper.win } });
        app.eventBus.fire("documentinit");
        app.eventBus.fire("documentloaded");
        app.eventBus.fire("pagesloaded");
        wrapper.fireWindow("hashchange");
      }).not.toThrow();
      await wrapper.settle();
      expect(wrapper.win.Ng2PdfJsViewerAPI.isReady()).toBe(true); // the viewer itself is up
      if (opener) {
        expect(opener.postMessage).not.toHaveBeenCalled();
      }
    }
  });

  it("stops talking to an opener that navigates away while the pop-up stays open", async () => {
    const opener = fakePeer();
    const app = fakeViewerApp();
    const wrapper = await start({ opener, app });
    const before = opener.postMessage.mock.calls.length;
    expect(before).toBeGreaterThan(0);

    opener.location.origin = "null"; // the host page went to about:blank
    app.eventBus.fire("documentinit");
    app.eventBus.fire("pagesloaded");
    await wrapper.settle();

    expect(opener.postMessage.mock.calls.length).toBe(before);
  });
});
