'use client';

import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();

  return (
    <main className="flex flex-col min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5" style={{ borderBottom: '1px solid var(--border)' }}>
        <span className="font-bold text-lg tracking-tight" style={{ color: 'var(--text)' }}>Down.</span>
        <button
          onClick={() => router.push('/create')}
          className="px-5 py-2 rounded-full text-sm font-medium transition-all hover:opacity-80 cursor-pointer"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}
        >
          發起一個約
        </button>
      </nav>

      {/* Hero */}
      <div className="flex flex-col items-center justify-center flex-1 px-4 py-24 text-center animate-slide-up">
        <div className="inline-flex items-center gap-2 mb-10 px-4 py-2 rounded-full text-sm font-medium"
          style={{ background: 'var(--accent)', color: 'var(--text)' }}>
          AI 幫你喬，不用來回傳訊息
        </div>

        <h1 className="font-bold leading-none mb-6"
          style={{ fontSize: 'clamp(3rem, 10vw, 7rem)', color: 'var(--text)', letterSpacing: '-0.03em' }}>
          Are you<br />Down?
        </h1>

        <p className="text-lg mb-12 max-w-md" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
          截個圖、說幾句話，Down 幫你和朋友找出每個人都有空的時間。
        </p>

        <button
          onClick={() => router.push('/create')}
          className="px-10 py-4 rounded-full text-base font-semibold transition-all hover:opacity-90 active:scale-95 cursor-pointer"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}
        >
          開始喬時間 →
        </button>
      </div>

      {/* Features */}
      <div className="px-4 pb-24 max-w-3xl mx-auto w-full">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { tag: '01', title: '截圖上傳', desc: '上傳課表或行事曆截圖，AI 自動辨識忙碌時間，不用手動標記' },
            { tag: '02', title: '說人話', desc: '「週二早上有事，其他都可以」就這樣，AI 聽得懂' },
            { tag: '03', title: 'AI 彙整', desc: '所有人填完後，直接告訴你前三個最好的時段' },
          ].map((f) => (
            <div key={f.tag} className="p-6 rounded-2xl" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div className="text-xs font-medium mb-4" style={{ color: 'var(--text-muted)' }}>{f.tag}</div>
              <div className="font-semibold mb-2" style={{ color: 'var(--text)' }}>{f.title}</div>
              <div className="text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <footer className="text-center pb-8 text-xs" style={{ color: 'var(--text-muted)' }}>
        Down — Because scheduling shouldn&apos;t be a full-time job.
      </footer>
    </main>
  );
}
