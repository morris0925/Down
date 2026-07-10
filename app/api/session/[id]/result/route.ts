import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { synthesizeAvailability, TimeSlot } from '@/lib/claude';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: sessionId } = await params;
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'zh';

    const session = await db.getSession(sessionId);
    if (!session) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });

    const participants = await db.getParticipantsBySession(sessionId);
    const availabilities = await db.getAvailabilitiesBySession(sessionId);

    if (availabilities.length === 0) {
      return NextResponse.json({ session, participants, suggestions: [], participant_summaries: [], summary: '還沒有人提交可用時間' });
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

    const result = await synthesizeAvailability(participantData, dateFrom, dateTo, durationHours, lang);
    return NextResponse.json({ session, participants, ...result, participantAvailabilities: participantData });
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
    const { decided_time } = await request.json();
    await db.updateSession(sessionId, { status: 'decided', decided_time });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '更新失敗' }, { status: 500 });
  }
}
