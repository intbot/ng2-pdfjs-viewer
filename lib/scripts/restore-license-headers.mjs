// Bundling and minifying drop Mozilla's header from some of the shipped PDF.js files: the
// Apache-2.0 notice (@licstart ... @licend) and the "pdfjsVersion = x" line scanners read.
// Put the source file's leading comments back on each built file. Comments only; no code changes.
import { readFileSync, writeFileSync } from 'node:fs';

const FILES = ['build/pdf.mjs', 'build/pdf.worker.mjs', 'build/pdf.renderer.mjs', 'build/pdf.sandbox.mjs', 'web/viewer.mjs'];
const LEADING_COMMENTS = /^(?:\s*\/\*[\s\S]*?\*\/)+\s*/;

for (const file of FILES) {
  const header = readFileSync(`pdfjs/${file}`, 'utf8').match(LEADING_COMMENTS)?.[0].trim();
  if (!header?.includes('@licstart') || !header.includes('pdfjsVersion')) {
    throw new Error(`restore-license-headers: no licence and version header at the top of pdfjs/${file}`);
  }
  const out = `dist/pdfjs/${file}`;
  // A minifier may have kept the licence block; drop it so the header is not doubled
  const body = readFileSync(out, 'utf8').replace(/^\s*\/\*\*?\s*\n?\s*\*?\s*@licstart[\s\S]*?\*\/\s*/, '');
  writeFileSync(out, `${header}\n${body}`);
  console.log(`dist/pdfjs/${file}: licence and version header restored`);
}
