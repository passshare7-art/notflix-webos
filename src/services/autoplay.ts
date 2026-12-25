import { CachedStreamLink, StreamAutoPlayPriorityConfig, StreamItem } from '../types/models';
import { readJson, writeJson } from '../platform/storage';

/**
 * Exact 35 audio languages from upstream Notflix AudioLanguages.kt
 */
export interface AudioLanguageDef {
  code: string;
  label: string;
  codes: string[];
  names: string[];
  flags: string[];
  origMarkers?: string[];
}

export const AUDIO_LANGUAGES: AudioLanguageDef[] = [
  { code: 'ar', label: 'Arabic', codes: ['ara', 'ar'], names: ['arabic', 'arabe', 'árabe', 'العربية'], flags: ['🇸🇦', '🇦🇪', '🇪🇬'] },
  { code: 'bn', label: 'Bengali', codes: ['ben', 'bn'], names: ['bengali', 'bangla'], flags: ['🇧🇩'] },
  { code: 'bs', label: 'Bosnian', codes: ['bos', 'bs'], names: ['bosnian', 'bosanski'], flags: ['🇧🇦'] },
  { code: 'bg', label: 'Bulgarian', codes: ['bul', 'bg'], names: ['bulgarian', 'búlgaro', 'български'], flags: ['🇧🇬'] },
  { code: 'zh', label: 'Chinese', codes: ['zho', 'chi', 'zh'], names: ['chinese', 'mandarin', 'chino', '普通话', '國語'], flags: ['🇨🇳', '🇹🇼', '🇭🇰'] },
  { code: 'hr', label: 'Croatian', codes: ['hrv', 'hr'], names: ['croatian', 'hrvatski'], flags: ['🇭🇷'] },
  { code: 'cs', label: 'Czech', codes: ['cze', 'ces', 'cs'], names: ['czech', 'checo', 'česky', 'čeština'], flags: ['🇨🇿'] },
  { code: 'da', label: 'Danish', codes: ['dan', 'da'], names: ['danish', 'danés', 'dansk'], flags: ['🇩🇰'] },
  { code: 'nl', label: 'Dutch', codes: ['dut', 'nld', 'nl'], names: ['dutch', 'nederlands', 'holandés'], flags: ['🇳🇱'] },
  { code: 'en', label: 'English', codes: ['eng', 'en'], names: ['english', 'inglés', 'ingles', 'anglais'], flags: ['🇺🇸', '🇬🇧'] },
  { code: 'fr', label: 'French', codes: ['fre', 'fra', 'fr'], names: ['french', 'français', 'francais', 'francés', 'vff', 'vfq', 'vf', 'truefrench'], flags: ['🇫🇷', '🇨🇦'], origMarkers: ['vostfr', 'vostf', 'vo stfr'] },
  { code: 'de', label: 'German', codes: ['ger', 'deu', 'de'], names: ['german', 'deutsch', 'alemán', 'aleman'], flags: ['🇩🇪', '🇦🇹'] },
  { code: 'el', label: 'Greek', codes: ['ell', 'gre', 'el'], names: ['greek', 'griego', 'ελληνικά'], flags: ['🇬🇷'] },
  { code: 'he', label: 'Hebrew', codes: ['heb', 'he', 'iw'], names: ['hebrew', 'hebreo', 'עברית'], flags: ['🇮🇱'] },
  { code: 'hi', label: 'Hindi', codes: ['hin', 'hi'], names: ['hindi', 'हिन्दी'], flags: ['🇮🇳'] },
  { code: 'hu', label: 'Hungarian', codes: ['hun', 'hu'], names: ['hungarian', 'magyar', 'húngaro'], flags: ['🇭🇺'] },
  { code: 'id', label: 'Indonesian', codes: ['ind', 'id', 'in'], names: ['indonesian', 'bahasa'], flags: ['🇮🇩'] },
  { code: 'it', label: 'Italian', codes: ['ita', 'it'], names: ['italian', 'italiano', 'ita'], flags: ['🇮🇹'] },
  { code: 'ja', label: 'Japanese', codes: ['jpn', 'ja'], names: ['japanese', 'japonés', 'japones', '日本語'], flags: ['🇯🇵'] },
  { code: 'lt', label: 'Lithuanian', codes: ['lit', 'lt'], names: ['lithuanian', 'lietuvių'], flags: ['🇱🇹'] },
  { code: 'no', label: 'Norwegian', codes: ['nor', 'no', 'nb', 'nn'], names: ['norwegian', 'norsk', 'noruego'], flags: ['🇳🇴'] },
  { code: 'pl', label: 'Polish', codes: ['pol', 'pl'], names: ['polish', 'polski', 'polaco', 'pldub', 'pldubbing', 'lektor', 'lektorski', 'lektorpl', 'dubbingpl'], flags: ['🇵🇱'] },
  { code: 'pt', label: 'Portuguese', codes: ['por', 'pt'], names: ['portuguese', 'português', 'portugues', 'dublado', 'dublada', 'pt-br', 'pt-pt'], flags: ['🇧🇷', '🇵🇹'] },
  { code: 'ro', label: 'Romanian', codes: ['ron', 'rum', 'ro'], names: ['romanian', 'română', 'rumano'], flags: ['🇷🇴'] },
  { code: 'ru', label: 'Russian', codes: ['rus', 'ru'], names: ['russian', 'ruso', 'русский'], flags: ['🇷🇺'] },
  { code: 'sr', label: 'Serbian', codes: ['srp', 'sr'], names: ['serbian', 'srpski', 'српски'], flags: ['🇷🇸'] },
  { code: 'sk', label: 'Slovak', codes: ['slo', 'slk', 'sk'], names: ['slovak', 'slovenčina', 'eslovaco'], flags: ['🇸🇰'] },
  { code: 'sl', label: 'Slovenian', codes: ['slv', 'sl'], names: ['slovenian', 'slovenščina', 'esloveno'], flags: ['🇸🇮'] },
  { code: 'es', label: 'Spanish', codes: ['spa', 'esp', 'es'], names: ['spanish', 'español', 'espanol', 'castellano', 'latino', 'lat', 'es-la', 'es-es'], flags: ['🇪🇸', '🇲🇽', '🇦🇷'], origMarkers: ['vose', 'v.o.s.e.', 'v.o.s.e'] },
  { code: 'sq', label: 'Albanian', codes: ['alb', 'sqi', 'sq'], names: ['albanian', 'shqip'], flags: ['🇦🇱'] },
  { code: 'sv', label: 'Swedish', codes: ['swe', 'sv'], names: ['swedish', 'svenska', 'sueco'], flags: ['🇸🇪'] },
  { code: 'ta', label: 'Tamil', codes: ['tam', 'ta'], names: ['tamil', 'தமிழ்'], flags: ['🇮🇳'] },
  { code: 'tr', label: 'Turkish', codes: ['tur', 'tr'], names: ['turkish', 'türkçe', 'turco'], flags: ['🇹🇷'] },
  { code: 'uk', label: 'Ukrainian', codes: ['ukr', 'uk'], names: ['ukrainian', 'ucraniano', 'українська'], flags: ['🇺🇦'] },
  { code: 'vi', label: 'Vietnamese', codes: ['vie', 'vi'], names: ['vietnamese', 'tiếng việt', 'vietnamita'], flags: ['🇻🇳'] },
];

