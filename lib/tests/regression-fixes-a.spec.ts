import { afterEach, describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SimpleChange } from "@angular/core";
import {
  PdfJsViewerComponent,
  dataUrlToBlob,
  fileParamFor,
  readStringSrc,
} from "../src/ng2-pdfjs-viewer.component";
import { fakePeer, fakeViewerApp, loadWrapper } from "./wrapper-sandbox";

// Same pattern as the other specs: the component as a plain class, and the
// real postmessage-wrapper.js run against stand-ins (wrapper-sandbox.ts) or
// one of its regions evaluated against fakes.
function makeComponent(): PdfJsViewerComponent {
  const fakeCdr = { markForCheck: vi.fn(), detectChanges: vi.fn() } as any;
  const fakeAppRef = { attachView: vi.fn(), detachView: vi.fn() } as any;
  return new PdfJsViewerComponent(fakeCdr, fakeAppRef);
}

function attachIframe(comp: PdfJsViewerComponent, app: any = undefined) {
  const replace = vi.fn();
  (comp as any).iframe = {
    nativeElement: {
      contentWindow: { location: { replace }, PDFViewerApplication: app },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  };
  return replace;
}

// The decoded value of the viewer's file parameter, read the way PDF.js reads it
const fileParam = (viewerUrl: string) =>
  new URL(viewerUrl, "http://viewer.test/").searchParams.get("file");
const hashOf = (viewerUrl: string) => new URL(viewerUrl, "http://viewer.test/").hash;

function stubObjectUrls() {
  const created: Blob[] = [];
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  (URL as any).createObjectURL = (b: Blob) => {
    created.push(b);
    return `blob:${location.origin}/${created.length}`;
  };
  (URL as any).revokeObjectURL = () => {};
  return {
    created,
    restore() {
      (URL as any).createObjectURL = realCreate;
      (URL as any).revokeObjectURL = realRevoke;
    },
  };
}

function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => fail(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}
const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

const WRAPPER = readFileSync(
  resolve(process.cwd(), "pdfjs/web/postmessage-wrapper.js"),
  "utf8",
);
function wrapperRegion(name: string): string {
  const start = WRAPPER.indexOf(`// #region ${name}`);
  expect(start, `wrapper region "${name}"`).toBeGreaterThan(-1);
  return WRAPPER.slice(start, WRAPPER.indexOf("// #endregion", start));
}

// The configuration snapshot a (re)loaded viewer is sent, flattened
function snapshot(comp: PdfJsViewerComponent): any[] {
  const all: any[] = [];
  vi.spyOn(comp as any, "dispatchAction").mockImplementation(
    (action: any, payload: any) => {
      if (action === "configure") all.push(...payload);
      else all.push({ action, payload });
      return Promise.resolve();
    },
  );
  (comp as any).queueAllConfigurations();
  return all;
}
const stepsOf = (all: any[], action: string) =>
  all.filter((s) => s.action === action).map((s) => s.payload);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

// ---------------------------------------------------------------- 1. forms
describe("form data: getFieldObjects() is a Map in PDF.js 6.5", () => {
  // Field objects as the PDF.js worker hands them out
  const FIELDS: Array<[string, any[]]> = [
    ["fullName", [{ id: "10R", type: "text", value: "" }]],
    ["email", [{ id: "11R", type: "text", value: "ada@example.org" }]],
    ["subscribe", [{ id: "12R", type: "checkbox", value: "Off", exportValues: "Yes" }]],
    ["agree", [{ id: "13R", type: "checkbox", value: "Yes", exportValues: "Yes" }]],
    // A radio group: the parent node first, then one widget per button
    ["plan", [
      { id: "14R", type: "", kidIds: ["15R", "16R"] },
      { id: "15R", type: "radiobutton", value: "Off", exportValues: "basic" },
      { id: "16R", type: "radiobutton", value: "Off", exportValues: "pro" },
    ]],
    ["colour", [{ id: "17R", type: "combobox", value: "r" }]],
    // Not fields with a value: a parent-only name and a push button
    ["form1[0]", [{ id: "18R", type: "", kidIds: ["10R"] }]],
    ["submit", [{ id: "19R", type: "button", value: "Off" }]],
  ];
  const asMap = () => new Map(FIELDS);
  const asObject = () => Object.fromEntries(FIELDS);

  function setup(fields: any, stored: Record<string, any> = {}) {
    const storage = {
      values: { ...stored } as Record<string, any>,
      getRawValue(id: string) { return this.values[id]; },
      setValue(id: string, value: any) { this.values[id] = { ...(this.values[id] ?? {}), ...value }; },
    };
    const app = {
      pdfDocument: {
        annotationStorage: storage,
        getFieldObjects: vi.fn(async () => fields),
      },
    };
    const api = new Function(
      "PDFViewerApplication", "document", "log", "sendStateChangeNotification",
      `${wrapperRegion("Form Support")}; return { getFormData, setFormFields };`,
    )(app, document, () => {}, () => {});
    return { ...api, storage, app } as {
      getFormData: () => Promise<Record<string, any>>;
      setFormFields: (values: any, strict?: boolean) => Promise<{ applied: number; unknown: string[] }>;
      storage: typeof storage;
      app: typeof app;
    };
  }

  const UNTOUCHED = {
    fullName: "",
    email: "ada@example.org",
    subscribe: false,
    agree: true,
    plan: null,
    colour: "r",
  };

  it("getFormData() reads a Map: one typed value per field, parents and push buttons left out", async () => {
    expect(await setup(asMap()).getFormData()).toEqual(UNTOUCHED);
  });

  it("getFormData() still reads the plain object older PDF.js builds returned", async () => {
    expect(await setup(asObject()).getFormData()).toEqual(UNTOUCHED);
  });

  it("getFormData() gives {} for a document without fields", async () => {
    expect(await setup(null).getFormData()).toEqual({});
    expect(await setup(new Map()).getFormData()).toEqual({});
  });

  it("values the user changed (annotationStorage) win over the file's", async () => {
    const f = setup(asMap(), {
      "10R": { value: "Ada" },
      "12R": { value: true },
      "13R": { value: false },
      "15R": { value: false },
      "16R": { value: true },
      "17R": { value: "g" },
    });
    expect(await f.getFormData()).toEqual({
      fullName: "Ada",
      email: "ada@example.org",
      subscribe: true,
      agree: false,
      plan: "pro", // the export value of the selected button, not true/false
      colour: "g",
    });
  });

  it("a radio group selected in the file reports that button's export value", async () => {
    const fields = new Map<string, any[]>([
      ["plan", [
        { id: "15R", type: "radiobutton", value: "pro", exportValues: "basic" },
        { id: "16R", type: "radiobutton", value: "pro", exportValues: "pro" },
      ]],
    ]);
    expect(await setup(fields).getFormData()).toEqual({ plan: "pro" });
  });

  it("setFormFields() finds fields in a Map and writes pages that are not rendered to storage", async () => {
    const f = setup(asMap());
    const result = await f.setFormFields({
      fullName: "Ada Lovelace",
      subscribe: true,
      agree: false,
      plan: "pro",
      colour: "g",
      nope: "x",
    });
    expect(result).toEqual({ applied: 5, unknown: ["nope"] });
    expect(f.storage.values).toEqual({
      "10R": { value: "Ada Lovelace" },
      "12R": { value: true },
      "13R": { value: false },
      "15R": { value: false },
      "16R": { value: true },
      "17R": { value: "g" },
    });
    expect(await f.getFormData()).toMatchObject({
      fullName: "Ada Lovelace", subscribe: true, agree: false, plan: "pro", colour: "g",
    });
  });

  it("setFormFields() works on the plain-object shape too", async () => {
    const f = setup(asObject());
    expect(await f.setFormFields({ fullName: "Ada" })).toEqual({ applied: 1, unknown: [] });
    expect(f.storage.values["10R"]).toEqual({ value: "Ada" });
    // An inherited property name is not a field
    expect(await f.setFormFields({ toString: "x" })).toEqual({ applied: 0, unknown: ["toString"] });
  });

  it("strict (setFormField): a name the document does not have is an error", async () => {
    const f = setup(asMap());
    await expect(f.setFormFields({ nope: "x" }, true)).rejects.toThrow("Unknown form field: nope");
    // a parent node or a push button is not a settable field either
    await expect(f.setFormFields({ "form1[0]": "x" }, true)).rejects.toThrow(/Unknown form field/);
    await expect(f.setFormFields({ submit: "x" }, true)).rejects.toThrow(/Unknown form field/);
  });

  it("an empty map is nothing to write: no worker round trip, no error on a document without fields", async () => {
    const f = setup(null);
    expect(await f.setFormFields({})).toEqual({ applied: 0, unknown: [] });
    expect(f.app.pdfDocument.getFieldObjects).not.toHaveBeenCalled();
    await expect(f.setFormFields({ a: "b" })).rejects.toThrow("Document has no form fields");
  });

  it("rendered fields are set through their widgets, so PDF.js does its own bookkeeping", async () => {
    document.body.innerHTML = `
      <div class="annotationLayer">
        <section data-annotation-id="10R"><input type="text" name="fullName"></section>
        <section data-annotation-id="12R"><input type="checkbox" name="subscribe"></section>
        <section data-annotation-id="13R"><input type="checkbox" name="agree" checked></section>
        <section data-annotation-id="15R"><input type="radio" name="plan"></section>
        <section data-annotation-id="16R"><input type="radio" name="plan"></section>
        <section data-annotation-id="17R"><select name="colour">
          <option value="r">Red</option><option value="g">Green</option><option value="b">Blue</option>
        </select></section>
      </div>
      <!-- the same id outside the annotation layer is not a form widget -->
      <div data-annotation-id="10R"><input type="text" id="decoy"></div>`;
    const events: string[] = [];
    for (const type of ["input", "change"]) {
      document.body.addEventListener(type, (e) => events.push(`${type}:${(e.target as any).name}`));
    }
    const q = <T extends Element>(sel: string) => document.querySelector(sel) as unknown as T;
    const f = setup(asMap());

    await f.setFormFields({ fullName: "Ada", subscribe: true, agree: false, plan: "pro", colour: "Blue" });

    expect(q<HTMLInputElement>('[name="fullName"]').value).toBe("Ada");
    expect(q<HTMLInputElement>("#decoy").value).toBe("");
    expect(q<HTMLInputElement>('[name="subscribe"]').checked).toBe(true);
    expect(q<HTMLInputElement>('[name="agree"]').checked).toBe(false);
    const radios = [...document.querySelectorAll<HTMLInputElement>('[name="plan"]')];
    expect(radios.map((r) => r.checked)).toEqual([false, true]);
    // "Blue" is the text the dropdown shows; its export value is "b"
    expect(q<HTMLSelectElement>('[name="colour"]').value).toBe("b");
    expect(events).toEqual([
      "input:fullName", "change:fullName",
      "change:subscribe",
      "change:agree",
      "change:plan",
      "input:colour", "change:colour",
    ]);
    // nothing went around the widgets
    expect(f.storage.values).toEqual({});

    // Writing the same checkbox and radio states again fires nothing
    events.length = 0;
    await f.setFormFields({ subscribe: true, agree: false, plan: "pro" });
    expect(events).toEqual([]);

    // null clears a radio group: the checked button is released and stored
    await f.setFormFields({ plan: null });
    expect(radios.map((r) => r.checked)).toEqual([false, false]);
    expect(f.storage.values["16R"]).toEqual({ value: false });
  });

  it("the control actions: set-form-field refuses an unknown name, set-form-data reports it", async () => {
    const parent = fakePeer();
    const app = fakeViewerApp();
    const stored: Record<string, any> = {};
    app.pdfDocument = {
      annotationStorage: { getRawValue: (id: string) => stored[id], setValue: (id: string, v: any) => { stored[id] = v; } },
      getFieldObjects: async () => asMap(),
    };
    const wrapper = loadWrapper({ parent, app });
    wrapper.doc.querySelectorAll = () => [];
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();
    const control = wrapper.win.Ng2PdfJsViewerAPI.updateControl;

    await expect(control("set-form-field", { name: "nope", value: "x" })).rejects.toThrow("Unknown form field: nope");
    expect(await control("set-form-field", { name: "fullName", value: "Ada" })).toEqual({ applied: 1, unknown: [] });
    expect(await control("set-form-data", { fullName: "Grace", nope: "x" })).toEqual({ applied: 1, unknown: ["nope"] });
    expect(await control("get-form-data")).toMatchObject({ fullName: "Grace", agree: true, plan: null });
  });
});

describe("[(formData)]: what the viewer reported is not sent back to it", () => {
  function setup() {
    const comp = makeComponent();
    const sent: any[] = [];
    vi.spyOn(comp as any, "dispatchAction").mockImplementation(
      (action: any, payload: any) => (sent.push([action, payload]), Promise.resolve()),
    );
    const emitted: any[] = [];
    comp.formDataChange.subscribe((v) => emitted.push(v));
    const fromViewer = (value: any) =>
      (comp as any).handleStateChangeNotification({ property: "formData", value, source: "user" });
    return { comp, sent, emitted, fromViewer };
  }

  it("the two-way write-back of a user edit dispatches nothing", () => {
    const t = setup();
    t.comp.formData = { fullName: "Ada" };
    expect(t.sent).toEqual([["set-form-data", { fullName: "Ada" }]]);
    t.sent.length = 0;

    // The user types; the viewer reports every field
    t.fromViewer({ fullName: "Ada L", subscribe: false });
    expect(t.emitted).toEqual([{ fullName: "Ada L", subscribe: false }]);
    // Angular hands the emitted object back to the input
    t.comp.formData = t.emitted[0];
    // ...or the host stored a copy of it
    t.comp.formData = { ...t.emitted[0] };
    expect(t.sent).toEqual([]);
    expect(t.comp.formData).toEqual({ fullName: "Ada L", subscribe: false });

    // A real change by the app still goes out
    t.comp.formData = { fullName: "Grace", subscribe: false };
    expect(t.sent).toEqual([["set-form-data", { fullName: "Grace", subscribe: false }]]);
  });

  it("a newly loaded document is written to again, also with the values the old one reported", () => {
    const t = setup();
    attachIframe(t.comp);
    vi.spyOn(t.comp as any, "navigateToViewer").mockImplementation(() => {});
    t.comp.pdfSrc = "assets/form.pdf";
    (t.comp as any).loadPdf();
    t.fromViewer({ fullName: "Ada" });
    t.comp.formData = { fullName: "Ada" };
    expect(t.sent).toEqual([]);

    t.comp.pdfSrc = "assets/other-form.pdf";
    (t.comp as any).loadPdf();
    t.comp.formData = { fullName: "Ada" };
    expect(t.sent).toEqual([["set-form-data", { fullName: "Ada" }]]);
  });
});

describe("[(formData)] bound before the first document", () => {
  function setup() {
    const comp = makeComponent();
    attachIframe(comp);
    vi.spyOn(comp as any, "navigateToViewer").mockImplementation(() => {});
    const queue = (comp as any).actionQueueManager;
    return { comp, queue };
  }

  it("values bound before pdfSrc arrives are queued again for the first document", () => {
    const { comp, queue } = setup();
    comp.formData = { fullName: "Ada" }; // no source yet: queued for a document
    expect(queue.hasQueuedAction("set-form-data")).toBe(true);

    // the source arrives: Angular reports the change, which empties the queue
    comp.pdfSrc = "assets/form.pdf";
    comp.ngOnChanges({ pdfSrc: new SimpleChange(undefined, "assets/form.pdf", false) });
    expect(queue.hasQueuedAction("set-form-data")).toBe(true);
    expect(queue.getQueueStatus().queuedActions).toBe(1);
  });

  it("is not queued twice when the source was there from the start", () => {
    const { comp, queue } = setup();
    comp.pdfSrc = "assets/form.pdf";
    comp.formData = { fullName: "Ada" };
    (comp as any).loadPdf(); // what ngAfterViewInit does
    expect(queue.getQueueStatus().queuedActions).toBe(1);
  });

  it("a later document is not filled with the values of the one before", () => {
    const { comp, queue } = setup();
    comp.pdfSrc = "assets/form-a.pdf";
    comp.formData = { fullName: "Ada" };
    (comp as any).loadPdf();

    comp.pdfSrc = "assets/form-b.pdf";
    comp.ngOnChanges({ pdfSrc: new SimpleChange("assets/form-a.pdf", "assets/form-b.pdf", false) });
    expect(queue.hasQueuedAction("set-form-data")).toBe(false);
    comp.refresh();
    expect(queue.hasQueuedAction("set-form-data")).toBe(false);

    // ...until the app writes values for it
    comp.formData = { fullName: "Grace" };
    expect(queue.hasQueuedAction("set-form-data")).toBe(true);
  });
});

// ------------------------------------------------- 2. content protection
describe("contentProtection: the buttons, and every reload", () => {
  it("a load's snapshot carries the protection and hides the blocked buttons", () => {
    const comp = makeComponent();
    comp.contentProtection = {
      blockPrint: true,
      blockDownload: true,
      disableTextSelection: true,
      watermark: { text: "CONFIDENTIAL" },
    };
    const all = snapshot(comp);
    // show-print used to go out as true here, after the setter's false
    expect(stepsOf(all, "show-print")).toEqual([false]);
    expect(stepsOf(all, "show-download")).toEqual([false]);
    expect(stepsOf(all, "set-content-protection")).toEqual([
      { blockPrint: true, blockDownload: true, disableTextSelection: true },
    ]);
    expect(stepsOf(all, "set-watermark")).toEqual([{ text: "CONFIDENTIAL" }]);
  });

  it("the snapshot is what a reload gets: refresh() and a new pdfSrc are protected again", () => {
    const comp = makeComponent();
    attachIframe(comp);
    comp.pdfSrc = "assets/a.pdf";
    comp.contentProtection = { blockPrint: true };
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);
    vi.spyOn(comp as any, "navigateToViewer").mockImplementation(() => {});
    vi.spyOn(comp as any, "bindToPdfJsEventBus").mockImplementation(() => {});

    for (const reload of [
      () => comp.refresh(),
      () => comp.ngOnChanges({ pdfSrc: new SimpleChange("assets/a.pdf", "assets/b.pdf", false) }),
    ]) {
      reload();
      dispatch.mockClear();
      // the reloaded viewer reports ready
      (comp as any).isPostMessageReady = true;
      (comp as any).postMessageReadiness = 3;
      (comp as any).processPostMessageReadyActions();
      const steps = dispatch.mock.calls
        .filter((c) => c[0] === "configure")
        .flatMap((c) => c[1] as any[]);
      expect(stepsOf(steps, "set-content-protection")).toEqual([
        { blockPrint: true, blockDownload: false, disableTextSelection: false },
      ]);
      expect(stepsOf(steps, "show-print")).toEqual([false]);
      expect(stepsOf(steps, "show-download")).toEqual([true]);
    }
  });

  it("without contentProtection the snapshot sends nothing extra", () => {
    const all = snapshot(makeComponent());
    expect(stepsOf(all, "set-content-protection")).toEqual([]);
    expect(stepsOf(all, "set-watermark")).toEqual([]);
    expect(stepsOf(all, "show-print")).toEqual([true]);
    expect(stepsOf(all, "show-download")).toEqual([true]);
  });

  it("neither input shows a button the other one hides", () => {
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);
    const last = (action: string) =>
      dispatch.mock.calls.filter((c) => c[0] === action).pop()?.[1];

    // blocked: [showPrint]="true" arriving at runtime keeps it hidden
    comp.contentProtection = { blockPrint: true };
    expect(last("show-print")).toBe(false);
    comp.showPrint = true;
    comp.ngOnChanges({ showPrint: new SimpleChange(false, true, false) });
    expect(last("show-print")).toBe(false);

    // unblocked: it comes back
    comp.contentProtection = { blockPrint: false };
    expect(last("show-print")).toBe(true);

    // hidden by showPrint: blockPrint: false does not bring it back
    comp.showPrint = false;
    comp.contentProtection = { blockPrint: false };
    expect(last("show-print")).toBe(false);
    comp.contentProtection = {};
    expect(last("show-print")).toBe(false);

    // the same for download
    comp.contentProtection = { blockDownload: true };
    comp.showDownload = true;
    comp.ngOnChanges({ showDownload: new SimpleChange(false, true, false) });
    expect(last("show-download")).toBe(false);
  });

  it("chromeless likewise: [showToolbar] changing at runtime does not undo it", () => {
    const comp = makeComponent();
    attachIframe(comp, { initialized: true });
    (comp as any).isPostMessageReady = true;
    const dispatch = vi.spyOn(comp as any, "dispatchAction").mockResolvedValue(undefined);
    comp.chromeless = true;
    comp.showToolbar = true;
    comp.ngOnChanges({ showToolbar: new SimpleChange(false, true, false) });
    expect(dispatch).toHaveBeenCalledWith("show-toolbar", false, "property-change");
  });

  describe("in the viewer", () => {
    async function start(app: any = fakeViewerApp()) {
      const wrapper = loadWrapper({ parent: fakePeer(), app });
      wrapper.fireDocument("DOMContentLoaded");
      await wrapper.settle();
      return { wrapper, app, control: wrapper.win.Ng2PdfJsViewerAPI.updateControl };
    }

    it("triggerPrint() and triggerDownload() say so when they are blocked", async () => {
      const { app, control } = await start();
      control("trigger-print", true);
      control("trigger-download", true);
      expect(app.eventBus.dispatch.mock.calls.map((c: any[]) => c[0])).toEqual(["print", "download"]);
      app.eventBus.dispatch.mockClear();

      control("set-content-protection", { blockPrint: true, blockDownload: true });
      expect(() => control("trigger-print", true)).toThrow(/blocked by contentProtection \(blockPrint\)/);
      expect(() => control("trigger-download", true)).toThrow(/blocked by contentProtection \(blockDownload\)/);
      expect(app.eventBus.dispatch).not.toHaveBeenCalled();

      control("set-content-protection", {});
      control("trigger-print", true);
      expect(app.eventBus.dispatch).toHaveBeenCalledWith("print");
    });

    it("blockDownload stops PDF.js's own save paths at its download manager", async () => {
      const app = fakeViewerApp();
      const saved: any[] = [];
      app.downloadManager = { download(...args: any[]) { saved.push(args); return "done"; } };
      const { control } = await start(app);

      expect(app.downloadManager.download("bytes", "url", "a.pdf")).toBe("done");
      control("set-content-protection", { blockDownload: true });
      expect(app.downloadManager.download("bytes", "url", "a.pdf")).toBeUndefined();
      control("set-content-protection", { blockDownload: false });
      app.downloadManager.download("bytes", "url", "b.pdf");
      expect(saved.map((a) => a[2])).toEqual(["a.pdf", "b.pdf"]);
    });

    it("disableTextSelection: the stylesheet names the text spans, which PDF.js marks selectable itself", () => {
      const css = readFileSync(resolve(process.cwd(), "pdfjs/web/ng2-customization.css"), "utf8");
      const rule = css.slice(css.indexOf("#viewerContainer.ng2-no-text-select"));
      const selector = rule.slice(0, rule.indexOf("{"));
      expect(selector).toContain("#viewerContainer.ng2-no-text-select .textLayer :is(span, br)");
      expect(rule.slice(0, rule.indexOf("}"))).toMatch(/user-select:\s*none\s*!important/);
      // ...because the bundled viewer.css still does this (if it stops, the rule can shrink)
      const viewerCss = readFileSync(resolve(process.cwd(), "pdfjs/web/viewer.css"), "utf8");
      const spans = viewerCss.slice(viewerCss.indexOf(":is(span, br)", viewerCss.indexOf(".textLayer")));
      expect(spans.slice(0, spans.indexOf("}"))).toMatch(/user-select:\s*text/);
    });

    it("disableTextSelection: page text that is selected anyway does not reach the clipboard", async () => {
      const { wrapper, control } = await start();
      const pages = { id: "viewer" };
      const container = { classList: { toggle: vi.fn() } };
      wrapper.doc.getElementById = (id: string) =>
        id === "viewer" ? pages : id === "viewerContainer" ? container : null;
      const selection = {
        isCollapsed: false,
        inPages: true,
        containsNode(node: unknown) { return node === pages && this.inPages; },
        removeAllRanges: vi.fn(),
      };
      wrapper.win.getSelection = () => selection;
      const copy = (target: any = { closest: () => null }) => {
        const event = { target, preventDefault: vi.fn(), stopPropagation: vi.fn() };
        wrapper.fireDocument("copy", event);
        return event.preventDefault.mock.calls.length > 0;
      };

      expect(copy()).toBe(false); // protection off: copying works

      control("set-content-protection", { disableTextSelection: true });
      expect(container.classList.toggle).toHaveBeenLastCalledWith("ng2-no-text-select", true);
      expect(selection.removeAllRanges).toHaveBeenCalledOnce(); // what was selected is dropped
      expect(copy()).toBe(true);
      // a form field or an annotation being typed still copies
      expect(copy({ closest: () => ({}) })).toBe(false);
      // so does text outside the pages (the toolbar, a dialog)
      selection.inPages = false;
      expect(copy()).toBe(false);
      selection.inPages = true;

      control("set-content-protection", { disableTextSelection: false });
      expect(container.classList.toggle).toHaveBeenLastCalledWith("ng2-no-text-select", false);
      expect(copy()).toBe(false);
    });
  });
});

