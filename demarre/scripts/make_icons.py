"""Génère les icônes PNG de l'app (déjà commitées ; à relancer seulement si tu changes le design).
Usage : python scripts/make_icons.py   (nécessite Pillow : pip install pillow)"""
from PIL import Image, ImageDraw

BG = (11, 11, 15)
ACCENT = (124, 92, 255)

def icon(size: int, maskable: bool = False) -> Image.Image:
    s = size * 4  # supersampling
    img = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(img)
    pad = s * (0.22 if maskable else 0.16)
    # cercle d'accent
    d.ellipse([pad, pad, s - pad, s - pad], fill=ACCENT)
    # triangle « lecture »
    cx, cy, r = s / 2, s / 2, (s - 2 * pad) * 0.26
    d.polygon([(cx - r * 0.75, cy - r), (cx - r * 0.75, cy + r), (cx + r * 1.05, cy)], fill=(255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)

for name, size, mask in [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, False),
]:
    icon(size, mask).save(f"public/{name}")
print("ok")
