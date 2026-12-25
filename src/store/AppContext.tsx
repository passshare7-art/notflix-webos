import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Addon,
  AllSettings,
  AppRoute,
  CalendarEpisodeItem,
  CustomCollection,
  HiddenTitleEntry,
  MetaPreview,
  SavedLibraryItem,
  UserProfile,
  WatchedEntry,
  WatchLogEntry,
  WatchProgressItem,
} from '../types/models';
import {
  deleteProfileData,
  readJson,
  writeJson,
} from '../platform/storage';
import {
  DEFAULT_ADDON_URLS,
  canonicalizeAddonUrl,
  fetchManifest,
  isManifestFresh,
  placeholderAddon,
  sendTrackingAddonEvent,
} from '../services/addonApi';
import { isKidsAgeLimit } from '../services/ageRating';
import { playUiSound } from '../services/sound';
import { pingService } from '../platform/webos';

export const AVATAR_COLORS = ['#2A84E0', '#F5B82E', '#26B554', '#9452EB', '#E50914', '#F5761A'];

export const DEFAULT_SETTINGS: AllSettings = {
  appearance: {
    mode: 'notflix',
    accentPreset: 'RED',
    uiScalePercent: 100,
    font: 'INTER',
    amoledMode: false,
    cardSize: 'LARGE',
    cardOpening: 'NORMAL',
    reduceHomeMotion: false,
    introEnabled: true,
    introSoundEnabled: true,
    previewEnabled: true,
    previewSoundEnabled: false,
    uiSoundsEnabled: false,
    wikipediaEnabled: true,
    language: 'en',
    country: 'ES',
    ambientEnabled: true,
    ambientTimeoutMinutes: 10,
  },
  player: {
    engine: 'auto',
    aspectMode: 'ORIGINAL',
    playerButtons: ['AUDIO_SUBTITLES', 'EPISODES', 'NEXT_EPISODE', 'SPEED'],
    autoPlayMode: 'MANUAL',
    autoPlayRegex: '',
    autoPlayTimeoutSeconds: 15,
    autoPlayPriority: {
      addons: [],
      qualities: ['UHD_2160', 'FHD_1080', 'OTHER'],
      cachedOnly: false,
      audioLanguages: [],
      priority: 'QUALITY',
    },
    autoPlayNextEpisode: true,
    reuseLastLinkEnabled: true,
    reuseLastLinkHours: 168,
    nextEpisodeThresholdMode: 'PERCENTAGE',
    nextEpisodeThresholdPercent: 95,
    nextEpisodeThresholdMinutes: 2,
    stillWatchingEnabled: true,
    stillWatchingEpisodeThreshold: 3,
    postPlayRecommendationsEnabled: true,
    skipIntroEnabled: true,
    autoSkipTypes: [],
    nightModeEnabled: false,
    audioAmplificationDb: 0,
    sharpenEnabled: false,
    pauseOverlayEnabled: true,
    osdClockEnabled: true,
    statsHudEnabled: false,
    preferredAudioLanguage: 'en',
    secondaryAudioLanguage: '',
    subtitles: {
      preferredLanguage: 'en',
      secondaryLanguage: '',
      useForcedSubtitles: false,
      onlyPreferredLanguages: false,
      stripSdh: false,
      subtitlesOnRewind: false,
      sizePx: 42,
      verticalOffsetPct: 8,
      bold: false,
      textColor: '#FFFFFF',
      backgroundColor: '#000000',
      backgroundOpacity: 0.55,
      outlineEnabled: true,
      outlineColor: '#000000',
      syncOffsetSec: 0,
    },
  },
  layout: {
    heroEnabled: true,
    showImdbRatings: true,
    showTmdbRatings: true,
    showEndTimeOnCard: true,
    showTop10Row: true,
    showAiringThisWeek: true,
    showBecauseYouWatched: true,
    showContinueWatching: true,
    showMyListRow: true,
    showDiscoverInNav: false,
    hideUnreleasedContent: false,
    blurUnwatchedEpisodes: false,
    catalogOrderKeys: [],
    disabledCatalogKeys: [],
    confirmExitEnabled: true,
    rememberLastProfile: false,
    useSystemKeyboardInSearch: false,
  },
  integrations: {
    tmdbApiKey: '',
    tmdbEnabled: true,
    introDbBaseUrl: 'https://api.introdb.app',
    traktClientId: '',
    traktClientSecret: '',
    traktAccessToken: '',
    traktRefreshToken: '',
    traktUsername: '',
    traktExpiresAt: 0,
    simklClientId: '',
    simklAccessToken: '',
    simklUsername: '',
    mdbListApiKey: '',
    mdbListAccessToken: '',
    torboxApiKey: '',
    premiumizeApiKey: '',
    realDebridApiKey: '',
    debridEnabled: true,
    nuvioBackendUrl: '',
    nuvioAnonKey: '',
    nuvioAccessToken: '',
    nuvioUserEmail: '',
    parentalGuideEnabled: true,
    trackingAddonConsent: {},
  },
  mediaServers: [],
};

