import React, { useState } from 'react';
import { useApp } from '../store/AppContext';
import { t } from '../services/i18n';
import { NotflixWordmark, KidsLogo } from './NotflixIcons';
import { AppRoute } from '../types/models';

interface NavEntry {
  key: string;
  label: string;
  route: AppRoute;
  match: string[];
}

export function TopNavShell({ solid = false }: { solid?: boolean }) {
  const {
    route,
    navigate,
    settings,
    activeProfile,
    profiles,
    isKidsMode,
    setQuickPickOpen,
    sound,
  } = useApp();
  const lang = settings.appearance.language;
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const items: NavEntry[] = [
    { key: 'home', label: t(lang, 'navHome'), route: { name: 'home' }, match: ['home'] },
    ...(settings.layout.showDiscoverInNav
      ? [{ key: 'discover', label: t(lang, 'navDiscover'), route: { name: 'discover' } as AppRoute, match: ['discover'] }]
      : []),
    { key: 'search', label: t(lang, 'navSearch'), route: { name: 'search' }, match: ['search'] },
    { key: 'library', label: t(lang, 'navMyList'), route: { name: 'library' }, match: ['library'] },
    { key: 'downloads', label: t(lang, 'navDownloads'), route: { name: 'downloads' }, match: ['downloads'] },
    { key: 'calendar', label: t(lang, 'navCalendar'), route: { name: 'calendar' }, match: ['calendar'] },
    { key: 'settings', label: t(lang, 'navSettings'), route: { name: 'settings' }, match: ['settings', 'addons'] },
  ];

  // Classic Nuvio Sidebar when user switches Appearance -> Nuvio
  if (settings.appearance.mode === 'nuvio') {
    return (
      <nav className="nuvio-sidebar" aria-label="Primary navigation">
        <div style={{ padding: '6px 18px 22px' }}>
          <img
            src="./assets/img/app_logo_wordmark.png"
            alt="Nuvio"
            style={{ height: 40, objectFit: 'contain' }}
          />
        </div>
        {items.map((item) => {
          const active = item.match.includes(route.name);
          return (
            <button
              key={item.key}
              data-focusable="true"
              className={`nuvio-sidebar-item ${active ? 'active' : ''}`}
              onClick={() => {
                sound('select');
                navigate(item.route);
              }}
            >
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          data-focusable="true"
          className="nuvio-sidebar-item"
          style={{ marginTop: 'auto' }}
          onClick={() => {
            sound('select');
            navigate({ name: 'profiles' });
          }}
        >
          <span>{activeProfile.name}</span>
        </button>
      </nav>
    );
  }

  return (
    <>
      <header className={`nf-topbar ${solid || route.name !== 'home' ? 'solid' : ''}`} data-nav-zone="topbar">
        <div className="nf-topbar-left">
          <button
            className="nf-brand-btn"
            data-focusable="true"
            aria-label="Notflix Home"
            onClick={() => {
              sound('select');
              navigate({ name: 'home' });
            }}
          >
            <NotflixWordmark height={42} />
          </button>

          {items.map((item) => {
            const active = item.match.includes(route.name);
            return (
              <button
                key={item.key}
                data-focusable="true"
                data-nav-id={`nav-${item.key}`}
                className={`nf-nav-item ${active ? 'active' : ''}`}
                onClick={() => {
                  sound('select');
                  navigate(item.route);
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="nf-topbar-right">
          {route.name === 'home' && (
            <button
              data-focusable="true"
              data-nav-id="nav-quick-pick"
              className="nf-nav-item nf-nav-quickpick"
              onClick={() => {
                sound('select');
                setQuickPickOpen(true);
              }}
            >
              {isKidsMode ? t(lang, 'quickPickKids') : t(lang, 'quickPick')}
            </button>
          )}
          <button
            data-focusable="true"
            data-nav-id="nav-profile"
            className="nf-nav-item"
            style={{ display: 'flex', alignItems: 'center', gap: 10 }}
            onClick={() => {
              sound('select');
              setProfileMenuOpen(true);
            }}
          >
            {isKidsMode ? <KidsLogo size={28} /> : <span>{activeProfile.name}</span>}
          </button>
        </div>
      </header>

      {profileMenuOpen && (
        <div
          className="nf-sidepanel-backdrop"
          onClick={() => setProfileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Profile Menu"
        >
          <div className="nf-sidepanel" onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-sidepanel-title">{activeProfile.name}</h2>
            <p style={{ color: 'var(--nf-secondary)', margin: '-12px 0 8px', fontSize: 24 }}>
              {isKidsMode ? 'KIDS profile (Age limit: TP)' : activeProfile.isPrimary ? 'Primary profile' : 'Profile'}
            </p>
            <button
              className="nf-panel-choice"
              data-focusable="true"
              autoFocus
              onClick={() => {
                setProfileMenuOpen(false);
                navigate({ name: 'addons' });
              }}
            >
              <span>Add-ons Manager</span>
              <span>›</span>
            </button>
            <button
              className="nf-panel-choice"
              data-focusable="true"
              onClick={() => {
                setProfileMenuOpen(false);
                navigate({ name: 'match' });
              }}
            >
              <span>Match (Party Swipe)</span>
              <span>›</span>
            </button>
            <button
              className="nf-panel-choice"
              data-focusable="true"
              onClick={() => {
                setProfileMenuOpen(false);
                setQuickPickOpen(true);
              }}
            >
              <span>{t(lang, 'quickPick')}</span>
              <span>›</span>
            </button>
            <button
              className="nf-panel-choice"
              data-focusable="true"
              onClick={() => {
                setProfileMenuOpen(false);
                navigate({ name: 'settings' });
              }}
            >
              <span>{t(lang, 'navSettings')}</span>
              <span>›</span>
            </button>
            <hr style={{ borderColor: 'var(--nf-divider)', width: '100%' }} />
            <button
              className="nf-panel-choice"
              data-focusable="true"
              onClick={() => {
                setProfileMenuOpen(false);
                navigate({ name: 'profiles' });
              }}
            >
              <span>{profiles.length > 1 ? 'Switch profile' : 'Manage profiles'}</span>
              <span>›</span>
            </button>
            <button
              className="nf-panel-choice"
              data-focusable="true"
              onClick={() => setProfileMenuOpen(false)}
            >
              <span>Close</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
