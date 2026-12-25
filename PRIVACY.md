# Privacy Policy — Notflix for LG webOS

Notflix for LG webOS has **no ads, no analytics, no telemetry, and no tracking**.

All settings, profiles, watch history, watch progress, library items, installed add-ons, and optional provider API keys are stored **locally on your television** inside the app's sandboxed webOS storage (`localStorage`).

## External Services (User-Initiated Only)

Network requests are made only to services you configure or browse:
- **Stremio Add-ons** (default: Cinemeta `v3-cinemeta.strem.io` for metadata, OpenSubtitles v3 `opensubtitles-v3.strem.io` for subtitles).
- **TMDB** (only if you enter a TMDB API key in Settings).
- **Trakt / Simkl / MDBList** (only if you explicitly connect an account or enter a key).
- **Debrid Providers** (TorBox / Premiumize / Real-Debrid — only if you enter an API key).
- **Media Servers** (Jellyfin / Emby / Plex — only if you add your server).
- **IntroDB / AniSkip** (for skip-intro timestamps; public IMDb/MAL ID only).
- **Wikipedia / Wikidata** (optional title summary; public IMDb ID only, CC BY-SA 4.0).
- **JustWatch GraphQL & Netflix Tudum** (public trending Top 10 rankings; no personal data sent).
- **Parental Guide API** (`api.tiffara.com`; public IMDb ID only).
- **Optional Nuvio/Supabase Account** (only if you explicitly configure and sign in).

No secrets, API keys, or credentials are hardcoded or transmitted to any third-party analytics endpoint.