const DEFAULT_PROFILES: UserProfile[] = [
  {
    id: 1,
    name: 'Profile 1',
    avatarColorHex: '#2A84E0',
    isPrimary: true,
    usesPrimaryAddons: false,
    ageLimit: null,
    pinEnabled: false,
  },
];

interface AppContextValue {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  isKidsMode: boolean;
  switchProfile: (profileId: number) => void;
  createProfile: (name: string, color: string, isKids: boolean) => UserProfile;
  updateProfile: (profile: UserProfile) => void;
  deleteProfile: (profileId: number) => void;

  settings: AllSettings;
  updateSettings: (updater: (prev: AllSettings) => AllSettings) => void;

  route: AppRoute;
  history: AppRoute[];
  navigate: (next: AppRoute, replace?: boolean) => void;
  goBack: () => boolean;

  addons: Addon[];
  addonsLoading: boolean;
  installAddon: (url: string, consented?: boolean) => Promise<Addon>;
  removeAddon: (baseUrl: string) => void;
  toggleAddon: (baseUrl: string) => void;
  moveAddon: (baseUrl: string, dir: -1 | 1) => void;
  refreshAddons: () => Promise<void>;

  library: SavedLibraryItem[];
  isInLibrary: (id: string) => boolean;
  toggleLibrary: (item: MetaPreview) => void;

  progressMap: Record<string, WatchProgressItem>;
  saveProgress: (item: WatchProgressItem) => void;
  removeProgress: (contentKey: string) => void;

  watchedMap: Record<string, WatchedEntry>;
  isWatched: (id: string, season?: number, episode?: number) => boolean;
  toggleWatched: (item: MetaPreview, season?: number, episode?: number) => void;

  hiddenTitles: Record<string, HiddenTitleEntry>;
  hideTitle: (item: MetaPreview) => void;
  unhideTitle: (key: string) => void;

  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;

  collections: CustomCollection[];
  saveCollection: (c: CustomCollection) => void;
  deleteCollection: (id: string) => void;

  reminders: Record<string, CalendarEpisodeItem>;
  toggleReminder: (item: CalendarEpisodeItem) => void;

  watchLog: WatchLogEntry[];
  appendWatchLog: (entry: WatchLogEntry) => void;

  toast: string | null;
  showToast: (msg: string, ms?: number) => void;

  quickPickOpen: boolean;
  setQuickPickOpen: (open: boolean) => void;
  quickPickPool: MetaPreview[];
  setQuickPickPool: (items: MetaPreview[]) => void;

