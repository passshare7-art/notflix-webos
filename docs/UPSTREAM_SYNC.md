# Upstream Synchronization Guide

This webOS port tracks **DaoeZ/notflix** (`https://github.com/DaoeZ/notflix`), initially ported from stable release **`1.0.10`** (`9edac5922968c2ed67bebed0ef52bfdfd47d644e`).

## Checking for Upstream Updates
```bash
git clone --depth 50 https://github.com/DaoeZ/notflix.git /tmp/notflix-upstream
cd /tmp/notflix-upstream
git log 9edac5922968c2ed67bebed0ef52bfdfd47d644e..HEAD --oneline
```

## Sync Mapping (Android TV → webOS)

| Upstream Path | webOS Port Path |
|---|---|
| `app/src/main/java/com/nuvio/tv/ui/appearance/notflix/*` | `src/index.css`, `src/components/*` |
| `app/src/main/java/com/nuvio/tv/ui/screens/home/*` | `src/screens/HomeScreen.tsx`, `src/components/HeroBillboard.tsx`, `src/components/PosterRow.tsx` |
| `app/src/main/java/com/nuvio/tv/ui/screens/search/NotflixSmartSearch.kt` | `src/services/smartSearch.ts` |
| `app/src/main/java/com/nuvio/tv/core/player/StreamAutoPlay*.kt`, `AudioLanguages.kt` | `src/services/autoplay.ts` |
| `app/src/main/java/com/nuvio/tv/core/profile/Age*.kt` | `src/services/ageRating.ts` |
| `app/src/main/java/com/nuvio/tv/data/repository/*Addon*.kt` | `src/services/addonApi.ts` |
| `app/src/main/java/com/nuvio/tv/core/tmdb/*` | `src/services/tmdb.ts`, `src/services/top10.ts` |
| `app/src/main/res/font/*`, `res/raw/*.svg`, `res/raw/notflix_intro_v1.mp4` | `public/assets/*` |

## Releasing a New webOS Build
1. Bump `"version"` in `package.json`, `app/appinfo.json`, and `service/package.json`.
2. Run `npm test && npm run package`.
3. Tag and push `git tag vX.Y.Z && git push --tags` to trigger `.github/workflows/release.yml`, which builds, verifies, and publishes `Notflix-webOS-vX.Y.Z.ipk`.
