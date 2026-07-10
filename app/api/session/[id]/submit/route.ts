import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { db } from '@/lib/db';
import { parseSchedule } from '@/lib/claude';
import { rateLimit, clientIp } from '@/lib/rateLimit';

// ~4.5MB is Vercel's request body limit; cap the base64 image a bit below it.
const MAX_IMAGE_BASE64_CHARS = 5_500_000;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    // AI 呼叫成本高：每 IP 每分鐘最多 6 次、每小時最多 40 次
    const ip = clientIp(request);
    if (!rateLimit(`submit:m:${ip}`, 6, 60_000) || !rateLimit(`submit:h:${ip}`, 40, 3_600_000)) {
      return NextResponse.json({ error: '請求太頻繁，休息一下再試' }, { status: 429 });
    }

    const { id: sessionId } = await params;
    const body = await request.json();

    if (typeof body.image_base64 === 'string' && body.image_base64.length > MAX_IMAGE_BASE64_CHARS) {
      return NextResponse.json({ error: '圖片太大，請壓縮到 4MB 以內' }, { status: 413 });
    }
    if (typeof body.text_constraints === 'string' && body.text_constraints.length > 10_000) {
      return NextResponse.json({ error: '文字說明太長' }, { status: 413 });
    }
    const { participant_id, image_base64, image_media_type, text_constraints, manual_slots } = body;

    if (!participant_id) return NextResponse.json({ error: '缺少 participant_id' }, { status: 400 });

    const session = await db.getSession(sessionId);
    if (!session) return NextResponse.json({ error: 'Session 不存在' }, { status: 404 });

    const participant = await db.getParticipant(participant_id);
    if (!participant || participant.session_id !== sessionId) {
      return NextResponse.json({ error: '參與者不存在' }, { status: 404 });
    }

    let time_slots = manual_slots || [];
    let ai_summary = '';
    let clarifying_questions: string[] = [];

    if (image_base64 || text_constraints) {
      const dateFrom = session.date_from || session.target_week;
      const dateTo = session.date_to || session.target_week;
      const result = await parseSchedule(
        image_base64 || null,
        image_media_type || null,
        text_constraints || '',
        dateFrom,
        dateTo,
        body.lang === 'en' ? 'en' : 'zh',
      );
      time_slots = result.time_slots;
      ai_summary = result.ai_summary;
      clarifying_questions = result.clarifying_questions || [];
    } else if (manual_slots && manual_slots.length > 0) {
      ai_summary = `手動選取了 ${manual_slots.length} 個時間段`;
    }

    // Only save to DB if no pending clarifications (or if this is a re-submit with answers)
    const hasClarifications = clarifying_questions.length > 0 && !body.is_clarification_pass;

    if (!hasClarifications) {
      await db.upsertAvailability({
        id: randomUUID(),
        participant_id,
        session_id: sessionId,
        time_slots: JSON.stringify(time_slots),
        raw_constraints: text_constraints || null,
        ai_summary,
        created_at: new Date().toISOString(),
      });
      await db.updateParticipant(participant_id, { submitted_at: new Date().toISOString() });
    }

    return NextResponse.json({ success: !hasClarifications, time_slots, ai_summary, clarifying_questions });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: '提交失敗：' + (error as Error).message }, { status: 500 });
  }
}
