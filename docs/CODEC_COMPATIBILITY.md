# Codec & Container Compatibility Report — LG UT80 (webOS 25)

Sources:
1. Official LG webOS TV 25 AV Format Specification (`https://webostv.developer.lge.com/develop/specifications/video-audio-250`)
2. Official LG Web API & Web Engine Specification (`Chromium 120.0.6099.270`, `Node.js v16.20.2`)
3. FlatpanelsHD LG UT80 (UT8000, 2024 Alpha 5 Gen7, upgraded to webOS 25) Hardware Specifications

## Containers & Streaming Protocols

| Format | webOS 25 Spec | LG UT80 Status | Playback Engine in Notflix webOS |
|---|---|---|---|
| **MP4 / M4V / MOV** | Supported | Supported | Native HTML5 / Starfish hardware pipeline |
| **MKV** | Supported | Supported | Native HTML5 / Starfish hardware pipeline (firmware-dependent track selection) |
| **MPEG-TS (`.ts`/`.m2ts`)** | Supported | Supported | Native HTML5 / Starfish pipeline (UHD H.264/HEVC/MPEG-2) |
| **WebM** | Supported | Supported | Chromium 120 native VP8/VP9/AV1 + Opus/Vorbis |
| **HLS (`.m3u8`)** | Supported | Supported | `hls.js` (ABR, multi-audio switching) + native HLS fallback |
| **DASH (`.mpd`) + ClearKey** | Supported | Supported | `dash.js` with W3C EME ClearKey |
| **BitTorrent / Magnet P2P** | Unsupported | Unsupported | Not supported on non-rooted Developer Mode; use Debrid (TorBox / Premiumize / Real-Debrid) |

## Video Codecs (LG UT80 3840×2160 Panel)

| Codec | Maximum Spec (webOS 25 UHD) | LG UT80 Status | Notes |
|---|---|---|---|
| **H.264 / AVC** | 1080p@60 (40 Mbps), 4K@30 (50 Mbps) | Supported | BP/MP/HP@L5.1; 10-bit H.264 (Hi10P) is NOT hardware accelerated |
| **HEVC / H.265** | 4K@60 Main/Main10@L5.1 (60 Mbps) | Supported | Recommended for 4K HDR10 |
| **VP9** | 4K@60 (50 Mbps) | Supported | VP9 Profile 2 supported |
| **AV1** | 4K@60 (50 Mbps) | Supported | Hardware decoding supported on UT80 |
| **720p / 1080p / 4K** | Supported | Supported | App UI renders at 1920×1080 (upscaled); video renders at native 3840×2160 |

## HDR Formats

| Format | LG UT80 Status | Notes |
|---|---|---|
| **HDR10** | Supported | Native |
| **HLG** | Supported | Native |
| **Dolby Vision** | **Unsupported** | UT80 lacks Dolby Vision hardware. Streams with HDR10 fallback layer play in HDR10; DV Profile 5-only streams show wrong colors |
| **HDR10+** | **Unsupported** | LG TVs do not support HDR10+; falls back to base HDR10 |

## Audio Codecs

| Codec | webOS 25 Spec | LG UT80 Status | Notes |
|---|---|---|---|
| **AAC (LC / HE)** | Supported | Supported | Most reliable across all streams (AAC Main profile NOT supported) |
| **AC-3 (Dolby Digital)** | Supported | Supported | Hardware decode & ARC/eARC passthrough |
| **E-AC-3 (Dolby Digital Plus)** | Supported | Supported | Hardware decode |
| **MP3 / Opus (MKV) / PCM** | Supported | Supported | |
| **Dolby AC-4** | Model-dependent | Unverified on HW | Verify on physical UT80 |
| **Dolby TrueHD** | Unsupported | Unverified on HW | Not in official webOS 25 HTML5 AV spec; select E-AC-3/AC-3/AAC if silent |
| **Dolby Atmos** | Model-dependent | **Unsupported** | UT80 (2.0 20W speakers) lacks built-in Atmos decode |
| **DTS / DTS-HD / DTS:X** | Model-dependent | **Unsupported** | Not supported on LG UT80; video may play silently. Select an AAC/AC-3/E-AC-3 source |

## Fallback Strategy for Unsupported Audio
- Notflix webOS inspects stream titles/metadata pre-flight (`src/platform/codecs.ts`) and displays amber warnings directly on stream cards (`DTS_AUDIO`, `TRUEHD_AUDIO`, `ATMOS_DOWNMIX`, `DOLBY_VISION`, `H264_HI10P`, `P2P_UNSUPPORTED`).
- Users cannot decode DTS/TrueHD in software inside non-rooted Chromium 120 without severe A/V sync loss or excessive CPU load on the Alpha 5 Gen7 chip. The recommended fallback is selecting a compatible AAC, AC-3, or E-AC-3 stream (or server-side transcoding via Jellyfin/Emby/Plex).
- *Note: Real-world hardware playback testing on a physical LG UT80 has not yet been performed in this sandboxed cloud environment. Use `Settings → System & Codecs` on the TV to view the live `canPlayType()` probe.*
