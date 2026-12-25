export type ContentType = 'movie' | 'series' | 'channel' | 'tv' | 'anime';

export type NotflixAccentPreset = 'RED' | 'BLUE' | 'GREEN' | 'PURPLE' | 'ORANGE' | 'PINK';
export type AppearanceMode = 'notflix' | 'nuvio';
export type AppFont = 'INTER' | 'DM_SANS' | 'OPEN_SANS';
export type CardSize = 'SMALL' | 'MEDIUM' | 'LARGE';
export type CardOpening = 'INSTANT' | 'NORMAL' | 'SLOW';
export type AgeLevel = 'TP' | 'A7' | 'A12' | 'A16' | 'A18' | 'X';
export type AutoPlayMode = 'MANUAL' | 'FIRST_STREAM' | 'REGEX_MATCH' | 'PRIORITY_LIST';
export type PriorityOrder = 'QUALITY' | 'LANGUAGE';
export type AspectMode =
  | 'ORIGINAL'
  | 'FULL_SCREEN'
  | 'STRETCH'
  | 'SLIGHT_ZOOM'
  | 'CINEMA_ZOOM'
  | 'VERTICAL_STRETCH'
  | 'HORIZONTAL_STRETCH';
export type NextEpisodeThresholdMode = 'PERCENTAGE' | 'MINUTES_BEFORE_END';
export type PlayerEngine = 'auto' | 'html5' | 'hls' | 'dash';

export type NotflixPlayerAction =
  | 'AUDIO_SUBTITLES'
  | 'EPISODES'
  | 'NEXT_EPISODE'
  | 'SPEED'
  | 'NIGHT_MODE'
  | 'SLEEP_TIMER'
  | 'SOURCES'
  | 'ASPECT'
  | 'STREAM_INFO'
  | 'CHAPTERS'
  | 'SKIP_SEGMENT'
  | 'SHARPEN'
  | 'PARTY'
  | 'ENGINE'
  | 'REPORT'
  | 'MORE';

export interface CatalogExtra {
  name: string;
  isRequired?: boolean;
  options?: string[];
  optionsLimit?: number;
}

export interface CatalogDescriptor {
  type: string;
  id: string;
  name?: string;
  extra?: CatalogExtra[];
}

export interface AddonResource {
  name: string;
  types?: string[];
  idPrefixes?: string[];
}

export interface AddonBehaviorHints {
  adult?: boolean;
  p2p?: boolean;
  configurable?: boolean;
  configurationRequired?: boolean;
  newEpisodeNotifications?: boolean;
}

export interface AddonManifest {
  id: string;
  version: string;
  name: string;
  description?: string;
  logo?: string;
  background?: string;
  types?: string[];
  idPrefixes?: string[];
  catalogs?: CatalogDescriptor[];
  resources?: Array<string | AddonResource>;
  behaviorHints?: AddonBehaviorHints;
}

export interface Addon {
  baseUrl: string;
  manifestUrl: string;
  manifest: AddonManifest;
  customName?: string;
  enabled: boolean;
  isPlaceholder?: boolean;
  cachedAt?: number;
}

export interface MetaLink {
  name: string;
  category: string;
  url?: string;
}

export interface MetaPreview {
  id: string;
  type: string;
  name: string;
  poster?: string;
  posterShape?: 'poster' | 'landscape' | 'square';
  background?: string;
  logo?: string;
  description?: string;
  releaseInfo?: string;
  year?: number;
  imdbRating?: number | string;
  ratingSource?: 'IMDb' | 'TMDB' | 'MDBList';
  genres?: string[];
  runtime?: string;
  runtimeMinutes?: number;
  ageRating?: string;
  cast?: string[];
  director?: string[];
  trailerStreams?: Array<{ title?: string; ytId: string }>;
  addonBaseUrl?: string;
  rank?: number;
  hasNewEpisode?: boolean;
  progress?: number;
  tmdbId?: number;
  imdbId?: string;
  originalLanguage?: string;
  voteCount?: number;
  status?: string;
}

export interface VideoEpisode {
  id: string;
  title?: string;
  name?: string;
  season?: number;
  episode?: number;
  number?: number;
  released?: string;
  firstAired?: string;
  overview?: string;
  description?: string;
  thumbnail?: string;
  runtime?: string;
  runtimeMinutes?: number;
  streams?: StreamItem[];
}

export interface MetaDetail extends MetaPreview {
  videos?: VideoEpisode[];
  credits?: CastMember[];
  directors?: CastMember[];
  networks?: Array<{ id: number; name: string; logo?: string }>;
  productionCompanies?: Array<{ id: number; name: string; logo?: string }>;
  collection?: { id: number; name: string; poster?: string; backdrop?: string };
  country?: string;
  language?: string;
  awards?: string;
  links?: MetaLink[];
  behaviorHints?: {
    defaultVideoId?: string;
    hasScheduledVideos?: boolean;
  };
  ratings?: ExternalRatings;
  moreLikeThis?: MetaPreview[];
  trailers?: Array<{ source: string; type: string; name?: string; official?: boolean; language?: string }>;
}

