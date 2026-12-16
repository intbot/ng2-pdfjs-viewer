import { describe, it, expect, vi } from "vitest";
import {
  PdfJsViewerComponent,
  shallowEquals,
} from "../src/ng2-pdfjs-viewer.component";

// The component is exercised as a plain class - no TestBed. Only the
// injectables actually used by the tested paths are faked.
function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

describe("shallowEquals", () => {
  it("treats same-content fresh objects as equal (getter-binding case)", () => {
    expect(shallowEquals({ a: 1, b: "x" }, { a: 1, b: "x" })).toBe(true);
  });

  it("rejects differing values, extra keys, and non-objects", () => {
    expect(shallowEquals({ a: 1 }, { a: 2 })).toBe(false);
    expect(shallowEquals({ a: 1 }, { a: 1, b: 1 })).toBe(false);
    expect(shallowEquals({ a: 1 }, null)).toBe(false);
    expect(shallowEquals("x", "x")).toBe(true); // identity
  });

  it("is shallow: nested objects compare by reference", () => {
    const nested = { x: 1 };
    expect(shallowEquals({ a: nested }, { a: nested })).toBe(true);
    expect(shallowEquals({ a: { x: 1 } }, { a: { x: 1 } })).toBe(false);
  });
});

describe("iframeSandbox allowlist", () => {
  it("accepts allowlisted tokens and exposes them via effectiveSandbox", () => {
    const comp = makeComponent();
    comp.iframeSandbox = "allow-top-navigation allow-presentation";

    expect(comp.iframeSandbox).toBe(
      "allow-top-navigation allow-presentation"
    );
    expect(comp.effectiveSandbox).toContain("allow-forms");
    expect(comp.effectiveSandbox).toContain("allow-popups");
    expect(comp.effectiveSandbox).toContain("allow-top-navigation");
  });

  it("silently drops tokens outside the allowlist (with a console warning)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent();

    comp.iframeSandbox =
      "allow-top-navigation allow-pointer-lock javascript:alert(1)";

    expect(comp.iframeSandbox).toBe("allow-top-navigation");
    expect(comp.effectiveSandbox).not.toContain("allow-pointer-lock");
    expect(comp.effectiveSandbox).not.toContain("javascript");
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("allow-pointer-lock")
    );
    warn.mockRestore();
  });

  it("keeps the base sandbox when nothing extra is requested", () => {
    const comp = makeComponent();
    expect(comp.effectiveSandbox).toBe(
      "allow-forms allow-scripts allow-same-origin allow-modals allow-downloads " +
        "allow-popups allow-popups-to-escape-sandbox"
    );
  });
});

describe("viewer URL parameter order (#305)", () => {
  it("appends file last so a hash fragment in the file URL is preserved", () => {
    const comp = makeComponent();
    const url = (comp as any).buildViewerUrl("doc.pdf#search=foo") as string;
    const [query, hash] = url.split("#");

    // The consumer's hash trails the whole URL, untouched - PDF.js reads it.
    expect(hash).toBe("search=foo");
    // Control params stay in the query string (before the hash), not the
    // fragment - so the wrapper's URLSearchParams(location.search) still sees
    // them. file is the final query param.
    const params = new URLSearchParams(query.slice(query.indexOf("?")));
    expect(params.get("urlValidation")).toBe("1");
    expect(params.get("file")).toBe("doc.pdf");
    expect(query.endsWith("&file=doc.pdf")).toBe(true);
  });
});

describe("init-time PDF.js options on the viewer URL", () => {
  function urlOptions(comp: PdfJsViewerComponent): Record<string, unknown> {
    const url = (comp as any).buildViewerUrl("test.pdf") as string;
    const match = url.match(/[?&]pjsOptions=([^&]+)/);
    return match ? JSON.parse(decodeURIComponent(match[1])) : {};
  }

  it("emits no pjsOptions param by default", () => {
    const comp = makeComponent();
    expect(
      ((comp as any).buildViewerUrl("test.pdf") as string).includes(
        "pjsOptions"
      )
    ).toBe(false);
  });

  it("maps the convenience inputs to PDF.js option names", () => {
    const comp = makeComponent();
    comp.enableSignatureEditor = true;
    comp.enableCommentEditor = true;
    comp.enablePageEditing = true;
    comp.pageColors = { background: "#1e1e1e", foreground: "#e8e8e8" };

    expect(urlOptions(comp)).toEqual({
      enableSignatureEditor: true,
      enableComment: true,
      enableMerge: true,
      enableSplitMerge: true,
      enableUpdatedAddImage: true,
      forcePageColors: true,
      pageColorsBackground: "#1e1e1e",
      pageColorsForeground: "#e8e8e8",
    });
  });

  it("merges raw pdfJsOptions, with convenience inputs winning conflicts", () => {
    const comp = makeComponent();
    comp.pdfJsOptions = {
      printResolution: 300,
      enableSignatureEditor: false,
    };
    comp.enableSignatureEditor = true;

    const opts = urlOptions(comp);
    expect(opts["printResolution"]).toBe(300);
    expect(opts["enableSignatureEditor"]).toBe(true);
  });
});

