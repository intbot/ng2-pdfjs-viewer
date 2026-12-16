import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { vi } from "vitest";

// Runs the real pdfjs/web/postmessage-wrapper.js against stand-ins for the
// viewer page's window and document, so the specs can check what it posts
// and to whom. Not a spec itself (the suite only collects *.spec.ts).

export const WRAPPER_ORIGIN = "http://app.test";

type Listener = (event?: any) => void;

// A window the wrapper may talk to: the embedding page or the opener.
export function fakePeer(origin: string = WRAPPER_ORIGIN): any {
  const listeners = new Map<string, Listener[]>();
  return {
    closed: false,
    location: { origin },
    postMessage: vi.fn(),
    document: {
      addEventListener: (type: string, fn: Listener) => {
        listeners.set(type, [...(listeners.get(type) ?? []), fn]);
      },
      removeEventListener: () => {},
      // The wrapper's own listener on parent.document hears what is
      // dispatched here, as in a browser
      dispatchEvent: vi.fn((event: any) => {
        (listeners.get(event.type) ?? []).forEach((fn) => fn(event));
        return true;
      }),
    },
  };
}

// A PDFViewerApplication far enough along for the wrapper to report ready.
export function fakeViewerApp(): any {
  const handlers = new Map<string, Listener[]>();
  return {
    initialized: true,
    initializedPromise: Promise.resolve(),
    eventBus: {
      dispatch: vi.fn(),
      on: (name: string, fn: Listener) => {
        handlers.set(name, [...(handlers.get(name) ?? []), fn]);
      },
      off: () => {},
      fire: (name: string, event?: any) =>
        (handlers.get(name) ?? []).forEach((fn) => fn(event)),
    },
    pdfViewer: {},
    pdfCursorTools: {},
  };
}

export interface WrapperOptions {
  // Query string of the viewer page
  search?: string;
  // The page embedding the viewer in an iframe. Leave out for a top-level
  // window (external-window mode, or viewer.html opened by hand).
  parent?: any;
  // window.opener of a top-level window
  opener?: any;
  // PDFViewerApplication; leave out for "PDF.js did not start"
  app?: any;
  // PDFViewerApplicationOptions (the wrapper only calls get and set)
  appOptions?: any;
  // Members for the viewer page's document, in place of the stand-ins
  // (getElementById, createElement, body) when a spec needs real elements
  document?: Record<string, any>;
  fetch?: any;
}

export function loadWrapper(options: WrapperOptions = {}) {
  const source = readFileSync(
    resolve(process.cwd(), "pdfjs/web/postmessage-wrapper.js"),
    "utf8",
  );
  const windowListeners = new Map<string, Listener[]>();
  const documentListeners = new Map<string, Listener[]>();
  const register = (map: Map<string, Listener[]>) => (type: string, fn: Listener) => {
    map.set(type, [...(map.get(type) ?? []), fn]);
  };

  const win: any = {
    location: {
      search: options.search ?? "?file=a.pdf",
      origin: WRAPPER_ORIGIN,
      href: `${WRAPPER_ORIGIN}/assets/pdfjs/web/viewer.html${options.search ?? "?file=a.pdf"}`,
    },
    opener: options.opener ?? null,
    addEventListener: register(windowListeners),
    removeEventListener: () => {},
    print: () => {},
  };
  win.parent = options.parent ?? win;
  const doc: any = {
    addEventListener: register(documentListeners),
    removeEventListener: () => {},
    getElementById: () => null,
    ...(options.document ?? {}),
  };
  class FakeCustomEvent {
    detail: any;
    constructor(public type: string, init: any = {}) {
      this.detail = init.detail;
    }
  }

  new Function(
    "window",
    "document",
    "PDFViewerApplication",
    "PDFViewerApplicationOptions",
    "fetch",
    "CustomEvent",
    source,
  )(win, doc, options.app, options.appOptions, options.fetch, FakeCustomEvent);

  return {
    win,
    doc,
    fireWindow: (type: string, event: any = {}) =>
      (windowListeners.get(type) ?? []).forEach((fn) => fn(event)),
    fireDocument: (type: string, event: any = {}) =>
      (documentListeners.get(type) ?? []).forEach((fn) => fn(event)),
    // Let the wrapper's promise chains (readiness, the engine-failure report) run
    settle: async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    },
  };
}

// The messages of one type a fake peer received, oldest first
export function received(peer: any, type: string): any[] {
  return peer.postMessage.mock.calls
    .map((call: any[]) => call[0])
    .filter((message: any) => message?.type === type);
}