export interface CastMember {
  id?: number;
  name: string;
  character?: string;
  job?: string;
  profilePath?: string;
}

export interface ExternalRatings {
  imdb?: number;
  tmdb?: number;
  trakt?: number;
  letterboxd?: number;
  tomatoes?: number;
  tomatoesCertified?: boolean;
  audience?: number;
  metacritic?: number;
  mal?: number;
}

export interface StreamBehaviorHints {
  notWebReady?: boolean;
  bingeGroup?: string;
  countryWhitelist?: string[];
  proxyHeaders?: {
    request?: Record<string, string>;
    response?: Record<string, string>;
  };
  videoHash?: string;
  videoSize?: number;
  filename?: string;
  clearKeys?: string | Record<string, string> | Array<{ kid: string; k: string }>;
}

export interface StreamItem {
  id?: string;
  name?: string;
  title?: string;
  description?: string;
  url?: string;
  ytId?: string;
  infoHash?: string;
  fileIdx?: number;
  externalUrl?: string;
  sources?: string[];
  subtitles?: SubtitleItem[];
  behaviorHints?: StreamBehaviorHints;
  addonId?: string;
  addonName?: string;
  addonBaseUrl?: string;
  addonLogo?: string;
  resolvedHeaders?: Record<string, string>;
  clearKeys?: string;
  isServerStream?: boolean;
  isDebridCached?: boolean;
}

export interface SubtitleItem {
  id: string;
  url: string;
  lang: string;
  label?: string;
  addonName?: string;
  isExternal?: boolean;
  isForced?: boolean;
  isSdh?: boolean;
}

export interface SavedLibraryItem {
  id: string;
  type: string;
  name: string;
  poster?: string;
  posterShape?: 'poster' | 'landscape' | 'square';
  background?: string;
  description?: string;
  releaseInfo?: string;
  runtimeMinutes?: number;
  imdbRating?: number | string;
  genres?: string[];
  addonBaseUrl?: string;
  logo?: string;
  addedAt: number;
  listName?: string;
}

export interface WatchProgressItem {
  contentKey: string;
  id: string;
  type: string;
  name: string;
  poster?: string;
  background?: string;
  logo?: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  videoId?: string;
  positionMs: number;
  durationMs: number;
  progress: number;
  completed: boolean;
  updatedAt: number;
  source: 'local' | 'trakt_playback' | 'trakt_history' | 'simkl_playback' | 'remote_playback';
  lastStreamUrl?: string;
}

export interface WatchedEntry {
  contentKey: string;
  id: string;
  type: string;
  season?: number;
  episode?: number;
  videoId?: string;
  watchedAt: number;
}

export interface WatchLogEntry {
  epochHour: number;
  type: string;
  contentId: string;
  season?: number;
  episode?: number;
  playedMs: number;
  name: string;
}

export interface HiddenTitleEntry {
  key: string;
  name: string;
  poster?: string;
  hiddenAt: number;
}

export interface CachedStreamLink {
  contentKey: string;
  url: string;
  streamName: string;
  addonName?: string;
  cachedAtMs: number;
  headers?: Record<string, string>;
  filename?: string;
  videoHash?: string;
  videoSize?: number;
  infoHash?: string;
  fileIdx?: number;
  bingeGroup?: string;
  contentLanguage?: string;
  year?: number;
  audioDelayMs?: number;
  clearKeys?: string;
}

export interface UserProfile {
  id: number;
  name: string;
  avatarColorHex: string;
  isPrimary: boolean;
  usesPrimaryAddons: boolean;
  avatarId?: string;
  ageLimit: AgeLevel | null;
  pinEnabled: boolean;
  localPinHash?: string;
}

export interface CalendarEpisodeItem {
  id: string;
  showId: string;
  showTitle: string;
  season: number;
  episode: number;
  episodeTitle: string;
  airDate: string; // YYYY-MM-DD
  airTimestamp: number;
  poster?: string;
  backdrop?: string;
  overview?: string;
  source: 'trakt' | 'local';
}

export interface SkipSegment {
  type: 'intro' | 'recap' | 'outro' | 'post_credits';
  startSec: number;
  endSec: number;
  provider: 'IntroDB' | 'Anime-Skip' | 'AniSkip';
}

export interface StreamAutoPlayPriorityConfig {
  addons: string[];
  qualities: Array<'UHD_2160' | 'FHD_1080' | 'OTHER'>;
  cachedOnly: boolean;
  audioLanguages: string[];
  priority: PriorityOrder;
}

export interface AppearanceSettings {
  mode: AppearanceMode;
  accentPreset: NotflixAccentPreset;
  uiScalePercent: number; // 60..130 step 5
  font: AppFont;
  amoledMode: boolean;
  cardSize: CardSize;
  cardOpening: CardOpening;
  reduceHomeMotion: boolean;
  introEnabled: boolean;
  introSoundEnabled: boolean;
  previewEnabled: boolean;
  previewSoundEnabled: boolean;
  uiSoundsEnabled: boolean;
  wikipediaEnabled: boolean;
  language: string;
  country: string;
  ambientEnabled: boolean;
  ambientTimeoutMinutes: number;
}

