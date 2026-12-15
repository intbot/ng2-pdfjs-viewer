import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";

// The schematic is plain CommonJS (it ships as-is), so load it the way the CLI does.
const { ngAdd } = createRequire(import.meta.url)("../schematics/ng-add/index.cjs");

function run(angularJson: string | null, options: any = {}) {
  const files = new Map<string, string>();
  if (angularJson !== null) files.set("angular.json", angularJson);
  const tree = {
    exists: (p: string) => files.has(p),
    read: (p: string) => Buffer.from(files.get(p)!),
    overwrite: (p: string, c: string) => void files.set(p, c),
  };
  const logger = { info: vi.fn(), warn: vi.fn() };
  ngAdd(options)(tree, { logger });
  let assets: unknown;
  try {
    assets = JSON.parse(files.get("angular.json") ?? "{}").projects?.app?.architect?.build?.options?.assets;
  } catch {
    // the unparseable case: the schematic must leave the file alone
  }
  return { logger, assets };
}

const workspace = (assets?: unknown[]) =>
  JSON.stringify({ projects: { app: { projectType: "application", architect: { build: { options: assets ? { assets } : {} } } } } });
const ENTRY = { glob: "**/*", input: "node_modules/ng2-pdfjs-viewer/pdfjs", output: "/assets/pdfjs" };

describe("ng add schematic", () => {
  it("adds the PDF.js assets entry and keeps existing assets", () => {
    expect(run(workspace(["src/favicon.ico"])).assets).toEqual(["src/favicon.ico", ENTRY]);
    expect(run(workspace()).assets).toEqual([ENTRY]);
  });

  it("does not add the entry twice", () => {
    const { assets, logger } = run(workspace([ENTRY]));
    expect(assets).toEqual([ENTRY]);
    expect(logger.info.mock.calls[0][0]).toContain("already");
  });

  it("prints the manual step when angular.json is missing, unparseable or has no build target", () => {
    for (const json of [null, "{ // comment\n}", JSON.stringify({ projects: { app: {} } })]) {
      const { logger } = run(json);
      expect(logger.warn).toHaveBeenCalledTimes(1);
      expect(logger.warn.mock.calls[0][0]).toContain("node_modules/ng2-pdfjs-viewer/pdfjs");
    }
  });
});
