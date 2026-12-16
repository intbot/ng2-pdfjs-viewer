// Property normalization between component inputs and PDF.js viewer values

// Mode/name lists shared by the to- and from-viewer transforms. PDF.js encodes
// scroll and spread modes as integer enums, so for those the array index is the
// enum value and the order here doubles as the numeric->name map (keep it in
// sync with PDF.js). Declaring each list once keeps the input whitelist and the
// index map from drifting apart, and hoisting them to module scope avoids
// re-allocating the array on every viewer state-sync event.
const ZOOM_NAMES: readonly string[] = [
  "auto",
  "page-fit",
  "page-width",
  "page-actual",
  "page-height",
];
// The largest scale PDF.js's own zoom controls reach (MAX_SCALE in the
// bundled web/viewer.mjs; a test pins the two together). A bare number above
// it is not a plausible scale factor, so it is read as a percentage:
// zoom="150" means 150%, as it did up to 20.0.1. PDF.js itself does not
// clamp a scale set from code - "150" used to give a 150x zoom.
const MAX_SCALE_FACTOR = 25;
// Digits after the point only follow a literal ".", so there is one way to
// match any input (no backtracking blow-up on long strings of digits).
const BARE_NUMBER = /^\s*(?:\d+(?:\.\d*)?|\.\d+)\s*$/;
const CURSOR_MODES: readonly string[] = ["select", "hand", "zoom"];
const SCROLL_MODES: readonly string[] = [
  "vertical",
  "horizontal",
  "wrapped",
  "page",
];
const SPREAD_MODES: readonly string[] = ["none", "odd", "even"];
const PAGE_MODES: readonly string[] = [
  "none",
  "thumbs",
  "bookmarks",
  "attachments",
];

// One-letter forms the viewer accepted up to 20.0.1 (its URL parameters
// cursor=H, scroll=W, spread=O ...), mapped to today's names. "p" (page
// scrolling) did not exist then; it is accepted because the mode exists now.
const CURSOR_LETTERS: Readonly<Record<string, string>> = {
  s: "select",
  h: "hand",
  z: "zoom",
};
const SCROLL_LETTERS: Readonly<Record<string, string>> = {
  v: "vertical",
  h: "horizontal",
  w: "wrapped",
  p: "page",
};
const SPREAD_LETTERS: Readonly<Record<string, string>> = {
  n: "none",
  o: "odd",
  e: "even",
};

// Lowercase + whitelist with fallback. A one-letter form is replaced by the
// name it stands for first, so the property, its change event and the
// message to the viewer all carry the full name.
const pick = (
  value: string | null | undefined,
  allowed: readonly string[],
  fallback: string,
  letters?: Readonly<Record<string, string>>,
): string => {
  const lower = typeof value === "string" ? value.trim().toLowerCase() : "";
  const v =
    letters && Object.prototype.hasOwnProperty.call(letters, lower)
      ? letters[lower]
      : lower;
  return allowed.includes(v) ? v : fallback;
};

export class PropertyTransformers {
  static transformZoom = {
    toViewer: (zoom: string | number): string => {
      if (!zoom) return "auto";
      // [zoom]="150" delivers a number where a string is declared
      const text = typeof zoom === "string" ? zoom : String(zoom);
      const v = text.toLowerCase();
      // Named zooms normalize to lowercase
      if (ZOOM_NAMES.includes(v)) return v;
      // A bare number above PDF.js's maximum scale is a percentage ("150" ->
      // "1.5"). Scale factors ("1.5"), "150%" and anything else pass through.
      if (BARE_NUMBER.test(text)) {
        const n = parseFloat(text);
        if (n > MAX_SCALE_FACTOR) {
          return String(Math.round(n * 100) / 10000);
        }
      }
      return text;
    },

    fromViewer: (viewerZoom: any): string => {
      if (typeof viewerZoom === "string") return viewerZoom;
      // Numeric scale as a plain string ("1.25") - PDF.js accepts it directly
      if (typeof viewerZoom === "number") return viewerZoom.toString();
      return "auto";
    },
  };

  static transformRotation = {
    toViewer: (rotation: number): number => ((rotation % 360) + 360) % 360,

    fromViewer: (viewerRotation: any): number =>
      typeof viewerRotation === "number" ? viewerRotation : 0,
  };

  static transformCursor = {
    toViewer: (cursor: string): string =>
      pick(cursor, CURSOR_MODES, "select", CURSOR_LETTERS),

    fromViewer: (viewerCursor: any): string =>
      typeof viewerCursor === "string" ? viewerCursor : "select",
  };

  static transformScroll = {
    toViewer: (scroll: string): string =>
      pick(scroll, SCROLL_MODES, "vertical", SCROLL_LETTERS),

    fromViewer: (viewerScroll: any): string => {
      if (typeof viewerScroll === "number") {
        return SCROLL_MODES[viewerScroll] || "vertical";
      }
      return typeof viewerScroll === "string" ? viewerScroll : "vertical";
    },
  };

  static transformSpread = {
    toViewer: (spread: string): string =>
      pick(spread, SPREAD_MODES, "none", SPREAD_LETTERS),

    fromViewer: (viewerSpread: any): string => {
      if (typeof viewerSpread === "number") {
        return SPREAD_MODES[viewerSpread] || "none";
      }
      return typeof viewerSpread === "string" ? viewerSpread : "none";
    },
  };

  static transformPageMode = {
    toViewer: (pageMode: string): string => pick(pageMode, PAGE_MODES, "none"),

    fromViewer: (viewerPageMode: any): string =>
      typeof viewerPageMode === "string" ? viewerPageMode : "none",
  };
}
