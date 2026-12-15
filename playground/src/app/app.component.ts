import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { FEATURES } from './core/feature-registry';

const ORIGIN = 'https://demo.angularpdf.com';

/** Canonical URL and description for a router URL. Exported for the unit test. */
export function pageMeta(url: string): { canonical: string; description: string } {
  const route = url.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
  const feature = FEATURES.find((f) => f.route === route);
  return {
    // unknown routes redirect to the overview, so they canonicalise there too
    canonical: `${ORIGIN}/${feature ? feature.route : ''}`,
    description: feature?.route
      ? `${feature.description} Live Angular PDF viewer demo for ng2-pdfjs-viewer.`
      : '',
  };
}

@Component({
  selector: 'pg-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  constructor() {
    const doc = inject(DOCUMENT);
    const meta = inject(Meta);
    const homeDescription = meta.getTag('name="description"')?.content ?? '';
    const link = doc.head.appendChild(doc.createElement('link'));
    link.rel = 'canonical';
    let first = true;

    inject(Router)
      .events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        const { canonical, description } = pageMeta(e.urlAfterRedirects);
        link.href = canonical;
        meta.updateTag({ property: 'og:url', content: canonical });
        meta.updateTag({ name: 'description', content: description || homeDescription });
        // gtag('config') already counted the first page; the timeout lets the router set the title.
        if (!first) {
          setTimeout(() =>
            (window as { gtag?: (...a: unknown[]) => void }).gtag?.('event', 'page_view', {
              page_location: doc.location.href,
              page_title: doc.title,
            }),
          );
        }
        first = false;
      });
  }
}
