import React, { useState } from 'react';
import { useApp } from '../store/AppContext';
import { MetaPreview } from '../types/models';

export function MatchScreen() {
  const { quickPickPool, navigate, showToast } = useApp();
  const [idx, setIdx] = useState(0);
  const [liked, setLiked] = useState<MetaPreview[]>([]);
  const current = quickPickPool[idx % Math.max(1, quickPickPool.length)];

  if (!current) {
    return (
      <div className="nf-scroll-page" style={{ padding: '140px 68px', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--nf-brand-font)', fontSize: 82 }}>Match</h1>
        <p style={{ fontSize: 28, color: 'var(--nf-secondary)' }}>Visit Home first to load titles for matching.</p>
        <button data-focusable="true" className="nf-btn-play accent" onClick={() => navigate({ name: 'home' })}>Go Home</button>
      </div>
    );
  }

  return (
    <div className="nf-scroll-page no-scrollbar" style={{ padding: '120px 68px 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--nf-brand-font)', fontSize: 76 }}>Match · Movie Night</h1>
      <div style={{ display: 'flex', gap: 48, background: 'var(--nf-surface)', border: '2px solid var(--nf-divider)', borderRadius: 20, padding: 36, maxWidth: 1180, width: '100%' }}>
        <img src={current.poster || current.background} alt={current.name} style={{ width: 320, height: 470, objectFit: 'cover', borderRadius: 12 }} />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 52 }}>{current.name}</h2>
          <div style={{ fontSize: 26, color: 'var(--nf-secondary)' }}>
            {current.releaseInfo} {current.imdbRating ? `· IMDb ${current.imdbRating}` : ''}
          </div>
          <p style={{ margin: 0, fontSize: 26, lineHeight: 1.4, color: 'var(--nf-secondary)' }}>{current.description}</p>
          <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
            <button
              data-focusable="true"
              className="nf-btn-secondary"
              onClick={() => setIdx((i) => i + 1)}
            >
              ✕ Skip
            </button>
            <button
              data-focusable="true"
              className="nf-btn-play accent"
              onClick={() => {
                setLiked((l) => [current, ...l]);
                showToast(`Matched "${current.name}"!`);
                setIdx((i) => i + 1);
              }}
            >
              ♥ Like
            </button>
            <button
              data-focusable="true"
              className="nf-btn-secondary"
              onClick={() => navigate({ name: 'detail', id: current.id, type: current.type, preview: current })}
            >
              Details
            </button>
          </div>
        </div>
      </div>

      {liked.length > 0 && (
        <div style={{ width: '100%', maxWidth: 1180 }}>
          <h3 style={{ fontSize: 30, margin: '0 0 16px' }}>Liked ({liked.length})</h3>
          <div style={{ display: 'flex', gap: 18, overflowX: 'auto' }}>
            {liked.map((m) => (
              <button
                key={m.id}
                data-focusable="true"
                onClick={() => navigate({ name: 'stream', id: m.id, type: m.type, title: m.name, videoId: m.id })}
                className="nf-poster-card"
                style={{ width: 170, height: 250, flexShrink: 0 }}
              >
                <img src={m.poster} alt={m.name} className="nf-poster-img" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
