# Feature Parity Matrix — Notflix Android TV vs LG webOS

- **Upstream source:** `https://github.com/DaoeZ/notflix`
- **Upstream stable release:** `1.0.10` (commit `9edac5922968c2ed67bebed0ef52bfdfd47d644e`, 2026-12-14)
- **Target platform:** LG UT80 43" 4K Smart TV, webOS 25 (Chromium 120, Node.js v16.20.2 JS service), Developer Mode (non-rooted)

Legend:
- **✅ Implemented & Tested (Browser/Unit)** — Ported and verified in automated unit tests and/or headless Chromium E2E tests.
- **🟡 Implemented (Hardware Verification Pending)** — Implemented using documented webOS 25 APIs; requires physical LG UT80 verification.
- **⚠️ Partial / Adapted** — Core behavior preserved with platform-appropriate adaptation.
- **❌ Unsupported (Platform Limitation)** — Cannot run on non-rooted LG webOS 25 Developer Mode; documented honestly.

| Feature | Upstream Android TV | webOS 25 Port Status | Notes |
|---|---|---|---|
| **UI & Visual Design** | | | |
| Horizontal Top Navigation Bar (`ИOTFLIX`, Home, Search, My list, Downloads, Calendar, Settings, Quick Pick, Profile) | Yes | ✅ Implemented & Tested | Exact SVG wordmark, `#E50914` underline, white focus ring |
| Classic Nuvio Sidebar toggle (`Settings → Appearance`) | Yes | ✅ Implemented | Toggleable anytime |
| 6-item Rotating Hero Billboard (10s, Ken Burns, scrims, logo, Play/More Info, indicators) | Yes | ✅ Implemented & Tested | |
| Portrait Poster Cards (`2:3`), IMDb gold badge, NEW badge, Watched dim veil | Yes | ✅ Implemented & Tested | |
| Expanding Landscape Card (delay `150ms`/`1.2s`/`2.0s`, 5 circular actions + `···`, End Time, genres, synopsis) | Yes | ✅ Implemented & Tested | `cubic-bezier(0.16,1,0.3,1)` easing |
| Inline Trailer Preview inside Expanded Card | ExoPlayer/YT | ⚠️ Partial | Detail page YouTube trailer embed works; card hover shows backdrop+logo without auto-playing YouTube iframe to preserve UT80 RAM |
| Top 10 Hollow Outlined Numerals (`1..10`) | Yes | ✅ Implemented & Tested | Bebas Neue SVG stroke `#B4B4BE` |
| Continue Watching wide cards (`16:9`) with progress bar | Yes | ✅ Implemented | |
| What to watch today? picker (standard + Kids filters, ≥6.0 rating floor) | Yes | ✅ Implemented & Tested | Triggered from top bar or Menu key |
| Original Startup Intro (`notflix_intro_v1.mp4`, 5s cap, skip) | Yes | ✅ Implemented | Uses exact original MP4 |
| 6 Accent Presets (`RED`/`BLUE`/`GREEN`/`PURPLE`/`ORANGE`/`PINK`), 3 Fonts (`Inter`/`DM Sans`/`Open Sans`), AMOLED, UI Scale 60–130% | Yes | ✅ Implemented | |
| Card Size (`SMALL`/`MEDIUM`/`LARGE`), Card Opening Speed, Reduce Motion | Yes | ✅ Implemented | |
| Ambient Mode Slideshow (20s crossfade, drifting clock) | Yes | ✅ Implemented | |
| UI Sound Effects | Yes | ⚠️ Adapted | Web Audio synthesized ticks (toggleable) |
| **Core Discovery & Metadata** | | | |
| Stremio v3 Add-on Protocol (manifest, catalog, meta, stream, subtitles, `stremio://`, query-param auth URLs) | Yes | ✅ Implemented & Tested | Bundled Node 16 JS service eliminates CORS on TV |
| Default Metadata Add-ons (`Cinemeta` + `OpenSubtitles v3`) | Yes | ✅ Implemented & Tested | Works out of the box with zero API keys |
| Add-on Manager (install, remove, enable/disable, reorder, refresh, manifest cache 6h) | Yes | ✅ Implemented | |
| Tracking Add-on Explicit Consent Prompt (`player`/`library` events) | Yes (1.0.10) | ✅ Implemented | |
| TMDB Metadata, Logos, Backdrops, Trailers (LatAm Spanish preferred), Cast, Recommendations, Discover | Yes | 🟡 Implemented (user key) | Zero secrets committed; enter own TMDB key in Settings |
| Top 10 Ranker (JustWatch GraphQL + Trakt trending + Netflix Tudum + TMDB fallback + saga dedupe) | Yes | 🟡 Implemented | Uses JS service CORS proxy on TV |
| Smart Fuzzy Search (NFD accent/punctuation strip, Damerau-Levenshtein typo ranking) | Yes (1.0.10) | ✅ Implemented & Tested | 6-column A-Z/0-9 TV keyboard + 4-column grid |
| Voice Search | Android SpeechRecognizer | ⚠️ Partial | Web Speech API (depends on TV Chromium mic support) |
| Phone Companion QR Remote & Key Entry | NanoHTTPD LAN | 🟡 Implemented (HW pending) | Bundled Node 16 HTTP server (`companionStart`) in JS service |
| Full-screen Detail Page (logo, ratings, Wikipedia CC BY-SA 4.0, Parental Guide, cast, More Like This, glass Season/Episode panel, Shuffle) | Yes | ✅ Implemented | |
| Cast Detail & Filmography | Yes | ✅ Implemented | Requires TMDB key |
| Category See-All Grid with Focus Header & Pagination | Yes | ✅ Implemented | |
| **Profiles, Library & Sync** | | | |
| Profiles (`Who's watching?`, up to 6, primary star, create/edit/delete) | Yes | ✅ Implemented & Tested | |
| KIDS Profile (reversed-K logo, `TP..X` age rating aliases, hard genre guard) | Yes | ✅ Implemented & Tested | |
| Parental 4-digit PIN lock | Server RPC | ⚠️ Adapted | Local 4-digit PIN stored in profile storage; server RPC sync not enabled without Supabase backend |
| My List, Watch History, Watch Progress, Watched toggle, Hidden Titles, Local Watch Log | Yes | ✅ Implemented | Persists across restarts in profile-scoped `localStorage` |
| Calendar (Trakt 30-day + local reminders) | Yes | ✅ Implemented | |
| Match (Movie Night swipe picker) | Yes | ⚠️ Partial | Local solo swipe picker; multi-phone room HTTP sync not yet wired |
| Trakt Device Code Auth, Scrobbling, Calendar | Yes | 🟡 Implemented (user keys) | |
| Simkl PIN Auth | Yes | 🟡 Implemented (user keys) | |
| MDBList Multi-Source Ratings | Yes | 🟡 Implemented (user key) | |
| Optional Nuvio / Supabase Account Sync (`p_platform: "notflix_tv"`) | Yes | 🟡 Implemented (user server) | Password login + settings blob RPCs |
| Debrid Services (TorBox, Premiumize, Real-Debrid) | Yes | 🟡 Implemented (user keys) | Resolves magnet/infoHash to direct HTTPS |
| Home Media Servers (Jellyfin, Emby, Plex) | Yes | 🟡 Implemented | Direct stream URL builder |
| Backup & Restore Settings JSON | No (account sync) | ✅ Added for webOS | Easy local migration across Dev Mode renewals |
| **Video Player** | | | |
| Direct MP4 / MKV / TS / WebM (H.264, HEVC Main10, VP9, AV1) | ExoPlayer/mpv | 🟡 Implemented (HW pending) | Uses webOS 25 Starfish hardware `<video>` |
| HLS (`.m3u8`) ABR, multi-audio switching | ExoPlayer/mpv | ✅ Implemented (`hls.js`) | |
| DASH (`.mpd`) + W3C EME ClearKey | Media3 (1.0.10) | ✅ Implemented (`dash.js`) | Exact ClearKey hex/base64url normalizer |
| External Subtitles (SRT/ASS/SSA/VTT, encoding detect, `{...}` & leftover tag strip, SDH strip, sync `±0.5s`, subtitles on rewind) | Yes (1.0.10) | ✅ Implemented & Tested | Custom styled overlay + Node 16 converter |
| Embedded Bitmap Subtitles (PGS/VobSub) | ExoPlayer/mpv | ❌ Unsupported | Use external text subtitles instead |
| Styled ASS/SSA vector positioning via `libass` | `nuvio-libass` | ⚠️ Partial | Converted to clean timed cues (no complex vector/karaoke positioning) |
| Night Mode DRC & Audio Boost | AudioProcessor | ⚠️ Adapted | Web Audio `DynamicsCompressorNode` (CORS-dependent) |
| Sleep Timer (15/30/45/60 min / End of ep, 10s volume fade) | Yes | ✅ Implemented | |
| Skip Intro / Recap / Outro (`IntroDB` / `AniSkip`) | Yes | ✅ Implemented | |
| Next Episode / Up Next (countdown 5s), Previous Episode, Still Watching? | Yes | ✅ Implemented | |
| Playback Speed (0.25x–2.0x) & 7 Aspect Ratio Modes | Yes | ✅ Implemented | |
| Smart Autoplay (35 audio languages, quality/lang priority, cached-only, regex, 7-day link reuse) | Yes | ✅ Implemented & Tested | |
| Clarity / Sharpen | GLSL mpv shader | ⚠️ Adapted | Subtle CSS contrast/saturation filter |
| Stream Info Stats HUD | Yes | ✅ Implemented | |
| DTS / DTS-HD / DTS:X / TrueHD / Atmos decoding | FFmpeg/passthrough | ❌ Unsupported on UT80 | Pre-flight warning shown; choose AAC/AC-3/E-AC-3 |
| Native libmpv, libdovi DV7→8.1 conversion | Native C++ | ❌ Unsupported | Not available in non-rooted webOS Chromium 120 |
| ASR Subtitle Auto-Sync (`silero_vad` + `sherpa-onnx`) | Native AAR | ❌ Unsupported | Manual `±0.5s` sync provided instead |
| On-device P2P / BitTorrent (`libtorrent`) | `lib-nuvio-engine` | ❌ Unsupported | Use Debrid to resolve magnets to HTTPS |
| Local Offline Downloads (`DownloadManager` + LAN AES-GCM) | Yes | ❌ Unsupported | LG webOS forbids app-saved playable media files |
| QuickJS / CloudStream Scraper Plugins | `quickjs-kt` | ❌ Unsupported | Use Stremio HTTP add-ons instead |
| **LG Magic Remote & Lifecycle** | | | |
| D-Pad Arrows, OK (13), Back (461), Media Play/Pause/Stop/RW/FF, Double-Back Exit | Android TV D-Pad | ✅ Implemented (HW pending) | `disableBackHistoryAPI: true` in `appinfo.json` |
| Magic Remote Pointer hover/click + shake suppression + 150ms dedupe | N/A | ✅ Implemented (HW pending) | |
| Multi-language UI (EN, ES, es-419, FR, DE, PT-BR, IT, JA) | 38 locales | ⚠️ Partial (8 core locales) | Additional locales can be imported from upstream XML |
| In-app Self-Updater | Android APK install | ❌ Unsupported | Standard webOS Developer Mode requires `ares-install`/Dev Manager update |
