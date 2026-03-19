import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Alpha Cash — Gestão Financeira Inteligente';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const BASE_URL = 'https://alphacash.vercel.app';

export default async function OgImage() {
  // Carrega o screenshot do dashboard como base64
  const dashboardRes = await fetch(`${BASE_URL}/dashboard-preview.png`);
  const dashboardBuffer = await dashboardRes.arrayBuffer();
  const dashboardBase64 = `data:image/png;base64,${Buffer.from(dashboardBuffer).toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          background: '#0f0a1e',
          fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Coluna esquerda — identidade */}
        <div
          style={{
            width: '420px',
            height: '630px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '0 48px',
            flexShrink: 0,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {/* Glow de fundo */}
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: '500px',
              height: '500px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(124,58,237,0.25) 0%, transparent 70%)',
              display: 'flex',
            }}
          />

          {/* Logo ECG + ALPHA text */}
          <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '32px' }}>
            {/* ALPHA label */}
            <div
              style={{
                fontSize: '11px',
                fontWeight: 300,
                letterSpacing: '6px',
                color: '#7C3AED',
                opacity: 0.8,
                marginBottom: '6px',
                marginLeft: '4px',
                display: 'flex',
              }}
            >
              ALPHA
            </div>

            {/* ECG line row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0px' }}>
              {/* Left line */}
              <div
                style={{
                  width: '40px',
                  height: '2px',
                  background: '#7C3AED',
                  borderRadius: '2px',
                  display: 'flex',
                }}
              />
              {/* ECG SVG pulse */}
              <svg
                viewBox="0 72 46 56"
                width="90"
                height="46"
                style={{ display: 'flex', flexShrink: 0 }}
              >
                <polyline
                  points="0,40 12,40 20,18 28,58 38,26 46,40 58,40"
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              {/* Right line */}
              <div
                style={{
                  width: '28px',
                  height: '2px',
                  background: '#7C3AED',
                  borderRadius: '2px',
                  display: 'flex',
                }}
              />
              {/* Separator */}
              <div
                style={{
                  width: '1px',
                  height: '36px',
                  background: '#7C3AED',
                  opacity: 0.3,
                  margin: '0 16px',
                  display: 'flex',
                }}
              />
              {/* Cash */}
              <div
                style={{
                  fontSize: '38px',
                  fontWeight: 200,
                  letterSpacing: '2px',
                  color: '#7C3AED',
                  display: 'flex',
                }}
              >
                Cash
              </div>
            </div>
          </div>

          {/* Tagline */}
          <div
            style={{
              fontSize: '18px',
              fontWeight: 300,
              color: '#c4b5fd',
              lineHeight: 1.5,
              marginBottom: '36px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span>Gestão financeira inteligente</span>
            <span style={{ color: '#7c6fa0' }}>com análise por IA</span>
          </div>

          {/* Pills de bancos */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {['Nubank', 'PicPay', 'Pluxee', 'Banco do Brasil'].map((bank) => (
              <div
                key={bank}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  background: 'rgba(124,58,237,0.12)',
                  border: '1px solid rgba(124,58,237,0.35)',
                  color: '#a78bfa',
                  fontSize: '13px',
                  display: 'flex',
                }}
              >
                {bank}
              </div>
            ))}
          </div>

          {/* URL */}
          <div
            style={{
              marginTop: '40px',
              fontSize: '13px',
              color: '#4c3d6e',
              display: 'flex',
            }}
          >
            alphacash.vercel.app
          </div>
        </div>

        {/* Divisor vertical */}
        <div
          style={{
            width: '1px',
            height: '100%',
            background: 'linear-gradient(to bottom, transparent, rgba(124,58,237,0.4) 30%, rgba(124,58,237,0.4) 70%, transparent)',
            flexShrink: 0,
            display: 'flex',
          }}
        />

        {/* Coluna direita — screenshot do dashboard */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'flex-start',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Screenshot com perspectiva simulada */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={dashboardBase64}
            alt="Dashboard Alpha Cash"
            style={{
              width: '110%',
              height: 'auto',
              objectFit: 'cover',
              objectPosition: 'top left',
              borderRadius: '12px 0 0 0',
              opacity: 0.92,
              marginTop: '24px',
              marginLeft: '16px',
              boxShadow: '-8px 0 40px rgba(0,0,0,0.5)',
              display: 'flex',
            }}
          />

          {/* Fade overlay no rodapé */}
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '120px',
              background: 'linear-gradient(to top, #0f0a1e, transparent)',
              display: 'flex',
            }}
          />

          {/* Fade overlay na esquerda */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '40px',
              height: '100%',
              background: 'linear-gradient(to right, #0f0a1e, transparent)',
              display: 'flex',
            }}
          />
        </div>
      </div>
    ),
    { ...size }
  );
}