export interface SubtitleSettings {
  preferredLanguage: string;
  secondaryLanguage: string;
  useForcedSubtitles: boolean;
  onlyPreferredLanguages: boolean;
  stripSdh: boolean;
  subtitlesOnRewind: boolean;
  sizePx: number;
  verticalOffsetPct: number;
  bold: boolean;
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number;
  outlineEnabled: boolean;
  outlineColor: string;
  syncOffsetSec: number;
}

export interface PlayerSettings {
  engine: PlayerEngine;
  aspectMode: AspectMode;
  playerButtons: NotflixPlayerAction[];
  autoPlayMode: AutoPlayMode;
  autoPlayRegex: string;
  autoPlayTimeoutSeconds: number;
  autoPlayPriority: StreamAutoPlayPriorityConfig;
  autoPlayNextEpisode: boolean;
  reuseLastLinkEnabled: boolean;
  reuseLastLinkHours: number;
  nextEpisodeThresholdMode: NextEpisodeThresholdMode;
  nextEpisodeThresholdPercent: number;
  nextEpisodeThresholdMinutes: number;
  stillWatchingEnabled: boolean;
  stillWatchingEpisodeThreshold: number;
  postPlayRecommendationsEnabled: boolean;
  skipIntroEnabled: boolean;
  autoSkipTypes: Array<'intro' | 'recap' | 'outro'>;
  nightModeEnabled: boolean;
  audioAmplificationDb: number;
  sharpenEnabled: boolean;
  pauseOverlayEnabled: boolean;
  osdClockEnabled: boolean;
  statsHudEnabled: boolean;
  preferredAudioLanguage: string;
  secondaryAudioLanguage: string;
  subtitles: SubtitleSettings;
}

export interface LayoutSettings {
  heroEnabled: boolean;
  showImdbRatings: boolean;
  showTmdbRatings: boolean;
  showEndTimeOnCard: boolean;
  showTop10Row: boolean;
  showAiringThisWeek: boolean;
  showBecauseYouWatched: boolean;
  showContinueWatching: boolean;
  showMyListRow: boolean;
  showDiscoverInNav: boolean;
  hideUnreleasedContent: boolean;
  blurUnwatchedEpisodes: boolean;
  catalogOrderKeys: string[];
  disabledCatalogKeys: string[];
  confirmExitEnabled: boolean;
  rememberLastProfile: boolean;
  useSystemKeyboardInSearch: boolean;
}

export interface IntegrationSettings {
  tmdbApiKey: string;
  tmdbEnabled: boolean;
  introDbBaseUrl: string;
  traktClientId: string;
  traktClientSecret: string;
  traktAccessToken: string;
  traktRefreshToken: string;
  traktUsername: string;
  traktExpiresAt: number;
  simklClientId: string;
  simklAccessToken: string;
  simklUsername: string;
  mdbListApiKey: string;
  mdbListAccessToken: string;
  torboxApiKey: string;
  premiumizeApiKey: string;
  realDebridApiKey: string;
  debridEnabled: boolean;
  nuvioBackendUrl: string;
  nuvioAnonKey: string;
  nuvioAccessToken: string;
  nuvioUserEmail: string;
  parentalGuideEnabled: boolean;
  trackingAddonConsent: Record<string, boolean>;
}

export interface MediaServerConfig {
  id: string;
  type: 'jellyfin' | 'emby' | 'plex';
  name: string;
  baseUrl: string;
  accessToken: string;
  userId?: string;
  enabled: boolean;
}

export interface CustomCollection {
  id: string;
  name: string;
  items: MetaPreview[];
  createdAt: number;
}

export interface AllSettings {
  appearance: AppearanceSettings;
  player: PlayerSettings;
  layout: LayoutSettings;
  integrations: IntegrationSettings;
  mediaServers: MediaServerConfig[];
}

export type AppRoute =
  | { name: 'profiles' }
  | { name: 'home' }
  | { name: 'search'; initialQuery?: string }
  | { name: 'discover' }
  | { name: 'library' }
  | { name: 'downloads' }
  | { name: 'calendar' }
  | { name: 'match' }
  | { name: 'addons' }
  | { name: 'settings'; initialSection?: string }
  | { name: 'detail'; id: string; type: string; preview?: MetaPreview }
  | { name: 'stream'; id: string; type: string; title: string; videoId: string; season?: number; episode?: number; episodeTitle?: string; meta?: MetaDetail }
  | { name: 'player'; stream: StreamItem; streams: StreamItem[]; meta: MetaDetail; videoId: string; season?: number; episode?: number; episodeTitle?: string; resumeMs?: number }
  | { name: 'category'; title: string; addonBaseUrl?: string; type: string; catalogId?: string; items?: MetaPreview[] }
  | { name: 'cast'; personId?: number; personName: string; preferCrew?: boolean };
