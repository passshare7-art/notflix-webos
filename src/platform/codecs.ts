import { StreamItem } from '../types/models';

export interface CodecCompatibilityRow {
  category: 'Container' | 'Video' | 'HDR' | 'Audio' | 'Subtitle' | 'Protocol';
  format: string;
  webOS25Spec: 'Supported' | 'Model-Dependent' | 'Unsupported' | 'App-Handled';
  lgUT80Status: 'Supported' | 'Unsupported' | 'Fallback' | 'Unverified on HW';
  notes: string;
}

/**
 * Grounded in LG Official webOS TV 25 AV Format specification
 * (webostv.developer.lge.com/develop/specifications/video-audio-250)
 * and FlatpanelsHD LG UT80 (2024 Alpha 5 Gen7, upgraded to webOS 25) specs.
 */
export const CODEC_COMPATIBILITY_MATRIX: CodecCompatibilityRow[] = [
  { category: 'Container', format: 'MP4 / M4V / MOV', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Primary hardware-accelerated container.' },
  { category: 'Container', format: 'MKV', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Supported via native webOS Starfish pipeline; embedded track switching depends on TV firmware.' },
  { category: 'Container', format: 'MPEG-TS (.ts/.m2ts)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Supported on UHD models (H.264/HEVC/MPEG-2).' },
  { category: 'Container', format: 'WebM', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Chromium 120 native VP8/VP9/AV1 + Opus/Vorbis.' },
  { category: 'Protocol', format: 'HLS (.m3u8)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Played via hls.js (ABR, audio/sub switching) with native HLS fallback.' },
  { category: 'Protocol', format: 'DASH (.mpd + ClearKey)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Played via dash.js with W3C EME ClearKey support.' },
  { category: 'Protocol', format: 'BitTorrent / Magnet P2P', webOS25Spec: 'Unsupported', lgUT80Status: 'Unsupported', notes: 'No native libtorrent on non-rooted Developer Mode. Use Debrid (TorBox/Premiumize/Real-Debrid) to resolve HTTPS streams.' },
  { category: 'Video', format: 'H.264 / AVC (up to 4K@30, 50 Mbps)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: '1080p@60 / 4K@30 BP/MP/HP@L5.1.' },
  { category: 'Video', format: 'HEVC / H.265 (up to 4K@60 Main10, 60 Mbps)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Hardware 10-bit decoding on UT80.' },
  { category: 'Video', format: 'VP9 (up to 4K@60, 50 Mbps)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'VP9 Profile 2 supported.' },
  { category: 'Video', format: 'AV1 (up to 4K@60, 50 Mbps)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Hardware AV1 decoding supported on UT80.' },
  { category: 'HDR', format: 'HDR10 & HLG', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Native HDR10 and HLG tone mapping on UT80.' },
  { category: 'HDR', format: 'Dolby Vision (P5 / P7 / P8)', webOS25Spec: 'Model-Dependent', lgUT80Status: 'Unsupported', notes: 'LG UT80 hardware does not support Dolby Vision; HDR10 fallback layer plays if present.' },
  { category: 'HDR', format: 'HDR10+', webOS25Spec: 'Unsupported', lgUT80Status: 'Unsupported', notes: 'LG TVs do not support HDR10+ dynamic metadata; plays base HDR10 layer.' },
  { category: 'Audio', format: 'AAC (LC/HE, not Main)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Most reliable stereo/5.1 web audio codec.' },
  { category: 'Audio', format: 'AC-3 (Dolby Digital)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Native hardware decode and eARC/ARC passthrough.' },
  { category: 'Audio', format: 'E-AC-3 (Dolby Digital Plus)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Native hardware decode on UT80.' },
  { category: 'Audio', format: 'MP3 / Opus (MKV) / PCM', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Supported in MKV/WebM/MP4 containers.' },
  { category: 'Audio', format: 'Dolby AC-4', webOS25Spec: 'Model-Dependent', lgUT80Status: 'Unverified on HW', notes: 'Listed on FlatpanelsHD for UT80; verify on physical set.' },
  { category: 'Audio', format: 'Dolby TrueHD', webOS25Spec: 'Unsupported', lgUT80Status: 'Unverified on HW', notes: 'Not listed in LG webOS 25 HTML5 AV spec; external eARC may vary. Choose AC-3/E-AC-3/AAC stream when silent.' },
  { category: 'Audio', format: 'Dolby Atmos', webOS25Spec: 'Model-Dependent', lgUT80Status: 'Unsupported', notes: 'LG UT80 (2.0 20W speakers) lacks built-in Dolby Atmos decoding.' },
  { category: 'Audio', format: 'DTS / DTS-HD / DTS:X', webOS25Spec: 'Model-Dependent', lgUT80Status: 'Unsupported', notes: 'Not supported on LG UT80. Video may play silently; select an AAC/AC-3/E-AC-3 source instead.' },
  { category: 'Subtitle', format: 'WebVTT (.vtt)', webOS25Spec: 'Supported', lgUT80Status: 'Supported', notes: 'Native + custom styled Notflix overlay engine.' },
  { category: 'Subtitle', format: 'SRT / ASS / SSA (External)', webOS25Spec: 'App-Handled', lgUT80Status: 'Supported', notes: 'Fetched & converted to clean WebVTT with encoding detection and curly-brace stripping.' },
  { category: 'Subtitle', format: 'Embedded PGS / VobSub Bitmap', webOS25Spec: 'Unsupported', lgUT80Status: 'Fallback', notes: 'Browser HTML5 <video> cannot decode bitmap PGS/VobSub; use external OpenSubtitles/addon text subs.' },
];

export interface StreamWarning {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
}

export function analyzeStreamCompatibility(stream: StreamItem): StreamWarning[] {
  const warnings: StreamWarning[] = [];
  const label = `${stream.name || ''} ${stream.title || ''} ${stream.description || ''} ${stream.behaviorHints?.filename || ''}`;
  const url = stream.url || '';

  if (!url && stream.infoHash) {
    warnings.push({
      severity: 'error',
      code: 'P2P_UNSUPPORTED',
      message: 'Torrent/magnet stream requires Debrid (TorBox, Premiumize, or Real-Debrid) on non-rooted webOS.',
    });
    return warnings;
  }

  if (/\b(dts[-_\s]?hd|dts[-_\s]?x|dts[-_\s]?ma|\bdts\b)\b/i.test(label)) {
    warnings.push({
      severity: 'warning',
      code: 'DTS_AUDIO',
      message: 'DTS audio is not supported on LG UT80. Video may play without sound — prefer an AAC/AC-3/E-AC-3 stream.',
    });
  }

  if (/\b(true[\s._-]?hd|truehd)\b/i.test(label)) {
    warnings.push({
      severity: 'warning',
      code: 'TRUEHD_AUDIO',
      message: 'Dolby TrueHD is not guaranteed in webOS 25 HTML5 playback. Select an E-AC-3/AC-3/AAC source if silent.',
    });
  }

  if (/\b(atmos)\b/i.test(label)) {
    warnings.push({
      severity: 'info',
      code: 'ATMOS_DOWNMIX',
      message: 'LG UT80 speakers do not decode Dolby Atmos; compatible E-AC-3 core will play as stereo/PCM if present.',
    });
  }

  if (/\b(dv|dovi|dolby[\s._-]?vision)\b/i.test(label) && !/\b(hdr10|hdr)\b/i.test(label)) {
    warnings.push({
      severity: 'warning',
      code: 'DOLBY_VISION',
      message: 'LG UT80 lacks Dolby Vision hardware. Streams without an HDR10 fallback layer may show wrong colors (purple/green).',
    });
  }

  if (/\b(hi10p|10bit[\s._-]?h264|x264.*10bit)\b/i.test(label)) {
    warnings.push({
      severity: 'warning',
      code: 'H264_HI10P',
      message: '10-bit H.264 (Hi10P) is not hardware-accelerated on LG webOS TVs.',
    });
  }

  if (/\.(avi|wmv|flv)(\?|$)/i.test(url)) {
    warnings.push({
      severity: 'warning',
      code: 'LEGACY_CONTAINER',
      message: 'Legacy container detected. Playback depends on TV firmware decoder.',
    });
  }

  return warnings;
}

export function probeBrowserCapabilities(): Record<string, string> {
  if (typeof document === 'undefined') return {};
  const v = document.createElement('video');
  const checks: Record<string, string> = {
    'H.264 MP4': 'video/mp4; codecs="avc1.640028, mp4a.40.2"',
    'HEVC Main10': 'video/mp4; codecs="hvc1.2.4.L153.B0"',
    'VP9': 'video/webm; codecs="vp9, opus"',
    'AV1': 'video/mp4; codecs="av01.0.08M.08"',
    'AC-3 (DD)': 'audio/mp4; codecs="ac-3"',
    'E-AC-3 (DD+)': 'audio/mp4; codecs="ec-3"',
    'AAC-LC': 'audio/mp4; codecs="mp4a.40.2"',
    'Opus': 'audio/webm; codecs="opus"',
    'Native HLS': 'application/vnd.apple.mpegurl',
    'ClearKey EME': typeof navigator !== 'undefined' && 'requestMediaKeySystemAccess' in navigator ? 'YES' : 'NO',
  };
  const out: Record<string, string> = {};
  for (const [label, mime] of Object.entries(checks)) {
    if (label === 'ClearKey EME') {
      out[label] = mime;
    } else {
      out[label] = v.canPlayType(mime) || 'no';
    }
  }
  return out;
}

export function detectStreamTransport(stream: StreamItem): 'hls' | 'dash' | 'direct' | 'youtube' | 'unsupported' {
  if (stream.ytId) return 'youtube';
  const url = stream.url || '';
  if (!url) return 'unsupported';
  const lower = url.toLowerCase();
  if (lower.includes('.m3u8') || lower.includes('application/x-mpegurl')) return 'hls';
  if (lower.includes('.mpd') || lower.includes('application/dash+xml')) return 'dash';
  return 'direct';
}
