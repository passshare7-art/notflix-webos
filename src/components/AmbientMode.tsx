import React, { useEffect, useState } from 'react';
import { MetaPreview } from '../types/models';

export function AmbientMode({ items, onDismiss }: { items: MetaPreview[]; onDismiss: () => void }) {
  const [idx, setIdx] = useState(0);
  const [timeStr, setTimeStr] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [drift, setDrift] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const slideTimer = window.setInterval(() => {
      setIdx((i) => (i + 1) % Math.max(1, items.length));
    }, 20000);
    const clockTimer = window.setInterval(() => {
      setTimeStr(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setDrift({ x: Math.round((Math.random() - 0.5) * 24), y: Math.round((Math.random() - 0.5) * 24) });
    }, 60000);
    const dismiss = () => onDismiss();
    window.addEventListener('keydown', dismiss);
    window.addEventListener('pointerdown', dismiss);
    return () => {
      window.clearInterval(slideTimer);
      window.clearInterval(clockTimer);
      window.removeEventListener('keydown', dismiss);
      window.removeEventListener('pointerdown', dismiss);
    };
  }, [items.length, onDismiss]);

  const current = items[idx % Math.max(1, items.length)];
  if (!current) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 400, overflow: 'hidden' }}>
      <img
        key={current.id}
        src={current.background || current.poster}
        alt={current.name}
        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.72, transition: 'opacity 1.2s ease' }}
      />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 40%, rgba(0,0,0,0.88) 100%)' }} />
      <div
        style={{
          position: 'absolute',
          left: 84 + drift.x,
          bottom: 72 + drift.y,
          transition: 'all 1s ease',
        }}
      >
        <div style={{ fontSize: 108, fontWeight: 300, letterSpacing: -2 }}>{timeStr}</div>
        <div style={{ fontSize: 38, fontWeight: 600 }}>{current.name}</div>
      </div>
    </div>
  );
}
