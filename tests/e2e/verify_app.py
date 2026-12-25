#!/usr/bin/env python3
"""Playwright E2E visual & functional verification of Notflix webOS in real Chromium 1920x1080."""
import os
import subprocess
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent.parent
SHOT_DIR = ROOT / "tests" / "e2e" / "screenshots"
SHOT_DIR.mkdir(parents=True, exist_ok=True)
CHROME = "/usr/bin/google-chrome"
PORT = 4173
URL = f"http://127.0.0.1:{PORT}/"


def main():
    srv = subprocess.Popen(
        ["npx", "vite", "preview", "--port", str(PORT), "--host", "127.0.0.1", "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    time.sleep(2.5)
    errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME if os.path.exists(CHROME) else None,
                headless=True,
                args=[
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--use-gl=angle",
                    "--use-angle=swiftshader-webgl",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            )
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
            page.on("console", lambda m: errors.append(f"CONSOLE_ERR: {m.text}") if m.type == "error" else None)

            page.goto(URL, wait_until="domcontentloaded")
            page.evaluate("""() => {
                localStorage.setItem('notflix_webos_v1:global:profiles', JSON.stringify([
                    {id: 1, name: 'Eva', avatarColorHex: '#2A84E0', isPrimary: true, usesPrimaryAddons: false, ageLimit: null, pinEnabled: false},
                    {id: 2, name: 'Sam', avatarColorHex: '#F5B82E', isPrimary: false, usesPrimaryAddons: true, ageLimit: 'TP', pinEnabled: false},
                    {id: 3, name: 'Leo', avatarColorHex: '#26B554', isPrimary: false, usesPrimaryAddons: true, ageLimit: null, pinEnabled: false},
                    {id: 4, name: 'Max', avatarColorHex: '#9452EB', isPrimary: false, usesPrimaryAddons: true, ageLimit: null, pinEnabled: false}
                ]));
                localStorage.setItem('notflix_webos_v1:p1:settings', JSON.stringify({
                    appearance: { introEnabled: false, cardOpening: 'INSTANT' },
                    layout: { rememberLastProfile: false }
                }));
            }""")
            page.reload(wait_until="networkidle")
            time.sleep(1.0)

            fonts = page.evaluate("""async () => {
                await document.fonts.ready;
                return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family);
            }""")
            print("Loaded fonts:", sorted(set(fonts)))

            # 1. Profiles screen
            page.screenshot(path=str(SHOT_DIR / "01_profiles.png"))
            assert page.locator(".nf-profiles-title").is_visible(), "Profiles screen missing"
            print("01 Profiles OK")

            # Click Eva to enter Home
            page.locator(".nf-profile-card").first.click()
            page.wait_for_selector(".nf-hero-copy", timeout=15000)
            time.sleep(4.5)  # Allow live Cinemeta posters + Top 10 to load

            # 2. Home screen
            page.screenshot(path=str(SHOT_DIR / "02_home.png"))
            posters = page.locator(".nf-poster-card").count()
            print(f"02 Home OK — live posters rendered: {posters}")
            assert posters >= 4, f"Expected real posters from Cinemeta, got {posters}"

            # 3. Expanded card on focus (INSTANT=150ms)
            page.locator(".nf-row .nf-poster-card").nth(1).focus()
            time.sleep(0.9)
            page.screenshot(path=str(SHOT_DIR / "03_expanded_card.png"))
            expanded_count = page.locator(".nf-expanded-card").count()
            print(f"03 Expanded card count: {expanded_count}")

            # 4. Top 10 hollow numerals row
            top10 = page.locator(".nf-top10-slot").first
            if top10.count() > 0:
                top10.scroll_into_view_if_needed()
                time.sleep(1.2)
                page.screenshot(path=str(SHOT_DIR / "04_top10.png"))
                print("04 Top 10 OK")
            else:
                print("04 Top 10 skipped (no items)")

            # 5. What to watch today? modal
            page.locator('[data-nav-id="nav-quick-pick"]').click()
            time.sleep(0.8)
            page.screenshot(path=str(SHOT_DIR / "05_quick_pick.png"))
            assert page.locator(".nf-quickpick-modal").is_visible(), "QuickPick did not open"
            page.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', {keyCode: 461, which: 461, bubbles: true}))")
            time.sleep(0.3)
            assert page.locator(".nf-quickpick-modal").count() == 0, "Back 461 did not close QuickPick"
            print("05 QuickPick + Back(461) OK")

            # 6. Search screen & live Cinemeta fuzzy search
            page.locator('[data-nav-id="nav-search"]').click()
            time.sleep(2.2)
            page.screenshot(path=str(SHOT_DIR / "06_search.png"))
            page.locator(".nf-search-input").fill("dune")
            time.sleep(2.5)
            res_count = page.locator(".nf-search-results-grid .nf-poster-card").count()
            print(f"06 Search 'dune' live results: {res_count}")
            page.screenshot(path=str(SHOT_DIR / "07_search_results.png"))

            # 7. Detail & Stream screens
            if res_count > 0:
                page.locator(".nf-search-results-grid .nf-poster-card").first.click()
                time.sleep(2.5)
                page.screenshot(path=str(SHOT_DIR / "08_detail.png"))
                print("08 Detail OK")
                page.locator(".nf-btn-play").first.click()
                time.sleep(2.0)
                page.screenshot(path=str(SHOT_DIR / "09_stream.png"))
                print("09 Stream OK")
                # Test Back(461)
                page.evaluate("window.dispatchEvent(new KeyboardEvent('keydown', {keyCode: 461, which: 461, bubbles: true}))")
                time.sleep(0.3)

            # 8. Settings -> System & Codecs
            page.locator('[data-nav-id="nav-settings"]').click()
            time.sleep(0.6)
            page.get_by_text("System & Codecs").click()
            time.sleep(0.6)
            page.screenshot(path=str(SHOT_DIR / "10_settings_codecs.png"))
            print("10 Settings/Codecs OK")

            # 9. Add-ons Manager
            page.locator('[data-nav-id="nav-profile"]').click()
            time.sleep(0.3)
            page.get_by_text("Add-ons Manager").click()
            time.sleep(0.8)
            page.screenshot(path=str(SHOT_DIR / "11_addons.png"))
            print("11 Add-ons OK")

            # 10. Downloads honest sandbox notice
            page.locator('[data-nav-id="nav-downloads"]').click()
            time.sleep(0.5)
            page.screenshot(path=str(SHOT_DIR / "12_downloads.png"))
            print("12 Downloads OK")

            # 11. Authorized local test MP4 playback via Stremio stream protocol interception
            def mock_stream_route(route):
                if "/manifest.json" in route.request.url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body='{"id":"test.local","version":"1.0.0","name":"Local Test Stream","resources":["stream"],"types":["movie","series"],"catalogs":[]}'
                    )
                elif "/stream/" in route.request.url:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body=f'{{"streams":[{{"name":"1080p MP4 Test","title":"Authorized local test MP4 (H.264/AAC)","url":"http://127.0.0.1:{PORT}/assets/video/notflix_intro_v1.mp4"}}]}}'
                    )
                else:
                    route.continue_()

            page.route("http://test-addon.local/**", mock_stream_route)
            page.evaluate("""() => {
                const key = 'notflix_webos_v1:p1:addons';
                const addons = JSON.parse(localStorage.getItem(key) || '[]');
                addons.push({
                    baseUrl: 'http://test-addon.local',
                    manifestUrl: 'http://test-addon.local/manifest.json',
                    manifest: { id: 'test.local', version: '1.0.0', name: 'Local Test Stream', resources: ['stream'], types: ['movie','series'], catalogs: [] },
                    enabled: true,
                    isPlaceholder: false,
                    cachedAt: Date.now()
                });
                localStorage.setItem(key, JSON.stringify(addons));
            }""")
            page.reload(wait_until="networkidle")
            page.locator(".nf-profile-card").first.click()
            page.wait_for_selector("[data-hero-play='true']", timeout=15000)
            page.locator("[data-hero-play='true']").click()
            time.sleep(1.5)
            page.get_by_text("1080p MP4 Test").click()
            time.sleep(1.2)
            page.screenshot(path=str(SHOT_DIR / "13_player.png"))
            has_video = page.locator("video.nf-player-video").count() == 1
            print(f"13 PlayerScreen OK — <video> mounted: {has_video}")
            assert has_video, "Video element missing in PlayerScreen"

            browser.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=5)
        except subprocess.TimeoutExpired:
            srv.kill()

    print(f"Total console/page errors: {len(errors)}")
    for e in errors[:10]:
        print("  ", e)


if __name__ == "__main__":
    main()
