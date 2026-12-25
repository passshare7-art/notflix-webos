'use strict';

// Windows-1252 decoding table for bytes 0x80..0x9F
var CP1252_EXTRA = {
  0x80: 0x20AC, 0x82: 0x201A, 0x83: 0x0192, 0x84: 0x201E, 0x85: 0x2026,
  0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02C6, 0x89: 0x2030, 0x8A: 0x0160,
  0x8B: 0x2039, 0x8C: 0x0152, 0x8E: 0x017D, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201C, 0x94: 0x201D, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014,
  0x98: 0x02DC, 0x99: 0x2122, 0x9A: 0x0161, 0x9B: 0x203A, 0x9C: 0x0153,
  0x9E: 0x017E, 0x9F: 0x0178,
};

function decodeBuffer(buf) {
  if (!buf || buf.length === 0) return '';
  // UTF-8 BOM
  if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    return buf.slice(3).toString('utf8');
  }
  // UTF-16 LE BOM
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
    return buf.slice(2).toString('utf16le');
  }
  // UTF-16 BE BOM
  if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) {
    var swapped = Buffer.alloc(buf.length - 2);
    for (var i = 2; i + 1 < buf.length; i += 2) {
      swapped[i - 2] = buf[i + 1];
      swapped[i - 1] = buf[i];
    }
    return swapped.toString('utf16le');
  }
  var utf8 = buf.toString('utf8');
  // If replacement chars appear, fall back to Windows-1252
  if (utf8.indexOf('\uFFFD') === -1) return utf8;
  var out = '';
  for (var j = 0; j < buf.length; j++) {
    var b = buf[j];
    if (b >= 0x80 && b <= 0x9F && CP1252_EXTRA[b]) {
      out += String.fromCharCode(CP1252_EXTRA[b]);
    } else {
      out += String.fromCharCode(b);
    }
  }
  return out;
}

function cleanCueText(raw) {
  var text = String(raw || '');
  // Strip ASS/SRT curly-brace override & translator notes (Notflix 1.0.10 parity)
  text = text.replace(/\{[^}]*\}/g, '');
  // Preserve <i>, <b>, <u> but strip unknown/leftover angle-bracket tags
  text = text.replace(/<(?!\/?(?:i|b|u)\b)[^>]*>/gi, '');
  text = text.replace(/\\N|\\n/g, '\n');
  text = text.replace(/\\h/g, ' ');
  return text.trim();
}

function srtToVtt(srt) {
  var norm = String(srt || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  norm = norm.replace(/^\uFEFF/, '');
  var blocks = norm.split(/\n{2,}/);
  var out = [];
  for (var i = 0; i < blocks.length; i++) {
    var lines = blocks[i].split('\n');
    var tIdx = -1;
    for (var j = 0; j < lines.length; j++) {
      if (lines[j].indexOf('-->') !== -1) { tIdx = j; break; }
    }
    if (tIdx === -1) continue;
    var timing = lines[tIdx].replace(
      /(\d{1,2}:\d{2}:\d{2}),(\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}),(\d{1,3})/,
      function (_, a, b, c, d) {
        return a.padStart(8, '0') + '.' + b.padEnd(3, '0') + ' --> ' + c.padStart(8, '0') + '.' + d.padEnd(3, '0');
      }
    );
    var cleaned = cleanCueText(lines.slice(tIdx + 1).join('\n'));
    if (cleaned) out.push(timing.trim() + '\n' + cleaned);
  }
  return 'WEBVTT\n\n' + out.join('\n\n') + '\n';
}

function assTimeToVtt(t) {
  var m = String(t || '').trim().match(/^(\d+):(\d{2}):(\d{2})[.,](\d{1,3})$/);
  if (!m) return '00:00:00.000';
  var hh = m[1].padStart(2, '0');
  var ms = m[4].length === 2 ? m[4] + '0' : m[4].padEnd(3, '0');
  return hh + ':' + m[2] + ':' + m[3] + '.' + ms;
}

function assToVtt(ass) {
  var lines = String(ass || '').replace(/\r\n/g, '\n').split('\n');
  var cues = [];
  var inEvents = false;
  var formatCols = null;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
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
      formatCols = line.slice(7).split(',').map(function (c) { return c.trim().toLowerCase(); });
      continue;
    }
    if (/^Dialogue:/i.test(line)) {
      var cols = formatCols || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
      var rest = line.slice(9).trim();
      var parts = rest.split(',');
      var textIdx = cols.indexOf('text');
      if (textIdx === -1) textIdx = 9;
      if (parts.length <= textIdx) continue;
      var startIdx = cols.indexOf('start');
      var endIdx = cols.indexOf('end');
      var start = assTimeToVtt(parts[startIdx !== -1 ? startIdx : 1]);
      var end = assTimeToVtt(parts[endIdx !== -1 ? endIdx : 2]);
      var rawText = parts.slice(textIdx).join(',');
      var text = cleanCueText(rawText);
      if (text) {
        cues.push(start + ' --> ' + end + '\n' + text);
      }
    }
  }
  return 'WEBVTT\n\n' + cues.join('\n\n') + '\n';
}

function toWebVtt(buf, urlHint) {
  var text = decodeBuffer(buf);
  var trimmed = text.replace(/^\uFEFF/, '').trim();
  if (/^WEBVTT/i.test(trimmed)) {
    return trimmed + '\n';
  }
  if (/\[Script Info\]/i.test(trimmed) || /^Dialogue:/im.test(trimmed) || /\.(ass|ssa)(\?|$)/i.test(urlHint || '')) {
    return assToVtt(trimmed);
  }
  return srtToVtt(trimmed);
}

module.exports = {
  decodeBuffer: decodeBuffer,
  cleanCueText: cleanCueText,
  srtToVtt: srtToVtt,
  assToVtt: assToVtt,
  toWebVtt: toWebVtt,
};