// ------------------------------------------------- 3. R1: data: URLs
describe("R1: a data: URL as pdfSrc", () => {
  const PDF = "%PDF-1.4 sample+bytes/==\n";
  const base64 = btoa(PDF);

  it("decodes base64 without a request, keeping every byte", async () => {
    const blob = dataUrlToBlob(`data:application/pdf;base64,${base64}`);
    expect(blob.type).toBe("application/pdf");
    expect(text(await blobBytes(blob))).toBe(PDF);
  });

  it("accepts escaped and wrapped base64, and never reads '+' as a space", async () => {
    // "+", "/" and "=" escaped the way encodeURIComponent leaves them, plus line breaks
    const escaped = base64.replace(/\+/g, "%2B").replace(/\//g, "%2F").replace(/=/g, "%3D");
    expect(text(await blobBytes(dataUrlToBlob(`data:application/pdf;base64,${escaped}`)))).toBe(PDF);
    const wrapped = base64.replace(/(.{8})/g, "$1\r\n");
    expect(text(await blobBytes(dataUrlToBlob(`data:application/pdf;base64,${wrapped}`)))).toBe(PDF);
    // 0xFB 0xEF 0xBE is "++++" in base64
    expect([...(await blobBytes(dataUrlToBlob("data:;base64,++++")))]).toEqual([0xfb, 0xef, 0xbe]);
  });

  it("decodes a payload larger than one slice", async () => {
    const bytes = new Uint8Array(3 * 1024 * 1024 + 5).map((_, i) => i % 251);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    const out = await blobBytes(dataUrlToBlob(`data:application/pdf;base64,${btoa(binary)}`));
    expect(out.length).toBe(bytes.length);
    expect(out[0]).toBe(0);
    expect(out[1024 * 1024]).toBe((1024 * 1024) % 251);
    expect(out[out.length - 1]).toBe((bytes.length - 1) % 251);
  });

  it("decodes a percent-encoded (not base64) data URL byte for byte", async () => {
    const blob = dataUrlToBlob("data:application/pdf,%25PDF-1.4%0A%FF%00a+b");
    expect([...(await blobBytes(blob))]).toEqual([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0xff, 0x00, 0x61, 0x2b, 0x62,
    ]);
  });

  it("hands a payload that does not decode to the viewer as it is, to be reported there", async () => {
    const blob = dataUrlToBlob("data:application/pdf;base64,@@not base64@@");
    expect(text(await blobBytes(blob))).toContain("@@not base64@@");
  });

  function load(src: string, inputs: Partial<PdfJsViewerComponent> = {}) {
    const comp = makeComponent();
    attachIframe(comp);
    const fetchPath = vi.spyOn(comp as any, "fetchPdfAsBlob").mockResolvedValue(undefined);
    const navigate = vi.spyOn(comp as any, "navigateToViewer").mockImplementation(() => {});
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const urls = stubObjectUrls();
    try {
      comp.pdfSrc = src;
      Object.assign(comp, inputs);
      (comp as any).loadPdf();
    } finally {
      urls.restore();
    }
    return { comp, fetchPath, fetchSpy, urls, viewerUrl: navigate.mock.calls[0]?.[0] as string };
  }

  it("the viewer gets a blob URL, not the data URL, and nothing is fetched", async () => {
    const t = load(`data:application/pdf;base64,${base64}`);
    expect(fileParam(t.viewerUrl)).toBe(`blob:${location.origin}/1`);
    expect(t.viewerUrl).not.toContain("data:");
    expect(t.fetchPath).not.toHaveBeenCalled();
    expect(t.fetchSpy).not.toHaveBeenCalled();
    expect(text(await blobBytes(t.urls.created[0]))).toBe(PDF);
  });

  it("httpHeaders and withCredentials do not send it down the download path", () => {
    const t = load(`data:application/pdf;base64,${base64}`, {
      httpHeaders: { Authorization: "Bearer x" },
      withCredentials: true,
    });
    expect(t.fetchPath).not.toHaveBeenCalled();
    expect(fileParam(t.viewerUrl)).toBe(`blob:${location.origin}/1`);
  });

  it("keeps a #page=2 fragment for the viewer", async () => {
    const t = load(`data:application/pdf;base64,${base64}#page=2`);
    expect(fileParam(t.viewerUrl)).toBe(`blob:${location.origin}/1`);
    expect(hashOf(t.viewerUrl)).toBe("#page=2");
    expect(text(await blobBytes(t.urls.created[0]))).toBe(PDF);
  });

  it("a data URL passed through encodeURIComponent is decoded first", async () => {
    const t = load(encodeURIComponent(`data:application/pdf;base64,${base64}`));
    expect(fileParam(t.viewerUrl)).toBe(`blob:${location.origin}/1`);
    expect(text(await blobBytes(t.urls.created[0]))).toBe(PDF);
  });
});

// ------------------------------------- 4. R9 / R16: how a string is read
describe("R9 / R16: a string pdfSrc is requested as written", () => {
  it("decodes once only what is entirely the output of encodeURIComponent()", () => {
    const url = "https://files.example.com/api/pdf?id=7&name=a b";
    expect(readStringSrc(encodeURIComponent(url))).toBe(url);
    expect(readStringSrc(encodeURIComponent("/api/pdf?id=7&name=x"))).toBe("/api/pdf?id=7&name=x");
    expect(readStringSrc(encodeURIComponent("docs/a+b.pdf"))).toBe("docs/a+b.pdf");
    expect(readStringSrc(encodeURIComponent("blob:http://app.test/1234"))).toBe("blob:http://app.test/1234");

    // URLs as written: untouched, escapes and all
    for (const asWritten of [
      "/api/pdf?id=7&name=x",
      "/files/a+b.pdf?q=c+d",
      "/files/a%20b.pdf",
      "/files/a b.pdf",
      "/files/a%2520b.pdf",
      "/api/pdf?sig=ab%2Bcd%3D&next=%2Fhome",
      "https://example.com/a%2Fb.pdf",
      "assets/sample.pdf",
      "report%20final.pdf", // escapes, but no escaped delimiter: a file name
      "a.pdf",
      "./docs%2Fa.pdf",
      "résumé.pdf",
      "",
    ]) {
      expect(readStringSrc(asWritten), asWritten).toBe(asWritten);
    }
    // Looks encoded but is not valid UTF-8 once decoded: left alone
    expect(readStringSrc("%2Ffiles%2F%E0%A4.pdf")).toBe("%2Ffiles%2F%E0%A4.pdf");
  });

  it("the file parameter survives the viewer's URLSearchParams unchanged", () => {
    for (const url of [
      "/api/pdf?token=abc&x=1",
      "/files/a+b.pdf?q=c+d",
      "/files/a%20b.pdf",
      "/files/a%23b.pdf",
      "/api/pdf?sig=ab%2Bcd%3D&name=a%26b",
      "http://app.test/files/résumé.pdf",
    ]) {
      expect(fileParam(`viewer.html?urlValidation=1&file=${fileParamFor(url)}`), url).toBe(url);
    }
    // The fragment stays outside the parameter, where PDF.js reads it
    const withHash = `viewer.html?file=${fileParamFor("/api/pdf?token=abc&x=1#page=3&zoom=200")}`;
    expect(fileParam(withHash)).toBe("/api/pdf?token=abc&x=1");
    expect(hashOf(withHash)).toBe("#page=3&zoom=200");
  });

  function load(src: string, inputs: Partial<PdfJsViewerComponent> = {}) {
    const comp = makeComponent();
    attachIframe(comp);
    const fetchPath = vi.spyOn(comp as any, "fetchPdfAsBlob").mockResolvedValue(undefined);
    const navigate = vi.spyOn(comp as any, "navigateToViewer").mockImplementation(() => {});
    comp.pdfSrc = src;
    Object.assign(comp, inputs);
    (comp as any).loadPdf();
    return { fetchPath, viewerUrl: navigate.mock.calls[0]?.[0] as string | undefined };
  }
  const origin = () => location.origin;

  it("same origin: the viewer is given the URL as written", () => {
    const cases: Array<[string, string, string?]> = [
      ["/api/doc.pdf?token=abc&x=1", "/api/doc.pdf?token=abc&x=1"],
      [encodeURIComponent("/api/doc.pdf?token=abc&x=1"), "/api/doc.pdf?token=abc&x=1"],
      [encodeURIComponent(`${origin()}/api/doc.pdf?token=abc&x=1`), `${origin()}/api/doc.pdf?token=abc&x=1`],
      ["/files/a+b.pdf?q=c+d", "/files/a+b.pdf?q=c+d"],
      ["/files/a%20b.pdf", "/files/a%20b.pdf"],
      ["/files/a b.pdf", "/files/a b.pdf"],
      ["/files/a.pdf#page=2", "/files/a.pdf", "#page=2"],
      ["/files/résumé.pdf", "/files/résumé.pdf"],
      ["/api/doc.pdf?sig=ab%2Bcd%3D", "/api/doc.pdf?sig=ab%2Bcd%3D"],
      // relative: resolved against the app's base URL, then as written
      ["files/a.pdf?token=abc&x=1", `${origin()}/files/a.pdf?token=abc&x=1`],
      ["files/a+b.pdf#page=4", `${origin()}/files/a+b.pdf`, "#page=4"],
      [encodeURIComponent("files/a.pdf?token=abc&x=1"), `${origin()}/files/a.pdf?token=abc&x=1`],
    ];
    for (const [src, expected, hash] of cases) {
      const t = load(src);
      expect(t.fetchPath, src).not.toHaveBeenCalled();
      expect(fileParam(t.viewerUrl!), src).toBe(expected);
      expect(hashOf(t.viewerUrl!), src).toBe(hash ?? "");
    }
  });

  it("another origin, or httpHeaders: the download asks for the same URL", () => {
    const other = "https://files.example.com/api/doc.pdf?token=abc&x=1";
    for (const src of [other, encodeURIComponent(other)]) {
      const t = load(src);
      expect(t.viewerUrl, src).toBeUndefined();
      expect(t.fetchPath, src).toHaveBeenCalledWith(other, expect.any(Number), true);
    }
    const plus = load("https://files.example.com/a+b.pdf?q=c+d#page=2");
    expect(plus.fetchPath).toHaveBeenCalledWith("https://files.example.com/a+b.pdf?q=c+d#page=2", expect.any(Number), true);

    const same = load(encodeURIComponent("/api/doc.pdf?token=abc&x=1"), { httpHeaders: { "X-Test": "1" } });
    expect(same.fetchPath).toHaveBeenCalledWith("/api/doc.pdf?token=abc&x=1", expect.any(Number), false);
  });
});

// --------------------------------------------- 6. R21: alias getters
describe("R21: the deprecated aliases can be read", () => {
  it("each returns the current value of the input it forwards to", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const comp = makeComponent() as any;
    const pairs: Array<[string, string, unknown, unknown]> = [
      // alias, current name, default, a value to write
      ["startDownload", "downloadOnLoad", false, true],
      ["startPrint", "printOnLoad", false, true],
      ["openFile", "showOpenFile", true, false],
      ["download", "showDownload", true, false],
      ["print", "showPrint", true, false],
      ["fullScreen", "showFullScreen", true, false],
      ["find", "showFind", true, false],
      ["viewBookmark", "showViewBookmark", true, false],
      ["lastPage", "showLastPageOnLoad", false, true],
      ["nameddest", "namedDest", undefined, "chapter-2"],
      ["pagemode", "pageMode", "none", "thumbs"],
      ["rotatecw", "rotateCW", false, true],
      ["rotateccw", "rotateCCW", false, true],
    ];
    for (const [alias, , initial] of pairs) {
      expect(comp[alias], `${alias} default`).toBe(initial);
    }
    // Reading alone does not warn
    expect(warn).not.toHaveBeenCalled();

    vi.spyOn(comp, "dispatchAction").mockResolvedValue(undefined);
    for (const [alias, current, , value] of pairs) {
      comp[alias] = value;
      expect(comp[alias], `${alias} after writing the alias`).toBe(value);
      expect(comp[current], current).toBe(value);
    }
    // ...and follows the current input when that is what changes
    comp.showDownload = true;
    comp.pageMode = "bookmarks";
    comp.rotateCW = "false";
    expect([comp.download, comp.pagemode, comp.rotatecw]).toEqual([true, "bookmarks", false]);
  });
});

