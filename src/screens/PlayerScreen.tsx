import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import * as dashjs from 'dashjs';
import { useApp } from '../store/AppContext';
import { fetchSubtitles, sendTrackingAddonEvent } from '../services/addonApi';
import { fetchSkipSegments, traktScrobble } from '../services/integrations';
import { fetchSubtitleVtt } from '../platform/http';
import { detectStreamTransport, analyzeStreamCompatibility } from '../platform/codecs';
import { getActiveCue, parseSubtitles, SubtitleCue, formatLangLabel } from '../services/subtitles';
import { mapKeyToRemoteAction } from '../platform/remote';
import { setKeepAwake } from '../platform/webos';
import { t } from '../services/i18n';
import { Icon } from '../components/NotflixIcons';
import { AspectMode, MetaDetail, SkipSegment, StreamItem, SubtitleItem } from '../types/models';

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const ASPECTS: AspectMode[] = ['ORIGINAL', 'FULL_SCREEN', 'STRETCH', 'SLIGHT_ZOOM', 'CINEMA_ZOOM', 'VERTICAL_STRETCH', 'HORIZONTAL_STRETCH'];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function aspectStyle(mode: AspectMode): React.CSSProperties {
  switch (mode) {
    case 'FULL_SCREEN': return { objectFit: 'cover' };
    case 'STRETCH': return { objectFit: 'fill' };
    case 'SLIGHT_ZOOM': return { objectFit: 'contain', transform: 'scale(1.15)' };
    case 'CINEMA_ZOOM': return { objectFit: 'contain', transform: 'scale(1.33)' };
    case 'VERTICAL_STRETCH': return { objectFit: 'contain', transform: 'scaleY(1.22)' };
    case 'HORIZONTAL_STRETCH': return { objectFit: 'contain', transform: 'scaleX(1.22)' };
    default: return { objectFit: 'contain' };
  }
}

