# Known Platform Limitations (Non-Rooted LG webOS 25)

1. **No Root / Standard Developer Mode Sandbox**
   - Packaged web apps cannot install native system daemons, modify LS2 security policies, or access arbitrary filesystem paths.
   - LG Developer Mode sessions expire periodically (typically 50–999 hours depending on LG app version) and must be renewed in the Developer Mode app, or installed apps are removed by webOS.
2. **No On-Device BitTorrent / P2P Engine**
   - `lib-nuvio-engine` (Android AAR) cannot run inside a non-rooted webOS web app. Configure a Debrid provider (TorBox, Premiumize, Real-Debrid) in `Settings → Accounts & Keys` to resolve torrent/infoHash streams into direct HTTPS URLs.
3. **No Local Offline Downloads**
   - Per LG's official webOS documentation, web apps cannot download media files to persistent TV storage readable by `<video>`.
4. **No Native `libmpv`, `libdovi` DV7→8.1, `sherpa-onnx` ASR Auto-Sync, or GLSL Sharpen**
   - Replaced with Chromium 120 hardware `<video>` + `hls.js` + `dash.js` (ClearKey), manual subtitle sync (`±0.5s`), Web Audio Night Mode DRC, and subtle CSS clarity toggle.
5. **No DTS / DTS-HD / DTS:X / Dolby Atmos / Dolby Vision on LG UT80**
   - Hardware limitations of the entry-level LG UT80 LCD TV (`alpha 5 Gen7`). Pre-flight warnings guide users toward compatible AAC/AC-3/E-AC-3 + HDR10/SDR streams.
6. **Cookies Disabled on `file://` Packaged Apps**
   - LG webOS disables cookies for packaged web apps. All authentication uses bearer tokens, API keys, or our bundled Node.js v16.20.2 Luna JS service (`com.notflix.webos.service`).
7. **Web Audio Night Mode DRC & CORS**
   - `MediaElementAudioSourceNode` requires CORS-enabled video responses; if a stream server omits `Access-Control-Allow-Origin`, playback continues normally without DRC amplification.
8. **Inbound LAN Port for Phone Companion QR**
   - Bundled JS service listens on port `8097` (or next free port) when triggered from Search. Some router/TV firewall settings may restrict inbound LAN connections on non-rooted Developer Mode.
9. **Embedded Bitmap Subtitles (PGS/VobSub)**
   - HTML5 `<video>` cannot decode PGS/VobSub bitmap streams. External SRT/ASS/SSA/VTT subtitles from OpenSubtitles v3 or other Stremio add-ons are fetched and rendered via Notflix's custom overlay engine.
10. **No Built-In Private Keys**
    - Following upstream Notflix build-from-source policy, no private TMDB/Trakt/Simkl/Supabase keys are committed. Cinemeta + OpenSubtitles v3 work immediately without keys.
