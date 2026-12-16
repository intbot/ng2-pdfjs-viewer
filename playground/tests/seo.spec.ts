import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { pageMeta } from "../src/app/app.component";
import { FEATURES } from "../src/app/core/feature-registry";

describe("demo SEO", () => {
  it("sitemap.xml lists exactly the feature routes", () => {
    const xml = readFileSync("src/sitemap.xml", "utf8") // vitest runs from playground/;
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
    expect(locs).toEqual(FEATURES.map((f) => `https://demo.angularpdf.com/${f.route}`).sort());
  });

  it("llms.txt links every feature page", () => {
    const text = readFileSync("src/llms.txt", "utf8"); // vitest runs from playground/
    for (const f of FEATURES) {
      expect(text, f.route).toContain(`(https://demo.angularpdf.com/${f.route})`);
    }
  });

  it("gives every page its own canonical URL", () => {
    expect(pageMeta("/theming").canonical).toBe("https://demo.angularpdf.com/theming");
    expect(pageMeta("/theming?x=1#top").canonical).toBe("https://demo.angularpdf.com/theming");
    expect(pageMeta("/").canonical).toBe("https://demo.angularpdf.com/");
    expect(pageMeta("/no-such-page").canonical).toBe("https://demo.angularpdf.com/");
    expect(pageMeta("/theming").description).toContain("Recolor the viewer");
    expect(pageMeta("/").description).toBe("");
  });
});
