'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useI18n, DOW, Lang } from '@/lib/i18n';

interface TimeSlot {
  day: string;
  start: string;
  end: string;
  preference: 'available' | 'prefer_not';
}

interface ParticipantAvailability {
  name: string;
  time_slots: TimeSlot[];
  ai_summary: string;
}

interface Suggestion {
  day: string;
  start: string;
  end: string;
  score: number;
  explanation: string;
  participants_available: string[];
  participants_prefer_not: string[];
}

interface Participant {
  name: string;
  submitted_at: string | null;
}

interface SessionInfo {
  id: string;
  title: string;
  description: string;
  date_from?: string;
  date_to?: string;
  duration_hours?: number;
  target_week: string;
  created_by: string;
  status: string;
  decided_time: string | null;
}

interface ResultData {
  session: SessionInfo;
  participants: Participant[];
  suggestions: Suggestion[];
  participantAvailabilities: ParticipantAvailability[];
  summary: string;
}

// Per-person color palette: same saturation/lightness family so colors sit
// well side-by-side (avoid yellow which is our accent)
const PERSON_COLORS = [
  { solid: '#8DA2E8', light: 'rgba(141,162,232,0.30)' }, // periwinkle
  { solid: '#5FBFAE', light: 'rgba(95,191,174,0.30)' },  // teal
  { solid: '#E8A08D', light: 'rgba(232,160,141,0.30)' }, // terracotta
  { solid: '#B49BD6', light: 'rgba(180,155,214,0.30)' }, // lavender
  { solid: '#7FB88B', light: 'rgba(127,184,139,0.30)' }, // sage
  { solid: '#D69BB4', light: 'rgba(214,155,180,0.30)' }, // rose
];

const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 8–23

function formatDateRange(lang: Lang, dateFrom?: string, dateTo?: string, targetWeek?: string): string {
  if (!dateFrom || !dateTo) return targetWeek || '';
  const fmt = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return `${d.getMonth() + 1}/${d.getDate()} (${DOW[lang][d.getDay()]})`;
  };
  return `${fmt(dateFrom)} ～ ${fmt(dateTo)}`;
}

