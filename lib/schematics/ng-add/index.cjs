// `ng add ng2-pdfjs-viewer`: adds the PDF.js assets entry to angular.json.
//
// Plain CommonJS with no imports. A schematic rule is just (tree, context) => tree, so the
// package needs no @angular-devkit dependencies to ship one. The CLI has already installed
// the package and saved it to package.json by the time this runs.
'use strict';

const ASSET = { glob: '**/*', input: 'node_modules/ng2-pdfjs-viewer/pdfjs', output: '/assets/pdfjs' };

const MANUAL =
  'Add this to the "assets" array of your build target in angular.json:\n\n' +
  '  ' + JSON.stringify(ASSET) + '\n';

const NEXT =
  'Next: import PdfJsViewerModule from "ng2-pdfjs-viewer" in your module (or in a standalone\n' +
  'component\'s imports) and add <ng2-pdfjs-viewer pdfSrc="..."></ng2-pdfjs-viewer> to a template.\n' +
  'Docs: https://angularpdf.com/docs/getting-started';

function ngAdd(options) {
  return (tree, context) => {
    const log = context.logger;
    const manual = (why) => log.warn('ng2-pdfjs-viewer: ' + why + ' ' + MANUAL + '\n' + NEXT);

    if (!tree.exists('angular.json')) return manual('no angular.json found here.'), tree;

    let workspace;
    try {
      // ponytail: plain JSON.parse; an angular.json with comments falls back to the manual step.
      workspace = JSON.parse(tree.read('angular.json').toString('utf-8'));
    } catch {
      return manual('could not parse angular.json.'), tree;
    }

    const projects = workspace.projects || {};
    const name =
      (options && options.project) ||
      workspace.defaultProject ||
      Object.keys(projects).find((n) => (projects[n].projectType || 'application') === 'application');
    const project = projects[name];
    const targets = project && (project.architect || project.targets);
    const build = targets && targets.build;
    if (!build) return manual('no build target found for project "' + name + '".'), tree;

    build.options = build.options || {};
    const assets = (build.options.assets = build.options.assets || []);
    if (assets.some((a) => a && typeof a === 'object' && a.input === ASSET.input)) {
      log.info('ng2-pdfjs-viewer: the PDF.js assets entry is already in angular.json (project "' + name + '").');
    } else {
      assets.push(ASSET);
      tree.overwrite('angular.json', JSON.stringify(workspace, null, 2) + '\n');
      log.info('ng2-pdfjs-viewer: added the PDF.js assets entry to angular.json (project "' + name + '").');
    }
    log.info(NEXT);
    return tree;
  };
}

exports.ngAdd = ngAdd;
