export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

/**
 * Strip ASS override blocks, translator curly-brace notes (Notflix 1.0.10 parity),
 * and unknown HTML/angle-bracket tags while keeping basic formatting.
 */
export function cleanSubtitleText(raw: string, stripSdh = false): string {
  let text = (raw || '').replace(/\{[^}]*\}/g, '');
  text = text.replace(/<(?!\/?(?:i|b|u)\b)[^>]*>/gi, '');
  text = text.replace(/\\N|\\n/g, '\n').replace(/\\h/g, ' ');
  if (stripSdh) {
    text = text.replace(/\[[^\]]*\]/g, '').replace(/\((?:music|sighs|laughs|applause|groans|panting|crying|whispering|snorts|gasps|coughs|chuckles|music playing|[^)]{0,32})\)/gi, '');
    text = text.replace(/♪[^♪]*♪/g, '').replace(/♪/g, '');
  }
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

function parseTimestamp(ts: string): number {
  const m = ts.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
  if (!m) return 0;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const sec = Number(m[3] || 0);
  const msStr = m[4].length === 2 ? `${m[4]}0` : m[4].padEnd(3, '0');
  const ms = Number(msStr);
  return h * 3600 + min * 60 + sec + ms / 1000;
}

export function parseSubtitles(rawInput: string, stripSdh = false): SubtitleCue[] {
  const text = (rawInput || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (/^\[Script Info\]/i.test(trimmed) || /^Dialogue:/im.test(trimmed)) {
    return parseAss(trimmed, stripSdh);
  }
  return parseVttOrSrt(trimmed, stripSdh);
}

function parseVttOrSrt(content: string, stripSdh: boolean): SubtitleCue[] {
  const blocks = content.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].toUpperCase().startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;
    let timeIdx = 0;
    if (!lines[0].includes('-->')) {
      if (lines.length > 1 && lines[1].includes('-->')) timeIdx = 1;
      else continue;
    }
    const timeLine = lines[timeIdx];
    const [startRaw, rest] = timeLine.split('-->');
    if (!rest) continue;
    const endRaw = rest.trim().split(/\s+/)[0];
    const startSec = parseTimestamp(startRaw);
    const endSec = parseTimestamp(endRaw);
    const cleaned = cleanSubtitleText(lines.slice(timeIdx + 1).join('\n'), stripSdh);
    if (cleaned && endSec > startSec) {
      cues.push({ startSec, endSec, text: cleaned });
    }
  }
  return cues.sort((a, b) => a.startSec - b.startSec);
}

function parseAss(content: string, stripSdh: boolean): SubtitleCue[] {
  const lines = content.split('\n');
  const cues: SubtitleCue[] = [];
  let inEvents = false;
  let formatCols: string[] | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^\[events\]/i.test(line)) {
      inEvents = true;
      continue;
    }
    if (/^\[/.test(line)) {
      inEvents = false;
      continue;
    }
    if (!inEvents) continue;
    if (/^Format:/i.test(line)) {
      formatCols = line.slice(7).split(',').map((c) => c.trim().toLowerCase());
      continue;
    }
    if (/^Dialogue:/i.test(line)) {
      const cols = formatCols || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
      const parts = line.slice(9).trim().split(',');
      const textIdx = cols.indexOf('text') !== -1 ? cols.indexOf('text') : 9;
      if (parts.length <= textIdx) continue;
      const startIdx = cols.indexOf('start') !== -1 ? cols.indexOf('start') : 1;
      const endIdx = cols.indexOf('end') !== -1 ? cols.indexOf('end') : 2;
      const startSec = parseTimestamp(parts[startIdx]);
      const endSec = parseTimestamp(parts[endIdx]);
      const rawText = parts.slice(textIdx).join(',');
      const cleaned = cleanSubtitleText(rawText, stripSdh);
      if (cleaned && endSec > startSec) {
        cues.push({ startSec, endSec, text: cleaned });
      }
    }
  }
  return cues.sort((a, b) => a.startSec - b.startSec);
}

export function getActiveCue(cues: SubtitleCue[], currentTimeSec: number, syncOffsetSec = 0): SubtitleCue | null {
  const t = currentTimeSec - syncOffsetSec;
  // Binary search could be used; for typical <2000 cues linear scan from active index is fine, binary search is O(log n)
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (t < c.startSec) hi = mid - 1;
    else if (t > c.endSec) lo = mid + 1;
    else return c;
  }
  return null;
}

export function formatLangLabel(code: string): string {
  const map: Record<string, string> = {
    en: 'English', eng: 'English',
    es: 'Español', spa: 'Español', 'es-419': 'Español (LatAm)',
    fr: 'Français', fre: 'Français', fra: 'Français',
    de: 'Deutsch', ger: 'Deutsch', deu: 'Deutsch',
    it: 'Italiano', ita: 'Italiano',
    pt: 'Português', por: 'Português', 'pt-br': 'Português (BR)',
    ja: '日本語', jpn: '日本語',
    ko: '한국어', kor: '한국어',
    zh: '中文', zho: '中文', chi: '中文',
    ru: 'Русский', rus: 'Русский',
    ar: 'العربية', ara: 'العربية',
    hi: 'हिन्दी', hin: 'हिन्दी',
    tr: 'Türkçe', tur: 'Türkçe',
    pl: 'Polski', pol: 'Polski',
    nl: 'Nederlands', dut: 'Nederlands', nld: 'Nederlands',
    sv: 'Svenska', swe: 'Svenska',
    he: 'עברית', heb: 'עברית', iw: 'עברית',
    uk: 'Українська', ukr: 'Українська',
    el: 'Ελληνικά', ell: 'Ελληνικά', gre: 'Ελληνικά',
    cs: 'Čeština', cze: 'Čeština', ces: 'Čeština',
    ro: 'Română', ron: 'Română', rum: 'Română',
    hu: 'Magyar', hun: 'Magyar',
  };
  return map[(code || '').toLowerCase()] || (code || 'Unknown').toUpperCase();
}