export function PlayerScreen({
  stream: initialStream,
  streams,
  meta,
  videoId,
  season,
  episode,
  episodeTitle,
  resumeMs = 0,
}: {
  stream: StreamItem;
  streams: StreamItem[];
  meta: MetaDetail;
  videoId: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  resumeMs?: number;
}) {
  const {
    addons,
    settings,
    updateSettings,
    saveProgress,
    appendWatchLog,
    navigate,
    goBack,
    showToast,
  } = useApp();
  const lang = settings.appearance.language;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<dashjs.MediaPlayerClass | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const hideTimer = useRef<number | null>(null);

  const [currentStream, setCurrentStream] = useState<StreamItem>(initialStream);
  const [paused, setPaused] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

  const [activePanel, setActivePanel] = useState<null | 'audio_subs' | 'episodes' | 'speed' | 'sleep' | 'sources' | 'aspect' | 'more'>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [aspectMode, setAspectMode] = useState<AspectMode>(settings.player.aspectMode);
  const [nightMode, setNightMode] = useState(settings.player.nightModeEnabled);
  const [statsOpen, setStatsOpen] = useState(settings.player.statsHudEnabled);
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepEndOfEpisode, setSleepEndOfEpisode] = useState(false);

  // Audio & subtitle tracks
  const [hlsAudioTracks, setHlsAudioTracks] = useState<Array<{ id: number; name: string; lang: string }>>([]);
  const [selectedAudioIdx, setSelectedAudioIdx] = useState<number>(0);
  const [subtitles, setSubtitles] = useState<SubtitleItem[]>(initialStream.subtitles || []);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [subCues, setSubCues] = useState<SubtitleCue[]>([]);
  const [subSyncOffset, setSubSyncOffset] = useState(settings.player.subtitles.syncOffsetSec);
  const [rewindSubUntil, setRewindSubUntil] = useState<number>(0);

  // Skip segments & Next episode / post-play
  const [skipSegments, setSkipSegments] = useState<SkipSegment[]>([]);
  const [skippedOnce, setSkippedOnce] = useState<Record<string, boolean>>({});
  const [nextEpCountdown, setNextEpCountdown] = useState<number | null>(null);
  const [consecutiveEpisodes, setConsecutiveEpisodes] = useState(1);
  const [stillWatchingOpen, setStillWatchingOpen] = useState(false);

  const contentKey = season !== undefined && episode !== undefined ? `${meta.id}:${season}:${episode}` : meta.id;
  const transport = detectStreamTransport(currentStream);
  const codecWarnings = useMemo(() => analyzeStreamCompatibility(currentStream), [currentStream]);

  // Next / Previous episode computation
  const sortedEpisodes = useMemo(() => {
    if (!meta.videos) return [];
    return [...meta.videos].sort((a, b) => (a.season ?? 1) - (b.season ?? 1) || (a.episode ?? a.number ?? 0) - (b.episode ?? b.number ?? 0));
  }, [meta.videos]);

  const currentEpIdx = sortedEpisodes.findIndex((e) => e.id === videoId);
  const nextEpisode = currentEpIdx >= 0 && currentEpIdx + 1 < sortedEpisodes.length ? sortedEpisodes[currentEpIdx + 1] : null;
  const prevEpisode = currentEpIdx > 0 ? sortedEpisodes[currentEpIdx - 1] : null;

  // Keep screen awake during playback
  useEffect(() => {
    setKeepAwake(true);
    return () => { setKeepAwake(false); };
  }, []);

  // Clock refresh
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-hide controls after 3000ms (matching upstream PlayerRuntimeControllerPlaybackEvents.kt:1162)
  const pokeControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!activePanel && !paused) setControlsVisible(false);
    }, 3500);
  };

  useEffect(() => {
    pokeControls();
    return () => { if (hideTimer.current) window.clearTimeout(hideTimer.current); };
  }, [paused, activePanel]);

  // Initialize playback engine (HTML5 native Starfish / hls.js / dash.js + ClearKey)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || transport === 'youtube') return;

    setErrorMsg(null);
    setBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (dashRef.current) {
      dashRef.current.reset();
      dashRef.current = null;
    }

    const url = currentStream.url || '';
    if (!url) {
      setErrorMsg('No playable stream URL.');
      setBuffering(false);
      return;
    }

    const useEngine = settings.player.engine;
    const isHls = useEngine === 'hls' || (useEngine === 'auto' && transport === 'hls');
    const isDash = useEngine === 'dash' || (useEngine === 'auto' && transport === 'dash');

    const applyResume = () => {
      if (resumeMs > 5000 && Number.isFinite(video.duration) && resumeMs / 1000 < video.duration - 15) {
        video.currentTime = resumeMs / 1000;
      }
    };

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        xhrSetup: (xhr) => {
          if (currentStream.resolvedHeaders) {
            Object.entries(currentStream.resolvedHeaders).forEach(([k, v]) => {
              try { xhr.setRequestHeader(k, v); } catch {}
            });
          }
        },
      });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const tracks = hls.audioTracks.map((tr, i) => ({ id: i, name: tr.name || tr.lang || `Audio ${i + 1}`, lang: tr.lang || '' }));
        setHlsAudioTracks(tracks);
        applyResume();
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else setErrorMsg(`HLS playback error: ${data.details}`);
        }
      });
    } else if (isDash) {
      const player = dashjs.MediaPlayer().create();
      dashRef.current = player;
      if (currentStream.clearKeys) {
        const clearkeysMap: Record<string, string> = {};
        currentStream.clearKeys.split(',').forEach((pair) => {
          const [kid, k] = pair.split(':');
          if (kid && k) clearkeysMap[kid] = k;
        });
        player.setProtectionData({ 'org.w3.clearkey': { clearkeys: clearkeysMap } });
      }
      player.initialize(video, url, true);
      player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, applyResume);
      player.on(dashjs.MediaPlayer.events.ERROR, (e: any) => {
        setErrorMsg(`DASH playback error: ${e?.error?.message || 'Unsupported stream'}`);
      });
    } else {
      // Direct MP4 / MKV / TS / WebM (webOS 25 hardware Starfish pipeline)
      video.src = url;
      video.onloadedmetadata = applyResume;
      video.play().catch(() => {});
    }

    // Tracking & Trakt scrobble start
    sendTrackingAddonEvent(addons, settings.integrations.trackingAddonConsent, 'player', 'start', { id: meta.id, type: meta.type, season, episode });
    if (settings.integrations.traktAccessToken && meta.id.startsWith('tt')) {
      traktScrobble(settings.integrations.traktClientId, settings.integrations.traktAccessToken, 'start', {
        type: meta.type === 'series' ? 'episode' : 'movie',
        imdbId: meta.id,
        progressPct: 0,
        season,
        episode,
      });
    }

    return () => {
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
      if (dashRef.current) { dashRef.current.reset(); dashRef.current = null; }
    };
  }, [currentStream.url, settings.player.engine]);

  // Fetch external subtitles + Skip Intro segments
  useEffect(() => {
    let active = true;
    fetchSubtitles(addons, meta.type, videoId, {
      videoHash: currentStream.behaviorHints?.videoHash,
      videoSize: currentStream.behaviorHints?.videoSize,
      filename: currentStream.behaviorHints?.filename,
    }).then((fetched) => {
      if (!active) return;
      const merged = [...(currentStream.subtitles || []), ...fetched];
      setSubtitles(merged);
      const pref = settings.player.subtitles.preferredLanguage.toLowerCase();
      const autoSub = merged.find((s) => s.lang.toLowerCase().startsWith(pref));
      if (autoSub && !settings.player.subtitles.subtitlesOnRewind) {
        loadSubtitle(autoSub);
      }
    });

    if (settings.player.skipIntroEnabled) {
      fetchSkipSegments({
        introDbBaseUrl: settings.integrations.introDbBaseUrl,
        imdbId: meta.id.startsWith('tt') ? meta.id : undefined,
        season,
        episode,
        isMovie: meta.type !== 'series',
      }).then((segs) => {
        if (active) setSkipSegments(segs);
      });
    }

    return () => { active = false; };
  }, [videoId]);

  const loadSubtitle = async (sub: SubtitleItem | null) => {
    if (!sub) {
      setActiveSubId(null);
      setSubCues([]);
      return;
    }
    try {
      const raw = await fetchSubtitleVtt(sub.url);
      const cues = parseSubtitles(raw, settings.player.subtitles.stripSdh);
      setActiveSubId(sub.id);
      setSubCues(cues);
      showToast(`Subtitles: ${formatLangLabel(sub.lang)} (${cues.length} cues)`);
    } catch {
      showToast('Could not load subtitle track');
    }
  };

  // Web Audio Night Mode DRC + Gain
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!nightMode && settings.player.audioAmplificationDb === 0) {
      if (compressorRef.current) compressorRef.current.ratio.value = 1;
      if (gainRef.current) gainRef.current.gain.value = 1;
      return;
    }
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        const src = ctx.createMediaElementSource(video);
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -24;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.005;
        comp.release.value = 0.18;
        const gain = ctx.createGain();
        src.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        compressorRef.current = comp;
        gainRef.current = gain;
      }
      if (compressorRef.current) compressorRef.current.ratio.value = nightMode ? 8 : 1;
      if (gainRef.current) {
        const db = (nightMode ? 4 : 0) + settings.player.audioAmplificationDb;
        gainRef.current.gain.value = Math.pow(10, db / 20);
      }
    } catch {
      // Cross-origin video without CORS headers cannot attach Web Audio node; playback continues unaffected
    }
  }, [nightMode, settings.player.audioAmplificationDb]);

  // Sleep Timer fade-out over final 10s
  useEffect(() => {
    if (!sleepEndAt) return;
    const id = window.setInterval(() => {
      const rem = (sleepEndAt - Date.now()) / 1000;
      const v = videoRef.current;
      if (rem <= 0) {
        if (v) { v.pause(); v.volume = 1; }
        setSleepEndAt(null);
        showToast('Sleep timer ended — playback paused');
      } else if (rem <= 10 && v) {
        v.volume = Math.max(0, rem / 10);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [sleepEndAt]);

  // Persist watch progress periodically
  useEffect(() => {
    if (duration <= 0) return;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (!v) return;
      const pct = v.currentTime / duration;
      saveProgress({
        contentKey,
        id: meta.id,
        type: meta.type,
        name: meta.name,
        poster: meta.poster,
        background: meta.background,
        logo: meta.logo,
        season,
        episode,
        episodeTitle,
        videoId,
        positionMs: v.currentTime * 1000,
        durationMs: duration * 1000,
        progress: pct,
        completed: pct >= 0.85,
        updatedAt: Date.now(),
        source: 'local',
        lastStreamUrl: currentStream.url,
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [duration, contentKey]);

  // Up Next countdown trigger
  useEffect(() => {
    if (!nextEpisode || !settings.player.autoPlayNextEpisode || duration <= 0 || nextEpCountdown !== null) return;
    const pct = (currentTime / duration) * 100;
    const thresh = settings.player.nextEpisodeThresholdPercent || 95;
    if (pct >= thresh && currentTime > 15) {
      if (settings.player.stillWatchingEnabled && consecutiveEpisodes >= settings.player.stillWatchingEpisodeThreshold) {
        setStillWatchingOpen(true);
      } else {
        setNextEpCountdown(5);
      }
    }
  }, [currentTime, duration, nextEpisode, nextEpCountdown]);

  useEffect(() => {
    if (nextEpCountdown === null) return;
    if (nextEpCountdown <= 0) {
      goToNextEpisode();
      return;
    }
    const timer = window.setTimeout(() => setNextEpCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(timer);
  }, [nextEpCountdown]);

  const seekBy = (deltaSec: number) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    v.currentTime = Math.min(duration, Math.max(0, v.currentTime + deltaSec));
    if (deltaSec < 0 && settings.player.subtitles.subtitlesOnRewind) {
      setRewindSubUntil(Date.now() + 10000);
    }
    pokeControls();
  };

  const togglePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    pokeControls();
  };

  const exitPlayer = () => {
    const v = videoRef.current;
    if (v && duration > 0) {
      const pct = v.currentTime / duration;
      saveProgress({
        contentKey,
        id: meta.id,
        type: meta.type,
        name: meta.name,
        poster: meta.poster,
        background: meta.background,
        season,
        episode,
        episodeTitle,
        videoId,
        positionMs: v.currentTime * 1000,
        durationMs: duration * 1000,
        progress: pct,
        completed: pct >= 0.85,
        updatedAt: Date.now(),
        source: 'local',
        lastStreamUrl: currentStream.url,
      });
      appendWatchLog({
        epochHour: Math.floor(Date.now() / 3600000),
        type: meta.type,
        contentId: meta.id,
        season,
        episode,
        playedMs: v.currentTime * 1000,
        name: meta.name,
      });
      if (settings.integrations.traktAccessToken && meta.id.startsWith('tt')) {
        traktScrobble(settings.integrations.traktClientId, settings.integrations.traktAccessToken, 'stop', {
          type: meta.type === 'series' ? 'episode' : 'movie',
          imdbId: meta.id,
          progressPct: Math.round(pct * 100),
          season,
          episode,
        });
      }
    }
    goBack();
  };

  const goToNextEpisode = () => {
    if (!nextEpisode) return;
    setNextEpCountdown(null);
    setConsecutiveEpisodes((c) => c + 1);
    if (sleepEndOfEpisode) {
      showToast('Sleep timer stopped at end of episode');
      exitPlayer();
      return;
    }
    navigate(
      {
        name: 'stream',
        id: meta.id,
        type: meta.type,
        title: meta.name,
        videoId: nextEpisode.id,
        season: nextEpisode.season,
        episode: nextEpisode.episode ?? nextEpisode.number,
        episodeTitle: nextEpisode.title || nextEpisode.name,
        meta,
      },
      true
    );
  };

  // Remote control keys inside player
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = mapKeyToRemoteAction(e);
      if (!action) return;
      pokeControls();

      if (action === 'BACK') {
        e.preventDefault();
        e.stopPropagation();
        if (activePanel) setActivePanel(null);
        else if (nextEpCountdown !== null) setNextEpCountdown(null);
        else if (stillWatchingOpen) exitPlayer();
        else exitPlayer();
        return;
      }
      if (activePanel) return;

      if (action === 'PLAY_PAUSE' || (!controlsVisible && action === 'OK')) {
        e.preventDefault();
        togglePlayPause();
      } else if (action === 'PLAY') {
        videoRef.current?.play().catch(() => {});
      } else if (action === 'PAUSE') {
        videoRef.current?.pause();
      } else if (action === 'STOP') {
        exitPlayer();
      } else if (action === 'REWIND' || (!controlsVisible && action === 'LEFT')) {
        e.preventDefault();
        seekBy(-10);
      } else if (action === 'FAST_FORWARD' || (!controlsVisible && action === 'RIGHT')) {
        e.preventDefault();
        seekBy(10);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activePanel, controlsVisible, duration, nextEpCountdown, stillWatchingOpen]);

  const activeSkip = skipSegments.find(
    (s) => !skippedOnce[s.type] && currentTime >= s.startSec && currentTime < s.endSec - 1
  );

  const showSubsNow = activeSubId && (!settings.player.subtitles.subtitlesOnRewind || Date.now() < rewindSubUntil);
  const activeCue = showSubsNow ? getActiveCue(subCues, currentTime, subSyncOffset) : null;
  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufPct = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  if (transport === 'youtube' && currentStream.ytId) {
    return (
      <div className="nf-player-screen">
        <iframe
          src={`https://www.youtube.com/embed/${currentStream.ytId}?autoplay=1&rel=0`}
          allow="autoplay; fullscreen"
          style={{ width: '100%', height: '100%', border: 0 }}
          title={meta.name}
        />
        <button data-focusable="true" className="nf-btn-secondary" style={{ position: 'absolute', top: 32, left: 32 }} onClick={() => goBack()}>
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="nf-player-screen" onMouseMove={pokeControls} onClick={pokeControls}>
      <video
        ref={videoRef}
        className="nf-player-video"
        playsInline
        style={{
          ...aspectStyle(aspectMode),
          filter: settings.player.sharpenEnabled ? 'contrast(1.06) saturate(1.04)' : 'none',
        }}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setCurrentTime(v.currentTime);
          if (v.buffered.length > 0) setBufferedEnd(v.buffered.end(v.buffered.length - 1));
        }}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (nextEpisode && settings.player.autoPlayNextEpisode) goToNextEpisode();
        }}
        onError={() => {
          setBuffering(false);
          setErrorMsg('Playback failed or codec unsupported on this TV/browser. Try another stream source.');
        }}
      />

      {/* Custom Subtitle Overlay */}
      {activeCue && (
        <div
          className="nf-subtitle-overlay"
          style={{
            bottom: `${settings.player.subtitles.verticalOffsetPct}%`,
            fontSize: settings.player.subtitles.sizePx,
            fontWeight: settings.player.subtitles.bold ? 700 : 500,
            color: settings.player.subtitles.textColor,
            textShadow: settings.player.subtitles.outlineEnabled
              ? `0 2px 6px ${settings.player.subtitles.outlineColor}, 0 0 12px ${settings.player.subtitles.outlineColor}`
              : 'none',
          }}
        >
          <span
            style={{
              background: `rgba(0,0,0,${settings.player.subtitles.backgroundOpacity})`,
              padding: '6px 18px',
              borderRadius: 6,
            }}
          >
            {activeCue.text}
          </span>
        </div>
      )}

      {/* Stats HUD */}
      {statsOpen && (
        <div style={{ position: 'absolute', top: 28, right: 28, background: 'rgba(0,0,0,0.72)', padding: '14px 20px', borderRadius: 8, fontSize: 19, color: '#ddd', zIndex: 30, fontFamily: 'monospace' }}>
          <div>Transport: {transport.toUpperCase()} · Engine: {settings.player.engine.toUpperCase()}</div>
          <div>Time: {formatTime(currentTime)} / {formatTime(duration)} ({playbackRate}x)</div>
          <div>Sub Offset: {subSyncOffset.toFixed(1)}s · Night DRC: {nightMode ? 'ON' : 'OFF'}</div>
          {codecWarnings.map((w) => <div key={w.code} style={{ color: '#FFB74D' }}>⚠ {w.code}</div>)}
        </div>
      )}

      {/* Buffering / Error */}
      {buffering && !errorMsg && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 14 }}>
          <div style={{ width: 76, height: 76, borderRadius: '50%', border: '6px solid rgba(255,255,255,0.2)', borderTopColor: 'var(--nf-accent)', animation: 'spin 0.9s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {errorMsg && (
        <div className="nf-modal-backdrop" style={{ zIndex: 40 }}>
          <div className="nf-quickpick-modal" style={{ width: 900, textAlign: 'center', alignItems: 'center' }}>
            <h2 className="nf-quickpick-title">Unable to play stream</h2>
            <p style={{ fontSize: 26, color: 'var(--nf-secondary)', margin: 0 }}>{errorMsg}</p>
            <div style={{ display: 'flex', gap: 18 }}>
              <button data-focusable="true" className="nf-btn-play accent" autoFocus onClick={() => setActivePanel('sources')}>Switch source</button>
              <button data-focusable="true" className="nf-btn-secondary" onClick={exitPlayer}>Back</button>
            </div>
          </div>
        </div>
      )}

      {/* Skip Intro / Recap Button */}
      {activeSkip && !activePanel && (
        <button
          data-focusable="true"
          className="nf-skip-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (videoRef.current) videoRef.current.currentTime = activeSkip.endSec;
            setSkippedOnce((prev) => ({ ...prev, [activeSkip.type]: true }));
          }}
        >
          {activeSkip.type === 'recap' ? t(lang, 'skipRecap') : activeSkip.type === 'outro' ? t(lang, 'skipCredits') : t(lang, 'skipIntro')}
        </button>
      )}

      {/* Up Next / Post-Play */}
      {nextEpCountdown !== null && nextEpisode && (
        <div style={{ position: 'absolute', right: 84, bottom: 200, display: 'flex', gap: 18, zIndex: 35 }}>
          <button data-focusable="true" className="nf-btn-secondary" onClick={() => setNextEpCountdown(null)}>
            {t(lang, 'watchCredits')}
          </button>
          <button data-focusable="true" className="nf-btn-play" autoFocus onClick={goToNextEpisode}>
            {t(lang, 'nextEpisode')} ({nextEpCountdown}s)
          </button>
        </div>
      )}

      {/* Still Watching? */}
      {stillWatchingOpen && (
        <div className="nf-modal-backdrop" style={{ zIndex: 45, background: 'rgba(0,0,0,0.85)' }}>
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 28, alignItems: 'center' }}>
            <h2 style={{ fontSize: 64, margin: 0 }}>{t(lang, 'stillWatching')}</h2>
            <div style={{ display: 'flex', gap: 22 }}>
              <button data-focusable="true" className="nf-btn-play" autoFocus onClick={() => { setStillWatchingOpen(false); setConsecutiveEpisodes(0); goToNextEpisode(); }}>
                {t(lang, 'continueWatching')}
              </button>
              <button data-focusable="true" className="nf-btn-secondary" onClick={exitPlayer}>
                {t(lang, 'backToBrowse')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Notflix Overlay */}
      <div className={`nf-player-overlay ${controlsVisible || paused || activePanel ? '' : 'hidden'}`}>
        <div className="nf-player-top">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <button data-focusable="true" className="nf-circle-btn" onClick={(e) => { e.stopPropagation(); exitPlayer(); }} aria-label="Back">
                <Icon.ArrowLeft size={26} />
              </button>
              <div>
                <h1 style={{ margin: 0, fontSize: 44, fontWeight: 600 }}>{meta.name}</h1>
                <div style={{ fontSize: 26, color: 'var(--nf-secondary)', marginTop: 4 }}>
                  {season !== undefined && episode !== undefined ? `S${season}E${episode} ${episodeTitle ? `· "${episodeTitle}"` : ''}` : meta.releaseInfo || ''}
                  {currentStream.addonName ? ` · via ${currentStream.addonName}` : ''}
                </div>
              </div>
            </div>
          </div>
          {settings.player.osdClockEnabled && (
            <div style={{ fontSize: 32, color: 'var(--nf-secondary)', fontWeight: 500 }}>{clock}</div>
          )}
        </div>

        {/* Center transport row */}
        <div className="nf-player-center">
          <button data-focusable="true" className="nf-player-transport-btn" aria-label="Rewind 10s" onClick={(e) => { e.stopPropagation(); seekBy(-10); }}>
            <Icon.Replay10 size={50} />
          </button>
          <button data-focusable="true" className="nf-player-transport-btn main" aria-label={paused ? 'Play' : 'Pause'} onClick={(e) => { e.stopPropagation(); togglePlayPause(); }}>
            {paused ? <Icon.Play size={62} /> : <Icon.Pause size={62} />}
          </button>
          <button data-focusable="true" className="nf-player-transport-btn" aria-label="Forward 10s" onClick={(e) => { e.stopPropagation(); seekBy(10); }}>
            <Icon.Forward10 size={50} />
          </button>
        </div>

        {/* Bottom seekbar + configurable action row */}
        <div className="nf-player-bottom">
          <div className="nf-seekbar-row">
            <div
              className="nf-seekbar"
              data-focusable="true"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                if (!duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                if (videoRef.current) videoRef.current.currentTime = frac * duration;
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') { e.preventDefault(); seekBy(-10); }
                if (e.key === 'ArrowRight') { e.preventDefault(); seekBy(10); }
              }}
            >
              <div className="nf-seekbar-track">
                <div className="nf-seekbar-buffered" style={{ width: `${bufPct}%` }} />
                <div className="nf-seekbar-fill" style={{ width: `${pct}%` }} />
                <div className="nf-seekbar-thumb" style={{ left: `${pct}%` }} />
              </div>
            </div>
            <div style={{ fontSize: 26, fontVariantNumeric: 'tabular-nums', minWidth: 190, textAlign: 'right' }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>

          <div className="nf-player-actions-row">
            <button data-focusable="true" className={`nf-player-action-btn ${activeSubId ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setActivePanel('audio_subs'); }}>
              <Icon.Subtitles size={28} /><span>Audio &amp; subtitles</span>
            </button>
            {sortedEpisodes.length > 0 && (
              <button data-focusable="true" className="nf-player-action-btn" onClick={(e) => { e.stopPropagation(); setActivePanel('episodes'); }}>
                <Icon.List size={28} /><span>Episodes</span>
              </button>
            )}
            {prevEpisode && (
              <button
                data-focusable="true"
                className="nf-player-action-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate({ name: 'stream', id: meta.id, type: meta.type, title: meta.name, videoId: prevEpisode.id, season: prevEpisode.season, episode: prevEpisode.episode ?? prevEpisode.number, episodeTitle: prevEpisode.title, meta }, true);
                }}
              >
                <span>Previous</span>
              </button>
            )}
            {nextEpisode && (
              <button data-focusable="true" className="nf-player-action-btn" onClick={(e) => { e.stopPropagation(); goToNextEpisode(); }}>
                <Icon.Next size={28} /><span>{t(lang, 'nextEpisode')}</span>
              </button>
            )}
            <button data-focusable="true" className={`nf-player-action-btn ${playbackRate !== 1 ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setActivePanel('speed'); }}>
              <Icon.Speed size={28} /><span>{playbackRate}x</span>
            </button>
            <button data-focusable="true" className="nf-player-action-btn" onClick={(e) => { e.stopPropagation(); setActivePanel('more'); }}>
              <Icon.More size={28} /><span>More</span>
            </button>
          </div>
        </div>
      </div>

      {/* Side Panels */}
      {activePanel && (
        <div className="nf-sidepanel-backdrop" onClick={() => setActivePanel(null)}>
          <div className="nf-sidepanel no-scrollbar" onClick={(e) => e.stopPropagation()}>
            {activePanel === 'audio_subs' && (
              <>
                <h2 className="nf-sidepanel-title">Audio &amp; Subtitles</h2>
                {hlsAudioTracks.length > 0 && (
                  <>
                    <div style={{ color: 'var(--nf-secondary)', fontSize: 22, fontWeight: 600 }}>AUDIO</div>
                    {hlsAudioTracks.map((tr) => (
                      <button
                        key={tr.id}
                        data-focusable="true"
                        className="nf-panel-choice"
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.audioTrack = tr.id;
                          setSelectedAudioIdx(tr.id);
                          showToast(`Audio: ${tr.name}`);
                        }}
                      >
                        <span>{tr.name}</span>
                        {selectedAudioIdx === tr.id && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                      </button>
                    ))}
                  </>
                )}
                <div style={{ color: 'var(--nf-secondary)', fontSize: 22, fontWeight: 600, marginTop: 12 }}>SUBTITLE SYNC ({subSyncOffset.toFixed(1)}s)</div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button data-focusable="true" className="nf-chip" onClick={() => setSubSyncOffset((o) => Number((o - 0.5).toFixed(1)))}>−0.5s</button>
                  <button data-focusable="true" className="nf-chip" onClick={() => setSubSyncOffset(0)}>Reset</button>
                  <button data-focusable="true" className="nf-chip" onClick={() => setSubSyncOffset((o) => Number((o + 0.5).toFixed(1)))}>+0.5s</button>
                </div>
                <div style={{ color: 'var(--nf-secondary)', fontSize: 22, fontWeight: 600, marginTop: 12 }}>SUBTITLES ({subtitles.length})</div>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => loadSubtitle(null)}>
                  <span>Off</span>
                  {!activeSubId && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                </button>
                {subtitles.slice(0, 24).map((sub) => (
                  <button key={sub.id} data-focusable="true" className="nf-panel-choice" onClick={() => loadSubtitle(sub)}>
                    <span>{formatLangLabel(sub.lang)} {sub.addonName ? `· ${sub.addonName}` : ''}</span>
                    {activeSubId === sub.id && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                  </button>
                ))}
              </>
            )}

            {activePanel === 'speed' && (
              <>
                <h2 className="nf-sidepanel-title">Playback Speed</h2>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    data-focusable="true"
                    className="nf-panel-choice"
                    onClick={() => {
                      setPlaybackRate(sp);
                      if (videoRef.current) videoRef.current.playbackRate = sp;
                      setActivePanel(null);
                    }}
                  >
                    <span>{sp === 1 ? 'Normal (1.0x)' : `${sp}x`}</span>
                    {playbackRate === sp && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                  </button>
                ))}
              </>
            )}

            {activePanel === 'sleep' && (
              <>
                <h2 className="nf-sidepanel-title">Sleep Timer</h2>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => { setSleepEndAt(null); setSleepEndOfEpisode(false); setActivePanel(null); }}>Off</button>
                {[15, 30, 45, 60].map((min) => (
                  <button key={min} data-focusable="true" className="nf-panel-choice" onClick={() => { setSleepEndAt(Date.now() + min * 60000); setSleepEndOfEpisode(false); showToast(`Sleep timer: ${min} min`); setActivePanel(null); }}>
                    {min} minutes
                  </button>
                ))}
                {nextEpisode && (
                  <button data-focusable="true" className="nf-panel-choice" onClick={() => { setSleepEndAt(null); setSleepEndOfEpisode(true); showToast('Stops after current episode'); setActivePanel(null); }}>
                    End of episode
                  </button>
                )}
              </>
            )}

            {activePanel === 'aspect' && (
              <>
                <h2 className="nf-sidepanel-title">Aspect Ratio</h2>
                {ASPECTS.map((am) => (
                  <button key={am} data-focusable="true" className="nf-panel-choice" onClick={() => { setAspectMode(am); setActivePanel(null); }}>
                    <span>{am.replace('_', ' ')}</span>
                    {aspectMode === am && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                  </button>
                ))}
              </>
            )}

            {activePanel === 'sources' && (
              <>
                <h2 className="nf-sidepanel-title">Switch Source</h2>
                {streams.filter((s) => Boolean(s.url)).map((s, idx) => (
                  <button
                    key={s.id || idx}
                    data-focusable="true"
                    className="nf-panel-choice"
                    onClick={() => {
                      setCurrentStream(s);
                      setErrorMsg(null);
                      setActivePanel(null);
                    }}
                  >
                    <span style={{ fontSize: 23 }}>{s.name || s.title || s.addonName || `Source ${idx + 1}`}</span>
                    {currentStream.url === s.url && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                  </button>
                ))}
              </>
            )}

            {activePanel === 'episodes' && (
              <>
                <h2 className="nf-sidepanel-title">Episodes</h2>
                {sortedEpisodes.map((ep) => (
                  <button
                    key={ep.id}
                    data-focusable="true"
                    className="nf-panel-choice"
                    onClick={() => {
                      setActivePanel(null);
                      navigate({ name: 'stream', id: meta.id, type: meta.type, title: meta.name, videoId: ep.id, season: ep.season, episode: ep.episode ?? ep.number, episodeTitle: ep.title || ep.name, meta }, true);
                    }}
                  >
                    <span>S{ep.season}E{ep.episode ?? ep.number} · {ep.title || ep.name}</span>
                    {ep.id === videoId && <span style={{ color: 'var(--nf-accent)' }}>✓</span>}
                  </button>
                ))}
              </>
            )}

            {activePanel === 'more' && (
              <>
                <h2 className="nf-sidepanel-title">More Controls</h2>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => { setNightMode((n) => !n); showToast(`Night Mode DRC: ${!nightMode ? 'ON' : 'OFF'}`); }}>
                  <span>Night Mode (Dialogue boost)</span><span>{nightMode ? 'ON' : 'OFF'}</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => setActivePanel('sleep')}>
                  <span>Sleep timer</span><span>›</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => setActivePanel('aspect')}>
                  <span>Aspect ratio ({aspectMode})</span><span>›</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => setActivePanel('sources')}>
                  <span>Sources ({streams.length})</span><span>›</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => { setStatsOpen((s) => !s); setActivePanel(null); }}>
                  <span>Stream info HUD</span><span>{statsOpen ? 'ON' : 'OFF'}</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, sharpenEnabled: !s.player.sharpenEnabled } }))}>
                  <span>Clarity / Sharpen filter</span><span>{settings.player.sharpenEnabled ? 'ON' : 'OFF'}</span>
                </button>
                <button data-focusable="true" className="nf-panel-choice" onClick={() => setActivePanel(null)}>
                  <span>Close</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
