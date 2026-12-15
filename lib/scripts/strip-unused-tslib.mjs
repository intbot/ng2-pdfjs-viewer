// ng-packagr adds `tslib` to every library's `dependencies` (the Angular Package Format asks for
// it in case the compiled output uses its helpers). Our FESM2022 output imports nothing from it,
// so drop it from the published manifest. If an import ever appears, fail the build instead of
// shipping a package that needs a dependency it doesn't declare.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const users = readdirSync(new URL('fesm2022/', dist))
  .filter((f) => f.endsWith('.mjs'))
  .filter((f) => /from\s*['"]tslib['"]|require\(['"]tslib['"]\)/.test(readFileSync(new URL(`fesm2022/${f}`, dist), 'utf8')));
if (users.length) {
  console.error(`tslib is imported by ${users.join(', ')}: keep it in dependencies and remove this step.`);
  process.exit(1);
}
const file = new URL('package.json', dist);
const pkg = JSON.parse(readFileSync(file, 'utf8'));
delete pkg.dependencies?.tslib;
if (pkg.dependencies && !Object.keys(pkg.dependencies).length) delete pkg.dependencies;
writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
console.log('dist/package.json: no tslib import in the bundles, dependency removed');
