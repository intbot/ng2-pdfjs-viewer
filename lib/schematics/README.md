# Schematics: `ng add ng2-pdfjs-viewer`

`ng add ng2-pdfjs-viewer` installs the package (the CLI does that part) and then runs
`ng-add/index.cjs`, which adds the PDF.js assets entry to the app's `angular.json` and prints
the import step.

The schematic is plain CommonJS with no imports, so it needs no build step and no
`@angular-devkit` dependencies. The file is `.cjs` because the published package is
`"type": "module"` (npm leaves a nested `package.json` out of the tarball, so that route
doesn't work). `ng-package.json` copies the folder into `dist/`,
and `"schematics"` in `lib/package.json` points the CLI at `collection.json`.

Tests: `tests/ng-add-schematic.spec.ts`. To try it against a real app, pack the build
(`npm run package`), install the tarball in a scratch Angular app and run
`ng generate ng2-pdfjs-viewer:ng-add`.
