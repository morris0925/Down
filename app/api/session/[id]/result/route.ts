import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { synthesizeAvailability, TimeSlot } from '@/lib/claude';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { verifyAccessToken } from '@/lib/access';
import { cachedResult, invalidateResultCache } from '@/lib/resultCache';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: sessionId } = await params;
    const ip = clientIp(request);
    if (!rateLimit(`result:m:${ip}`, 3, 60_000) || !rateLimit(`result:h:${ip}`, 20, 3_600_000)) {
      return NextResponse.json({ error: '分析請求太頻繁，請稍後再試' }, { status: 429 });
    }
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'zh';

    const session = await db.getSession(sessionId);
    if (!session) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });

    const participants = await db.getParticipantsBySession(sessionId);
    const availabilities = await db.getAvailabilitiesBySession(sessionId);

    if (availabilities.length === 0) {
      return NextResponse.json(
        {
          session,
          participants: participants.map(({ name, submitted_at }) => ({ name, submitted_at })),
          suggestions: [],
          participant_summaries: [],
          summary: '還沒有人提交可用時間',
        },
        { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
      );
    }

    const participantData = participants
      .filter((p) => p.submitted_at)
      .map((p) => {
        const avail = availabilities.find((a) => a.participant_id === p.id);
        return {
          name: p.name,
          time_slots: avail ? (JSON.parse(avail.time_slots) as TimeSlot[]) : [],
          ai_summary: avail?.ai_summary || '',
        };
      });

    const dateFrom = session.date_from || session.target_week;
    const dateTo = session.date_to || session.target_week;
    const durationHours = session.duration_hours || 2;

    const result = await cachedResult(`${sessionId}:${lang}`, 60_000, () =>
      synthesizeAvailability(participantData, dateFrom, dateTo, durationHours, lang),
    );
    return NextResponse.json(
      {
        session,
        participants: participants.map(({ name, submitted_at }) => ({ name, submitted_at })),
        ...result,
        participantAvailabilities: participantData,
      },
      // Vercel's CDN coalesces repeated reads across serverless instances. The
      // short fresh period keeps new submissions visible quickly.
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '分析失敗：' + (error as Error).message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: sessionId } = await params;
    if (!verifyAccessToken(request.headers.get('x-owner-token'), 'owner', sessionId)) {
      return NextResponse.json({ error: '只有發起人能確認時間' }, { status: 403 });
    }
    const { decided_time } = await request.json();
    if (typeof decided_time !== 'string' || decided_time.length > 200) {
      return NextResponse.json({ error: '時間格式錯誤' }, { status: 400 });
    }
    await db.updateSession(sessionId, { status: 'decided', decided_time });
    invalidateResultCache(sessionId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '更新失敗' }, { status: 500 });
  }
}
