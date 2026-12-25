#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$ROOT/app/appinfo.json').version")"
OUT_DIR="$ROOT/release"
STAGE_DIR="$ROOT/.ipk-stage"
TARGET_IPK="$OUT_DIR/Notflix-webOS-v${VERSION}.ipk"

echo "==> Building Notflix webOS v${VERSION}..."
cd "$ROOT"

if [ ! -f "$ROOT/app/icon.png" ] || [ ! -f "$ROOT/app/splashBackground.png" ]; then
  python3 "$ROOT/scripts/gen-icons.py"
fi

npm run build

rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR/app" "$STAGE_DIR/service" "$OUT_DIR"

cp -r "$ROOT/dist/"* "$STAGE_DIR/app/"
cp "$ROOT/app/appinfo.json" "$STAGE_DIR/app/"
cp "$ROOT/app/icon.png" "$STAGE_DIR/app/"
cp "$ROOT/app/largeIcon.png" "$STAGE_DIR/app/"
cp "$ROOT/app/splashBackground.png" "$STAGE_DIR/app/"
cp "$ROOT/LICENSE" "$STAGE_DIR/app/LICENSE"
cp "$ROOT/NOTICE.txt" "$STAGE_DIR/app/NOTICE.txt" 2>/dev/null || true

cp -r "$ROOT/service/"* "$STAGE_DIR/service/"

# Ensure permissions are readable by non-root webOS uid
find "$STAGE_DIR" -type d -exec chmod 755 {} +
find "$STAGE_DIR" -type f -exec chmod 644 {} +

if command -v ares-package >/dev/null 2>&1; then
  ARES="ares-package"
elif [ -x "/opt/nvm/current/bin/ares-package" ]; then
  ARES="/opt/nvm/current/bin/ares-package"
else
  echo "ERROR: ares-package not found. Install @webos-tools/cli globally." >&2
  exit 1
fi

echo "==> Packaging app + bundled JS service with $ARES..."
"$ARES" --no-minify "$STAGE_DIR/app" "$STAGE_DIR/service" -o "$OUT_DIR"

RAW_IPK="$(ls -t "$OUT_DIR"/com.notflix.webos_*.ipk | head -n 1)"
cp -f "$RAW_IPK" "$TARGET_IPK"
rm -f "$RAW_IPK"
rm -rf "$STAGE_DIR"

echo "==> Packaged: $TARGET_IPK"
ls -lh "$TARGET_IPK"

python3 "$ROOT/scripts/verify-ipk.py" "$TARGET_IPK"
