import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Down — Are you down?';

export default function OgImage() {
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
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 48,
            left: 64,
            fontSize: 36,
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
            fontSize: 26,
            color: '#1a1a1a',
            marginBottom: 40,
          }}
        >
          Scheduling shouldn&apos;t be a full-time job
        </div>
        <div
          style={{
            fontSize: 130,
            fontWeight: 700,
            color: '#1a1a1a',
            lineHeight: 1.05,
            textAlign: 'center',
            letterSpacing: '-4px',
          }}
        >
          Are you Down?
        </div>
        <div style={{ fontSize: 30, color: '#8a8a80', marginTop: 36 }}>
          Down finds a time that works for everyone.
        </div>
      </div>
    ),
    size,
  );
}
