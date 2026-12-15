import { Routes } from '@angular/router';
import { FEATURES } from './core/feature-registry';
import { PlaygroundShellComponent } from './shell/playground-shell.component';

export const routes: Routes = [
  {
    path: '',
    component: PlaygroundShellComponent,
    children: [
      ...FEATURES.map((f) => ({
        path: f.route,
        loadComponent: f.load,
        // the overview keeps index.html's title
        ...(f.route ? { title: `${f.title} · Angular PDF viewer demo · ng2-pdfjs-viewer` } : {}),
      })),
      { path: '**', redirectTo: '' },
    ],
  },
];
