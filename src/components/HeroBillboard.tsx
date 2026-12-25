import React, { useEffect, useState } from 'react';
import { MetaPreview } from '../types/models';
import { useApp } from '../store/AppContext';
import { t } from '../services/i18n';
import { Icon, NotflixWordmark } from './NotflixIcons';

const ROTATE_MS = 10000;

export function HeroBillboard({
  items,
  onPlay,
  onDetails,
}: {
  items: MetaPreview[];
  onPlay: (item: MetaPreview) => void;
  onDetails: (item: MetaPreview) => void;
}) {
  const { settings, sound } = useApp();
  const lang = settings.appearance.language;
  const featured = items.slice(0, 6);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (featured.length <= 1 || settings.appearance.reduceHomeMotion) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % featured.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [featured.length, settings.appearance.reduceHomeMotion]);

  if (featured.length === 0) {
    return <div className="nf-hero nf-skeleton" style={{ borderRadius: 0 }} />;
  }

  const current = featured[idx % featured.length];
  const artwork = current.background || current.poster;
  const ratingText =
    typeof current.imdbRating === 'number'
      ? current.imdbRating.toFixed(1)
      : current.imdbRating;
  const ratingSrc = current.ratingSource || 'IMDb';
  const runtimeStr = current.runtimeMinutes ? `${current.runtimeMinutes} min` : current.runtime;
  const kickerType = current.type === 'series' ? 'SERIES' : 'FILM';

  return (
    <section className="nf-hero" aria-label={`Featured: ${current.name}`}>
      {artwork && (
        <img
          key={current.id}
          src={artwork}
          alt={current.name}
          className="nf-hero-backdrop"
          loading="eager"
        />
      )}
      <div className="nf-hero-scrim-h" />
      <div className="nf-hero-scrim-v" />

      <div className="nf-hero-copy" key={`copy-${current.id}`}>
        <div className="nf-hero-kicker">
          <NotflixWordmark height={24} />
          <span>{kickerType}</span>
        </div>

        {current.logo ? (
          <img
            src={current.logo}
            alt={current.name}
            className="nf-hero-logo"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <h1 className="nf-hero-title">{current.name}</h1>
        )}

        <div className="nf-hero-meta">
          {ratingText && (settings.layout.showImdbRatings || ratingSrc !== 'IMDb') && (
            <span>
              <span className="nf-hero-rating-src">{ratingSrc}</span> {ratingText}
            </span>
          )}
          {(current.releaseInfo || current.year) && (
            <span>{current.releaseInfo || current.year}</span>
          )}
          {runtimeStr && <span>· {runtimeStr}</span>}
        </div>

        {current.genres && current.genres.length > 0 && (
          <div className="nf-hero-genres">{current.genres.slice(0, 3).join(' · ')}</div>
        )}

        {current.description && (
          <p className="nf-hero-overview">{current.description}</p>
        )}

        <div className="nf-hero-actions">
          <button
            className="nf-btn-play"
            data-focusable="true"
            data-hero-play="true"
            onClick={() => {
              sound('select');
              onPlay(current);
            }}
          >
            <Icon.Play size={30} />
            <span>{t(lang, 'play')}</span>
          </button>
          <button
            className="nf-btn-secondary"
            data-focusable="true"
            onClick={() => {
              sound('select');
              onDetails(current);
            }}
          >
            <Icon.Info size={30} />
            <span>{t(lang, 'moreInfo')}</span>
          </button>
        </div>
      </div>

      {featured.length > 1 && (
        <div className="nf-hero-indicators" role="tablist" aria-label="Featured items">
          {featured.map((item, i) => (
            <button
              key={item.id}
              className={`nf-hero-dot ${i === idx % featured.length ? 'active' : ''}`}
              aria-label={`Show ${item.name}`}
              onClick={() => setIdx(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
