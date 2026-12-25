import { describe, it, expect } from 'vitest';
import {
  canonicalizeAddonUrl,
  normalizeClearKeys,
  deduplicateStreams,
  normalizeContentType,
} from '../../src/services/addonApi';
import {
  cleanSearchText,
  boundedEditDistance,
  smartQueryCandidates,
  smartTitleMatchRank,
  rankSearchResults,
} from '../../src/services/smartSearch';
import {
  AUDIO_LANGUAGES,
  detectStreamQuality,
  detectStreamAudioLanguages,
  isCachedForPriority,
  selectAutoPlayStream,
} from '../../src/services/autoplay';
import {
  parseAgeRating,
  isGenreAllowedForAgeLimit,
  isMetaAllowedForAgeLimit,
  requiresPrimaryPin,
} from '../../src/services/ageRating';
import {
  cleanSubtitleText,
  parseSubtitles,
  getActiveCue,
} from '../../src/services/subtitles';
import {
  analyzeStreamCompatibility,
  detectStreamTransport,
} from '../../src/platform/codecs';

describe('Stremio Addon Protocol', () => {
  it('canonicalizes URLs while preserving query params for configurable addons', () => {
    const res = canonicalizeAddonUrl('stremio://torrentio.strem.fun/sort=qualitysize/manifest.json?key=abc');
    expect(res.baseUrl).toBe('https://torrentio.strem.fun/sort=qualitysize');
    expect(res.manifestUrl).toBe('https://torrentio.strem.fun/sort=qualitysize/manifest.json?key=abc');
    expect(res.query).toBe('?key=abc');
  });

  it('normalizes tv to series', () => {
    expect(normalizeContentType('tv')).toBe('series');
    expect(normalizeContentType('movie')).toBe('movie');
  });

  it('normalizes ClearKey formats (string, map, array)', () => {
    const kid = '0123456789abcdef0123456789abcdef';
    const key = 'fedcba9876543210fedcba9876543210';
    expect(normalizeClearKeys(`${kid}:${key}`)).toBe(`${kid}:${key}`);
    expect(normalizeClearKeys({ [kid]: key })).toBe(`${kid}:${key}`);
    expect(normalizeClearKeys([{ kid, k: key }])).toBe(`${kid}:${key}`);
  });

  it('deduplicates streams by infoHash and url', () => {
    const list = deduplicateStreams([
      { url: 'https://a.com/1.mp4', name: '4K' },
      { url: 'https://a.com/1.mp4', name: '4K' },
      { infoHash: 'AAAA', fileIdx: 0 },
      { infoHash: 'aaaa', fileIdx: 0 },
    ]);
    expect(list.length).toBe(2);
  });
});

describe('Notflix Smart Search', () => {
  it('strips accents and punctuation', () => {
    expect(cleanSearchText('El Señor de los Anillos: ¡La Comunidad!')).toBe('el senor de los anillos la comunidad');
  });

  it('computes bounded Damerau-Levenshtein with transposition', () => {
    expect(boundedEditDistance('dune', 'duen', 2)).toBe(1);
    expect(boundedEditDistance('interstellar', 'interstelar', 2)).toBe(1);
    expect(boundedEditDistance('cat', 'elephant', 2)).toBeGreaterThan(2);
  });

  it('ranks typo and accent queries accurately', () => {
    const items = [
      { name: 'Completely Unrelated' },
      { name: 'Dune: Part Two' },
      { name: 'Dune' },
    ];
    const ranked = rankSearchResults('duen', items);
    expect(ranked[0].name).toBe('Dune');
    expect(smartTitleMatchRank('the matrix', 'Matrix')).toBe(0);
    expect(smartQueryCandidates('Spider-Man: Into the Spider-Verse').length).toBeGreaterThanOrEqual(2);
  });
});