const SMALL_CAPS_MAP: Record<string, string> = {
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ғ': 'f', 'ɢ': 'g',
  'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n',
  'ᴏ': 'o', 'ᴘ': 'p', 'ǫ': 'q', 'ʀ': 'r', 'ѕ': 's', 'ᴛ': 't', 'ᴜ': 'u',
  'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
};

const UHD_RE = /(?<![\p{L}\p{N}])(2160[pᴘ]|4k|uhd|ultra\s*hd)(?![\p{L}\p{N}])/iu;
const FHD_RE = /(?<![\p{L}\p{N}])(1080[pᴘ]|fhd|fullhd|full\s*hd)(?![\p{L}\p{N}])/iu;
const POSITIVE_CACHED_RE = /(\[(?:RD|AD|TB|PM|ED|DL|OC|TR|PK)\+\]|⚡)/i;
const NOT_CACHED_RE = /(\bdownload\b|\bdescargar\b|\buncached\b|\bnot\s*cached\b|⬇|⏳|📥)/i;
const MULTI_AUDIO_RE = /\b(multi|dual|dual[\s._-]?audio)\b/i;

function normalizeStyledText(raw: string): string {
  let out = '';
  for (const ch of raw) {
    out += SMALL_CAPS_MAP[ch] ?? ch;
  }
  return out;
}

