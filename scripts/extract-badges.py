"""
Cuts assets/badges-sheet.png (2x2, black background) into four transparent badge PNGs in
icons/badges/: scout (top left), hyper (top right), mod (bottom left), godmode (bottom right).

Alpha: the black that touches the border of each quarter is background (alpha 0) and everything
inside the badge stays opaque. In a thin band around the badge the alpha follows the brightest
colour channel and the colour is lifted to match (un-premultiplied), so the glow fades out
cleanly with no black halo on light or coloured backgrounds. Pillow only.

    python scripts/extract-badges.py
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "assets" / "badges-sheet.png"
OUT = ROOT / "icons" / "badges"
NAMES = [["scout", "hyper"], ["mod", "godmode"]]
SIZE = 72  # retina for 18 px in chat and 26 px in the popup
MARGIN = 2
BLACK = 14  # brightest channel below this is background
BAND = 7  # px around the badge where the glow fades
FULL = 110  # brightest channel at which a glow pixel is fully opaque


def cut(tile):
    r, g, b = tile.split()
    peak = ImageChops.lighter(ImageChops.lighter(r, g), b)
    # background = near-black connected to the border
    probe = peak.point(lambda v: 0 if v < BLACK else 255)
    w, h = probe.size
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if probe.getpixel(corner) == 0:
            ImageDraw.floodfill(probe, corner, 128)
    outside = probe.point(lambda v: 255 if v == 128 else 0)
    # the band: outside pixels' neighbourhood, i.e. just inside the badge's edge
    near = outside.filter(ImageFilter.MaxFilter(BAND * 2 + 1))

    rp, gp, bp, pp = r.load(), g.load(), b.load(), peak.load()
    op, np_ = outside.load(), near.load()
    out = Image.new("RGBA", tile.size)
    px = out.load()
    for y in range(h):
        for x in range(w):
            if op[x, y]:
                continue  # background stays transparent
            m = pp[x, y]
            if np_[x, y] and m < FULL:
                a = max(1, m * 255 // FULL)
                k = FULL / max(m, 1)
                px[x, y] = (min(255, int(rp[x, y] * k)), min(255, int(gp[x, y] * k)), min(255, int(bp[x, y] * k)), a)
            else:
                px[x, y] = (rp[x, y], gp[x, y], bp[x, y], 255)
    return out


def finish(icon):
    box = icon.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox()
    icon = icon.crop(box)
    inner = SIZE - 2 * MARGIN
    scale = inner / max(icon.size)
    icon = icon.resize((max(1, round(icon.width * scale)), max(1, round(icon.height * scale))), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(icon, ((SIZE - icon.width) // 2, (SIZE - icon.height) // 2))
    return canvas


def main():
    sheet = Image.open(SHEET).convert("RGB")
    half_w, half_h = sheet.width // 2, sheet.height // 2
    OUT.mkdir(parents=True, exist_ok=True)
    for row in range(2):
        for col in range(2):
            tile = sheet.crop((col * half_w, row * half_h, (col + 1) * half_w, (row + 1) * half_h))
            icon = finish(cut(tile))
            icon.save(OUT / f"{NAMES[row][col]}.png", optimize=True)
            print(NAMES[row][col], icon.size)


if __name__ == "__main__":
    main()
