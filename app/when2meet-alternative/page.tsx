import type { Metadata } from 'next';
import Link from 'next/link';

// SEO landing page targeting "when2meet alternative" — the winnable keyword.
// Server component, statically rendered, English-first (that's who searches this term).

export const metadata: Metadata = {
  title: 'The AI-Powered When2Meet Alternative',
  description:
    'Down is a free when2meet alternative that lets everyone share availability their own way: upload a calendar screenshot, type it in plain words, or tap the classic grid. AI merges it all and suggests the best times.',
  alternates: { canonical: '/when2meet-alternative' },
  openGraph: {
    title: 'Down — The AI-Powered When2Meet Alternative',
    description:
      'Screenshot your calendar, say when you are free, or tap the grid. Down finds a time that works for everyone.',
    type: 'website',
    url: '/when2meet-alternative',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'Down',
      applicationCategory: 'SchedulingApplication',
      operatingSystem: 'Web',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description:
        'AI-powered group scheduling: share availability via calendar screenshot, natural language, or a classic availability grid.',
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Is Down a free alternative to When2Meet?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Down is free, requires no sign-up to respond, and works in any browser — just like When2Meet, but with AI on top.',
          },
        },
        {
          '@type': 'Question',
          name: 'How is Down different from When2Meet?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'When2Meet only offers a click-and-drag grid. Down adds two faster ways to share availability: upload a screenshot of your calendar and AI reads it, or just type "busy Tuesday morning, free after 2pm". When everyone has responded, AI suggests the top three times instead of making you eyeball a heatmap.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do my friends need an account to respond?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Share one link; anyone can respond with a name, no account or app install needed.',
          },
        },
      ],
    },
  ],
};

const comparison: Array<[string, string, string]> = [
  ['Classic availability grid', '✓', '✓'],
  ['Read availability from a calendar screenshot', '✓ AI-powered', '—'],
  ['Type availability in plain words', '✓ AI-powered', '—'],
  ['Suggests the best times automatically', '✓ Top 3 picks', '— (read the heatmap yourself)'],
  ['No sign-up to respond', '✓', '✓'],
  ['Free', '✓', '✓'],
  ['Works on mobile', '✓', 'Painful'],
];

export default function When2MeetAlternative() {
  return (
    <main className="flex flex-col min-h-screen" style={{ background: 'var(--bg)' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="flex items-center px-8 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <Link href="/" className="font-bold text-lg tracking-tight" style={{ color: 'var(--text)' }}>
          Down.
        </Link>
      </nav>

      <article className="px-4 py-16 max-w-3xl mx-auto w-full">
        {/* Hero */}
        <header className="text-center mb-16">
          <h1
            className="font-bold leading-tight mb-6"
            style={{ fontSize: 'clamp(2rem, 6vw, 3.5rem)', color: 'var(--text)', letterSpacing: '-0.02em' }}
          >
            The When2Meet alternative
            <br />
            that reads your calendar for you
          </h1>
          <p className="text-lg max-w-xl mx-auto mb-10" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
            When2Meet made group scheduling free and simple — but everyone still has to
            translate their calendar into a grid by hand. Down keeps the grid and adds AI:
            screenshot your calendar or just say when you&apos;re free.
          </p>
          <Link
            href="/create"
            className="inline-block px-10 py-4 rounded-full text-base font-semibold transition-all hover:opacity-90"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            Find a Time — Free →
          </Link>
        </header>

        {/* Comparison table */}
        <section className="mb-16">
          <h2 className="font-bold text-2xl mb-6 text-center" style={{ color: 'var(--text)' }}>
            Down vs When2Meet
          </h2>
          <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
            <table className="w-full text-sm" style={{ color: 'var(--text)' }}>
              <thead>
                <tr style={{ background: 'var(--surface)' }}>
                  <th className="text-left p-4 font-semibold"> </th>
                  <th className="text-left p-4 font-semibold">Down</th>
                  <th className="text-left p-4 font-semibold">When2Meet</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map(([feature, down, w2m]) => (
                  <tr key={feature} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className="p-4" style={{ color: 'var(--text-muted)' }}>{feature}</td>
                    <td className="p-4 font-medium">{down}</td>
                    <td className="p-4" style={{ color: 'var(--text-muted)' }}>{w2m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* How it works */}
        <section className="mb-16">
          <h2 className="font-bold text-2xl mb-6 text-center" style={{ color: 'var(--text)' }}>
            Three ways to share availability
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              ['📸', 'Screenshot', 'Upload your calendar or class schedule. AI reads the busy blocks.'],
              ['💬', 'Just say it', '“Busy Tuesday morning, free after 2.” That’s a valid answer here.'],
              ['📅', 'Pick slots', 'The classic When2Meet-style grid, for those who like it.'],
            ].map(([icon, title, desc]) => (
              <div
                key={title}
                className="p-6 rounded-2xl text-center"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <div className="text-3xl mb-3">{icon}</div>
                <div className="font-semibold mb-2" style={{ color: 'var(--text)' }}>{title}</div>
                <div className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ (mirrors the JSON-LD) */}
        <section className="mb-16">
          <h2 className="font-bold text-2xl mb-6 text-center" style={{ color: 'var(--text)' }}>
            FAQ
          </h2>
          <div className="space-y-6">
            {[
              [
                'Is Down free like When2Meet?',
                'Yes — free, no sign-up needed to respond, works in any browser.',
              ],
              [
                'What happens after everyone responds?',
                'Instead of squinting at a heatmap, AI merges everyone’s availability and suggests the top three times for the group.',
              ],
              [
                'Does it work in Chinese?',
                'Yes — Down is fully bilingual (English / 繁體中文), including natural-language availability like 「週二早上有事，其他都可以」.',
              ],
            ].map(([q, a]) => (
              <div key={q}>
                <h3 className="font-semibold mb-1" style={{ color: 'var(--text)' }}>{q}</h3>
                <p className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{a}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="text-center pb-8">
          <Link
            href="/create"
            className="inline-block px-10 py-4 rounded-full text-base font-semibold transition-all hover:opacity-90"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            Try Down free →
          </Link>
        </div>
      </article>

      <footer className="text-center pb-8 text-xs" style={{ color: 'var(--text-muted)' }}>
        Down.
      </footer>
    </main>
  );
}
