import React, { useEffect, useRef, useState } from 'react';
import { MetaPreview } from '../types/models';
import { useApp } from '../store/AppContext';
import { Icon, Top10NumeralSvg } from './NotflixIcons';
import { t } from '../services/i18n';
import { pointerGuard } from '../platform/remote';

const OPENING_MS_MAP = {
  INSTANT: 150,
  NORMAL: 1200,
  SLOW: 2000,
};

function computeEndsAt(runtimeMinutes?: number): string | null {
  if (!runtimeMinutes || runtimeMinutes <= 0) return null;
  const end = new Date(Date.now() + runtimeMinutes * 60000);
  return end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

interface PosterRowProps {
  title: string;
  items: MetaPreview[];
  variant?: 'poster' | 'cw' | 'top10';
  onPlay: (item: MetaPreview) => void;
  onDetails: (item: MetaPreview) => void;
  onSeeAll?: () => void;
}

export function PosterRow({
  title,
  items,
  variant = 'poster',
  onPlay,
  onDetails,
  onSeeAll,
}: PosterRowProps) {
  const { settings, isInLibrary, toggleLibrary, isWatched, toggleWatched, hideTitle, sound } = useApp();
  const lang = settings.appearance.language;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [brokenPosters, setBrokenPosters] = useState<Record<string, boolean>>({});
  const expandTimer = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardOpenDelay = OPENING_MS_MAP[settings.appearance.cardOpening] ?? 1200;

  useEffect(() => {
    return () => {
      if (expandTimer.current) window.clearTimeout(expandTimer.current);
    };
  }, []);

  const scheduleExpand = (itemId: string) => {
    if (variant === 'cw') return;
    if (expandTimer.current) window.clearTimeout(expandTimer.current);
    expandTimer.current = window.setTimeout(() => {
      setExpandedId(itemId);
    }, settings.appearance.reduceHomeMotion ? 150 : cardOpenDelay);
  };

  const cancelExpand = (itemId?: string) => {
    if (expandTimer.current) {
      window.clearTimeout(expandTimer.current);
      expandTimer.current = null;
    }
    if (!itemId || expandedId === itemId) {
      setExpandedId(null);
    }
  };

  if (items.length === 0) return null;

  return (
    <section className="nf-row" aria-label={title}>
      <div className="nf-row-header">
        <h2 className="nf-row-title">{title}</h2>
        {onSeeAll && (
          <button
            className="nf-row-see-all"
            data-focusable="true"
            onClick={() => {
              sound('select');
              onSeeAll();
            }}
          >
            See all ›
          </button>
        )}
      </div>

      <div
        ref={trackRef}
        className="nf-row-track no-scrollbar"
        onMouseLeave={() => cancelExpand()}
      >
        {items.map((item, idx) => {
          const isExpanded = expandedId === item.id;
          const watched = isWatched(item.id);
          const inLib = isInLibrary(item.id);
          const ratingStr =
            typeof item.imdbRating === 'number'
              ? item.imdbRating.toFixed(1)
              : item.imdbRating;
          const ratingSrc = item.ratingSource || 'IMDb';
          const endsAt = settings.layout.showEndTimeOnCard ? computeEndsAt(item.runtimeMinutes) : null;
          const imageSrc = variant === 'cw' ? item.background || item.poster : item.poster || item.background;

          const cardContent = isExpanded ? (
            <div
              className="nf-expanded-card"
              onMouseLeave={() => cancelExpand(item.id)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || e.keyCode === 461) {
                  e.stopPropagation();
                  cancelExpand(item.id);
                }
              }}
            >
              <div
                className="nf-expanded-media"
                onClick={() => {
                  sound('select');
                  onDetails(item);
                }}
              >
                <img
                  src={item.background || item.poster}
                  alt={item.name}
                  loading="eager"
                />
                <div className="nf-expanded-media-scrim" />
                <div className="nf-expanded-logo-wrap">
                  {item.logo ? (
                    <img src={item.logo} alt={item.name} className="nf-expanded-logo" />
                  ) : (
                    <div className="nf-expanded-title-fallback">{item.name}</div>
                  )}
                </div>
              </div>

              <div className="nf-expanded-body">
                <div className="nf-expanded-actions">
                  <button
                    className="nf-circle-btn primary"
                    data-focusable="true"
                    aria-label="Play"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      onPlay(item);
                    }}
                  >
                    <Icon.Play size={28} />
                  </button>
                  <button
                    className="nf-circle-btn"
                    data-focusable="true"
                    aria-label="More information"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      onDetails(item);
                    }}
                  >
                    <Icon.Info size={26} />
                  </button>
                  <button
                    className={`nf-circle-btn ${inLib ? 'active' : ''}`}
                    data-focusable="true"
                    aria-label={inLib ? 'Remove from My list' : 'Add to My list'}
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      toggleLibrary(item);
                    }}
                  >
                    {inLib ? <Icon.Check size={26} /> : <Icon.Plus size={26} />}
                  </button>
                  <button
                    className={`nf-circle-btn ${watched ? 'active' : ''}`}
                    data-focusable="true"
                    aria-label={watched ? 'Mark unwatched' : 'Mark watched'}
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      toggleWatched(item);
                    }}
                  >
                    <Icon.Eye size={24} />
                  </button>
                  <button
                    className="nf-circle-btn"
                    data-focusable="true"
                    aria-label="Hide this title"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      cancelExpand(item.id);
                      hideTitle(item);
                    }}
                  >
                    <Icon.EyeOff size={24} />
                  </button>
                  <button
                    className="nf-expanded-more-btn"
                    data-focusable="true"
                    aria-label="Details"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound('select');
                      onDetails(item);
                    }}
                  >
                    <Icon.More size={28} />
                  </button>
                </div>

                <div className="nf-expanded-meta-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {ratingStr && (
                      <span className="nf-expanded-imdb-pill">
                        <b>{ratingSrc}</b> {ratingStr}
                      </span>
                    )}
                    {item.releaseInfo && <span>{item.releaseInfo}</span>}
                    {item.runtimeMinutes ? <span>· {item.runtimeMinutes} min</span> : null}
                  </div>
                  {endsAt && <span>{t(lang, 'endsAt', { time: endsAt })}</span>}
                </div>

                {item.genres && item.genres.length > 0 && (
                  <div className="nf-expanded-genres">{item.genres.slice(0, 3).join(' · ')}</div>
                )}

                {item.description && (
                  <div className="nf-expanded-overview">{item.description}</div>
                )}
              </div>
            </div>
          ) : (
            <button
              className={`nf-poster-card ${variant === 'cw' ? 'cw' : ''} ${watched ? 'watched' : ''}`}
              data-focusable="true"
              aria-label={item.name}
              onFocus={(e) => {
                sound('focus');
                e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                scheduleExpand(item.id);
              }}
              onBlur={() => {
                if (expandTimer.current) window.clearTimeout(expandTimer.current);
              }}
              onMouseEnter={() => {
                if (!pointerGuard.shouldIgnoreHover()) scheduleExpand(item.id);
              }}
              onClick={() => {
                if (pointerGuard.shouldIgnoreDuplicateClick()) return;
                sound('select');
                onDetails(item);
              }}
            >
              {imageSrc && !brokenPosters[item.id] ? (
                <img
                  src={imageSrc}
                  alt={item.name}
                  className="nf-poster-img"
                  loading="lazy"
                  onError={() => setBrokenPosters((prev) => ({ ...prev, [item.id]: true }))}
                />
              ) : (
                <div className="nf-poster-fallback">{item.name}</div>
              )}

              {ratingStr && settings.layout.showImdbRatings && variant !== 'cw' && (
                <span className="nf-rating-badge">
                  <span className={ratingSrc === 'IMDb' ? 'src-imdb' : 'src-tmdb'}>{ratingSrc}</span>
                  <span>{ratingStr}</span>
                </span>
              )}

              {item.hasNewEpisode && <span className="nf-new-badge">NEW</span>}

              {variant === 'cw' && (
                <div className="nf-cw-scrim">
                  <div className="nf-cw-title">{item.name}</div>
                  {item.releaseInfo && <div className="nf-cw-sub">{item.releaseInfo}</div>}
                </div>
              )}

              {typeof item.progress === 'number' && item.progress > 0 && (
                <div className="nf-progress-track">
                  <div className="nf-progress-fill" style={{ width: `${Math.min(100, item.progress * 100)}%` }} />
                </div>
              )}
            </button>
          );

          if (variant === 'top10') {
            return (
              <div key={item.id} className="nf-top10-slot">
                <Top10NumeralSvg rank={item.rank || idx + 1} />
                <div className="nf-poster-slot" style={{ zIndex: isExpanded ? 20 : 2 }}>
                  {cardContent}
                </div>
              </div>
            );
          }

          return (
            <div key={item.id} className="nf-poster-slot">
              {cardContent}
            </div>
          );
        })}
      </div>
    </section>
  );
}
