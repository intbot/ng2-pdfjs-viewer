// Writes the package version into the two halves of the built package that compare it at run
// time: the compiled component (dist/fesm2022/ng2-pdfjs-viewer.mjs) and the integration script
// served with the PDF.js assets (dist/pdfjs/web/postmessage-wrapper.js). The script reports its
// version when the viewer becomes ready, and the component logs an error when the two differ,
// which is how an app finds out that it serves assets from another release (a stale cache, or
// a pdfjs folder copied by hand before an upgrade).
//
// Only dist is touched. The sources keep the token, which does not start with a digit, so a
// source checkout and the unit tests read as "version unknown" and never warn. Runs after
// ng-packagr and before the wrapper is minified. The build fails if either file has no token:
// shipping one side unstamped would switch the check off without anyone noticing.
import { readFileSync, writeFileSync } from 'node:fs';

const TOKEN = '__NG2_PDFJS_VIEWER_VERSION__';
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (!/^\d+\.\d+\.\d+/.test(version)) {
  console.error(`stamp-version: "${version}" in package.json is not a version`);
  process.exit(1);
}

const dist = new URL('../dist/', import.meta.url);
for (const file of ['fesm2022/ng2-pdfjs-viewer.mjs', 'pdfjs/web/postmessage-wrapper.js']) {
  const url = new URL(file, dist);
  const source = readFileSync(url, 'utf8');
  const count = source.split(TOKEN).length - 1;
  if (count === 0) {
    console.error(`stamp-version: no ${TOKEN} in dist/${file}`);
    process.exit(1);
  }
  writeFileSync(url, source.replaceAll(TOKEN, version));
  console.log(`dist/${file}: version ${version} stamped (${count})`);
}
