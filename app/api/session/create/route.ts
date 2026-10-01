import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { createAccessToken } from '@/lib/access';

const MAX_SESSION_DAYS = 14;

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

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date_from) || !/^\d{4}-\d{2}-\d{2}$/.test(date_to)) {
      return NextResponse.json({ error: '日期格式錯誤' }, { status: 400 });
    }
    const d = new Date(date_from + 'T00:00:00');
    const end = new Date(date_to + 'T00:00:00');
    const days = Math.round((end.getTime() - d.getTime()) / 86_400_000);
    if (Number.isNaN(d.getTime()) || Number.isNaN(end.getTime()) || days < 0 || days >= MAX_SESSION_DAYS) {
      return NextResponse.json({ error: `活動日期範圍最多 ${MAX_SESSION_DAYS} 天` }, { status: 400 });
    }
    if (typeof duration_hours !== 'number' || ![1, 1.5, 2, 3, 4, 5, 6].includes(duration_hours)) {
      return NextResponse.json({ error: '活動時長錯誤' }, { status: 400 });
    }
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

    return NextResponse.json({
      id,
      participant_token: createAccessToken('participant', participantId),
      owner_token: createAccessToken('owner', id),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '建立失敗：' + (error as Error).message }, { status: 500 });
  }
}
