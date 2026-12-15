import Head from '@docusaurus/Head';
import faq from '@site/src/generated/faq.json';

// schema.org FAQPage for the FAQ doc. The data is generated from docs/faq.md by scripts/gen-seo.mjs.
export default function FaqJsonLd(): JSX.Element {
  return (
    <Head>
      <script type="application/ld+json">{JSON.stringify(faq).replace(/</g, '\\u003c')}</script>
    </Head>
  );
}