describe("setter-dispatched inputs queue until the viewer is ready", () => {
  it("annotationEditor setter queues a level-5 action and dedupes no-ops", () => {
    const comp = makeComponent();
    const queue = (comp as any).actionQueueManager;

    comp.annotationEditor = "highlight";
    expect(queue.getQueueStatus().queuedActions).toBe(1);

    comp.annotationEditor = "highlight"; // no-op: same mode
    expect(queue.getQueueStatus().queuedActions).toBe(1);

    comp.annotationEditor = "ink";
    expect(queue.getQueueStatus().queuedActions).toBe(2);
    expect(comp.annotationEditor).toBe("ink");
  });

  it("contentProtection setter dispatches protection + visibility + watermark", () => {
    const comp = makeComponent();
    const queue = (comp as any).actionQueueManager;

    comp.contentProtection = {
      blockPrint: true,
      disableTextSelection: true,
      watermark: { text: "CONFIDENTIAL" },
    };

    // set-content-protection, show-print(false), show-download(true), set-watermark
    expect(queue.getQueueStatus().queuedActions).toBe(4);
    expect(comp.contentProtection.blockPrint).toBe(true);
  });

  it("formData setter stores the value for [(formData)] reads", () => {
    const comp = makeComponent();
    comp.formData = { name: "Ada", subscribed: true };
    expect(comp.formData).toEqual({ name: "Ada", subscribed: true });
  });
});

describe("viewerConfig fan-out", () => {
  it("copies config keys onto the individual inputs", () => {
    const comp = makeComponent();
    comp.viewerConfig = {
      useOnlyCssZoom: true,
      externalLinkTarget: "top",
      rememberLastView: false,
    };

    expect(comp.useOnlyCssZoom).toBe(true);
    expect(comp.externalLinkTarget).toBe("top");
    expect(comp.rememberLastView).toBe(false);
  });
});

describe("chromeless preset", () => {
  // Run the real init snapshot and collect the steps of every batched
  // 'configure' message, so we assert the toolbar/sidebar payloads the
  // registry's get-overrides actually emit.
  function configureSteps(comp: PdfJsViewerComponent): any[] {
    const steps: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation(
      (action: string, payload: any) => {
        if (action === "configure") steps.push(...payload);
        return Promise.resolve();
      },
    );
    (comp as any).queueAllConfigurations();
    return steps;
  }
  const payloadOf = (steps: any[], action: string) =>
    steps.find((s) => s.action === action)?.payload;

  it("forces toolbar and sidebar hidden when chromeless is on", () => {
    const comp = makeComponent();
    comp.chromeless = true;
    const steps = configureSteps(comp);
    expect(payloadOf(steps, "show-toolbar")).toBe(false);
    expect(payloadOf(steps, "show-sidebar")).toBe(false);
  });

  it("leaves them visible by default", () => {
    const steps = configureSteps(makeComponent());
    expect(payloadOf(steps, "show-toolbar")).toBe(true);
    expect(payloadOf(steps, "show-sidebar")).toBe(true);
  });

  it("still honors an explicit showToolbar=false on its own", () => {
    const comp = makeComponent();
    comp.showToolbar = false; // chromeless off: the && must keep this hiding
    expect(payloadOf(configureSteps(comp), "show-toolbar")).toBe(false);
  });
});

