import { ImageResponse } from 'next/og';
import { db } from '@/lib/db';
import { loadGoogleFont } from '@/lib/ogFont';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Down 邀請';

const DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];

function fmtDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${d.getMonth() + 1}/${d.getDate()}(${DOW_ZH[d.getDay()]})`;
}

export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let title = '一起喬個時間';
  let sub = '點進來填你的有空時段';
  try {
    const session = await db.getSession(id);
    if (session) {
      title = session.title;
      const range = session.date_from && session.date_to
        ? `${fmtDate(session.date_from)} – ${fmtDate(session.date_to)} · `
        : '';
      sub = `${range}${session.created_by} 找你喬時間，點進來填你的有空時段`;
    }
  } catch { /* fall back to generic card */ }

  const staticText = 'Down. 一起喬個時間，點進來填你的有空時段 0123456789/()·–一二三四五六日';
  const font = await loadGoogleFont(title + sub + staticText).catch(() => null);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          background: '#FAFAF0',
          padding: '0 80px',
          fontFamily: font ? 'noto' : 'sans-serif',
        }}
      >
        <div style={{ position: 'absolute', top: 48, left: 64, fontSize: 34, fontWeight: 700, color: '#1a1a1a' }}>
          Down.
        </div>
        <div
          style={{
            background: '#F2FE74',
            borderRadius: 999,
            padding: '10px 28px',
            fontSize: 24,
            color: '#1a1a1a',
            marginBottom: 32,
            alignSelf: 'flex-start',
          }}
        >
          一起喬個時間
        </div>
        <div
          style={{
            fontSize: title.length > 12 ? 72 : 96,
            fontWeight: 700,
            color: '#1a1a1a',
            lineHeight: 1.15,
            letterSpacing: '-2px',
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 30, color: '#8a8a80', marginTop: 28 }}>
          {sub}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: font ? [{ name: 'noto', data: font, weight: 700 as const, style: 'normal' as const }] : undefined,
    },
  );
}