function getDates(lang: Lang, dateFrom: string, dateTo: string) {
  const dates: { key: string; label: string; sub: string }[] = [];
  const start = new Date(dateFrom + 'T00:00:00');
  const end = new Date(dateTo + 'T00:00:00');
  const cur = new Date(start);
  while (cur <= end && dates.length < 14) {
    const month = cur.getMonth() + 1;
    const day = cur.getDate();
    const dow = cur.getDay();
    dates.push({
      key: `${cur.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      label: `${month}/${day}`,
      sub: DOW[lang][dow],
    });
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function formatDay(lang: Lang, day: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const d = new Date(day + 'T00:00:00');
    return lang === 'en'
      ? `${d.getMonth() + 1}/${d.getDate()} (${DOW.en[d.getDay()]})`
      : `${d.getMonth() + 1}/${d.getDate()}（${DOW.zh[d.getDay()]}）`;
  }
  const MAP: Record<string, string> = {
    Monday: '週一', Tuesday: '週二', Wednesday: '週三',
    Thursday: '週四', Friday: '週五', Saturday: '週六', Sunday: '週日',
  };
  return lang === 'en' ? day : (MAP[day] ?? day);
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

// ─── Availability Heatmap ─────────────────────────────────────────────────────

function AvailabilityHeatmap({
  participants,
  dateFrom,
  dateTo,
}: {
  participants: ParticipantAvailability[];
  dateFrom: string;
  dateTo: string;
}) {
  const { t, lang } = useI18n();
  const dates = getDates(lang, dateFrom, dateTo);
  const colCount = dates.length;
  const minWidth = Math.max(480, 52 + colCount * 60);

  // Build lookup: key = "day|HH:00" → array of { personIdx, preference }
  const slotMap = new Map<string, { personIdx: number; preference: 'available' | 'prefer_not' }[]>();

  participants.forEach((p, personIdx) => {
    p.time_slots.forEach((slot) => {
      const hourStart = parseInt(slot.start.split(':')[0]);
      const hourEnd = parseInt(slot.end.split(':')[0]);
      for (let h = hourStart; h < hourEnd; h++) {
        const k = `${slot.day}|${String(h).padStart(2, '0')}`;
        if (!slotMap.has(k)) slotMap.set(k, []);
        slotMap.get(k)!.push({ personIdx, preference: slot.preference });
      }
    });
  });

  return (
    <div>
      {/* Legend */}
      <div className="flex flex-wrap gap-2 mb-4">
        {participants.map((p, i) => (
          <div
            key={p.name}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium"
            style={{
              background: PERSON_COLORS[i % PERSON_COLORS.length].light,
              color: PERSON_COLORS[i % PERSON_COLORS.length].solid,
              border: `1px solid ${PERSON_COLORS[i % PERSON_COLORS.length].solid}40`,
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ background: PERSON_COLORS[i % PERSON_COLORS.length].solid }}
            />
            {p.name}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="overflow-x-auto">
        <div style={{ minWidth }}>
          {/* Header */}
          <div
            className="grid"
            style={{ gridTemplateColumns: `52px repeat(${colCount}, 1fr)`, columnGap: 8, marginBottom: 4 }}
          >
            <div />
            {dates.map((d) => (
              <div key={d.key} className="text-center text-xs py-1 font-medium leading-tight" style={{ color: 'var(--text-muted)' }}>
                <div>{d.label}</div>
                <div style={{ opacity: 0.6 }}>{d.sub}</div>
              </div>
            ))}
          </div>

          {/* Rows: neutral cell background, thin per-person strips in fixed
              lanes — much calmer than solid filled blocks. */}
          {HOURS.map((hour) => (
            <div
              key={hour}
              className="grid"
              style={{ gridTemplateColumns: `52px repeat(${colCount}, 1fr)`, columnGap: 8, marginBottom: 2 }}
            >
              <div className="text-xs text-right pr-2 flex items-center justify-end" style={{ color: 'var(--text-muted)' }}>
                {String(hour).padStart(2, '0')}:00
              </div>
              {dates.map((d) => {
                const entries = slotMap.get(`${d.key}|${String(hour).padStart(2, '0')}`) ?? [];

                return (
                  <div
                    key={d.key}
                    className="h-7 rounded flex overflow-hidden"
                    style={{ background: 'var(--surface)' }}
                    title={entries.map((e) => `${participants[e.personIdx]?.name} (${e.preference === 'available' ? '可以' : '不太想'})`).join(', ')}
                  >
                    {participants.map((p, pi) => {
                      const entry = entries.find((e) => e.personIdx === pi);
                      const color = PERSON_COLORS[pi % PERSON_COLORS.length];
                      return (
                        <div key={pi} className="flex-1 h-full">
                          {entry && (
                            <div
                              style={{
                                width: '100%',
                                height: '100%',
                                // 可以 = 實心；可以但不太想 = 空心（framed）
                                background: entry.preference === 'available' ? color.solid : color.light,
                                border: entry.preference === 'available' ? 'none' : `2px solid ${color.solid}`,
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Color key */}
      <div className="mt-3 flex gap-4 items-center text-xs" style={{ color: 'var(--text-muted)' }}>
        <span className="flex items-center gap-1.5">
          <span style={{ width: 10, height: 14, borderRadius: 3, background: 'var(--text-muted)', display: 'inline-block' }} />
          {t('result.legend.solid')}
        </span>
        <span className="flex items-center gap-1.5">
          <span style={{ width: 10, height: 14, borderRadius: 3, border: '2px solid var(--text-muted)', display: 'inline-block' }} />
          {t('result.legend.hollow')}
        </span>
        <span>{t('result.legend.blank')}</span>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ResultPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, lang } = useI18n();
  const sessionId = params.id;
  const participantToken = searchParams.get('pt') || '';

  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/join/${sessionId}`);
    }
    fetchResult();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, lang]);

  async function fetchResult() {
    setLoading(true);
    try {
      const res = await fetch(`/api/session/${sessionId}/result?lang=${lang}`);
      if (!res.ok) throw new Error(t('result.queryFail'));
      setData(await res.json());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    await copyText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: 'var(--bg)' }}>
        <div className="flex gap-2">
          <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
          <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
          <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
        </div>
        <div className="text-sm" style={{ color: 'var(--text-muted)' }}>{t('result.loading')}</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="text-center">
          <div className="text-4xl mb-4">😢</div>
          <div className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>{error}</div>
          <button onClick={fetchResult} className="px-6 py-3 rounded-2xl text-white" style={{ background: 'var(--text)' }}>{t('result.retry')}</button>
        </div>
      </main>
    );
  }

  if (!data) return null;

  const { session, participants, suggestions, participantAvailabilities, summary } = data;
  const submittedCount = participants.filter((p) => p.submitted_at).length;
  const isDecided = session.status === 'decided';

  const dateLabel = formatDateRange(lang, session.date_from, session.date_to, session.target_week);

  const hasDateRange = !!(session.date_from && session.date_to);
  const filledParticipants = participantAvailabilities?.filter((p) => p.time_slots.length > 0) ?? [];

  return (
    <main className="min-h-screen px-4 py-12" style={{ background: 'var(--bg)' }}>
      <div className="max-w-2xl mx-auto animate-slide-up">

        <button onClick={() => router.push('/')} className="mb-6 text-sm flex items-center gap-2 hover:opacity-70 transition-opacity" style={{ color: 'var(--text-muted)' }}>
          {t('result.back')}
        </button>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>{session.title}</h1>
          <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {dateLabel}
            {session.duration_hours && ` · ${t('result.hours', { h: session.duration_hours })}`}
            {` · ${t('result.filled', { a: submittedCount, b: participants.length })}`}
          </div>
        </div>

        {/* Decided banner */}
        {isDecided && session.decided_time && (
          <div className="p-5 rounded-2xl mb-8 text-center animate-fade-in" style={{ background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
            <div className="text-3xl mb-2">🎉</div>
            <div className="font-bold text-lg mb-1" style={{ color: 'var(--green)' }}>{t('result.decided')}</div>
            <div className="text-xl font-bold" style={{ color: 'var(--text)' }}>{session.decided_time}</div>
            <div className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>{t('result.decided.hint')}</div>
          </div>
        )}

        {/* Participants + share */}
        <div className="p-4 rounded-2xl mb-6" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>{t('result.participants')}</div>
          <div className="flex flex-wrap gap-2 mb-4">
            {participants.map((p, i) => (
              <div
                key={`${p.name}-${i}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm"
                style={{
                  background: p.submitted_at ? 'var(--green-bg)' : 'var(--surface-2)',
                  border: `1px solid ${p.submitted_at ? 'var(--green-border)' : 'var(--border)'}`,
                  color: p.submitted_at ? 'var(--green)' : 'var(--text-muted)',
                }}
              >
                {p.submitted_at ? '✓' : '○'} {p.name}
              </div>
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 px-3 py-2 rounded-lg text-xs"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            />
            <button
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all"
              style={{
                background: copied ? 'var(--green-bg)' : 'var(--accent)',
                color: copied ? 'var(--green)' : 'var(--text)',
                border: copied ? '1px solid var(--green-border)' : '1px solid transparent',
              }}
            >
              {copied ? t('result.copied') : t('result.copyInvite')}
            </button>
          </div>
          {participantToken && (
            <button
              onClick={() => router.push(`/join/${sessionId}?pt=${encodeURIComponent(participantToken)}`)}
              className="text-xs font-medium transition-all hover:opacity-70"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('join.editTime')}
            </button>
          )}
        </div>

        {/* Availability heatmap (when2meet style) */}
        {hasDateRange && filledParticipants.length > 0 && (
          <div className="p-4 rounded-2xl mb-6" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div className="text-xs font-medium mb-4" style={{ color: 'var(--text-muted)' }}>{t('result.everyone')}</div>
            <AvailabilityHeatmap
              participants={filledParticipants}
              dateFrom={session.date_from!}
              dateTo={session.date_to!}
            />
          </div>
        )}

        {/* AI Summary */}
        {summary && (
          <div className="p-4 rounded-2xl mb-6 flex gap-3" style={{ background: 'rgba(242,254,116,0.2)', border: '1px solid rgba(242,254,116,0.6)' }}>
            <span className="text-xl">✨</span>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text)' }}>{summary}</p>
          </div>
        )}

        {/* Suggestions */}
        {suggestions.length === 0 ? (
          <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
            <div className="text-4xl mb-4">🤔</div>
            <div className="text-sm">{t('result.notEnough')}</div>
            <div className="text-xs mt-2">{t('result.waitMore')}</div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>{t('result.suggestions')}</div>
            <div className="flex flex-col">
              {suggestions.map((s, i) => (
                <div
                  key={i}
                  className="py-3"
                  style={{ borderTop: i > 0 ? '1px solid var(--border)' : 'none' }}
                >
                  <div className="font-semibold" style={{ color: 'var(--text)' }}>
                    {formatDay(lang, s.day)} {s.start}–{s.end}
                  </div>
                  <div className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {s.explanation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isDecided && (
          <button
            onClick={fetchResult}
            className="w-full mt-8 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-80"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
          >
            {t('result.reanalyze')}
          </button>
        )}

        {error && (
          <div className="mt-4 px-4 py-3 rounded-xl text-sm" style={{ background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-border)' }}>
            {error}
          </div>
        )}

      </div>
    </main>
  );
}