describe("wrapper event names map to component outputs", () => {
  // The component resolves emitters by reflection ("on" + eventName), so a
  // wrapper-side event whose name has no matching @Output silently drops.
  // This test pins the convention: every sendEventNotification name in the
  // wrapper must resolve to an EventEmitter (or be explicitly special-cased).
  it("every sendEventNotification name has a matching @Output emitter", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const { EventEmitter } = await import("@angular/core");
    // vitest runs with cwd = lib/ (vitest.config lives there)
    const wrapperPath = resolve(
      process.cwd(),
      "pdfjs/web/postmessage-wrapper.js",
    );
    const src = readFileSync(wrapperPath, "utf8");
    const names = [
      ...new Set(
        [...src.matchAll(/sendEventNotification\('([A-Za-z]+)'/g)].map(
          (m) => m[1],
        ),
      ),
    ];
    expect(names.length).toBeGreaterThan(15);

    // Handled by an explicit branch in handleEventNotification, not reflection
    const specialCased = new Set(["annotationEditorModeChange"]);

    const comp = makeComponent();
    for (const name of names) {
      if (specialCased.has(name)) continue;
      const emitter = (comp as any)[
        "on" + name.charAt(0).toUpperCase() + name.slice(1)
      ];
      expect(emitter, `wrapper event '${name}' has no matching output`)
        .toBeInstanceOf(EventEmitter);
    }
  });
});

describe("error name reaches customErrorTpl (#457)", () => {
  it("documentError's name is in the template context and the output", () => {
    const comp = makeComponent();
    const seen: any[] = [];
    comp.onDocumentError.subscribe((e) => seen.push(e));
    const error = { message: "x", source: "viewer", name: "UnsupportedBrowser" };
    (comp as any).handleEventNotification({ eventName: "documentError", eventData: error });
    expect(comp.errorTemplateData.errorName).toBe("UnsupportedBrowser");
    expect(seen).toEqual([error]);
  });
});

describe("wrapper updateZoom (#459, percent zoom)", () => {
  // Runs the wrapper's own updateZoom against a fake PDFViewerApplication.
  async function loadUpdateZoom(isInitialViewSet: boolean) {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const src = readFileSync(resolve(process.cwd(), "pdfjs/web/postmessage-wrapper.js"), "utf8");
    const fn = src.slice(src.indexOf("function updateZoom"), src.indexOf("function updateCursor"));
    const options: Record<string, string> = {};
    const dispatched: unknown[] = [];
    const app = {
      isInitialViewSet,
      pdfViewer: {},
      toolbar: {},
      eventBus: { dispatch: (name: string, e: any) => dispatched.push([name, e.value]) },
    };
    const appOptions = { set: (k: string, v: string) => { options[k] = v; } };
    const tracker = { markZoomCommandStart() {}, markZoomCommandEnd() {} };
    const updateZoom = new Function(
      "PDFViewerApplication", "PDFViewerApplicationOptions", "ZoomCommandTracker", "log",
      `${fn}; return updateZoom;`,
    )(app, appOptions, tracker, () => {});
    return { updateZoom, options, dispatched };
  }

  it("hands PDF.js's initial zoom a percentage", async () => {
    const z = await loadUpdateZoom(false);
    for (const [input, expected] of [["1.4", "140"], ["150%", "150"], ["page-fit", "page-fit"]]) {
      z.updateZoom(input);
      expect(z.options.defaultZoomValue, input).toBe(expected);
    }
  });

  it("turns '150%' into scale 1.5 after the first view", async () => {
    const z = await loadUpdateZoom(true);
    for (const input of ["150%", "1.25", "page-width"]) z.updateZoom(input);
    // not a zoom: refused, so setZoom() answers success: false
    expect(() => z.updateZoom("bogus")).toThrow(/Invalid zoom value "bogus"/);
    expect(z.dispatched).toEqual([
      ["scalechanged", "1.5"],
      ["scalechanged", "1.25"],
      ["scalechanged", "page-width"],
    ]);
  });
});

