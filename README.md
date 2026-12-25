# Notflix for LG webOS

A faithful platform port of **[Notflix Android TV](https://github.com/DaoeZ/notflix)** (stable release `1.0.10`, commit `9edac59`) to **LG webOS 25** (targeted at the LG UT80 43" 4K Smart TV, Developer Mode, **no root required**).

- **License:** [GNU General Public License v3.0](LICENSE)
- **App ID:** `com.notflix.webos`
- **Bundled CORS/Subtitle/Companion Service:** `com.notflix.webos.service` (Node.js v16.20.2 Luna JS service)
- **UI Resolution:** `1920×1080` (hardware-scaled to `3840×2160` on UHD panels; `<video>` decodes at native 4K)

> Notflix hosts, indexes, and distributes **no content**. It displays only what your configured Stremio add-ons, media servers, and providers return.

## Architecture

- **Frontend:** React 18 + TypeScript + Vite (targeting Chromium 108/120 with relative `base: './'` paths for `file://` packaged webOS apps)
- **Exact Notflix Design System:** Preserves upstream `ИOTFLIX` vector wordmark, `#E50914` accent (+ 6 presets), `#0B0B0D` surfaces, `Inter`/`DM Sans`/`Open Sans`/`Bebas Neue` TTFs, original `notflix_intro_v1.mp4`, horizontal top nav bar (+ classic Nuvio sidebar option), 6-item rotating hero billboard with Ken Burns zoom, expanding landscape cards (`150ms`/`1.2s`/`2.0s`, 5 circular actions + `···`, End Time), hollow Top 10 numerals, `What to watch today?` picker, `Who's watching?` profiles with KIDS mode & PIN, 6-column A–Z/0–9 search keyboard, full-screen detail stage with glass episodes panel, and 7-section Settings workspace.
- **Bundled Luna JS Service (`service/`):** Plain CommonJS compatible with webOS 25's Node.js v16.20.2 runtime. Provides CORS-free HTTP/HTTPS proxying (with cross-origin auth stripping), SRT/ASS/SSA → clean WebVTT conversion (encoding detection + curly-brace note cleanup), and optional LAN phone companion server for Search QR typing.
- **Video Player:** Native HTML5 / webOS Starfish hardware `<video>` (MP4/MKV/TS/WebM), `hls.js` (ABR + multi-audio), `dash.js` (W3C EME ClearKey), custom styled subtitle overlay (`±0.5s` sync, SDH strip, subtitles on rewind), Web Audio Night Mode DRC, Sleep Timer (10s fade-out), Skip Intro/Recap (`IntroDB`/`AniSkip`), Up Next countdown, and Still Watching?.

## Build & Package

```bash
npm install
npm test
npm run package
```

Produces `release/Notflix-webOS-v1.0.0.ipk` and validates its Debian `ar` structure, `appinfo.json`, `services.json`, `packageinfo.json`, bundled assets, `LICENSE`, and secret hygiene via `scripts/verify-ipk.py`.

## Documentation

- [Installation via LG Developer Mode](docs/INSTALL_WEBOS.md)
- [Feature Parity Matrix](docs/FEATURE_PARITY.md)
- [Codec & Container Compatibility (LG UT80 / webOS 25)](docs/CODEC_COMPATIBILITY.md)
- [Known Platform Limitations](docs/PLATFORM_LIMITATIONS.md)
- [Test Results & Evidence](docs/TEST_RESULTS.md)
- [Upstream Synchronization Guide](docs/UPSTREAM_SYNC.md)

## Credits & Attribution

- **[DaoeZ/notflix](https://github.com/DaoeZ/notflix)** (GPL-3.0) — original Notflix Android TV application, UI design, brand marks, intro video, and core logic.
- **[NuvioTV](https://github.com/NuvioMedia/NuvioTV)** (GPL-3.0) — underlying engine and add-on architecture.
- **Bebas Neue** by Dharma Type (SIL OFL 1.1).
- Technical webOS references consulted: `iqui27/nuvio-native-legacy`, `Rofocale11/nuvio-native`, `betterstremio/origin`.
- Full notices in [`NOTICE.txt`](NOTICE.txt) and `public/licenses/`.