function stripSubtitleSegments(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/www\.\S+/gi, ' ')
    .split(/\n/)
    .filter((line) => {
      const l = line.toLowerCase();
      if (/^(💬|📜|🔤|subs?|subtitles?|subtítulos|sous-titres|untertitel|ondertitels|napisy|legendas)\b/i.test(l.trim())) {
        return false;
      }
      return true;
    })
    .join(' ');
}

export function detectStreamQuality(stream: StreamItem): 'UHD_2160' | 'FHD_1080' | 'OTHER' {
  const txt = normalizeStyledText(`${stream.name || ''} ${stream.title || ''} ${stream.description || ''} ${stream.behaviorHints?.filename || ''}`);
  if (UHD_RE.test(txt)) return 'UHD_2160';
  if (FHD_RE.test(txt)) return 'FHD_1080';
  return 'OTHER';
}

export function isCachedForPriority(stream: StreamItem): boolean {
  if (stream.isDebridCached) return true;
  const txt = `${stream.name || ''} ${stream.title || ''} ${stream.description || ''}`;
  if (POSITIVE_CACHED_RE.test(txt)) return true;
  if (NOT_CACHED_RE.test(txt)) return false;
  return Boolean(stream.url && !stream.infoHash);
}

export function detectStreamAudioLanguages(stream: StreamItem): string[] {
  const raw = `${stream.name || ''}\n${stream.title || ''}\n${stream.description || ''}\n${stream.behaviorHints?.filename || ''}`;
  const audioText = normalizeStyledText(stripSubtitleSegments(raw));
  const lower = audioText.toLowerCase();
  const matched = new Set<string>();

  for (const lang of AUDIO_LANGUAGES) {
    // Check explicit flags
    if (lang.flags.some((f) => raw.includes(f))) {
      // Avoid matching VOSE flag-only edge case for Spanish
      if (lang.code === 'es' && /\bvose\b|\bv\.o\.s\.e\b/i.test(lower)) {
        if (/\b(castellano|espa[nñ]ol|latino|spanish)\b/i.test(lower)) matched.add('es');
      } else {
        matched.add(lang.code);
      }
      continue;
    }

    // Polish special rule (strip leading release year after "lektor")
    const testStr = lang.code === 'pl' ? lower.replace(/^lektor[ ._(-]+(19|20)\d{2}/i, '') : lower;

    // Language names
    const nameMatched = lang.names.some((n) => {
      const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'iu').test(testStr);
    });
    if (nameMatched) {
      if (lang.code === 'es' && /\bvose\b|\bv\.o\.s\.e\b/i.test(testStr) && !/\b(castellano|espa[nñ]ol|latino|spanish)\b/i.test(testStr)) {
        continue;
      }
      if (lang.code === 'fr' && /\bvostfr?\b/i.test(testStr) && !/\b(vf|vff|vfq|truefrench|french|français|francais)\b/i.test(testStr)) {
        continue;
      }
      matched.add(lang.code);
      continue;
    }

    // 3-letter ISO codes match anywhere on word boundary
    const iso3 = lang.codes.filter((c) => c.length === 3);
    if (iso3.some((c) => new RegExp(`(?<![\\p{L}\\p{N}])${c}(?![\\p{L}\\p{N}])`, 'iu').test(testStr))) {
      matched.add(lang.code);
      continue;
    }

    // 2-letter codes only inside brackets, audio tags, or dot-delimited release tags
    const iso2 = lang.codes.filter((c) => c.length === 2);
    for (const c of iso2) {
      if (
        new RegExp(`(\\[|\\(|\\.|\\s|/)${c}(\\]|\\)|\\.|\\s|/|$)`, 'iu').test(testStr) &&
        (new RegExp(`[\\[(]\\s*${c}\\s*[\\])]`, 'iu').test(testStr) ||
          new RegExp(`\\.${c}\\.`, 'iu').test(testStr) ||
          new RegExp(`(audio|dub|dual)[:\\s]+${c}\\b`, 'iu').test(testStr))
      ) {
        matched.add(lang.code);
        break;
      }
    }
  }

  return Array.from(matched);
}