describe("toolbar button hide survives PDF.js (#373)", () => {
  // PDF.js re-asserts its own `hidden` class on the print button on every
  // document load (its `printingallowed` handler), which wiped a plain
  // `hidden`-only hide - the print icon reappeared, notably with the fast
  // local load of a Blob source. The wrapper must hide buttons with the
  // dedicated `ng2-btn-hidden` class (PDF.js never touches it) so the
  // consumer's [controlVisibility] choice sticks. This pins that.
  it("toggleButtonVisibility uses ng2-btn-hidden, not only PDF.js 'hidden'", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const src = readFileSync(
      resolve(process.cwd(), "pdfjs/web/postmessage-wrapper.js"),
      "utf8",
    );
    const fn = src.slice(
      src.indexOf("function toggleButtonVisibility"),
      src.indexOf("function toggleElementVisibilityById"),
    );
    expect(fn).toContain("ng2-btn-hidden");
  });

  it("ng2-customization.css defines ng2-btn-hidden as display:none !important", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(
      resolve(process.cwd(), "pdfjs/web/ng2-customization.css"),
      "utf8",
    ).replace(/\s+/g, " ");
    expect(css).toMatch(/\.ng2-btn-hidden\s*\{[^}]*display:\s*none\s*!important/);
  });
});

describe("sidebar/layers/named-action/document-properties relays", () => {
  it("routes the four new event notifications to their @Output emitters", () => {
    const comp = makeComponent();
    const seen: Record<string, unknown[]> = {
      sidebar: [], layers: [], named: [], props: [],
    };
    comp.onSidebarViewChanged.subscribe((e) => seen.sidebar.push(e));
    comp.onLayersChanged.subscribe((e) => seen.layers.push(e));
    comp.onNamedAction.subscribe((e) => seen.named.push(e));
    comp.onDocumentProperties.subscribe((e) => seen.props.push(e));

    const route = (eventName: string, eventData: unknown) =>
      (comp as any).handleEventNotification({ eventName, eventData });

    route("sidebarViewChanged", { view: "outline" });
    route("layersChanged", { reason: "loaded", layersCount: 3 });
    route("layersChanged", { reason: "changed" });
    route("namedAction", { action: "NextPage" });
    route("documentProperties", {});

    expect(seen.sidebar).toEqual([{ view: "outline" }]);
    expect(seen.layers).toEqual([
      { reason: "loaded", layersCount: 3 },
      { reason: "changed" },
    ]);
    expect(seen.named).toEqual([{ action: "NextPage" }]);
    expect(seen.props.length).toBe(1);
  });
});

describe("pdfSrc byte sources become blob URLs", () => {
  // createFileUrl() is what turns a non-string pdfSrc into the URL handed to
  // viewer.html. Capture the Blob it builds instead of creating a real URL.
  function fileBlobFor(src: any): Blob {
    const created: Blob[] = [];
    const realCreate = URL.createObjectURL;
    const realRevoke = URL.revokeObjectURL;
    (URL as any).createObjectURL = (b: Blob) => (created.push(b), "blob:test");
    (URL as any).revokeObjectURL = () => {};
    try {
      const c = makeComponent();
      c.pdfSrc = src;
      expect((c as any).createFileUrl()).toBe(encodeURIComponent("blob:test"));
    } finally {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    }
    expect(created.length).toBe(1);
    return created[0];
  }

  it("accepts an ArrayBuffer and leaves it usable", async () => {
    const buf = new Uint8Array([37, 80, 68, 70, 45]).buffer; // "%PDF-"
    const blob = fileBlobFor(buf);
    expect(blob.type).toBe("application/pdf");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70, 45]));
    expect(buf.byteLength).toBe(5); // not detached
  });

  it("respects a Uint8Array view's offset and length", async () => {
    const view = new Uint8Array([0, 0, 37, 80, 68, 70, 0]).subarray(2, 6);
    const blob = fileBlobFor(view);
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]));
  });
});

describe("relative string pdfSrc resolves against the app, not viewer.html", () => {
  const resolve = (src: string) => (makeComponent() as any).resolveRelativeSrc(src);

  it("makes a relative path absolute against document.baseURI and keeps its hash", () => {
    expect(resolve("assets/sample.pdf")).toBe(new URL("assets/sample.pdf", document.baseURI).href);
    expect(resolve("docs/a.pdf#page=2")).toBe(new URL("docs/a.pdf#page=2", document.baseURI).href);
    expect(resolve("../up.pdf")).toBe(new URL("../up.pdf", document.baseURI).href);
  });

  it("leaves absolute, protocol-relative, root-relative, blob and data sources alone", () => {
    for (const src of ["https://x.test/a.pdf", "//cdn.test/a.pdf", "/assets/a.pdf", "blob:https://x.test/1", "data:application/pdf;base64,AA=="]) {
      expect(resolve(src)).toBe(src);
    }
  });
});
