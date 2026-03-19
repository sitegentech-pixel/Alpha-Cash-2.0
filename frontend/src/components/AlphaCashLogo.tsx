'use client';

import React from 'react';

interface AlphaCashLogoProps {
  width?: number;
  height?: number;
  className?: string;
  variant?: 'full' | 'icon' | 'mono';
  theme?: 'light' | 'dark';
}

export default function AlphaCashLogo({
  width = 280,
  height = 64,
  className = '',
  variant = 'full',
  theme = 'light',
}: AlphaCashLogoProps) {
  if (variant === 'icon') {
    // Favicon: fundo roxo sólido + ECG branco
    const s = Math.min(width, height);
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={s}
        height={s}
        className={className}
      >
        <rect width="64" height="64" rx="14" fill="#7C3AED" />
        <line x1="5" y1="34" x2="16" y2="34" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <polyline
          points="16,34 21,34 26,18 31,50 36,24 41,34 48,34"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <line x1="48" y1="34" x2="59" y2="34" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 'mono') {
    // Monocromático escuro, sem fundo
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 280 64"
        width={width}
        height={height}
        className={className}
      >
        <text x="140" y="14" textAnchor="middle"
          fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
          fontSize="9" fontWeight="300" letterSpacing="5"
          fill="#1A1033" opacity="0.55">ALPHA</text>
        <line x1="18" y1="40" x2="72" y2="40" stroke="#1A1033" strokeWidth="1.5" strokeLinecap="round" />
        <polyline
          points="72,40 84,40 92,18 100,58 110,26 118,40 130,40"
          fill="none" stroke="#1A1033" strokeWidth="1.8"
          strokeLinejoin="round" strokeLinecap="round"
        />
        <line x1="130" y1="40" x2="184" y2="40" stroke="#1A1033" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="192" y1="28" x2="192" y2="52" stroke="#1A1033" strokeWidth="0.6" opacity="0.2" />
        <text x="222" y="46" textAnchor="middle"
          fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
          fontSize="22" fontWeight="200" letterSpacing="1.5"
          fill="#1A1033">Cash</text>
      </svg>
    );
  }

  // Full logo — light ou dark
  if (theme === 'dark') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 280 64"
        width={width}
        height={height}
        className={className}
      >
        <text x="140" y="14" textAnchor="middle"
          fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
          fontSize="9" fontWeight="300" letterSpacing="5"
          fill="#A78BFA" opacity="0.8">ALPHA</text>
        <line x1="18" y1="40" x2="72" y2="40" stroke="#A78BFA" strokeWidth="1.5" strokeLinecap="round" />
        <polyline
          points="72,40 84,40 92,18 100,58 110,26 118,40 130,40"
          fill="none" stroke="#A78BFA" strokeWidth="1.8"
          strokeLinejoin="round" strokeLinecap="round"
        />
        <line x1="130" y1="40" x2="184" y2="40" stroke="#A78BFA" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="192" y1="28" x2="192" y2="52" stroke="#A78BFA" strokeWidth="0.6" opacity="0.3" />
        <text x="222" y="46" textAnchor="middle"
          fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
          fontSize="22" fontWeight="200" letterSpacing="1.5"
          fill="#ffffff">Cash</text>
      </svg>
    );
  }

  // Light (default)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 280 64"
      width={width}
      height={height}
      className={className}
    >
      <text x="140" y="14" textAnchor="middle"
        fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
        fontSize="9" fontWeight="300" letterSpacing="5"
        fill="#7C3AED" opacity="0.75">ALPHA</text>
      <line x1="18" y1="40" x2="72" y2="40" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" />
      <polyline
        points="72,40 84,40 92,18 100,58 110,26 118,40 130,40"
        fill="none" stroke="#7C3AED" strokeWidth="1.8"
        strokeLinejoin="round" strokeLinecap="round"
      />
      <line x1="130" y1="40" x2="184" y2="40" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="192" y1="28" x2="192" y2="52" stroke="#7C3AED" strokeWidth="0.6" opacity="0.3" />
      <text x="222" y="46" textAnchor="middle"
        fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
        fontSize="22" fontWeight="200" letterSpacing="1.5"
        fill="#7C3AED">Cash</text>
    </svg>
  );
}

export function NavbarLogo({ theme = 'light', className = '' }: { theme?: 'light' | 'dark'; className?: string }) {
  return <AlphaCashLogo width={200} height={46} theme={theme} className={`navbar-logo ${className}`} />;
}

export function FaviconLogo({ size = 32 }: { size?: number }) {
  return <AlphaCashLogo width={size} height={size} variant="icon" className="favicon-logo" />;
}
