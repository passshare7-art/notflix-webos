# Installing Notflix on LG UT80 (webOS 25) via Developer Mode

No root access is required.

## Step 1: Enable Developer Mode on Your LG TV

1. Open **LG Apps / Content Store** on your LG UT80 TV.
2. Search for **Developer Mode** and install it.
3. Open **Developer Mode** and sign in with a free [LG Developer Account](https://webostv.developer.lge.com/).
4. Turn **Dev Mode Status** to **ON** (the TV will reboot).
5. After reboot, reopen **Developer Mode** and turn **Key Server** to **ON**.
6. Note the TV's **IP Address** and 6-character **Passphrase**.

## Step 2: Install `Notflix-webOS-v1.0.0.ipk`

### Option A — GUI (webOS Dev Manager — Recommended)
1. Install [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases) on Windows, macOS, or Linux.
2. Click **Add Device** and enter your TV's IP address and the 6-character **Passphrase** from Developer Mode.
3. Open **Apps → Install** and select `Notflix-webOS-v1.0.0.ipk`.
4. Launch **Notflix** from the LG Home bar.

### Option B — Command Line (`@webos-tools/cli`)
```bash
npm install -g @webos-tools/cli
ares-setup-device -a lgtv -i "host=<TV_IP>" -i "port=9922" -i "username=prisoner"
ares-novacom --device lgtv --getkey   # Enter 6-character passphrase
ares-install --device lgtv Notflix-webOS-v1.0.0.ipk
ares-launch --device lgtv com.notflix.webos
```

To inspect console logs & network requests on your TV:
```bash
ares-inspect --device lgtv --app com.notflix.webos --open
```

## Step 3: Post-Install Hardware Checklist on LG UT80
1. Open **Notflix** and confirm the `ИOTFLIX` splash video plays and transitions to Home.
2. Open **Settings → System & Codecs**: verify **Bundled JS Service (CORS Proxy)** reads `Connected (Node v16.20.2, ...)` and inspect the live `canPlayType()` results.
3. Test Magic Remote arrows, OK, **Back (keyCode 461)**, pointer hover/click, and double-Back exit prompt.
4. Install a Stremio stream add-on in **Profile Menu → Add-ons Manager** (or enter your TMDB/Debrid/Jellyfin keys in **Settings → Accounts & Keys**).
5. Play a compatible 4K/1080p MP4/MKV/HLS stream with AAC/AC-3/E-AC-3 audio and verify playback, seekbar, subtitles, audio switching, Sleep Timer, and resume progress across app restarts.
6. Remember to click **EXTEND** inside the TV's **Developer Mode** app before the session timer expires!
