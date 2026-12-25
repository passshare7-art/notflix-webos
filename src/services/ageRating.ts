import { AgeLevel, MetaPreview } from '../types/models';

export const AGE_LEVEL_ORDER: AgeLevel[] = ['TP', 'A7', 'A12', 'A16', 'A18', 'X'];

export const AGE_LEVEL_LABEL: Record<AgeLevel, string> = {
  TP: 'TP',
  A7: '7',
  A12: '12',
  A16: '16',
  A18: '18',
  X: 'X',
};

const ALIASES: Record<string, AgeLevel> = {
  // Spain / General
  TP: 'TP', APTA: 'TP', A: 'TP', ALL: 'TP', AI: 'TP', '0': 'TP',
  '7': 'A7', A7: 'A7',
  '12': 'A12', A12: 'A12', '13': 'A12',
  '16': 'A16', A16: 'A16', '15': 'A16',
  '18': 'A18', A18: 'A18',
  X: 'X',
  // US Movies
  G: 'TP', PG: 'A7', 'PG-13': 'A12', PG13: 'A12', R: 'A18', 'NC-17': 'X', NC17: 'X',
  // US TV
  'TV-Y': 'TP', 'TV-G': 'TP', 'TV-Y7': 'A7', 'TV-Y7-FV': 'A7', 'TV-PG': 'A7', 'TV-14': 'A12', 'TV-MA': 'A18',
  // UK
  U: 'TP', '12A': 'A12', R18: 'X',
  // Germany
  FSK0: 'TP', 'FSK 0': 'TP', FSK6: 'A7', 'FSK 6': 'A7', FSK12: 'A12', 'FSK 12': 'A12', FSK16: 'A16', 'FSK 16': 'A16', FSK18: 'A18', 'FSK 18': 'A18',
  // Italy / Brazil / Netherlands
  T: 'TP', VM14: 'A16', VM18: 'A18', L: 'TP', AL: 'TP',
};

export function parseAgeRating(raw?: string | null): AgeLevel | null {
  if (!raw) return null;
  const norm = raw.trim().toUpperCase();
  if (!norm) return null;
  if (ALIASES[norm]) return ALIASES[norm];
  const n = Number(norm);
  if (!Number.isNaN(n) && n >= 0) {
    if (n <= 6) return 'TP';
    if (n <= 10) return 'A7';
    if (n <= 14) return 'A12';
    if (n <= 17) return 'A16';
    return 'A18';
  }
  return null;
}

export function isKidsAgeLimit(limit: AgeLevel | null): boolean {
  return limit === 'TP';
}

export function isGenreAllowedForAgeLimit(genres: string[] | undefined, type: string, limit: AgeLevel | null): boolean {
  if (!limit || !genres || genres.length === 0) return true;
  const ord = AGE_LEVEL_ORDER.indexOf(limit);
  if (ord > AGE_LEVEL_ORDER.indexOf('A12')) return true;

  const lower = genres.map((g) => g.toLowerCase());
  const blockedAlways = ['horror', 'terror', 'crime', 'crimen'];
  if (lower.some((g) => blockedAlways.some((b) => g.includes(b)))) return false;

  if (type === 'series' || type === 'tv') {
    if (lower.some((g) => ['reality', 'talk', 'news', 'soap'].some((b) => g.includes(b)))) return false;
  }

  if (ord <= AGE_LEVEL_ORDER.indexOf('A7')) {
    if (type === 'movie') {
      if (lower.some((g) => ['thriller', 'war', 'suspense', 'bélica'].some((b) => g.includes(b)))) return false;
    } else {
      if (lower.some((g) => ['mystery', 'war', 'politics', 'misterio'].some((b) => g.includes(b)))) return false;
    }
  }
  return true;
}

export function isMetaAllowedForAgeLimit(meta: MetaPreview, limit: AgeLevel | null): boolean {
  if (!limit) return true;
  if (!isGenreAllowedForAgeLimit(meta.genres, meta.type, limit)) return false;
  const parsed = parseAgeRating(meta.ageRating);
  if (!parsed) {
    // Allow explicitly family/animation items if rating isn't provided by catalog yet
    const g = (meta.genres || []).map((x) => x.toLowerCase());
    if (limit === 'TP') {
      return g.some((x) => x.includes('anim') || x.includes('famil') || x.includes('kids'));
    }
    return true;
  }
  return AGE_LEVEL_ORDER.indexOf(parsed) <= AGE_LEVEL_ORDER.indexOf(limit);
}

export function requiresPrimaryPin(
  primaryHasPin: boolean,
  changingAgeLimit: boolean,
  leavingLimitedProfile: boolean
): boolean {
  return primaryHasPin && (changingAgeLimit || leavingLimitedProfile);
}
