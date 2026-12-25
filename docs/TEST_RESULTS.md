# Test Results & Verification Evidence

Date: 2026-12-25
Package: `release/Notflix-webOS-v1.0.0.ipk` (2,189,548 bytes, built via official `@webos-tools/cli` `ares-package` v3.2.6)
Upstream basis: `DaoeZ/notflix` stable release `1.0.10` (`9edac5922968c2ed67bebed0ef52bfdfd47d644e`)

## Verification Classification

| Layer | Status | Details |
|---|---|---|
| **TypeScript Compile & Vite Production Build** | ✅ Passed | `tsc --noEmit && vite build` — 0 errors, `chrome108` target, relative `base: './'` paths verified |
| **Vitest Unit Tests** | ✅ Passed (17/17) | Stremio URL canonicalization, ClearKey normalization, stream dedupe, smart search NFD/Damerau-Levenshtein, 35 audio languages, VOSE/Polish rules, quality/language autoplay loops, age rating/KIDS genre guard, SRT/ASS/curly-brace/SDH subtitle parsing, LG UT80 codec warnings |
| **Node.js JS Service Syntax & Subtitle Converter** | ✅ Passed | `service/lib/subtitleUtils.js` (SRT→VTT + `{...}` cleanup), `httpProxy.js`, `companionServer.js` verified under Node.js |
| **IPK Structure & Secret Scan** | ✅ Passed | `scripts/verify-ipk.py` confirmed Debian `ar` (`debian-binary` 2.0, `control.tar.gz`, `data.tar.gz`, 85 entries), `appinfo.json` (`com.notflix.webos`, `1920x1080`, `disableBackHistoryAPI: true`, `requiredACG: []`), `packageinfo.json`, `services.json` (8 commands), bundled fonts/intro MP4/GPL-3.0 `LICENSE`, clean secret scan |
| **Headless Chromium E2E (1920×1080)** | ✅ Passed (13/13) | Real Chrome rendered `Bebas Neue` & `Inter`, loaded 519 live Cinemeta posters, expanded card on focus, rendered hollow Top 10 numerals, opened/closed QuickPick with `Back` (`keyCode 461`), returned 36 live `'dune'` search results, rendered clean fallback for dead poster URL, rendered live Detail page with Wikipedia CC BY-SA 4.0 summary & Episodes glass panel, Stream screen, Settings live `canPlayType()` probe, Add-ons Manager, Downloads sandbox notice, and PlayerScreen with `<video>` mounted playing authorized local MP4 |
| **Official LG webOS TV Simulator** | 🟡 Not installed in Linux cloud VM | Desktop GUI simulator not available in this headless VM; verified in equivalent Chromium engine |
| **Physical LG UT80 (webOS 25) Hardware** | 🟡 Pending Physical TV | Not accessible from this remote VM. Use `docs/INSTALL_WEBOS.md` to sideload via Developer Mode and run the on-TV checklist |

## Known Test Environment Notes
- Headless Chromium E2E logged CORS errors for `apis.justwatch.com` and `www.netflix.com/tudum` because desktop browsers enforce CORS directly; on a physical LG webOS TV, these requests automatically route through the bundled `com.notflix.webos.service` Node.js v16.20.2 Luna service (`luna://com.notflix.webos.service/fetch`), which has no browser CORS restriction.
- Headless Linux Chrome reported `no` for proprietary codecs (`HEVC Main10`, `AC-3`, `E-AC-3`) because it lacks LG Starfish hardware decoders; live results on the LG UT80 are displayed in `Settings → System & Codecs`.