export function selectAutoPlayStream(
  streams: StreamItem[],
  mode: 'MANUAL' | 'FIRST_STREAM' | 'REGEX_MATCH' | 'PRIORITY_LIST',
  options: {
    regex?: string;
    priority?: StreamAutoPlayPriorityConfig;
    cachedLink?: CachedStreamLink | null;
    reuseLastLinkHours?: number;
  } = {}
): StreamItem | null {
  const playable = streams.filter((s) => Boolean(s.url));
  if (playable.length === 0) return null;

  // 7-day cached link / binge-group reuse takes precedence when enabled and fresh
  if (options.cachedLink && options.reuseLastLinkHours && options.reuseLastLinkHours > 0) {
    const maxAgeMs = options.reuseLastLinkHours * 60 * 60 * 1000;
    if (Date.now() - options.cachedLink.cachedAtMs <= maxAgeMs) {
      const exact = playable.find((s) => s.url === options.cachedLink!.url);
      if (exact) return exact;
      if (options.cachedLink.bingeGroup) {
        const bg = playable.find((s) => s.behaviorHints?.bingeGroup === options.cachedLink!.bingeGroup);
        if (bg) return bg;
      }
    }
  }

  if (mode === 'MANUAL') return null;
  if (mode === 'FIRST_STREAM') return playable[0];

  if (mode === 'REGEX_MATCH' && options.regex) {
    try {
      const re = new RegExp(options.regex, 'i');
      const match = playable.find((s) => re.test(`${s.name || ''} ${s.title || ''} ${s.description || ''}`));
      return match || playable[0];
    } catch {
      return playable[0];
    }
  }

  if (mode === 'PRIORITY_LIST' && options.priority) {
    const cfg = options.priority;
    const pool = cfg.cachedOnly ? playable.filter(isCachedForPriority) : playable;
    if (pool.length === 0) return null;

    const qualities = cfg.qualities.length > 0 ? cfg.qualities : ['UHD_2160', 'FHD_1080', 'OTHER'];
    const langs = cfg.audioLanguages.length > 0 ? cfg.audioLanguages : [null];
    const addons = cfg.addons.length > 0 ? cfg.addons : [null];
    const hasNonEnglish = cfg.audioLanguages.some((l) => l !== 'en');

    const matchesLang = (s: StreamItem, targetLang: string | null) => {
      if (!targetLang) return true;
      const detected = detectStreamAudioLanguages(s);
      if (detected.includes(targetLang)) return true;
      if (targetLang === 'en' && !hasNonEnglish && detected.length === 0) {
        const txt = `${s.name || ''} ${s.title || ''}`;
        if (!MULTI_AUDIO_RE.test(txt)) return true;
      }
      return false;
    };

    const outer = cfg.priority === 'QUALITY' ? qualities : langs;
    const inner = cfg.priority === 'QUALITY' ? langs : qualities;

    for (const o of outer) {
      for (const i of inner) {
        const q = (cfg.priority === 'QUALITY' ? o : i) as 'UHD_2160' | 'FHD_1080' | 'OTHER';
        const l = (cfg.priority === 'QUALITY' ? i : o) as string | null;
        for (const a of addons) {
          const hit = pool.find(
            (s) =>
              detectStreamQuality(s) === q &&
              matchesLang(s, l) &&
              (!a || s.addonId === a || s.addonName === a || s.addonBaseUrl === a)
          );
          if (hit) return hit;
        }
      }
    }
    return pool[0];
  }

  return playable[0];
}

// 7-day stream link cache per profile
const LINK_CACHE_KEY = 'stream_link_cache_v1';

export function getCachedStreamLink(contentKey: string, profileId: number): CachedStreamLink | null {
  const map = readJson<Record<string, CachedStreamLink>>(LINK_CACHE_KEY, {}, profileId);
  return map[contentKey] || null;
}

export function saveCachedStreamLink(link: CachedStreamLink, profileId: number): void {
  const map = readJson<Record<string, CachedStreamLink>>(LINK_CACHE_KEY, {}, profileId);
  map[link.contentKey] = link;
  // Cap to 120 entries
  const keys = Object.keys(map);
  if (keys.length > 120) {
    keys
      .sort((a, b) => map[a].cachedAtMs - map[b].cachedAtMs)
      .slice(0, keys.length - 120)
      .forEach((k) => delete map[k]);
  }
  writeJson(LINK_CACHE_KEY, map, profileId);
}
