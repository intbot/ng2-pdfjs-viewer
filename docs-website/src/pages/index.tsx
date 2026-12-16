import Link from '@docusaurus/Link';
import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import { useColorMode } from '@docusaurus/theme-common';
import HomepageFeatures from '@site/src/components/HomepageFeatures';
import Downloads from '@site/src/components/Downloads';

import styles from './home.module.css';

// schema.org description of the library for search engines and AI assistants. Facts only:
// no ratings, no version number that would go stale between releases. dateModified is the
// build date (customFields.buildDate): without it, search engines show 2018 as the page's date.
const softwareJsonLd = (buildDate: string) => JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://angularpdf.com/#software',
      name: 'ng2-pdfjs-viewer',
      description:
        'Open-source Angular PDF viewer component built on Mozilla PDF.js: viewing, annotation editing and e-signatures, form filling, search, page organization, read-aloud and a bring-your-own AI assistant. Supports Angular 16 through 22.',
      applicationCategory: 'DeveloperApplication',
      applicationSubCategory: 'Angular component library',
      operatingSystem: 'Any (runs in the browser)',
      url: 'https://angularpdf.com/',
      downloadUrl: 'https://www.npmjs.com/package/ng2-pdfjs-viewer',
      installUrl: 'https://angularpdf.com/docs/getting-started',
      softwareHelp: 'https://angularpdf.com/docs/intro',
      releaseNotes: 'https://angularpdf.com/docs/changelog',
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      datePublished: '2018-03-29',
      dateModified: buildDate,
      author: { '@type': 'Person', name: 'Aneesh Gopalakrishnan', url: 'https://github.com/codehippie1' },
      sameAs: ['https://github.com/intbot/ng2-pdfjs-viewer', 'https://www.npmjs.com/package/ng2-pdfjs-viewer'],
    },
    {
      '@type': 'SoftwareSourceCode',
      name: 'ng2-pdfjs-viewer',
      codeRepository: 'https://github.com/intbot/ng2-pdfjs-viewer',
      programmingLanguage: 'TypeScript',
      runtimePlatform: 'Angular',
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      targetProduct: { '@id': 'https://angularpdf.com/#software' },
    },
    {
      '@type': 'WebSite',
      name: 'ng2-pdfjs-viewer',
      url: 'https://angularpdf.com/',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://angularpdf.com/search?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ],
});

// The interactive playground (the Angular app). Each feature page has its own URL.
const PLAYGROUND = 'https://demo.angularpdf.com/';
const feat = (route: string) => `${PLAYGROUND}${route}`;

// Marquee adopters for the homepage "used by" strip (a subset of /showcase).
const ADOPTERS = [
  { mono: 'EP', name: 'EPFL', cc: 'ch', desc: 'Federal institute of technology', accent: '#b91c1c', url: 'https://infoscience.epfl.ch' },
  { mono: 'CN', name: 'CNIL', cc: 'fr', desc: 'Data-protection authority', accent: '#3b5bdb', url: 'https://github.com/LINCnil/pia' },
  { mono: 'AOE', name: 'Finnish Agency for Education', cc: 'fi', desc: 'National learning library', accent: '#0ea5b7', url: 'https://aoe.fi' },
  { mono: 'AU', name: 'AuScope', cc: 'au', desc: 'Geoscience infrastructure', accent: '#16a34a', url: 'https://www.auscope.org.au/avre' },
  { mono: 'MC', name: 'Spanish Ministry of Culture', cc: 'es', desc: 'Heritage digital library', accent: '#dc2626', url: 'https://travesia.mcu.es' },
  { mono: 'UV', name: 'University of Virginia', cc: 'us', desc: 'Autism research registry', accent: '#e57200', url: 'https://autismdrive.virginia.edu' },
];

