import React, { useMemo, useState } from 'react';
import { MetaPreview } from '../types/models';
import { useApp } from '../store/AppContext';
import { t } from '../services/i18n';

type QuickPickFilter = 'SURPRISE' | 'SHORT' | 'TOP_RATED' | 'ANIMATION' | 'MY_LIST';

export function QuickPickModal({
  onPlay,
  onDetails,
}: {
  onPlay: (item: MetaPreview) => void;
  onDetails: (item: MetaPreview) => void;
}) {
  const {
    quickPickOpen,
    setQuickPickOpen,
    quickPickPool,
    library,
    isWatched,
    isKidsMode,
    settings,
    sound,
  } = useApp();
  const lang = settings.appearance.language;
  const [filter, setFilter] = useState<QuickPickFilter>('SURPRISE');
  const [seed, setSeed] = useState(0);

  const filters = useMemo<Array<{ id: QuickPickFilter; label: string }>>(() => {
    if (isKidsMode) {
      return [
        { id: 'SURPRISE', label: t(lang, 'surpriseMe') },
        { id: 'SHORT', label: t(lang, 'under90Kids') },
        { id: 'ANIMATION', label: t(lang, 'animation') },
        { id: 'MY_LIST', label: t(lang, 'unwatchedMyList') },
      ];
    }
    return [
      { id: 'SURPRISE', label: t(lang, 'surpriseMe') },
      { id: 'SHORT', label: t(lang, 'under100') },
      { id: 'TOP_RATED', label: t(lang, 'topRated') },
      { id: 'MY_LIST', label: t(lang, 'unwatchedMyList') },
    ];
  }, [isKidsMode, lang]);

  const candidates = useMemo(() => {
    const ratingVal = (m: MetaPreview) => (typeof m.imdbRating === 'number' ? m.imdbRating : parseFloat(String(m.imdbRating || '')));
    const recommendable = (m: MetaPreview) => {
      const r = ratingVal(m);
      return Number.isNaN(r) || r >= 6.0;
    };

    if (filter === 'MY_LIST') {
      return library.filter((l) => !isWatched(l.id));
    }
    if (filter === 'SHORT') {
      const maxMin = isKidsMode ? 90 : 100;
      const list = quickPickPool.filter((m) => recommendable(m) && (!m.runtimeMinutes || (m.runtimeMinutes >= 30 && m.runtimeMinutes <= maxMin)));
      return list.length > 0 ? list : quickPickPool;
    }
    if (filter === 'TOP_RATED') {
      const list = quickPickPool.filter((m) => ratingVal(m) >= 7.5);
      return list.length > 0 ? list : quickPickPool.filter(recommendable);
    }
    if (filter === 'ANIMATION') {
      const list = quickPickPool.filter((m) => (m.genres || []).some((g) => /anim|famil/i.test(g)));
      return list.length > 0 ? list : quickPickPool;
    }
    return quickPickPool.filter(recommendable);
  }, [filter, quickPickPool, library, isWatched, isKidsMode]);

  const picked = candidates.length > 0 ? candidates[(seed * 7 + 3) % candidates.length] : null;

  if (!quickPickOpen) return null;

  return (
    <div
      className="nf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'quickPick')}
      onClick={() => setQuickPickOpen(false)}
    >
      <div className="nf-quickpick-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="nf-quickpick-title">
          {isKidsMode ? t(lang, 'quickPickKids') : t(lang, 'quickPick')}
        </h2>

        <div className="nf-chip-row">
          {filters.map((f) => (
            <button
              key={f.id}
              data-focusable="true"
              className={`nf-chip ${filter === f.id ? 'active' : ''}`}
              onClick={() => {
                sound('select');
                setFilter(f.id);
                setSeed((s) => s + 1);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {picked ? (
          <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
            <img
              src={picked.poster || picked.background}
              alt={picked.name}
              style={{ width: 272, height: 400, objectFit: 'cover', borderRadius: 16, flexShrink: 0, background: 'var(--nf-surface)' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 52, fontWeight: 500 }}>{picked.name}</h3>
              <div style={{ color: 'var(--nf-secondary)', fontSize: 28, display: 'flex', gap: 14 }}>
                {picked.releaseInfo && <span>{picked.releaseInfo}</span>}
                {picked.runtimeMinutes ? <span>· {picked.runtimeMinutes} min</span> : null}
                {picked.imdbRating ? <span>· ★ {picked.imdbRating}</span> : null}
              </div>
              {picked.description && (
                <p style={{ margin: 0, color: 'var(--nf-secondary)', fontSize: 28, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {picked.description}
                </p>
              )}
              <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
                <button
                  className="nf-btn-play accent"
                  data-focusable="true"
                  autoFocus
                  onClick={() => {
                    sound('select');
                    setQuickPickOpen(false);
                    onPlay(picked);
                  }}
                >
                  {t(lang, 'playNow')}
                </button>
                <button
                  className="nf-btn-secondary"
                  data-focusable="true"
                  onClick={() => {
                    sound('select');
                    setQuickPickOpen(false);
                    onDetails(picked);
                  }}
                >
                  {t(lang, 'moreInfo')}
                </button>
                <button
                  className="nf-btn-secondary"
                  data-focusable="true"
                  onClick={() => {
                    sound('select');
                    setSeed((s) => s + 1);
                  }}
                >
                  {t(lang, 'anotherPick')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ color: 'var(--nf-secondary)', fontSize: 28, padding: '48px 0' }}>
            No matching titles in this filter yet. Try another pill!
          </div>
        )}
      </div>
    </div>
  );
}
