#!/usr/bin/env python3
"""Generate crisp Notflix LG webOS icons and splash screen from the exact upstream vector geometry."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
APP_DIR = ROOT / "app"
APP_DIR.mkdir(parents=True, exist_ok=True)

BG = (11, 11, 13, 255)       # #0B0B0D (Notflix BaseBackground)
RED = (229, 9, 20, 255)      # #E50914 (Notflix Brand Red)
DARK_RED = (140, 6, 12, 255)


def draw_mirrored_n(draw: ImageDraw.ImageDraw, x0: float, y0: float, w: float, h: float, color=RED):
    """Exact geometry from upstream notflix_mark.xml (viewport 112x200)."""
    sx = w / 112.0
    sy = h / 200.0

    def pt(x, y):
        return (x0 + x * sx, y0 + y * sy)

    # Left vertical bar
    draw.rectangle([pt(0, 0), pt(34, 200)], fill=color)
    # Right vertical bar
    draw.rectangle([pt(78, 0), pt(112, 200)], fill=color)
    # Shadow along diagonal
    draw.polygon([pt(0, 179.6), pt(78, 0), pt(112, 0), pt(112, 20.4), pt(34, 200), pt(0, 200)], fill=color)


def draw_wordmark(img: Image.Image, cx: int, cy: int, total_height: int):
    """Render exact upstream notflix_wordmark.xml geometry (738x200) at 4x supersampling."""
    ss = 4
    vw, vh = 738.0, 200.0
    scale = (total_height * ss) / vh
    w = int(round(vw * scale))
    h = int(round(vh * scale))
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    def rect(gx, x, y, rw, rh):
        d.rectangle([(gx + x) * scale, y * scale, (gx + x + rw) * scale, (y + rh) * scale], fill=RED)

    def poly(gx, pts):
        d.polygon([((gx + px) * scale, py * scale) for px, py in pts], fill=RED)

    # Mirrored N (x=0)
    rect(0, 0, 0, 34, 200)
    rect(0, 78, 0, 34, 200)
    poly(0, [(0, 179.6), (78, 0), (112, 0), (112, 20.4), (34, 200), (0, 200)])

    # O (x=128)
    d.rounded_rectangle(
        [128 * scale, 0, (128 + 100) * scale, 200 * scale],
        radius=44 * scale,
        fill=RED,
    )
    d.rounded_rectangle(
        [(128 + 34) * scale, 34 * scale, (128 + 66) * scale, 166 * scale],
        radius=14 * scale,
        fill=(0, 0, 0, 0),
    )

    # T (x=244)
    rect(244, 0, 0, 104, 34)
    rect(244, 35, 0, 34, 200)

    # F (x=364)
    rect(364, 0, 0, 34, 200)
    rect(364, 0, 0, 92, 34)
    rect(364, 0, 86, 78, 32)

    # L (x=472)
    rect(472, 0, 0, 34, 200)
    rect(472, 0, 166, 88, 34)

    # I (x=576)
    rect(576, 0, 0, 34, 200)

    # X (x=626)
    poly(626, [(0, 0), (38, 0), (112, 200), (74, 200)])
    poly(626, [(74, 0), (112, 0), (38, 200), (0, 200)])

    resized = layer.resize((w // ss, h // ss), Image.Resampling.LANCZOS)
    img.alpha_composite(resized, (cx - resized.width // 2, cy - resized.height // 2))


def make_icon(size: int, filename: str):
    ss = 4
    canvas = Image.new("RGBA", (size * ss, size * ss), BG)
    draw = ImageDraw.Draw(canvas)

    # Subtle radial glow behind mark
    glow = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r_frac, alpha in [(0.48, 18), (0.36, 26), (0.24, 34)]:
        rad = size * ss * r_frac
        cx = cy = size * ss / 2
        gd.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(229, 9, 20, alpha))
    canvas.alpha_composite(glow)

    mark_h = size * ss * 0.62
    mark_w = mark_h * (112.0 / 200.0)
    x0 = (size * ss - mark_w) / 2
    y0 = (size * ss - mark_h) / 2
    # Subtle depth shadow on diagonal under left bar
    draw_mirrored_n(draw, x0, y0, mark_w, mark_h, RED)

    out = canvas.resize((size, size), Image.Resampling.LANCZOS).convert("RGB")
    out.save(APP_DIR / filename, "PNG", optimize=True)
    print(f"Generated {filename} ({size}x{size})")


def make_splash():
    w, h = 1920, 1080
    img = Image.new("RGBA", (w, h), BG)
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for rx, ry, alpha in [(720, 340, 22), (480, 220, 30), (260, 120, 38)]:
        gd.ellipse([w // 2 - rx, h // 2 - ry, w // 2 + rx, h // 2 + ry], fill=(229, 9, 20, alpha))
    from PIL import ImageFilter
    glow = glow.filter(ImageFilter.GaussianBlur(radius=95))
    img.alpha_composite(glow)
    draw_wordmark(img, w // 2, h // 2, total_height=168)
    img.convert("RGB").save(APP_DIR / "splashBackground.png", "PNG", optimize=True)
    print("Generated splashBackground.png (1920x1080)")


if __name__ == "__main__":
    make_icon(80, "icon.png")
    make_icon(130, "largeIcon.png")
    make_icon(400, "icon400.png")
    make_splash()
