import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { traktFetchCalendar } from '../services/integrations';
import { CalendarEpisodeItem } from '../types/models';

export function CalendarScreen() {
  const { settings, reminders, toggleReminder, navigate } = useApp();
  const [traktItems, setTraktItems] = useState<CalendarEpisodeItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const { traktClientId, traktAccessToken } = settings.integrations;
    if (!traktClientId || !traktAccessToken) return;
    setLoading(true);
    traktFetchCalendar(traktClientId, traktAccessToken, 30)
      .then((items) => {
        if (active) setTraktItems(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [settings.integrations.traktClientId, settings.integrations.traktAccessToken]);

  const combined = [...traktItems];
  Object.values(reminders).forEach((rem) => {
    if (!combined.some((c) => c.id === rem.id)) combined.push(rem);
  });
  combined.sort((a, b) => a.airTimestamp - b.airTimestamp);

  const grouped = new Map<string, CalendarEpisodeItem[]>();
  combined.forEach((item) => {
    const arr = grouped.get(item.airDate) || [];
    arr.push(item);
    grouped.set(item.airDate, arr);
  });

  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={{ padding: '128px 68px 120px' }}>
      <h1 style={{ margin: '0 0 10px', fontFamily: 'var(--nf-brand-font)', fontSize: 82 }}>Calendar</h1>
      <p style={{ margin: '0 0 36px', color: 'var(--nf-secondary)', fontSize: 26 }}>
        {settings.integrations.traktAccessToken
          ? 'Upcoming episodes from your Trakt account (next 30 days)'
          : 'Connect Trakt in Settings → Accounts for your personal release calendar'}
      </p>

      {loading && <div className="nf-skeleton" style={{ height: 220, width: 600 }} />}

      {!loading && combined.length === 0 && (
        <div style={{ background: 'var(--nf-surface)', border: '1px solid var(--nf-divider)', borderRadius: 14, padding: 40, maxWidth: 820 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 34 }}>No upcoming releases in the next 30 days</h2>
          <p style={{ margin: '0 0 24px', color: 'var(--nf-secondary)', fontSize: 25 }}>
            Connect your Trakt account to automatically track upcoming TV episodes and reminders.
          </p>
          <button
            data-focusable="true"
            className="nf-btn-play accent"
            onClick={() => navigate({ name: 'settings', initialSection: 'ACCOUNTS' })}
          >
            Connect Trakt
          </button>
        </div>
      )}

      {Array.from(grouped.entries()).map(([day, list]) => (
        <section key={day} style={{ marginBottom: 42 }}>
          <h2 style={{ fontSize: 32, color: 'var(--nf-text)', margin: '0 0 18px' }}>{day}</h2>
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
            {list.map((item) => {
              const saved = Boolean(reminders[item.id]);
              return (
                <div
                  key={item.id}
                  style={{
                    width: 300,
                    background: 'var(--nf-surface)',
                    borderRadius: 12,
                    border: '2px solid var(--nf-divider)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  {item.poster && (
                    <img src={item.poster} alt={item.showTitle} style={{ width: '100%', height: 340, objectFit: 'cover' }} />
                  )}
                  <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 24, fontWeight: 600 }}>{item.showTitle}</div>
                    <div style={{ fontSize: 21, color: 'var(--nf-accent)', fontWeight: 600 }}>
                      S{item.season}:E{item.episode} · {item.episodeTitle}
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                      <button
                        data-focusable="true"
                        className={`nf-chip ${saved ? 'active' : ''}`}
                        style={{ height: 48, fontSize: 19, padding: '0 16px' }}
                        onClick={() => toggleReminder(item)}
                      >
                        {saved ? '✓ Reminded' : 'Remind me'}
                      </button>
                      <button
                        data-focusable="true"
                        className="nf-chip"
                        style={{ height: 48, fontSize: 19, padding: '0 16px' }}
                        onClick={() => navigate({ name: 'detail', id: item.showId, type: 'series' })}
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