// ------------------------- 7. actions that reported success for nothing
describe("actions with a value the viewer cannot use answer success: false", () => {
  async function start() {
    const app = fakeViewerApp();
    const destinations: Record<string, any[]> = { chapter3: [{ num: 7, gen: 0 }, { name: "Fit" }] };
    app.pagesCount = 3;
    app.isInitialViewSet = true;
    app.toolbar = {};
    app.pdfDocument = { getDestination: vi.fn(async (name: string) => destinations[name] ?? null) };
    app.pdfLinkService = { goToDestination: vi.fn(async () => {}) };
    const wrapper = loadWrapper({ parent: fakePeer(), app });
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();
    const control = wrapper.win.Ng2PdfJsViewerAPI.updateControl as (action: string, payload?: any) => any;
    const dispatched = () => app.eventBus.dispatch.mock.calls.map((c: any[]) => [c[0], c[1]]);
    return { app, wrapper, control, dispatched };
  }

  it("an unknown named destination", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const t = await start();
    await expect(t.control("go-to-named-dest", "nowhere")).rejects.toThrow(
      'Named destination "nowhere" was not found in this document',
    );
    expect(t.app.pdfLinkService.goToDestination).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('named destination "nowhere" was not found'));

    await expect(t.control("go-to-named-dest", "chapter3")).resolves.toBeUndefined();
    expect(t.app.pdfLinkService.goToDestination).toHaveBeenCalledWith("chapter3");
    // an empty name is still skipped without a fuss (an unset input)
    expect(t.control("go-to-named-dest", "")).toBeUndefined();
  });

  it("unknown scroll and spread modes", async () => {
    const t = await start();
    expect(() => t.control("set-scroll", "diagonal")).toThrow('Unknown scroll mode "diagonal": use vertical, horizontal, wrapped, page');
    expect(() => t.control("set-spread", "triple")).toThrow('Unknown spread mode "triple": use none, odd, even');
    expect(() => t.control("set-scroll", "toString")).toThrow(/Unknown scroll mode/);
    expect(() => t.control("set-scroll", undefined)).toThrow(/Unknown scroll mode/);
    expect(t.dispatched()).toEqual([]);

    t.control("set-scroll", "horizontal");
    t.control("set-scroll", "w");
    t.control("set-spread", "Odd");
    t.control("set-spread", "E");
    expect(t.dispatched()).toEqual([
      ["switchscrollmode", { mode: 1 }],
      ["switchscrollmode", { mode: 2 }],
      ["switchspreadmode", { mode: 1 }],
      ["switchspreadmode", { mode: 2 }],
    ]);
  });

  it("an unknown cursor no longer switches to the select tool, and the zoom tool is refused", async () => {
    const t = await start();
    expect(() => t.control("set-cursor", "laser")).toThrow('Unknown cursor "laser": use select or hand');
    expect(() => t.control("set-cursor", "zoom")).toThrow(/zoom cursor tool is not available/);
    expect(() => t.control("set-cursor", "Z")).toThrow(/zoom cursor tool is not available/);
    expect(t.dispatched()).toEqual([]);

    t.control("set-cursor", "hand");
    t.control("set-cursor", "S");
    t.control("set-cursor", "h");
    expect(t.dispatched()).toEqual([
      ["switchcursortool", { tool: 1 }],
      ["switchcursortool", { tool: 0 }],
      ["switchcursortool", { tool: 1 }],
    ]);
  });

  it("an unknown page mode and an impossible rotation", async () => {
    const t = await start();
    expect(() => t.control("update-page-mode", "sideways")).toThrow(/Unknown page mode "sideways"/);
    expect(() => t.control("set-rotation", 45)).toThrow('Invalid rotation "45": use 0, 90, 180 or 270');
    expect(t.dispatched()).toEqual([]);

    t.control("update-page-mode", "Thumbs");
    t.control("update-page-mode", "");
    expect(t.dispatched()).toEqual([
      ["pagemode", { mode: "thumbs" }],
      ["pagemode", { mode: "none" }],
    ]);
    t.app.pdfViewer.pagesRotation = 0;
    t.control("set-rotation", "270");
    expect(t.app.pdfViewer.pagesRotation).toBe(270);
  });

  it("an invalid zoom", async () => {
    const t = await start();
    for (const bad of ["banana", "-2", -2, "", "0", "1.5x", "150,0,400"]) {
      expect(() => t.control("set-zoom", bad), String(bad)).toThrow(/zoom/i);
    }
    expect(() => t.control("set-zoom", "150,0,400")).toThrow(/only read when a document opens/);
    expect(t.dispatched()).toEqual([]);

    for (const good of ["1.5", 2, "page-width", "150%"]) t.control("set-zoom", good);
    expect(t.dispatched().map((c: any[]) => [c[0], c[1].value])).toEqual([
      ["scalechanged", "1.5"],
      ["scalechanged", 2],
      ["scalechanged", "page-width"],
      ["scalechanged", "1.5"],
    ]);
  });

  it("the batched snapshot reports a step that fails later, without an unhandled rejection", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const t = await start();
    const result = t.control("configure", [
      { action: "go-to-named-dest", payload: "nowhere" },
      { action: "set-scroll", payload: "horizontal" },
      { action: "set-cursor", payload: "laser" },
      { action: "go-to-named-dest", payload: "chapter3" },
    ]);
    await expect(result).rejects.toThrow("configure failed for: set-cursor, go-to-named-dest");
    // the steps around the failures still ran
    expect(t.dispatched()).toEqual([["switchscrollmode", { mode: 1 }]]);
    expect(t.app.pdfLinkService.goToDestination).toHaveBeenCalledWith("chapter3");

    // all-synchronous batches answer as before
    expect(t.control("configure", [{ action: "set-scroll", payload: "vertical" }])).toBeUndefined();
    expect(() => t.control("configure", [{ action: "set-scroll", payload: "x" }])).toThrow("configure failed for: set-scroll");
  });
});

