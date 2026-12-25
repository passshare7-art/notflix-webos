import React, { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { TopNavShell } from './components/TopNavShell';
import { QuickPickModal } from './components/QuickPickModal';
import { IntroSplash } from './components/IntroSplash';
import { AmbientMode } from './components/AmbientMode';
import { ProfileScreen } from './screens/ProfileScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SearchScreen } from './screens/SearchScreen';
import { DetailScreen } from './screens/DetailScreen';
import { StreamScreen } from './screens/StreamScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { AddonManagerScreen } from './screens/AddonManagerScreen';
import { DownloadsScreen } from './screens/DownloadsScreen';
import { CategorySeeAllScreen } from './screens/CategorySeeAllScreen';
import { CastDetailScreen } from './screens/CastDetailScreen';
import { MatchScreen } from './screens/MatchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { PlayerScreen } from './screens/PlayerScreen';
import { findNextFocusable, mapKeyToRemoteAction, pointerGuard } from './platform/remote';
import { exitApp } from './platform/webos';
import { t } from './services/i18n';

function AppShell() {
  const {
    route,
    navigate,
    goBack,
    settings,
    toast,
    showToast,
    quickPickOpen,
    setQuickPickOpen,
    quickPickPool,
    sound,
  } = useApp();

  const [showIntro, setShowIntro] = useState(() => settings.appearance.introEnabled);
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [stageTransform, setStageTransform] = useState('scale(1)');
  const lastBackTs = useRef(0);
  const idleTimer = useRef<number | null>(null);

  // Fit 1920x1080 logical canvas cleanly into any viewport (1280x720, 1920x1080, 3840x2160)
  useEffect(() => {
    const updateScale = () => {
      const sx = window.innerWidth / 1920;
      const sy = window.innerHeight / 1080;
      const scale = Math.min(sx, sy) * (settings.appearance.uiScalePercent / 100 || 1);
      // Keep canvas centered & fitted cleanly without clipping
      const fit = Math.min(sx, sy);
      setStageTransform(`translate(${(window.innerWidth - 1920 * fit) / 2}px, ${(window.innerHeight - 1080 * fit) / 2}px) scale(${fit})`);
      void scale;
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [settings.appearance.uiScalePercent]);

  // Ambient idle timer (disabled during video playback)
  useEffect(() => {
    if (!settings.appearance.ambientEnabled || route.name === 'player' || showIntro) {
      setAmbientOpen(false);
      return;
    }
    const resetIdle = () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      const ms = Math.max(1, settings.appearance.ambientTimeoutMinutes) * 60000;
      idleTimer.current = window.setTimeout(() => {
        if (quickPickPool.length > 0) setAmbientOpen(true);
      }, ms);
    };
    resetIdle();
    window.addEventListener('keydown', resetIdle);
    window.addEventListener('pointermove', resetIdle);
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      window.removeEventListener('keydown', resetIdle);
      window.removeEventListener('pointermove', resetIdle);
    };
  }, [settings.appearance.ambientEnabled, settings.appearance.ambientTimeoutMinutes, route.name, showIntro, quickPickPool.length]);

  // Global LG Magic Remote & D-Pad spatial navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showIntro || ambientOpen) return;
      if (route.name === 'player') return; // PlayerScreen handles its own remote keys

      const action = mapKeyToRemoteAction(e);
      if (!action) return;

      if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
        e.preventDefault();
        pointerGuard.markArrowKey();
        const modal = document.querySelector<HTMLElement>('[role="dialog"]');
        const scope: ParentNode = modal || document;
        const active = document.activeElement as HTMLElement | null;
        const next = findNextFocusable(active, action, scope);
        if (next) {
          sound('focus');
          next.focus({ preventScroll: false });
          next.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
        return;
      }

      if (action === 'MENU' && route.name === 'home') {
        e.preventDefault();
        setQuickPickOpen(!quickPickOpen);
        return;
      }

      if (action === 'BACK') {
        e.preventDefault();
        sound('back');
        if (goBack()) return;
        // Double-press Back to exit on root route (matching NotflixNavigationShell.kt)
        if (settings.layout.confirmExitEnabled) {
          const now = Date.now();
          if (now - lastBackTs.current < 2200) {
            exitApp();
          } else {
            lastBackTs.current = now;
            showToast(t(settings.appearance.language, 'pressBackAgain'), 2200);
          }
        } else {
          exitApp();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route.name, showIntro, ambientOpen, quickPickOpen, goBack, settings.layout.confirmExitEnabled, settings.appearance.language, showToast, sound]);

  const showTopNav = !['profiles', 'player'].includes(route.name);

  return (
    <div className="nf-app-root">
      <div className="nf-stage" style={{ transform: stageTransform }}>
        {showTopNav && <TopNavShell />}

        {route.name === 'profiles' && <ProfileScreen />}
        {route.name === 'home' && <HomeScreen />}
        {route.name === 'search' && <SearchScreen initialQuery={route.initialQuery} />}
        {route.name === 'discover' && <SearchScreen />}
        {route.name === 'library' && <LibraryScreen />}
        {route.name === 'downloads' && <DownloadsScreen />}
        {route.name === 'calendar' && <CalendarScreen />}
        {route.name === 'match' && <MatchScreen />}
        {route.name === 'addons' && <AddonManagerScreen />}
        {route.name === 'settings' && <SettingsScreen initialSection={route.initialSection} />}
        {route.name === 'detail' && <DetailScreen id={route.id} type={route.type} preview={route.preview} />}
        {route.name === 'stream' && (
          <StreamScreen
            id={route.id}
            type={route.type}
            title={route.title}
            videoId={route.videoId}
            season={route.season}
            episode={route.episode}
            episodeTitle={route.episodeTitle}
            meta={route.meta}
          />
        )}
        {route.name === 'category' && (
          <CategorySeeAllScreen
            title={route.title}
            addonBaseUrl={route.addonBaseUrl}
            type={route.type}
            catalogId={route.catalogId}
            initialItems={route.items}
          />
        )}
        {route.name === 'cast' && <CastDetailScreen personId={route.personId} personName={route.personName} />}
        {route.name === 'player' && (
          <PlayerScreen
            stream={route.stream}
            streams={route.streams}
            meta={route.meta}
            videoId={route.videoId}
            season={route.season}
            episode={route.episode}
            episodeTitle={route.episodeTitle}
            resumeMs={route.resumeMs}
          />
        )}

        <QuickPickModal
          onPlay={(item) => navigate({ name: 'stream', id: item.id, type: item.type, title: item.name, videoId: item.id })}
          onDetails={(item) => navigate({ name: 'detail', id: item.id, type: item.type, preview: item })}
        />

        {ambientOpen && <AmbientMode items={quickPickPool} onDismiss={() => setAmbientOpen(false)} />}
        {showIntro && <IntroSplash soundEnabled={settings.appearance.introSoundEnabled} onDone={() => setShowIntro(false)} />}
        {toast && <div className="nf-toast" role="status">{toast}</div>}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
