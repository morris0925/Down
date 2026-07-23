'use client';

import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';

export default function Home() {
  const router = useRouter();
  const { t } = useI18n();

  const inputMethods = [
    { icon: '📸', title: t('home.f1.title'), desc: t('home.f1.desc') },
    { icon: '💬', title: t('home.f2.title'), desc: t('home.f2.desc') },
    { icon: '📅', title: t('home.f3.title'), desc: t('home.f3.desc') },
  ];

  return (
    <main className="flex flex-col min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Nav */}
      <nav className="flex items-center px-8 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <span className="font-bold text-lg tracking-tight" style={{ color: 'var(--text)' }}>Down.</span>
      </nav>

      {/* Hero: fill the first viewport so the next section doesn't peek at the fold */}
      <div
        className="flex flex-col items-center justify-center flex-1 px-4 py-24 text-center animate-slide-up"
        style={{ minHeight: 'calc(100svh - 73px)' }}
      >
        <div className="inline-flex items-center gap-2 mb-10 px-4 py-2 rounded-full text-sm font-medium"
          style={{ background: 'var(--accent)', color: 'var(--text)' }}>
          {t('home.badge')}
        </div>

        <h1 className="font-bold leading-none mb-6"
          style={{ fontSize: 'clamp(3rem, 10vw, 7rem)', color: 'var(--text)', letterSpacing: '-0.03em' }}>
          Are you<br />Down?
        </h1>

        <p className="text-lg mb-12 max-w-md" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
          {t('home.sub1')}<br />{t('home.sub2')}
        </p>

        <button
          onClick={() => router.push('/create')}
          className="px-10 py-4 rounded-full text-base font-semibold transition-all hover:opacity-90 active:scale-95 cursor-pointer"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}
        >
          {t('home.cta')}
        </button>
      </div>

      {/* How it works: 3 input methods → AI synthesis */}
      <div className="px-4 pt-8 pb-24 max-w-3xl mx-auto w-full">
        <div className="text-center text-sm font-medium mb-6" style={{ color: 'var(--text-muted)' }}>
          {t('home.how.input')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {inputMethods.map((f) => (
            <div key={f.title} className="p-6 rounded-2xl text-center" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div className="text-3xl mb-3">{f.icon}</div>
              <div className="font-semibold mb-2" style={{ color: 'var(--text)' }}>{f.title}</div>
              <div className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>

        {/* Flow arrow */}
        <div className="flex justify-center py-4">
          <span className="text-2xl" style={{ color: 'var(--text-muted)' }}>↓</span>
        </div>

        {/* AI synthesis step */}
        <div
          className="p-6 rounded-2xl text-center"
          style={{ background: 'rgba(242,254,116,0.2)', border: '1px solid rgba(242,254,116,0.7)' }}
        >
          <div className="text-3xl mb-3">✨</div>
          <div className="font-semibold mb-2" style={{ color: 'var(--text)' }}>{t('home.f4.title')}</div>
          <div className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{t('home.f4.desc')}</div>
        </div>
      </div>

      <footer className="text-center pb-8 text-xs" style={{ color: 'var(--text-muted)' }}>
        Down. · <a href="/when2meet-alternative" className="underline hover:opacity-80">When2Meet alternative</a>
      </footer>
    </main>
  );
}
