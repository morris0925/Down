import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { rateLimit, clientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    if (!rateLimit(`create:${ip}`, 10, 3_600_000)) {
      return NextResponse.json({ error: '建立太頻繁，休息一下再試' }, { status: 429 });
    }

    const body = await request.json();
    const { title, description, date_from, date_to, duration_hours, created_by } = body;

    if (!title || !date_from || !date_to || !created_by) {
      return NextResponse.json({ error: '缺少必要欄位' }, { status: 400 });
    }
    if (String(title).length > 200 || String(description || '').length > 2000 || String(created_by).length > 100) {
      return NextResponse.json({ error: '欄位長度超過上限' }, { status: 413 });
    }

    const d = new Date(date_from + 'T00:00:00');
    const startOfYear = new Date(d.getFullYear(), 0, 1);
    const weekNum = Math.ceil(((d.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);
    const target_week = `${d.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;

    const id = randomUUID();
    await db.createSession({
      id,
      title,
      description: description || null,
      date_from,
      date_to,
      duration_hours: duration_hours || 2,
      target_week,
      created_by,
      status: 'open',
      decided_time: null,
      created_at: new Date().toISOString(),
    });

    const participantId = randomUUID();
    await db.createParticipant({
      id: participantId,
      session_id: id,
      name: created_by,
      submitted_at: null,
    });

    return NextResponse.json({ id, participant_id: participantId });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '建立失敗：' + (error as Error).message }, { status: 500 });
  }
}
