import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { createAccessToken, verifyAccessToken } from '@/lib/access';
import { rateLimit, clientIp } from '@/lib/rateLimit';

const MAX_PARTICIPANTS = 30;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ip = clientIp(request);
    if (!rateLimit(`session-read:${ip}`, 120, 60_000)) {
      return NextResponse.json({ error: '請求太頻繁，請稍後再試' }, { status: 429 });
    }
    const session = await db.getSession(id);
    if (!session) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });
    const participants = await db.getParticipantsBySession(id);
    const participantToken = new URL(request.url).searchParams.get('pt');
    const participantId = participantToken?.split('.')[2] ?? '';
    let viewer: { name: string; time_slots: string } | null = null;
    if (verifyAccessToken(participantToken, 'participant', participantId)) {
      const participant = await db.getParticipant(participantId);
      if (participant?.session_id === id) {
        const availability = (await db.getAvailabilitiesBySession(id)).find((a) => a.participant_id === participantId);
        viewer = { name: participant.name, time_slots: availability?.time_slots ?? '[]' };
      }
    }
    // IDs and raw availability data are deliberately not exposed through the
    // invite endpoint. A participant token is required to access one's own data.
    return NextResponse.json({
      session,
      participants: participants.map((p) => ({ name: p.name, submitted_at: p.submitted_at })),
      viewer,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '查詢失敗' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ip = clientIp(request);
    if (!rateLimit(`join:${ip}`, 20, 3_600_000)) {
      return NextResponse.json({ error: '加入太頻繁，請稍後再試' }, { status: 429 });
    }
    const { name } = await request.json();
    if (typeof name !== 'string' || !name.trim()) return NextResponse.json({ error: '請輸入名字' }, { status: 400 });
    if (name.trim().length > 100) return NextResponse.json({ error: '名字太長' }, { status: 413 });
    if (!(await db.getSession(id))) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });
    if (await db.countParticipantsBySession(id) >= MAX_PARTICIPANTS) {
      return NextResponse.json({ error: '這個活動已達參與人數上限' }, { status: 429 });
    }

    const participantId = randomUUID();
    await db.createParticipant({ id: participantId, session_id: id, name: name.trim(), submitted_at: null });
    return NextResponse.json({ participant_token: createAccessToken('participant', participantId) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '加入失敗' }, { status: 500 });
  }
}
