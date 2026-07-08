import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await db.getSession(id);
    if (!session) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });
    const participants = await db.getParticipantsBySession(id);
    const availabilities = await db.getAvailabilitiesBySession(id);
    return NextResponse.json({ session, participants, availabilities });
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
    const { name } = await request.json();
    if (!name) return NextResponse.json({ error: '請輸入名字' }, { status: 400 });
    if (!(await db.getSession(id))) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });

    const participantId = randomUUID();
    await db.createParticipant({ id: participantId, session_id: id, name, submitted_at: null });
    return NextResponse.json({ participant_id: participantId });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '加入失敗' }, { status: 500 });
  }
}