function Hero() {
  const { colorMode, setColorMode } = useColorMode();
  return (
    <section className={styles.landing}>
      <div className={styles.mesh} />
      <div className={styles.inner}>
        <button
          type="button"
          className={styles.themeToggle}
          onClick={() => setColorMode(colorMode === 'dark' ? 'light' : 'dark')}
          aria-label={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} theme`}
        >
          {colorMode === 'dark' ? '☀' : '☾'}
        </button>
        <div className={styles.hero}>
          <div>
            <span className={styles.eyebrow}>
              <span className={styles.live} /> <Downloads /> downloads · since 2018 · Angular 16–22
            </span>
            <h1 className={styles.title}>
              The Angular PDF viewer you can<br />
              <em>try</em> before you npm i.
            </h1>
            <p className={styles.sub}>
              100+ inputs, 37 events, zero runtime dependencies. Flip a control, watch the real{' '}
              <code>&lt;ng2-pdfjs-viewer&gt;</code> react, and copy the exact code — or open it live in StackBlitz.
            </p>
            <div className={styles.ctaRow}>
              <Link className={styles.btnP} to={feat('navigation')}>Launch the playground →</Link>
              <Link className={styles.btnG} to="/docs/getting-started">Read the docs</Link>
              <a className={styles.btnG} href="https://github.com/intbot/ng2-pdfjs-viewer" target="_blank" rel="noopener">★ Star on GitHub</a>
            </div>
            <div className={styles.stats}>
              <div><b>100+</b><span>inputs</span></div>
              <div><b>35</b><span>events</span></div>
              <div><b>0</b><span>runtime deps</span></div>
              <div><b>v16–22</b><span>Angular</span></div>
            </div>
          </div>

          <div className={styles.stage}>
            <div className={styles.card3d}>
              <div className={styles.vt}>
                <span className={styles.tb} /><span className={styles.tb} />
                <span className={styles.chip}>3 / 14</span>
                <span className={styles.grow} />
                <span className={styles.chip}>125%</span><span className={styles.chip}>dark</span>
              </div>
              <div className={styles.vbody}>
                <div className={styles.sheet}>
                  <h4>Trace-based JIT Type Specialization</h4>
                  <div className={styles.sheetSub}>A. Gal, B. Eich, M. Shaver — PLDI '09</div>
                  <div className={`${styles.ln} ${styles.lnM}`} /><div className={styles.ln} />
                  <div className={`${styles.ln} ${styles.lnS}`} /><div className={styles.ln} />
                  <div className={`${styles.ln} ${styles.lnM}`} /><div className={styles.ln} />
                  <div className={`${styles.ln} ${styles.lnS}`} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.bentoWrap}>
          <p className={styles.sectionLabel}>Explore by feature group</p>
          <div className={styles.bento}>
            <Link className={`${styles.tile} ${styles.lg}`} to={feat('navigation')}>
              <span className={styles.ic}>⤢</span>
              <h3>Navigation &amp; View Modes</h3>
              <p>Page, zoom, cursor, scroll, spread, page mode &amp; rotation — all two-way bound, all live.</p>
            </Link>
            <Link className={`${styles.tile} ${styles.wide}`} to={feat('theming')}>
              <span className={styles.ic}>◑</span>
              <h3>Theming &amp; Appearance</h3>
              <p>Light / dark / auto, brand colors, radius, custom CSS — recolors instantly.</p>
            </Link>
            <Link className={styles.tile} to={feat('toolbar')}>
              <span className={styles.ic}>▦</span><h3>Toolbar</h3><p>Toggle every button.</p>
            </Link>
            <Link className={styles.tile} to={feat('sources')}>
              <span className={styles.ic}>⛁</span><h3>PDF Sources</h3><p>URL · Blob · bytes · upload.</p>
            </Link>
            <Link className={styles.tile} to={feat('events')}>
              <span className={styles.ic}>⚡</span><h3>Events</h3><p>Live feed of all 19.</p>
            </Link>
            <Link className={`${styles.tile} ${styles.wide}`} to={feat('errors')}>
              <span className={styles.ic}>⚙</span>
              <h3>Auto Actions, Loading &amp; Errors</h3>
              <p>Auto-print/download, custom spinners, error templates &amp; URL validation.</p>
            </Link>
            <Link className={styles.tile} to={feat('localization')}>
              <span className={styles.ic}>⌘</span><h3>Localization</h3><p>Switch the locale.</p>
            </Link>
          </div>
        </div>

        <div className={styles.usedBy}>
          <p className={styles.usedByLabel}>In production on five continents</p>
          <div className={styles.usedByGrid}>
            {ADOPTERS.map((a) => (
              <a key={a.name} className={styles.usedByCard} href={a.url} target="_blank" rel="noopener noreferrer">
                <span className={styles.usedBySq} style={{ background: `linear-gradient(135deg, ${a.accent}, ${a.accent}bb)` }}>{a.mono}</span>
                <span className={styles.usedByText}>
                  <span className={styles.usedByName}>{a.name} <img className={styles.usedByFlag} src={`https://flagcdn.com/20x15/${a.cc}.png`} width={18} height={14} alt="" loading="lazy" /></span>
                  <span className={styles.usedByDesc}>{a.desc}</span>
                </span>
              </a>
            ))}
          </div>
          <Link className={styles.usedByMore} to="/showcase">See all 18 teams using it →</Link>
        </div>
      </div>
    </section>
  );
}

export default function Home(): JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout
      title="Angular PDF Viewer for Angular 16 to 22"
      description="ng2-pdfjs-viewer is an open-source Angular PDF viewer built on Mozilla PDF.js: annotate, sign, fill forms, search and read aloud from one component. 9M+ downloads since 2018.">
      <Head>
        <script type="application/ld+json">
          {softwareJsonLd(String(siteConfig.customFields?.buildDate ?? ''))}
        </script>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Instrument+Serif:ital@1&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </Head>
      <Hero />
      <main>
        <HomepageFeatures />
      </main>
    </Layout>
  );
}
