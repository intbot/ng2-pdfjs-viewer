import { describe, it, expect } from "vitest";
import { PropertyTransformers } from "../src/utils/PropertyTransformers";

describe("PropertyTransformers", () => {
  describe("transformZoom", () => {
    it("normalizes named zooms to lowercase", () => {
      expect(PropertyTransformers.transformZoom.toViewer("Page-Width")).toBe(
        "page-width"
      );
      expect(PropertyTransformers.transformZoom.toViewer("AUTO")).toBe("auto");
    });

    it("passes numeric strings through unchanged", () => {
      expect(PropertyTransformers.transformZoom.toViewer("1.25")).toBe("1.25");
    });

    it("falls back to auto for empty values", () => {
      expect(PropertyTransformers.transformZoom.toViewer("")).toBe("auto");
    });

    it("reads a bare number above PDF.js's maximum scale (25) as a percentage", () => {
      const toViewer = PropertyTransformers.transformZoom.toViewer;
      expect(toViewer("150")).toBe("1.5");
      expect(toViewer("100")).toBe("1");
      expect(toViewer("75")).toBe("0.75");
      expect(toViewer("26")).toBe("0.26");
      expect(toViewer(" 200 ")).toBe("2");
      expect(toViewer("33.3")).toBe("0.333"); // no floating-point tail
      expect(toViewer("110")).toBe("1.1");
    });

    it("keeps numbers up to the maximum as scale factors", () => {
      const toViewer = PropertyTransformers.transformZoom.toViewer;
      for (const scale of ["0.5", "1", "1.5", "2", "10", "11", "25", "25.0"]) {
        expect(toViewer(scale)).toBe(scale);
      }
    });

    it("leaves percent strings and anything unrecognized untouched", () => {
      const toViewer = PropertyTransformers.transformZoom.toViewer;
      for (const value of ["150%", "50 %", "bogus", "-150", "1e3", "150px"]) {
        expect(toViewer(value)).toBe(value);
      }
    });

    it("takes a number where a string is declared", () => {
      const toViewer = PropertyTransformers.transformZoom.toViewer;
      expect(toViewer(150)).toBe("1.5");
      expect(toViewer(1.5)).toBe("1.5");
      expect(toViewer(25)).toBe("25");
      expect(toViewer(0)).toBe("auto");
      expect(toViewer(undefined as any)).toBe("auto");
      expect(toViewer(null as any)).toBe("auto");
    });

    it("normalizes page-height like the other named zooms", () => {
      expect(PropertyTransformers.transformZoom.toViewer("Page-Height")).toBe(
        "page-height"
      );
    });

    it("its maximum is the bundled viewer's MAX_SCALE", async () => {
      // If a PDF.js upgrade changes the constant, MAX_SCALE_FACTOR in
      // PropertyTransformers.ts has to follow.
      const { readFileSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const viewer = readFileSync(resolve(process.cwd(), "pdfjs/web/viewer.mjs"), "utf8");
      const max = Number(/const MAX_SCALE = ([\d.]+);/.exec(viewer)?.[1]);
      const toViewer = PropertyTransformers.transformZoom.toViewer;
      expect(toViewer(String(max))).toBe(String(max));
      expect(toViewer(String(max + 1))).toBe(String((max + 1) / 100));
    });

    it("converts numeric viewer scales to strings", () => {
      expect(PropertyTransformers.transformZoom.fromViewer(1.5)).toBe("1.5");
      expect(PropertyTransformers.transformZoom.fromViewer("page-fit")).toBe(
        "page-fit"
      );
      expect(PropertyTransformers.transformZoom.fromViewer(undefined)).toBe(
        "auto"
      );
    });
  });

  describe("transformRotation", () => {
    it("normalizes rotations into 0..359", () => {
      expect(PropertyTransformers.transformRotation.toViewer(450)).toBe(90);
      expect(PropertyTransformers.transformRotation.toViewer(-90)).toBe(270);
      expect(PropertyTransformers.transformRotation.toViewer(360)).toBe(0);
    });

    it("defaults non-numeric viewer rotations to 0", () => {
      expect(PropertyTransformers.transformRotation.fromViewer("x")).toBe(0);
      expect(PropertyTransformers.transformRotation.fromViewer(180)).toBe(180);
    });
  });

  describe("mode transforms", () => {
    it("whitelists cursor values with fallback", () => {
      expect(PropertyTransformers.transformCursor.toViewer("HAND")).toBe("hand");
      expect(PropertyTransformers.transformCursor.toViewer("laser")).toBe(
        "select"
      );
    });

    it("maps numeric viewer scroll modes to names", () => {
      expect(PropertyTransformers.transformScroll.fromViewer(1)).toBe(
        "horizontal"
      );
      expect(PropertyTransformers.transformScroll.fromViewer(99)).toBe(
        "vertical"
      );
    });

    it("maps numeric viewer spread modes to names", () => {
      expect(PropertyTransformers.transformSpread.fromViewer(2)).toBe("even");
      expect(PropertyTransformers.transformSpread.toViewer("bogus")).toBe(
        "none"
      );
    });

    it("whitelists page modes", () => {
      expect(PropertyTransformers.transformPageMode.toViewer("Bookmarks")).toBe(
        "bookmarks"
      );
      expect(PropertyTransformers.transformPageMode.toViewer("wat")).toBe(
        "none"
      );
    });

    // R17: the one-letter forms of the 20.0.1 viewer's cursor=, scroll= and
    // spread= URL parameters
    it("reads the one-letter cursor forms, in either case", () => {
      const toViewer = PropertyTransformers.transformCursor.toViewer;
      expect(["H", "h", "S", "s", "Z", "z"].map(toViewer)).toEqual([
        "hand", "hand", "select", "select", "zoom", "zoom",
      ]);
      expect(toViewer(" H ")).toBe("hand");
      // full words as before, anything else falls back
      expect(["hand", "Select", "ZOOM", "X", "ha", ""].map(toViewer)).toEqual([
        "hand", "select", "zoom", "select", "select", "select",
      ]);
    });

    it("reads the one-letter scroll forms, and P for the page mode added since", () => {
      const toViewer = PropertyTransformers.transformScroll.toViewer;
      expect(["V", "v", "H", "h", "W", "w", "P", "p"].map(toViewer)).toEqual([
        "vertical", "vertical", "horizontal", "horizontal",
        "wrapped", "wrapped", "page", "page",
      ]);
      expect(["Horizontal", "wrapped", "PAGE", "X", "S"].map(toViewer)).toEqual([
        "horizontal", "wrapped", "page", "vertical", "vertical",
      ]);
    });

    it("reads the one-letter spread forms", () => {
      const toViewer = PropertyTransformers.transformSpread.toViewer;
      expect(["N", "n", "O", "o", "E", "e"].map(toViewer)).toEqual([
        "none", "none", "odd", "odd", "even", "even",
      ]);
      expect(["Odd", "EVEN", "X", "H"].map(toViewer)).toEqual([
        "odd", "even", "none", "none",
      ]);
    });

    it("a letter means its own input's mode only (H is hand, and horizontal)", () => {
      expect(PropertyTransformers.transformCursor.toViewer("H")).toBe("hand");
      expect(PropertyTransformers.transformScroll.toViewer("H")).toBe("horizontal");
      expect(PropertyTransformers.transformSpread.toViewer("H")).toBe("none");
      // names that live on Object.prototype are not letters
      expect(PropertyTransformers.transformCursor.toViewer("constructor")).toBe("select");
    });

    it("does not throw on a value that is not a string", () => {
      const anyValue = 1 as unknown as string;
      expect(PropertyTransformers.transformCursor.toViewer(anyValue)).toBe("select");
      expect(PropertyTransformers.transformScroll.toViewer(null as unknown as string)).toBe("vertical");
      expect(PropertyTransformers.transformSpread.toViewer(undefined as unknown as string)).toBe("none");
    });
  });
});
