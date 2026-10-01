'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';

export default function CreatePage() {
  const router = useRouter();
  const { t } = useI18n();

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
      setError(t('create.err.required'));
      return;
    }
    if (form.date_from > form.date_to) {
      setError(t('create.err.dates'));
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
      router.push(`/join/${data.id}?pt=${encodeURIComponent(data.participant_token)}&ot=${encodeURIComponent(data.owner_token)}&creator=1`);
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
          {t('create.back')}
        </button>

        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text)' }}>
          {t('create.title')}
        </h1>
        <p className="mb-8 text-sm" style={{ color: 'var(--text-muted)' }}>
          {t('create.sub')}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Field label={t('create.name')} required>
            <input
              type="text"
              placeholder="Morris"
              value={form.created_by}
              onChange={(e) => setForm({ ...form, created_by: e.target.value })}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label={t('create.eventTitle')} required>
            <input
              type="text"
              placeholder={t('create.eventTitle.ph')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label={t('create.desc')}>
            <textarea
              placeholder={t('create.desc.ph')}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
          </Field>

          <Field label={t('create.dates')} required>
            <div className="flex gap-3 items-center">
              <input
                type="date"
                value={form.date_from}
                onChange={(e) => setForm({ ...form, date_from: e.target.value })}
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', colorScheme: 'light' }}
              />
              <span className="text-sm" style={{ color: 'var(--text-muted)' }}>{t('create.to')}</span>
              <input
                type="date"
                value={form.date_to}
                onChange={(e) => setForm({ ...form, date_to: e.target.value })}
                className="flex-1 px-4 py-3 rounded-xl text-sm outline-none"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', colorScheme: 'light' }}
              />
            </div>
          </Field>

          <Field label={t('create.duration')}>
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
                  {`${h}${t('create.hours')}`}
                </button>
              ))}
            </div>
            <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              {t('create.durationHint')}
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
              t('create.submit')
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
