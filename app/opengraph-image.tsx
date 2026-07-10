import { ImageResponse } from 'next/og';
import { loadGoogleFont } from '@/lib/ogFont';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Down — Are you down?';

export default async function OgImage() {
  const text = 'Down. Are you Down? Scheduling shouldn’t be a full-time job Down finds a time that works for everyone.';
  const [bold, regular] = await Promise.all([
    loadGoogleFont(text, 700, 'Inter').catch(() => null),
    loadGoogleFont(text, 400, 'Inter').catch(() => null),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#FAFAF0',
          fontFamily: bold ? 'Inter' : 'sans-serif',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 48,
            left: 64,
            fontSize: 34,
            fontWeight: 700,
            color: '#1a1a1a',
          }}
        >
          Down.
        </div>
        <div
          style={{
            background: '#F2FE74',
            borderRadius: 999,
            padding: '12px 32px',
            fontSize: 24,
            fontWeight: 400,
            color: '#1a1a1a',
            marginBottom: 44,
          }}
        >
          Scheduling shouldn’t be a full-time job
        </div>
        <div
          style={{
            fontSize: 124,
            fontWeight: 700,
            color: '#1a1a1a',
            lineHeight: 1.05,
            textAlign: 'center',
            letterSpacing: '-5px',
          }}
        >
          Are you Down?
        </div>
        <div style={{ fontSize: 28, fontWeight: 400, color: '#8a8a80', marginTop: 40 }}>
          Down finds a time that works for everyone.
        </div>
      </div>
    ),
    {
      ...size,
      fonts: bold
        ? [
            { name: 'Inter', data: bold, weight: 700 as const, style: 'normal' as const },
            ...(regular ? [{ name: 'Inter', data: regular, weight: 400 as const, style: 'normal' as const }] : []),
          ]
        : undefined,
    },
  );
}
