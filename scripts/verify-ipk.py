#!/usr/bin/env python3
"""Verify LG webOS IPK structure (Debian ar archive), metadata, assets, permissions, and secret hygiene."""
import io
import json
import re
import sys
import tarfile
from pathlib import Path

REQUIRED_APP_FILES = [
    "appinfo.json",
    "index.html",
    "icon.png",
    "largeIcon.png",
    "splashBackground.png",
]

REQUIRED_SERVICE_FILES = [
    "package.json",
    "services.json",
    "index.js",
]

SECRET_PATTERNS = [
    re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{30,}"),
    re.compile(r"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}"),
    re.compile(r"-----BEGIN (?:RSA |EC )?PRIVATE KEY-----"),
]


def parse_ar(data: bytes):
    if not data.startswith(b"!<arch>\n"):
        raise ValueError("Not a valid ar archive (IPK must start with !<arch>\\n)")
    pos = 8
    members = {}
    while pos < len(data):
        if pos + 60 > len(data):
            raise ValueError(f"Truncated ar header at offset {pos}")
        hdr = data[pos : pos + 60]
        name = hdr[0:16].decode("ascii").strip().rstrip("/")
        size = int(hdr[48:58].decode("ascii").strip())
        if hdr[58:60] != b"`\n":
            raise ValueError(f"Invalid ar header magic at offset {pos}")
        body = data[pos + 60 : pos + 60 + size]
        members[name] = body
        pos += 60 + size + (size % 2)
    return members


def main():
    if len(sys.argv) < 2:
        print("Usage: verify-ipk.py <path-to-ipk>", file=sys.stderr)
        sys.exit(2)

    ipk_path = Path(sys.argv[1])
    if not ipk_path.is_file():
        print(f"ERROR: IPK not found: {ipk_path}", file=sys.stderr)
        sys.exit(1)

    raw = ipk_path.read_bytes()
    members = parse_ar(raw)
    print(f"IPK: {ipk_path.name} ({len(raw):,} bytes)")
    print(f"AR members: {list(members.keys())}")

    for req in ("debian-binary", "control.tar.gz", "data.tar.gz"):
        if req not in members:
            raise AssertionError(f"Missing required IPK member: {req}")

    deb_bin = members["debian-binary"].decode("ascii").strip()
    if deb_bin != "2.0":
        raise AssertionError(f"Unexpected debian-binary version: {deb_bin}")

    with tarfile.open(fileobj=io.BytesIO(members["control.tar.gz"]), mode="r:gz") as ctar:
        control_names = ctar.getnames()
        control_file = next((m for m in ctar.getmembers() if m.name.endswith("control")), None)
        if not control_file:
            raise AssertionError("control.tar.gz missing control file")
        control_text = ctar.extractfile(control_file).read().decode("utf-8")
        print("--- control ---")
        print(control_text.strip())

    with tarfile.open(fileobj=io.BytesIO(members["data.tar.gz"]), mode="r:gz") as dtar:
        entries = {m.name.lstrip("./"): m for m in dtar.getmembers()}
        app_prefix = "usr/palm/applications/com.notflix.webos/"
        svc_prefix = "usr/palm/services/com.notflix.webos.service/"
        pkg_prefix = "usr/palm/packages/com.notflix.webos/"

        for f in REQUIRED_APP_FILES:
            if app_prefix + f not in entries:
                raise AssertionError(f"Missing app file: {app_prefix + f}")
        for f in REQUIRED_SERVICE_FILES:
            if svc_prefix + f not in entries:
                raise AssertionError(f"Missing service file: {svc_prefix + f}")
        if pkg_prefix + "packageinfo.json" not in entries:
            raise AssertionError("Missing packageinfo.json")

        appinfo = json.loads(dtar.extractfile(entries[app_prefix + "appinfo.json"]).read().decode("utf-8"))
        assert appinfo["id"] == "com.notflix.webos", "Bad app ID"
        assert appinfo["type"] == "web", "Expected web app type"
        assert appinfo["resolution"] == "1920x1080", "Expected 1920x1080 resolution"
        assert appinfo["disableBackHistoryAPI"] is True, "disableBackHistoryAPI must be true"
        print(f"appinfo.json OK: id={appinfo['id']} version={appinfo['version']} res={appinfo['resolution']}")

        pkginfo = json.loads(dtar.extractfile(entries[pkg_prefix + "packageinfo.json"]).read().decode("utf-8"))
        print(f"packageinfo.json OK: {pkginfo}")

        svcinfo = json.loads(dtar.extractfile(entries[svc_prefix + "services.json"]).read().decode("utf-8"))
        assert svcinfo["id"] == "com.notflix.webos.service"
        print(f"services.json OK: commands={[c['name'] for c in svcinfo['services'][0]['commands']]}")

        # Check fonts, svg, intro video, licenses bundled
        has_font = any("assets/fonts/notflix_bebas_neue_regular.ttf" in n for n in entries)
        has_inter = any("assets/fonts/inter_variable.ttf" in n for n in entries)
        has_intro = any("assets/video/notflix_intro_v1.mp4" in n for n in entries)
        has_license = app_prefix + "LICENSE" in entries
        assert has_font and has_inter and has_intro and has_license, "Missing bundled Notflix brand assets or LICENSE"
        print("Bundled fonts, intro MP4, and GPL-3.0 LICENSE verified.")

        # Check secret hygiene in text files
        for name, member in entries.items():
            if not member.isfile():
                continue
            if name.endswith((".js", ".json", ".html", ".css", ".txt", ".md")):
                if member.size > 3 * 1024 * 1024:
                    continue
                content = dtar.extractfile(member).read().decode("utf-8", errors="ignore")
                for pat in SECRET_PATTERNS:
                    if pat.search(content):
                        raise AssertionError(f"Potential secret detected in {name}: {pat.pattern}")

        print(f"Total entries in data.tar.gz: {len(entries)}")
        print("Secret scan: CLEAN")

    print("VERIFICATION PASSED.")


if __name__ == "__main__":
    main()
