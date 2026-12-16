import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

/**
 * Creating a sidebar enables you to:
 - create an ordered group of docs
 - render a sidebar for each doc of that group
 - provide next/previous navigation

 The sidebars can be generated from the filesystem, or explicitly defined here.

 Create as many sidebars as you want.
 */
const sidebars: SidebarsConfig = {
  tutorialSidebar: [
    'intro',
    'angular-pdf-viewer',
    'getting-started',
    'installation',
    {
      type: 'category',
      label: 'Guides',
      items: [
        'guides/choosing-an-angular-pdf-viewer',
        'guides/display-pdf-in-angular',
        'guides/angular-22-standalone-signals',
        'guides/multiple-viewers',
        'guides/annotations-in-angular',
        'guides/large-pdf-files',
        'guides/pdfjs-in-angular',
        'guides/server-side-rendering',
        'guides/troubleshooting',
      ],
    },
    {
      type: 'category',
      label: 'Features',
      items: [
        'features/overview',
        'features/loading-documents',
        'features/annotation-editing',
        'features/forms',
        'features/search',
        'features/page-organization',
        'features/ai-assistant',
        'features/read-aloud',
        'features/custom-ui',
        'features/signals',
        'features/content-protection',
        'features/accessibility',
        'features/theming',
        'features/security',
        'features/iframe-security',
        'features/external-window',
      ],
    },
    {
      type: 'category',
      label: 'Examples',
      items: [
        'examples/basic-usage',
      ],
    },
    {
      type: 'category',
      label: 'Migration Guide',
      items: [
        'migration/overview',
        'migration/from-ng2-pdf-viewer',
        'migration/from-ngx-extended-pdf-viewer',
        'migration/from-forks',
      ],
    },
    {
      type: 'category',
      label: 'API Reference',
      items: [
        'api/component-inputs',
        'api/component-outputs',
        'api/component-methods',
      ],
    },
    'by-the-numbers',
    'changelog',
    'faq',
  ],
};

export default sidebars;