// ----------------------------------------------- 8. small leftovers
describe("small leftovers", () => {
  it("(a) wrapper logging is part of every load's snapshot when diagnosticLogs is on", () => {
    const on = makeComponent();
    on.diagnosticLogs = true;
    expect(stepsOf(snapshot(on), "set-diagnostic-logs")).toEqual([true]);
    expect(stepsOf(snapshot(makeComponent()), "set-diagnostic-logs")).toEqual([]);
  });

  it("(b) themeConfig sets iframeTitle", () => {
    const comp = makeComponent();
    comp.themeConfig = { theme: "dark", iframeTitle: "Quarterly report" };
    expect(comp.iframeTitle).toBe("Quarterly report");
    expect(comp.theme).toBe("dark");
    comp.themeConfig = { theme: "light" }; // a config without it leaves the title alone
    expect(comp.iframeTitle).toBe("Quarterly report");
  });

  it("(c) cspNonce is not sent to the viewer: customCSS travels as a plain string", () => {
    const comp = makeComponent();
    comp.customCSS = "#toolbarContainer { display: none; }";
    comp.cspNonce = "abc123";
    expect(stepsOf(snapshot(comp), "set-custom-css")).toEqual(["#toolbarContainer { display: none; }"]);

    const live = makeComponent();
    attachIframe(live, { initialized: true });
    (live as any).isPostMessageReady = true;
    live.cspNonce = "abc123";
    const dispatch = vi.spyOn(live as any, "dispatchAction").mockResolvedValue(undefined);
    live.customCSS = "body { margin: 0; }";
    live.ngOnChanges({ customCSS: new SimpleChange(undefined, "body { margin: 0; }", false) });
    expect(dispatch).toHaveBeenCalledWith("set-custom-css", "body { margin: 0; }", "property-change");
  });

  it("(c) the wrapper still takes the { css, nonce } form older component builds send", async () => {
    const sheets: any[] = [];
    class FakeSheet { css = ""; replaceSync(css: string) { this.css = css; } }
    vi.stubGlobal("CSSStyleSheet", FakeSheet);
    const wrapper = loadWrapper({ parent: fakePeer(), app: fakeViewerApp() });
    wrapper.doc.adoptedStyleSheets = sheets;
    wrapper.fireDocument("DOMContentLoaded");
    await wrapper.settle();
    const control = wrapper.win.Ng2PdfJsViewerAPI.updateControl;
    control("set-custom-css", { css: "a { color: red; }", nonce: "abc123" });
    expect(wrapper.doc.adoptedStyleSheets.map((s: any) => s.css)).toEqual(["a { color: red; }"]);
    control("set-custom-css", "b { color: blue; }");
    expect(wrapper.doc.adoptedStyleSheets.map((s: any) => s.css)).toEqual(["b { color: blue; }"]);
  });
});
