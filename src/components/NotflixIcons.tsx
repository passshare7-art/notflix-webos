import React from 'react';

export function NotflixWordmark({ height = 38, color = 'var(--nf-accent)' }: { height?: number; color?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 738 200"
      height={height}
      style={{ display: 'block', width: 'auto' }}
      aria-label="NOTFLIX"
    >
      <g transform="translate(0,0)">
        <path fill={color} d="M0,0h34v200h-34ZM78,0h34v200h-34ZM0.0,179.6L78.0,0.0L112.0,0.0L112.0,20.4L34.0,200.0L0.0,200.0Z" />
      </g>
      <g transform="translate(128,0)">
        <path fill={color} fillRule="evenodd" d="M44,0H56A44,44 0 0 1 100,44V156A44,44 0 0 1 56,200H44A44,44 0 0 1 0,156V44A44,44 0 0 1 44,0ZM48,34H52A14,14 0 0 1 66,48V152A14,14 0 0 1 52,166H48A14,14 0 0 1 34,152V48A14,14 0 0 1 48,34Z" />
      </g>
      <g transform="translate(244,0)">
        <path fill={color} d="M0,0h104v34h-104ZM35.0,0h34v200h-34Z" />
      </g>
      <g transform="translate(364,0)">
        <path fill={color} d="M0,0h34v200h-34ZM0,0h92v34h-92ZM0,86h78v32h-78Z" />
      </g>
      <g transform="translate(472,0)">
        <path fill={color} d="M0,0h34v200h-34ZM0,166h88v34h-88Z" />
      </g>
      <g transform="translate(576,0)">
        <path fill={color} d="M0,0h34v200h-34Z" />
      </g>
      <g transform="translate(626,0)">
        <path fill={color} d="M0.0,0.0L38.0,0.0L112.0,200.0L74.0,200.0ZM74.0,0.0L112.0,0.0L38.0,200.0L0.0,200.0Z" />
      </g>
    </svg>
  );
}

export function NotflixMark({ height = 36, color = 'var(--nf-accent)' }: { height?: number; color?: string }) {
  return (
    <svg viewBox="0 0 112 200" height={height} style={{ display: 'block', width: 'auto' }} aria-label="N">
      <path fill={color} d="M0,0h34v200h-34ZM78,0h34v200h-34ZM0.0,179.6L78.0,0.0L112.0,0.0L112.0,20.4L34.0,200.0L0.0,200.0Z" />
    </svg>
  );
}

export function KidsLogo({ size = 34, onAvatar = false }: { size?: number; onAvatar?: boolean }) {
  return (
    <span className="nf-kids-mark" style={{ fontSize: size, color: '#F4F4F5' }}>
      <span className="rev-k" style={{ color: onAvatar ? '#FFFFFF' : 'var(--nf-accent)' }}>K</span>
      <span>IDS</span>
    </span>
  );
}

export const Icon = {
  Play: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
  ),
  Pause: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z" /></svg>
  ),
  Info: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="9.5" /><path d="M12 16v-4.5M12 8.2h.01" strokeLinecap="round" /></svg>
  ),
  Plus: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
  ),
  Check: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
  ),
  Eye: ({ size = 24 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill="currentColor" /></svg>
  ),
  EyeOff: ({ size = 24 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22" /></svg>
  ),
  VolumeOn: ({ size = 24 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" strokeLinecap="round" /></svg>
  ),
  VolumeOff: ({ size = 24 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" /><path d="M23 9l-6 6M17 9l6 6" /></svg>
  ),
  Mic: ({ size = 30 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a1 1 0 0 0-2 0 3 3 0 0 1-6 0 1 1 0 0 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2h-2v-3.1A5 5 0 0 0 17 11z" /></svg>
  ),
  Phone: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M12 18h.01" /></svg>
  ),
  Replay10: ({ size = 48 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fill="currentColor" stroke="none" fontWeight="700">10</text></svg>
  ),
  Forward10: ({ size = 48 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /><text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fill="currentColor" stroke="none" fontWeight="700">10</text></svg>
  ),
  Subtitles: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 12h4M14 12h4M6 16h8M16 16h2" /></svg>
  ),
  List: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
  ),
  Next: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M5 5l10 7-10 7V5zm12 0h2v14h-2V5z" /></svg>
  ),
  Speed: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 13l4-4M4 17a9 9 0 1 1 16 0" /></svg>
  ),
  Moon: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
  ),
  Aspect: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M6 9h3V6M18 15h-3v3" /></svg>
  ),
  More: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
  ),
  Sources: ({ size = 26 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 10l-4 4 4 4M17 14l4-4-4-4M3 14h14M21 10H7" /></svg>
  ),
  Trash: ({ size = 24 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
  ),
  ArrowLeft: ({ size = 28 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
  ),
};

export function Top10NumeralSvg({ rank }: { rank: number }) {
  const isDouble = rank >= 10;
  return (
    <div className={`nf-top10-num ${isDouble ? 'double' : ''}`} aria-hidden="true">
      <svg
        viewBox={isDouble ? '0 0 260 360' : '0 0 180 360'}
        height="78%"
        style={{ overflow: 'visible' }}
      >
        <text
          x={isDouble ? '130' : '90'}
          y="330"
          textAnchor="middle"
          fontFamily="Bebas Neue, Impact, sans-serif"
          fontSize={isDouble ? '310' : '375'}
          fill="#0E0E12"
          stroke="#B4B4BE"
          strokeWidth="12"
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          {rank}
        </text>
      </svg>
    </div>
  );
}
