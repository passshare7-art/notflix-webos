import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchPersonDetail } from '../services/tmdb';
import { Icon } from '../components/NotflixIcons';
import { MetaPreview } from '../types/models';

export function CastDetailScreen({ personId, personName }: { personId?: number; personName: string }) {
  const { settings, navigate, goBack } = useApp();
  const [data, setData] = useState<{
    name: string;
    biography?: string;
    birthday?: string;
    placeOfBirth?: string;
    profilePath?: string;
    credits: MetaPreview[];
  } | null>(null);

  useEffect(() => {
    if (!personId || !settings.integrations.tmdbApiKey) return;
    fetchPersonDetail(settings.integrations.tmdbApiKey, personId, settings.appearance.language).then(setData);
  }, [personId, settings.integrations.tmdbApiKey, settings.appearance.language]);

  return (
    <div className="nf-scroll-page no-scrollbar" style={{ padding: '128px 68px 120px' }}>
      <div style={{ display: 'flex', gap: 40, alignItems: 'flex-start', marginBottom: 42 }}>
        <button data-focusable="true" className="nf-circle-btn" onClick={() => goBack()} aria-label="Back">
          <Icon.ArrowLeft size={26} />
        </button>
        {data?.profilePath ? (
          <img src={data.profilePath} alt={personName} style={{ width: 220, height: 220, borderRadius: '50%', objectFit: 'cover', border: '4px solid var(--nf-divider)' }} />
        ) : (
          <div style={{ width: 220, height: 220, borderRadius: '50%', background: 'var(--nf-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 78 }}>
            {personName.charAt(0)}
          </div>
        )}
        <div style={{ maxWidth: 1100 }}>
          <h1 style={{ margin: '0 0 12px', fontFamily: 'var(--nf-brand-font)', fontSize: 78 }}>{data?.name || personName}</h1>
          {(data?.birthday || data?.placeOfBirth) && (
            <div style={{ fontSize: 24, color: 'var(--nf-tertiary)', marginBottom: 14 }}>
              {[data?.birthday, data?.placeOfBirth].filter(Boolean).join(' · ')}
            </div>
          )}
          <p style={{ margin: 0, fontSize: 24, lineHeight: 1.45, color: 'var(--nf-secondary)', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {data?.biography || (settings.integrations.tmdbApiKey ? 'No biography available.' : 'Add a TMDB API key in Settings → Accounts to load full cast biographies and filmographies.')}
          </p>
        </div>
      </div>

      {data?.credits && data.credits.length > 0 && (
        <>
          <h2 style={{ fontSize: 34, margin: '0 0 22px' }}>Filmography</h2>
          <div className="nf-poster-grid-6" style={{ padding: 0 }}>
            {data.credits.map((item) => (
              <button
                key={`${item.type}:${item.id}`}
                data-focusable="true"
                className="nf-poster-card grid-card"
                onClick={() => navigate({ name: 'detail', id: item.id, type: item.type, preview: item })}
              >
                {item.poster ? <img src={item.poster} alt={item.name} className="nf-poster-img" /> : <div className="nf-poster-fallback">{item.name}</div>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
