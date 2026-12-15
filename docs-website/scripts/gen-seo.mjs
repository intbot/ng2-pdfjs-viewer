// Generated before every build/start (see package.json):
//   static/llms-full.txt        every docs page as one plain-text file, for AI crawlers and agents
//   src/generated/faq.json      schema.org FAQPage built from docs/faq.md (rendered by FaqJsonLd)
// Both are derived from the Markdown, so they can't drift from the docs.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://angularpdf.com';
const FIRST = ['intro', 'angular-pdf-viewer', 'getting-started', 'installation', 'guides', 'features', 'examples', 'api', 'migration', 'faq', 'by-the-numbers'];
const SKIP = new Set(['changelog']); // release history lives in CHANGELOG.md

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : /\.mdx?$/.test(f) ? [join(dir, f)] : []));
const ids = walk(join(root, 'docs')).map((f) => relative(join(root, 'docs'), f).replace(/\\/g, '/').replace(/\.mdx?$/, ''));
const rank = (id) => { const i = FIRST.indexOf(id.split('/')[0]); return i < 0 ? FIRST.length : i; };
ids.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

const plain = (md) => md
  .replace(/^---\n[\s\S]*?\n---\n/, '')              // front matter
  .replace(/^import .*$/gm, '')                       // MDX imports
  .replace(/<Downloads\s*\/>/g, '9M+')                // live counter component
  .replace(/^<\/?[A-Z][^>]*>\s*$/gm, '')              // other MDX components on their own line
  .replace(/\n{3,}/g, '\n\n').trim();

const read = (id) => readFileSync(join(root, 'docs', `${id}.md`), 'utf8').replace(/\r\n/g, '\n');
const pages = ids.filter((id) => !SKIP.has(id)).map((id) => `Source: ${SITE}/docs/${id}\n\n${plain(read(id))}`);
writeFileSync(join(root, 'static', 'llms-full.txt'),
  `# ng2-pdfjs-viewer: full documentation\n\nEvery page of ${SITE}/docs as plain text. The short index is ${SITE}/llms.txt.\n\n` +
  pages.join('\n\n---\n\n') + '\n');

// FAQPage: each "### question" in faq.md with its prose answer (code blocks dropped, links flattened).
const slug = (q) => q.toLowerCase().replace(/[`'"]/g, '').replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');
const text = (md) => md
  .replace(/```[\s\S]*?```/g, ' ')
  .replace(/\*\*References\*\*:.*$/gm, '')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/[*_`#>]/g, '')
  .replace(/^-{3,}$/gm, '')
  .replace(/\s+/g, ' ').trim();
const faq = plain(read('faq')).split(/^### /m).slice(1)
  .map((block) => { const [q, ...rest] = block.split('\n'); return { q: q.trim(), a: text(rest.join('\n').split(/^## /m)[0]) }; })
  .filter(({ q, a }) => q.endsWith('?') && a.length > 40)
  .map(({ q, a }) => ({
    '@type': 'Question',
    name: q.replace(/`/g, ''),
    acceptedAnswer: { '@type': 'Answer', text: `${a.length > 700 ? a.slice(0, 700).replace(/\s\S*$/, '') + '…' : a} Full answer with code: ${SITE}/docs/faq#${slug(q)}` },
  }));
mkdirSync(join(root, 'src', 'generated'), { recursive: true });
writeFileSync(join(root, 'src', 'generated', 'faq.json'), JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq }, null, 1) + '\n');
console.log(`gen-seo: llms-full.txt (${pages.length} pages), faq.json (${faq.length} questions)`);
