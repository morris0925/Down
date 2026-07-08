'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams, useParams } from 'next/navigation';
import TimeGrid, { TimeSlot, expandSlotsToCells } from '@/components/TimeGrid';

type InputMode = 'screenshot' | 'nlp' | 'manual';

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
}

const DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];

function formatDateRange(dateFrom?: string, dateTo?: string, targetWeek?: string): string {
  if (!dateFrom || !dateTo) return targetWeek || '';
  const fmt = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return `${d.getMonth() + 1}/${d.getDate()} (${DOW_ZH[d.getDay()]})`;
  };
  return `${fmt(dateFrom)} ～ ${fmt(dateTo)}`;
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

export default function JoinPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const sessionId = params.id;
  const existingPid = searchParams.get('pid');
  const isEditing = !!existingPid;

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [participantName, setParticipantName] = useState('');
  const [participantId, setParticipantId] = useState(existingPid || '');
  const [nameEntered, setNameEntered] = useState(!!existingPid);
  const [mode, setMode] = useState<InputMode>(isEditing ? 'manual' : 'screenshot');

  const [image, setImage] = useState<{ base64: string; mediaType: string; preview: string } | null>(null);
  const [textConstraints, setTextConstraints] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nlpText, setNlpText] = useState('');
  const [manualSlots, setManualSlots] = useState<TimeSlot[]>([]);

  // Clarification state
  const [clarifyingQuestions, setClarifyingQuestions] = useState<string[]>([]);
  const [clarifyingAnswers, setClarifyingAnswers] = useState<string[]>([]);
  const [pendingResult, setPendingResult] = useState<{ time_slots: TimeSlot[]; ai_summary: string } | null>(null);

  const [aiResult, setAiResult] = useState<{ time_slots: TimeSlot[]; ai_summary: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchSession();
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/join/${sessionId}`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const [sessionError, setSessionError] = useState('');

  async function fetchSession() {
    const res = await fetch(`/api/session/${sessionId}`).catch(() => null);
    if (!res || !res.ok) {
      const msg = res ? (await res.json().catch(() => null))?.error : null;
      setSessionError(msg || '找不到這個活動，可能建立時發生錯誤');
      return;
    }
    {
      const data = await res.json();
      setSession(data.session);

      // If editing, pre-load existing availability
      if (existingPid && data.availabilities) {
        const myAvail = data.availabilities.find(
          (a: { participant_id: string; time_slots: string }) => a.participant_id === existingPid
        );
        if (myAvail) {
          try {
            const slots: TimeSlot[] = JSON.parse(myAvail.time_slots);
            // Stored slots may be ranges (e.g. 08:00–13:30 from AI analysis);
            // expand into hour cells so the grid shows them as filled.
            setManualSlots(expandSlotsToCells(slots));
          } catch { /* ignore */ }
        }
        // Pre-fill name
        const me = data.participants?.find(
          (p: { id: string; name: string }) => p.id === existingPid
        );
        if (me) setParticipantName(me.name);
      }
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!participantName.trim()) return;
    const res = await fetch(`/api/session/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: participantName }),
    });
    const data = await res.json();
    if (res.ok) {
      setParticipantId(data.participant_id);
      setNameEntered(true);
    }
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = (ev.target?.result as string).split(',')[1];
      const mediaType = file.type as 'image/jpeg' | 'image/png';
      const preview = URL.createObjectURL(file);
      setImage({ base64, mediaType, preview });
    };
    reader.readAsDataURL(file);
  }

  async function handleCopy() {
    await copyText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function buildBody(extraText?: string, isClarificationPass?: boolean): Record<string, unknown> {
    const body: Record<string, unknown> = { participant_id: participantId };
    if (mode === 'screenshot') {
      if (image) {
        body.image_base64 = image.base64;
        body.image_media_type = image.mediaType;
      }
      const combined = [textConstraints, extraText].filter(Boolean).join('\n');
      if (combined) body.text_constraints = combined;
    } else if (mode === 'nlp') {
      const combined = [nlpText, extraText].filter(Boolean).join('\n');
      body.text_constraints = combined;
    } else {
      body.manual_slots = manualSlots;
    }
    if (isClarificationPass) body.is_clarification_pass = true;
    return body;
  }

  async function handleSubmit() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/session/${sessionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildBody()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.clarifying_questions && data.clarifying_questions.length > 0) {
        setClarifyingQuestions(data.clarifying_questions);
        setClarifyingAnswers(new Array(data.clarifying_questions.length).fill(''));
        setPendingResult({ time_slots: data.time_slots, ai_summary: data.ai_summary });
      } else {
        setManualSlots(expandSlotsToCells(data.time_slots));
        setAiResult({ time_slots: data.time_slots, ai_summary: data.ai_summary });
        setSubmitted(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleClarificationSubmit() {
    setLoading(true);
    setError('');
    try {
      const qaPairs = clarifyingQuestions
        .map((q, i) => clarifyingAnswers[i] ? `問：${q}\n答：${clarifyingAnswers[i]}` : '')
        .filter(Boolean)
        .join('\n');

      const res = await fetch(`/api/session/${sessionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildBody(qaPairs, true)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setManualSlots(expandSlotsToCells(data.time_slots));
      setAiResult({ time_slots: data.time_slots, ai_summary: data.ai_summary });
      setSubmitted(true);
      setClarifyingQuestions([]);
      setPendingResult(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSkipClarification() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/session/${sessionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...buildBody(), is_clarification_pass: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const result = pendingResult!;
      setManualSlots(expandSlotsToCells(result.time_slots));
      setAiResult(result);
      setSubmitted(true);
      setClarifyingQuestions([]);
      setPendingResult(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function handleEdit() {
    // Pre-load the AI-analyzed slots into the manual grid as hour cells,
    // so already-approved times stay filled and the user just adds/removes.
    if (aiResult && aiResult.time_slots.length > 0) {
      setManualSlots(expandSlotsToCells(aiResult.time_slots));
    }
    setSubmitted(false);
    setAiResult(null);
    setError('');
    setMode('manual');
  }

  if (!session) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        {sessionError ? (
          <div className="text-center max-w-sm">
            <div className="text-4xl mb-4">😵</div>
            <div className="mb-2 font-semibold" style={{ color: 'var(--text)' }}>載入活動失敗</div>
            <div className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>{sessionError}</div>
            <button
              onClick={() => router.push('/')}
              className="px-6 py-3 rounded-2xl font-semibold"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              回首頁
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
            <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
            <span className="thinking-dot text-2xl" style={{ color: 'var(--accent)' }}>●</span>
          </div>
        )}
      </main>
    );
  }

  const dateLabel = formatDateRange(session.date_from, session.date_to, session.target_week);

  // ── Clarification step ──────────────────────────────────────────────────────
  if (clarifyingQuestions.length > 0 && !submitted) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: 'var(--bg)' }}>
        <div className="w-full max-w-lg animate-slide-up">
          <div className="mb-6">
            <div className="text-2xl mb-1">🤔</div>
            <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>AI 有幾個問題</h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              回答後可以讓分析更準確，也可以直接跳過
            </p>
          </div>

          {pendingResult && (
            <div className="p-3 rounded-xl mb-5 text-sm" style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
              初步分析：{pendingResult.ai_summary}
            </div>
          )}

          <div className="flex flex-col gap-4 mb-6">
            {clarifyingQuestions.map((q, i) => (
              <div key={i} className="p-4 rounded-2xl" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div className="text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>
                  {i + 1}. {q}
                </div>
                <input
                  type="text"
                  value={clarifyingAnswers[i]}
                  onChange={(e) => {
                    const next = [...clarifyingAnswers];
                    next[i] = e.target.value;
                    setClarifyingAnswers(next);
                  }}
                  placeholder="你的回答..."
                  className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
                />
              </div>
            ))}
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl text-sm" style={{ background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-border)' }}>
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleSkipClarification}
              disabled={loading}
              className="flex-1 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-80 disabled:opacity-50"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            >
              跳過
            </button>
            <button
              onClick={handleClarificationSubmit}
              disabled={loading || clarifyingAnswers.every((a) => !a.trim())}
              className="flex-1 py-3 rounded-2xl font-semibold transition-all hover:opacity-80 disabled:opacity-50"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              {loading ? '分析中...' : '確認提交 ✓'}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ── Submitted success view ──────────────────────────────────────────────────
  if (submitted && aiResult) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 py-12" style={{ background: 'var(--bg)' }}>
        <div className="w-full max-w-lg animate-slide-up">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">{isEditing ? '✏️' : '🎉'}</div>
            <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>
              {isEditing ? '已更新！' : '提交成功！'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{aiResult.ai_summary}</p>
          </div>

          <div className="p-4 rounded-2xl mb-6" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-muted)' }}>你的可用時間</div>
            {aiResult.time_slots.length === 0 ? (
              <div className="text-sm" style={{ color: 'var(--text-muted)' }}>沒有找到可用時間</div>
            ) : (
              <TimeGrid
                value={expandSlotsToCells(aiResult.time_slots)}
                readOnly
                dateRange={session.date_from && session.date_to ? { from: session.date_from, to: session.date_to } : undefined}
              />
            )}
          </div>

          <div className="p-4 rounded-2xl mb-6" style={{ background: 'rgba(242,254,116,0.25)', border: '1px solid rgba(242,254,116,0.6)' }}>
            <div className="text-sm font-medium mb-2" style={{ color: 'var(--text)' }}>分享給朋友填時間</div>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 px-3 py-2 rounded-lg text-xs"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
              />
              <button
                onClick={handleCopy}
                className="px-3 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
                style={{
                  background: copied ? 'var(--green-bg)' : 'var(--accent)',
                  color: copied ? 'var(--green)' : 'var(--text)',
                  border: copied ? '1px solid var(--green-border)' : '1px solid transparent',
                }}
              >
                {copied ? '已複製 ✓' : '複製'}
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleEdit}
              className="flex-1 py-3 rounded-2xl text-sm font-medium transition-all hover:opacity-80"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            >
              ✏️ 修改時間
            </button>
            <button
              onClick={() => router.push(`/result/${sessionId}`)}
              className="flex-1 py-3 rounded-2xl font-semibold"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              查看結果 →
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ── Name entry step ─────────────────────────────────────────────────────────
  if (!nameEntered) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
        <div className="w-full max-w-sm animate-slide-up">
          <div className="text-center mb-8">
            <div className="text-4xl mb-4">👋</div>
            <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>{session.title}</h1>
            {session.description && (
              <p className="text-sm mb-2" style={{ color: 'var(--text-muted)' }}>{session.description}</p>
            )}
            <div className="inline-flex flex-col gap-1 mt-3 px-4 py-3 rounded-xl text-sm text-left" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div style={{ color: 'var(--text-muted)' }}>📅 {dateLabel}</div>
              {session.duration_hours && (
                <div style={{ color: 'var(--text-muted)' }}>⏱ 活動約 {session.duration_hours} 小時</div>
              )}
              <div style={{ color: 'var(--text-muted)' }}>👤 由 {session.created_by} 發起</div>
            </div>
          </div>
          <form onSubmit={handleJoin} className="flex flex-col gap-4">
            <input
              type="text"
              placeholder="你叫什麼名字？"
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              autoFocus
              className="w-full px-4 py-3 rounded-xl text-center text-lg outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl font-semibold"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              進來喬時間 →
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ── Main input page ─────────────────────────────────────────────────────────
  return (
    <main className="min-h-screen px-4 py-12" style={{ background: 'var(--bg)' }}>
      <div className="max-w-2xl mx-auto animate-slide-up">
        {/* Header */}
        <div className="mb-6 p-4 rounded-2xl" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold" style={{ color: 'var(--text)' }}>{session.title}</span>
            {isEditing && (
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                修改模式
              </span>
            )}
          </div>
          <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
            📅 {dateLabel}
            {session.duration_hours && ` · 活動約 ${session.duration_hours} 小時`}
          </div>
          {session.description && (
            <div className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{session.description}</div>
          )}
        </div>

        <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>
          {isEditing ? '更新你的可用時間 ✏️' : '說說你什麼時候可以 🗓️'}
        </h1>
        <p className="mb-6 text-sm" style={{ color: 'var(--text-muted)' }}>
          {isEditing ? '可以在格子上加減，或重新上傳截圖／輸入說明' : '選一種你最方便的方式'}
        </p>

        {/* Mode tabs */}
        <div className="flex gap-2 mb-8 p-1 rounded-2xl" style={{ background: 'var(--surface)' }}>
          {([
            { id: 'manual', label: '📅 手動選' },
            { id: 'screenshot', label: '📸 截圖上傳' },
            { id: 'nlp', label: '💬 說人話' },
          ] as { id: InputMode; label: string }[]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className="flex-1 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: mode === tab.id ? 'var(--accent)' : 'transparent',
                color: 'var(--text)',
                fontWeight: mode === tab.id ? '600' : '400',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Manual mode (default when editing) */}
        {mode === 'manual' && (
          <TimeGrid
            value={manualSlots}
            onChange={setManualSlots}
            dateRange={session.date_from && session.date_to ? { from: session.date_from, to: session.date_to } : undefined}
          />
        )}

        {/* Screenshot mode */}
        {mode === 'screenshot' && (
          <div className="flex flex-col gap-5">
            {isEditing && manualSlots.length > 0 && (
              <div className="px-4 py-3 rounded-xl text-sm" style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                ℹ️ 上傳新截圖後 AI 會重新分析，取代現有選取
              </div>
            )}
            <div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              {image ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.preview} alt="截圖" className="w-full rounded-2xl object-contain max-h-80" style={{ border: '1px solid var(--border)' }} />
                  <button
                    type="button"
                    onClick={() => { setImage(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center text-sm"
                    style={{ background: 'rgba(0,0,0,0.6)', color: 'white' }}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-12 rounded-2xl flex flex-col items-center gap-3 transition-all hover:opacity-80 cursor-pointer"
                  style={{ background: 'var(--surface)', border: '2px dashed var(--border)' }}
                >
                  <span className="text-4xl">📸</span>
                  <span className="text-sm" style={{ color: 'var(--text-muted)' }}>點擊上傳課表或行事曆截圖</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>支援 JPG、PNG</span>
                </button>
              )}
            </div>
            <div>
              <label className="text-sm font-medium block mb-2" style={{ color: 'var(--text-muted)' }}>
                補充說明（可選）
              </label>
              <textarea
                placeholder={`「${dateLabel} 的時間，週二早上那堂不點名所以可以」`}
                value={textConstraints}
                onChange={(e) => setTextConstraints(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 rounded-xl text-sm resize-none outline-none"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>
        )}

        {/* NLP mode */}
        {mode === 'nlp' && (
          <div>
            <label className="text-sm font-medium block mb-2" style={{ color: 'var(--text-muted)' }}>
              像跟朋友說話一樣描述你 {dateLabel} 的時間
            </label>
            <textarea
              placeholder={`「週一週三整天 OK，週二早上有課，週四下午三點前不行，週末都可以但週六早上不太想」\n\n「7/4 和 7/5 下午到晚上都可以，7/6 整天不行」`}
              value={nlpText}
              onChange={(e) => setNlpText(e.target.value)}
              rows={6}
              className="w-full px-4 py-3 rounded-xl text-sm resize-none outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', lineHeight: 1.8 }}
            />
            <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              AI 會理解你說的話，不需要特殊格式
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 px-4 py-3 rounded-xl text-sm" style={{ background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid var(--red-border)' }}>
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={loading || (mode === 'manual' && manualSlots.length === 0)}
          className="w-full mt-8 py-4 rounded-2xl font-semibold text-white transition-all hover:scale-105 disabled:opacity-50 disabled:scale-100 cursor-pointer"
          style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)', boxShadow: '0 0 20px rgba(99,102,241,0.4)' }}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="thinking-dot">●</span>
              <span className="thinking-dot">●</span>
              <span className="thinking-dot">●</span>
              <span className="ml-1 text-sm font-normal">AI 正在分析你的時間...</span>
            </span>
          ) : isEditing ? (
            '儲存修改 ✓'
          ) : (
            '提交我的時間 ✓'
          )}
        </button>

        {isEditing && (
          <button
            onClick={() => router.push(`/result/${sessionId}`)}
            className="w-full mt-3 py-3 rounded-2xl text-sm transition-all hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            取消，回結果頁
          </button>
        )}
      </div>
    </main>
  );
}
