/**
 * Port of upstream NotflixSmartSearch.kt:
 * Accent-insensitive, punctuation-tolerant, bounded Damerau-Levenshtein fuzzy search.
 */

const STOPWORDS = new Set([
  // ES
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'en',
  'y', 'e', 'o', 'u', 'a', 'por', 'para', 'con', 'sin', 'su', 'sus',
  // EN
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'and', 'or', 'for', 'with', 'from', 'by',
]);

const LEADING_ARTICLES = ['the ', 'el ', 'la ', 'los ', 'las ', 'un ', 'una '];

export function cleanSearchText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function significantTokens(cleaned: string): string[] {
  return cleaned
    .split(/\s+/)
    .filter((t) => t.length > 0 && !STOPWORDS.has(t));
}

function stripLeadingArticle(cleaned: string): string {
  for (const art of LEADING_ARTICLES) {
    if (cleaned.startsWith(art)) return cleaned.slice(art.length).trim();
  }
  return cleaned;
}

export function maxTypoDistance(tokenLength: number): number {
  if (tokenLength < 4) return 0;
  if (tokenLength <= 6) return 1;
  return 2;
}

export function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[m][n];
}

export function smartQueryCandidates(rawQuery: string, maxFallbacks = 3): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (q: string) => {
    const t = q.trim();
    const key = cleanSearchText(t);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(t);
  };

  add(rawQuery);
  const cleaned = cleanSearchText(rawQuery);
  add(cleaned);

  // Split on common subtitle punctuation
  const parts = rawQuery
    .split(/[,:\-–—/|]+/)
    .map((p) => cleanSearchText(p))
    .filter((p) => p.length >= 2)
    .sort((a, b) => {
      const scoreA = significantTokens(a).length * 10 + a.length;
      const scoreB = significantTokens(b).length * 10 + b.length;
      return scoreB - scoreA;
    });
  for (const p of parts) {
    if (out.length >= 1 + maxFallbacks) break;
    add(p);
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length >= 4) {
    add(tokens.slice(1).join(' '));
    const sig = significantTokens(cleaned);
    const longFirst = sig.find((t) => t.length >= 6);
    if (longFirst) add(longFirst);
    if (sig.length >= 2) {
      const top2 = [...sig].sort((a, b) => b.length - a.length).slice(0, 2);
      add(top2.join(' '));
    }
  }

  return out.slice(0, 1 + maxFallbacks);
}

function tokenFuzzyMatches(qTok: string, titleTokens: string[]): boolean {
  const maxD = maxTypoDistance(qTok.length);
  for (const tTok of titleTokens) {
    if (tTok === qTok) return true;
    if (qTok.length >= 3 && tTok.startsWith(qTok)) return true;
    if (maxD > 0 && boundedEditDistance(qTok, tTok, maxD) <= maxD) return true;
    if (qTok.length >= 5 && tTok.length > qTok.length) {
      const prefix = tTok.slice(0, qTok.length);
      if (boundedEditDistance(qTok, prefix, 1) <= 1) return true;
    }
  }
  return false;
}

export function smartTitleMatchRank(query: string, title: string): number {
  const q = cleanSearchText(query);
  const t = cleanSearchText(title);
  if (!q || !t) return 5;

  const qNoArt = stripLeadingArticle(q);
  const tNoArt = stripLeadingArticle(t);

  if (q === t || (qNoArt && qNoArt === tNoArt)) return 0;
  if (t.startsWith(q) || (qNoArt && tNoArt.startsWith(qNoArt))) return 1;

  const tTokens = t.split(/\s+/).filter(Boolean);
  const qTokens = q.split(/\s+/).filter(Boolean);

  if (qTokens.length === 1 && tTokens.some((tok) => tok.startsWith(qTokens[0]))) return 2;
  if (t.includes(q) || (qNoArt && tNoArt.includes(qNoArt))) return 3;

  const qSig = significantTokens(q);
  const tSig = significantTokens(t);

  const allQueryFuzzy = qTokens.every((qt) => tokenFuzzyMatches(qt, tTokens));
  if (allQueryFuzzy) return 4;

  if (qTokens.length === 1 && qTokens[0].length >= 4 && tokenFuzzyMatches(qTokens[0], tTokens)) {
    return 4;
  }

  if (tSig.length > 0 && tSig.every((tt) => tokenFuzzyMatches(tt, qTokens))) return 4;

  const matchedSig = qSig.filter((qt) => tokenFuzzyMatches(qt, tTokens)).length;
  if (qSig.length >= 2 && matchedSig >= 2 && matchedSig / qSig.length >= 0.5) return 4;

  return 5;
}

export function smartTitleCoveragePenalty(query: string, title: string): number {
  const q = cleanSearchText(query);
  const t = cleanSearchText(title);
  return Math.abs(t.length - q.length);
}

export function rankSearchResults<T extends { name: string }>(query: string, items: T[]): T[] {
  if (!query.trim()) return items;
  return [...items].sort((a, b) => {
    const ra = smartTitleMatchRank(query, a.name);
    const rb = smartTitleMatchRank(query, b.name);
    if (ra !== rb) return ra - rb;
    return smartTitleCoveragePenalty(query, a.name) - smartTitleCoveragePenalty(query, b.name);
  });
}
