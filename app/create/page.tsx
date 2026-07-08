'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CreatePage() {
  const router = useRouter();

  function getDefaultDates() {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() + 1);
    const to = new Date(today);
    to.setDate(today.getDate() + 7);
    // Local date parts, not toISOString() (UTC) — avoids off-by-one on UTC+ timezones
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from: fmt(from), to: fmt(to) };
  }

  const defaults = getDefaultDates();
  const [form, setForm] = useState({
    title: '',
    description: '',
    date_from: defaults.from,
    date_to: defaults.to,
    duration_hours: 2,
    created_by: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.created_by) {
      setError('請填寫活動名稱和你的名字');
      return;
    }
    if (form.date_from > form.date_to) {
      setError('結束日期不能早於開始日期');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/session/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(`/join/${data.id}?pid=${data.participant_id}&creator=1`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: 'var(--bg)' }}>
      <div className="w-full max-w-lg animate-slide-up">
        <button
          onClick={() => router.push('/')}
          className="mb-8 text-sm flex items-center gap-2 transition-opacity hover:opacity-70"
          style={{ color: 'var(--text-muted)' }}
        >
          ← 回首頁
        </button>

        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text)' }}>
          發起一個約 🗓️
        </h1>
        <p className="mb-8 text-sm" style={{ color: 'var(--text-muted)' }}>
          填完之後你會拿到一個連結，分享給想約的朋友
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Field label="你的名字" required>
            <input
              type="text"
              placeholder="Morris"
              value={form.created_by}
              onChange={(e) => setForm({ ...form, created_by: e.target.value })}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label="活動名稱" required>
            <input
              type="text"
              placeholder="週末吃飯、打球、讀書..."
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label="說明（可選）">
            <textarea
              placeholder="要去哪裡、幾個人、有什麼需要說的..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label="調查日期範圍" required>
            <div className="flex gap-3 items-center">
              <input
                type="date"
                value={form.date_from}
                onChange={(e) => setForm({ ...form, date_from: e.target.value })}
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', colorScheme: 'light' }}
              />
              <span className="text-sm" style={{ color: 'var(--text-muted)' }}>到</span>
              <input
                type="date"
                value={form.date_to}
                onChange={(e) => setForm({ ...form, date_to: e.target.value })}
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', colorScheme: 'light' }}
              />
            </div>
          </Field>

          <Field label="活動估計時長">
            <div className="flex gap-2 flex-wrap">
              {[1, 1.5, 2, 3, 4, 5, 6].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setForm({ ...form, duration_hours: h })}
                  className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
                  style={{
                    background: form.duration_hours === h ? 'var(--accent)' : 'var(--surface)',
                    border: `1px solid ${form.duration_hours === h ? 'var(--text)' : 'var(--border)'}`,
                    color: 'var(--text)',
                  }}
                >
                  {h % 1 === 0 ? `${h}小時` : `${h}小時`}
                </button>
              ))}
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              AI 會找出這個長度的連續空閒時段
            </div>
          </Field>

          {error && (
            <div className="px-4 py-3 rounded-xl text-sm" style={{ background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-border)' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-2xl font-semibold text-white transition-all hover:scale-105 disabled:opacity-50 disabled:scale-100 cursor-pointer"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="thinking-dot">●</span>
                <span className="thinking-dot">●</span>
                <span className="thinking-dot">●</span>
              </span>
            ) : (
              '下一步：填我的時間 →'
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
        {label} {required && <span style={{ color: 'var(--accent)' }}>*</span>}
      </label>
      {children}
    </div>
  );
}