describe('Smart Autoplay & 35 Audio Languages', () => {
  it('includes all 35 upstream audio languages', () => {
    expect(AUDIO_LANGUAGES.length).toBe(35);
  });

  it('detects 4K/1080p including small-caps unicode', () => {
    expect(detectStreamQuality({ name: '2160ᴘ UHD' })).toBe('UHD_2160');
    expect(detectStreamQuality({ name: 'FHD 1080p' })).toBe('FHD_1080');
    expect(detectStreamQuality({ name: '720p WEB-DL' })).toBe('OTHER');
  });

  it('detects Spanish vs VOSE properly', () => {
    expect(detectStreamAudioLanguages({ title: 'Movie [Castellano] 1080p' })).toContain('es');
    expect(detectStreamAudioLanguages({ title: 'Movie [VOSE] 1080p' })).not.toContain('es');
    expect(detectStreamAudioLanguages({ title: 'Anime [JPN] [ENG]' })).toEqual(expect.arrayContaining(['ja', 'en']));
  });

  it('respects cached-only and quality vs language priority loops', () => {
    const streams = [
      { id: '1', name: '4K', title: '[RD+] English', url: 'https://cdn/en4k.mp4', addonId: 'a' },
      { id: '2', name: '1080p', title: '[RD+] Castellano', url: 'https://cdn/es1080.mp4', addonId: 'a' },
      { id: '3', name: '4K', title: 'Uncached ⬇ Castellano', url: 'https://cdn/es4k-uncached.mp4', addonId: 'a' },
    ];
    expect(isCachedForPriority(streams[0])).toBe(true);
    expect(isCachedForPriority(streams[2])).toBe(false);

    const qualFirst = selectAutoPlayStream(streams, 'PRIORITY_LIST', {
      priority: { addons: [], qualities: ['UHD_2160', 'FHD_1080'], cachedOnly: true, audioLanguages: ['es', 'en'], priority: 'QUALITY' },
    });
    expect(qualFirst?.id).toBe('1');

    const langFirst = selectAutoPlayStream(streams, 'PRIORITY_LIST', {
      priority: { addons: [], qualities: ['UHD_2160', 'FHD_1080'], cachedOnly: true, audioLanguages: ['es', 'en'], priority: 'LANGUAGE' },
    });
    expect(langFirst?.id).toBe('2');
  });
});

describe('Age Rating & KIDS Filter', () => {
  it('maps multi-country ratings cleanly', () => {
    expect(parseAgeRating('PG-13')).toBe('A12');
    expect(parseAgeRating('TV-MA')).toBe('A18');
    expect(parseAgeRating('TP')).toBe('TP');
    expect(parseAgeRating('FSK 6')).toBe('A7');
    expect(parseAgeRating('G')).toBe('TP');
  });

  it('blocks horror and crime for KIDS profiles', () => {
    expect(isGenreAllowedForAgeLimit(['Horror', 'Thriller'], 'movie', 'TP')).toBe(false);
    expect(isGenreAllowedForAgeLimit(['Animation', 'Family'], 'movie', 'TP')).toBe(true);
    expect(isMetaAllowedForAgeLimit({ id: '1', type: 'movie', name: 'Scary', genres: ['Horror'] }, 'TP')).toBe(false);
    expect(requiresPrimaryPin(true, true, false)).toBe(true);
    expect(requiresPrimaryPin(false, true, true)).toBe(false);
  });
});

describe('Subtitles & Translator Note Cleanup', () => {
  it('strips curly-brace notes, leftover tags, and SDH markers', () => {
    expect(cleanSubtitleText('{\\an8}Hello {TN: note} <font color="#fff">world</font>!')).toBe('Hello  world!');
    expect(cleanSubtitleText('[sighs] Hi (music playing)', true)).toBe('Hi');
  });

  it('parses SRT and finds active cue with sync offset', () => {
    const srt = `1\n00:00:01,000 --> 00:00:04,000\nHello world\n\n2\n00:00:05,500 --> 00:00:08,000\nSecond line\n`;
    const cues = parseSubtitles(srt);
    expect(cues.length).toBe(2);
    expect(getActiveCue(cues, 2.0)?.text).toBe('Hello world');
    expect(getActiveCue(cues, 4.5)).toBeNull();
    expect(getActiveCue(cues, 6.0, 0.5)?.text).toBe('Second line');
  });

  it('parses ASS dialogues cleanly', () => {
    const ass = `[Script Info]\nTitle: Test\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:02.00,0:00:05.00,Default,,0,0,0,,{\\i1}Ass line\\NNext`;
    const cues = parseSubtitles(ass);
    expect(cues.length).toBe(1);
    expect(cues[0].text).toBe('Ass line\nNext');
  });
});

describe('LG UT80 / webOS 25 Codec Analysis', () => {
  it('warns on DTS, TrueHD, DV-only, and P2P magnets', () => {
    expect(analyzeStreamCompatibility({ infoHash: 'abc' })[0].code).toBe('P2P_UNSUPPORTED');
    expect(analyzeStreamCompatibility({ url: 'https://x/a.mkv', title: 'Movie 4K DTS-HD MA' }).some((w) => w.code === 'DTS_AUDIO')).toBe(true);
    expect(analyzeStreamCompatibility({ url: 'https://x/a.mkv', title: 'Movie 4K TrueHD' }).some((w) => w.code === 'TRUEHD_AUDIO')).toBe(true);
    expect(analyzeStreamCompatibility({ url: 'https://x/a.mkv', title: 'Movie 4K Dolby Vision' }).some((w) => w.code === 'DOLBY_VISION')).toBe(true);
    expect(detectStreamTransport({ url: 'https://x/live.m3u8' })).toBe('hls');
    expect(detectStreamTransport({ url: 'https://x/vid.mpd' })).toBe('dash');
    expect(detectStreamTransport({ url: 'https://x/vid.mp4' })).toBe('direct');
  });
});