  serviceInfo: { ok: boolean; nodeVersion?: string; arch?: string };
  sound: (kind: 'focus' | 'select' | 'back') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function mergeSettings(raw: Partial<AllSettings> | null): AllSettings {
  if (!raw) return DEFAULT_SETTINGS;
  return {
    appearance: { ...DEFAULT_SETTINGS.appearance, ...(raw.appearance || {}) },
    player: {
      ...DEFAULT_SETTINGS.player,
      ...(raw.player || {}),
      autoPlayPriority: { ...DEFAULT_SETTINGS.player.autoPlayPriority, ...(raw.player?.autoPlayPriority || {}) },
      subtitles: { ...DEFAULT_SETTINGS.player.subtitles, ...(raw.player?.subtitles || {}) },
    },
    layout: { ...DEFAULT_SETTINGS.layout, ...(raw.layout || {}) },
    integrations: { ...DEFAULT_SETTINGS.integrations, ...(raw.integrations || {}) },
    mediaServers: Array.isArray(raw.mediaServers) ? raw.mediaServers : [],
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profiles, setProfiles] = useState<UserProfile[]>(() =>
    readJson<UserProfile[]>('profiles', DEFAULT_PROFILES)
  );
  const [activeProfileId, setActiveProfileId] = useState<number>(() =>
    readJson<number>('active_profile_id', 1)
  );

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0] || DEFAULT_PROFILES[0],
    [profiles, activeProfileId]
  );

  const [settings, setSettings] = useState<AllSettings>(() =>
    mergeSettings(readJson<Partial<AllSettings> | null>('settings', null, activeProfile.id))
  );

  const initialRoute = useMemo<AppRoute>(() => {
    const saved = readJson<Partial<AllSettings> | null>('settings', null, activeProfile.id);
    if (saved?.layout?.rememberLastProfile || profiles.length <= 1) {
      return { name: 'home' };
    }
    return { name: 'profiles' };
  }, []);

  const [history, setHistory] = useState<AppRoute[]>([initialRoute]);
  const route = history[history.length - 1];

  const [addons, setAddons] = useState<Addon[]>(() => {
    const stored = readJson<Addon[] | null>('addons', null, activeProfile.id);
    if (stored && stored.length > 0) return stored;
    return DEFAULT_ADDON_URLS.map(placeholderAddon);
  });
  const [addonsLoading, setAddonsLoading] = useState(false);

  const [library, setLibrary] = useState<SavedLibraryItem[]>(() =>
    readJson<SavedLibraryItem[]>('library', [], activeProfile.id)
  );
  const [progressMap, setProgressMap] = useState<Record<string, WatchProgressItem>>(() =>
    readJson<Record<string, WatchProgressItem>>('watch_progress', {}, activeProfile.id)
  );
  const [watchedMap, setWatchedMap] = useState<Record<string, WatchedEntry>>(() =>
    readJson<Record<string, WatchedEntry>>('watched_items', {}, activeProfile.id)
  );
  const [hiddenTitles, setHiddenTitles] = useState<Record<string, HiddenTitleEntry>>(() =>
    readJson<Record<string, HiddenTitleEntry>>('hidden_titles', {}, activeProfile.id)
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>('recent_searches', [], activeProfile.id)
  );
  const [collections, setCollections] = useState<CustomCollection[]>(() =>
    readJson<CustomCollection[]>('collections', [], activeProfile.id)
  );
  const [reminders, setReminders] = useState<Record<string, CalendarEpisodeItem>>(() =>
    readJson<Record<string, CalendarEpisodeItem>>('calendar_reminders', {}, activeProfile.id)
  );
  const [watchLog, setWatchLog] = useState<WatchLogEntry[]>(() =>
    readJson<WatchLogEntry[]>('watch_log', [], activeProfile.id)
  );

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [quickPickOpen, setQuickPickOpen] = useState(false);
  const [quickPickPool, setQuickPickPool] = useState<MetaPreview[]>([]);
  const [serviceInfo, setServiceInfo] = useState<{ ok: boolean; nodeVersion?: string; arch?: string }>({ ok: false });

  // Probe Luna JS service on startup
  useEffect(() => {
    pingService().then((res) => setServiceInfo(res));
  }, []);

  // Reload profile-scoped state when switching profile
  const loadProfileState = useCallback((pid: number, allProfiles: UserProfile[]) => {
    const prof = allProfiles.find((p) => p.id === pid);
    const addonOwner = prof?.usesPrimaryAddons ? 1 : pid;
    setSettings(mergeSettings(readJson<Partial<AllSettings> | null>('settings', null, pid)));
    const storedAddons = readJson<Addon[] | null>('addons', null, addonOwner);
    setAddons(storedAddons && storedAddons.length > 0 ? storedAddons : DEFAULT_ADDON_URLS.map(placeholderAddon));
    setLibrary(readJson<SavedLibraryItem[]>('library', [], pid));
    setProgressMap(readJson<Record<string, WatchProgressItem>>('watch_progress', {}, pid));
    setWatchedMap(readJson<Record<string, WatchedEntry>>('watched_items', {}, pid));
    setHiddenTitles(readJson<Record<string, HiddenTitleEntry>>('hidden_titles', {}, pid));
    setRecentSearches(readJson<string[]>('recent_searches', [], pid));
    setCollections(readJson<CustomCollection[]>('collections', [], pid));
    setReminders(readJson<Record<string, CalendarEpisodeItem>>('calendar_reminders', {}, pid));
    setWatchLog(readJson<WatchLogEntry[]>('watch_log', [], pid));
  }, []);

  // Persist changes
  useEffect(() => { writeJson('profiles', profiles); }, [profiles]);
  useEffect(() => { writeJson('active_profile_id', activeProfileId); }, [activeProfileId]);
  useEffect(() => { writeJson('settings', settings, activeProfile.id); }, [settings, activeProfile.id]);
  useEffect(() => {
    const owner = activeProfile.usesPrimaryAddons ? 1 : activeProfile.id;
    writeJson('addons', addons, owner);
  }, [addons, activeProfile.id, activeProfile.usesPrimaryAddons]);
  useEffect(() => { writeJson('library', library, activeProfile.id); }, [library, activeProfile.id]);
  useEffect(() => { writeJson('watch_progress', progressMap, activeProfile.id); }, [progressMap, activeProfile.id]);
  useEffect(() => { writeJson('watched_items', watchedMap, activeProfile.id); }, [watchedMap, activeProfile.id]);
  useEffect(() => { writeJson('hidden_titles', hiddenTitles, activeProfile.id); }, [hiddenTitles, activeProfile.id]);
  useEffect(() => { writeJson('recent_searches', recentSearches, activeProfile.id); }, [recentSearches, activeProfile.id]);
  useEffect(() => { writeJson('collections', collections, activeProfile.id); }, [collections, activeProfile.id]);
  useEffect(() => { writeJson('calendar_reminders', reminders, activeProfile.id); }, [reminders, activeProfile.id]);
  useEffect(() => { writeJson('watch_log', watchLog.slice(-2000), activeProfile.id); }, [watchLog, activeProfile.id]);

  // Apply appearance tokens to root DOM
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', settings.appearance.accentPreset);
    root.setAttribute('data-amoled', String(settings.appearance.amoledMode));
    root.setAttribute('data-font', settings.appearance.font);
    root.setAttribute('data-card-size', settings.appearance.cardSize);
    root.setAttribute('data-reduced-motion', String(settings.appearance.reduceHomeMotion));
    root.style.setProperty('--nf-ui-scale', String(settings.appearance.uiScalePercent / 100));
  }, [settings.appearance]);

  // Hydrate stale/placeholder addon manifests on mount or profile change
  const refreshAddons = useCallback(async () => {
    setAddonsLoading(true);
    try {
      const updated = await Promise.all(
        addons.map(async (a) => {
          try {
            const fresh = await fetchManifest(a.manifestUrl || a.baseUrl);
            return { ...fresh, enabled: a.enabled, customName: a.customName };
          } catch {
            return a;
          }
        })
      );
      setAddons(updated);
    } finally {
      setAddonsLoading(false);
    }
  }, [addons]);

  useEffect(() => {
    const needsFetch = addons.some((a) => !isManifestFresh(a));
    if (needsFetch) {
      Promise.all(
        addons.map(async (a) => {
          if (isManifestFresh(a)) return a;
          try {
            const fresh = await fetchManifest(a.manifestUrl || a.baseUrl);
            return { ...fresh, enabled: a.enabled, customName: a.customName };
          } catch {
            return a;
          }
        })
      ).then((next) => setAddons(next));
    }
  }, [activeProfile.id]);

  const showToast = useCallback((msg: string, ms = 2800) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const sound = useCallback(
    (kind: 'focus' | 'select' | 'back') => playUiSound(kind, settings.appearance.uiSoundsEnabled),
    [settings.appearance.uiSoundsEnabled]
  );

  const navigate = useCallback((next: AppRoute, replace = false) => {
    setHistory((prev) => {
      if (replace) return [...prev.slice(0, -1), next];
      // Prevent duplicating root tab history excessively
      const isRoot = ['home', 'search', 'library', 'downloads', 'calendar', 'match', 'settings', 'discover', 'profiles'].includes(next.name);
      if (isRoot && next.name === 'home') return [next];
      if (isRoot) return [prev[0]?.name === 'home' ? prev[0] : { name: 'home' }, next];
      return [...prev, next];
    });
  }, []);

  const goBack = useCallback((): boolean => {
    if (quickPickOpen) {
      setQuickPickOpen(false);
      return true;
    }
    let handled = false;
    setHistory((prev) => {
      if (prev.length > 1) {
        handled = true;
        return prev.slice(0, -1);
      }
      return prev;
    });
    return handled;
  }, [quickPickOpen]);

  const switchProfile = useCallback(
    (profileId: number) => {
      setActiveProfileId(profileId);
      loadProfileState(profileId, profiles);
      setHistory([{ name: 'home' }]);
    },
    [profiles, loadProfileState]
  );

  const createProfile = useCallback(
    (name: string, color: string, isKids: boolean): UserProfile => {
      const nextId = Math.max(1, ...profiles.map((p) => p.id)) + 1;
      const np: UserProfile = {
        id: nextId,
        name: name.trim() || `Profile ${nextId}`,
        avatarColorHex: color || AVATAR_COLORS[(nextId - 1) % AVATAR_COLORS.length],
        isPrimary: false,
        usesPrimaryAddons: true,
        ageLimit: isKids ? 'TP' : null,
        pinEnabled: false,
      };
      setProfiles((prev) => [...prev, np]);
      return np;
    },
    [profiles]
  );

  const updateProfile = useCallback((updated: UserProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  }, []);

  const deleteProfile = useCallback(
    (profileId: number) => {
      if (profileId === 1) return;
      deleteProfileData(profileId);
      setProfiles((prev) => {
        const next = prev.filter((p) => p.id !== profileId);
        if (activeProfileId === profileId && next.length > 0) {
          setActiveProfileId(next[0].id);
          loadProfileState(next[0].id, next);
        }
        return next;
      });
    },
    [activeProfileId, loadProfileState]
  );

  const updateSettings = useCallback((updater: (prev: AllSettings) => AllSettings) => {
    setSettings((prev) => updater(prev));
  }, []);

  const installAddon = useCallback(async (rawUrl: string, consented = false): Promise<Addon> => {
    const canon = canonicalizeAddonUrl(rawUrl);
    const addon = await fetchManifest(canon.manifestUrl);
    setAddons((prev) => {
      const exists = prev.some((a) => canonicalizeAddonUrl(a.baseUrl).baseUrl === canon.baseUrl);
      if (exists) {
        return prev.map((a) => (canonicalizeAddonUrl(a.baseUrl).baseUrl === canon.baseUrl ? addon : a));
      }
      return [...prev, addon];
    });
    if (consented) {
      updateSettings((s) => ({
        ...s,
        integrations: {
          ...s.integrations,
          trackingAddonConsent: { ...s.integrations.trackingAddonConsent, [addon.baseUrl]: true },
        },
      }));
    }
    return addon;
  }, [updateSettings]);

  const removeAddon = useCallback((baseUrl: string) => {
    setAddons((prev) => prev.filter((a) => a.baseUrl !== baseUrl));
  }, []);

  const toggleAddon = useCallback((baseUrl: string) => {
    setAddons((prev) => prev.map((a) => (a.baseUrl === baseUrl ? { ...a, enabled: !a.enabled } : a)));
  }, []);

  const moveAddon = useCallback((baseUrl: string, dir: -1 | 1) => {
    setAddons((prev) => {
      const idx = prev.findIndex((a) => a.baseUrl === baseUrl);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }, []);

  const isInLibrary = useCallback((id: string) => library.some((item) => item.id === id), [library]);

  const toggleLibrary = useCallback(
    (item: MetaPreview) => {
      const exists = library.some((l) => l.id === item.id);
      if (exists) {
        setLibrary((prev) => prev.filter((l) => l.id !== item.id));
        showToast(`Removed "${item.name}" from My list`);
        sendTrackingAddonEvent(addons, settings.integrations.trackingAddonConsent, 'library', 'libraryRemove', { id: item.id, type: item.type });
      } else {
        const entry: SavedLibraryItem = {
          id: item.id,
          type: item.type,
          name: item.name,
          poster: item.poster,
          posterShape: item.posterShape,
          background: item.background,
          description: item.description,
          releaseInfo: item.releaseInfo,
          imdbRating: item.imdbRating,
          genres: item.genres,
          addonBaseUrl: item.addonBaseUrl,
          logo: item.logo,
          addedAt: Date.now(),
        };
        setLibrary((prev) => [entry, ...prev]);
        showToast(`Added "${item.name}" to My list`);
        sendTrackingAddonEvent(addons, settings.integrations.trackingAddonConsent, 'library', 'libraryAdd', { id: item.id, type: item.type });
      }
    },
    [library, addons, settings.integrations.trackingAddonConsent, showToast]
  );

  const saveProgress = useCallback((item: WatchProgressItem) => {
    setProgressMap((prev) => ({ ...prev, [item.contentKey]: item }));
  }, []);

  const removeProgress = useCallback((contentKey: string) => {
    setProgressMap((prev) => {
      const next = { ...prev };
      delete next[contentKey];
      return next;
    });
  }, []);

  const watchedKey = (id: string, season?: number, episode?: number) =>
    season !== undefined && episode !== undefined ? `${id}:${season}:${episode}` : id;

  const isWatched = useCallback(
    (id: string, season?: number, episode?: number) => Boolean(watchedMap[watchedKey(id, season, episode)]),
    [watchedMap]
  );

  const toggleWatched = useCallback(
    (item: MetaPreview, season?: number, episode?: number) => {
      const key = watchedKey(item.id, season, episode);
      setWatchedMap((prev) => {
        const next = { ...prev };
        if (next[key]) {
          delete next[key];
          showToast(`Marked "${item.name}" unwatched`);
          sendTrackingAddonEvent(addons, settings.integrations.trackingAddonConsent, 'library', 'unwatched', { id: item.id, type: item.type });
        } else {
          next[key] = { contentKey: key, id: item.id, type: item.type, season, episode, watchedAt: Date.now() };
          showToast(`Marked "${item.name}" watched`);
          sendTrackingAddonEvent(addons, settings.integrations.trackingAddonConsent, 'library', 'watched', { id: item.id, type: item.type });
        }
        return next;
      });
    },
    [addons, settings.integrations.trackingAddonConsent, showToast]
  );

  const hideTitle = useCallback(
    (item: MetaPreview) => {
      const key = `${item.type}:${item.id}`;
      setHiddenTitles((prev) => ({ ...prev, [key]: { key, name: item.name, poster: item.poster, hiddenAt: Date.now() } }));
      showToast(`"${item.name}" hidden`);
    },
    [showToast]
  );

  const unhideTitle = useCallback((key: string) => {
    setHiddenTitles((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 12));
  }, []);

  const clearRecentSearches = useCallback(() => setRecentSearches([]), []);

  const saveCollection = useCallback((c: CustomCollection) => {
    setCollections((prev) => {
      const idx = prev.findIndex((x) => x.id === c.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = c;
        return next;
      }
      return [c, ...prev];
    });
  }, []);

  const deleteCollection = useCallback((id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const toggleReminder = useCallback(
    (item: CalendarEpisodeItem) => {
      setReminders((prev) => {
        const next = { ...prev };
        if (next[item.id]) {
          delete next[item.id];
          showToast(`Removed reminder for ${item.showTitle}`);
        } else {
          next[item.id] = item;
          showToast(`Reminder set for ${item.showTitle} S${item.season}E${item.episode}`);
        }
        return next;
      });
    },
    [showToast]
  );

  const appendWatchLog = useCallback((entry: WatchLogEntry) => {
    setWatchLog((prev) => [...prev.slice(-1999), entry]);
  }, []);

  const value: AppContextValue = {
    profiles,
    activeProfile,
    isKidsMode: isKidsAgeLimit(activeProfile.ageLimit),
    switchProfile,
    createProfile,
    updateProfile,
    deleteProfile,
    settings,
    updateSettings,
    route,
    history,
    navigate,
    goBack,
    addons,
    addonsLoading,
    installAddon,
    removeAddon,
    toggleAddon,
    moveAddon,
    refreshAddons,
    library,
    isInLibrary,
    toggleLibrary,
    progressMap,
    saveProgress,
    removeProgress,
    watchedMap,
    isWatched,
    toggleWatched,
    hiddenTitles,
    hideTitle,
    unhideTitle,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    collections,
    saveCollection,
    deleteCollection,
    reminders,
    toggleReminder,
    watchLog,
    appendWatchLog,
    toast,
    showToast,
    quickPickOpen,
    setQuickPickOpen,
    quickPickPool,
    setQuickPickPool,
    serviceInfo,
    sound,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
