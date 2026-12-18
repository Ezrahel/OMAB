# Usage: python3 scripts/generate-brand-assets.py omab_logo.jpg public   (needs Pillow)
"""Builds web logo and favicon assets from omab_logo.jpg (white background, thin dark frame)."""
import sys
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
im = Image.open(SRC).convert('RGB')
W, H = im.size
im = im.crop((6, 6, W - 6, H - 6))  # drop the dark frame
OX, OY = 6, 6

def color_to_alpha(img):
    """Treat white as transparent ('color to alpha'); composited on white it looks identical."""
    out = Image.new('RGBA', img.size)
    src = img.load(); dst = out.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            r, g, b = src[x, y]
            a = 255 - min(r, g, b)
            if a < 12:  # JPEG noise in the white background
                dst[x, y] = (255, 255, 255, 0)
                continue
            f = lambda c: max(0, min(255, round((c - (255 - a)) * 255 / a)))
            dst[x, y] = (f(r), f(g), f(b), a)
    return out

def fit(img, size, pad_ratio, background=(255, 255, 255, 0)):
    canvas = Image.new('RGBA', (size, size), background)
    inner = round(size * (1 - 2 * pad_ratio))
    scaled = img.copy(); scaled.thumbnail((inner, inner), Image.LANCZOS)
    canvas.alpha_composite(scaled, ((size - scaled.width) // 2, (size - scaled.height) // 2))
    return canvas

# Full logo (text + emblem), trimmed.
gray = im.convert('L').point(lambda v: 255 if v < 230 else 0)
l, t, r, b = gray.getbbox()
pad = 8
full = color_to_alpha(im.crop((l - pad, t - pad, r + pad, b + pad)))
full.thumbnail((640, 640), Image.LANCZOS)
full.save(f'{OUT}/brand/omab-logo.png', optimize=True)

# Emblem only: the circle (centre 408,353, r≈184 in the original), masked so the
# curved "PHARMACEUTICALS'" text around it is excluded.
cx, cy, rad = 408 - OX, 353 - OY, 192
emblem_rgb = im.crop((cx - rad, cy - rad, cx + rad, cy + rad))
emblem = color_to_alpha(emblem_rgb)
mask = Image.new('L', emblem.size, 0)
ImageDraw.Draw(mask).ellipse((0, 0, emblem.size[0] - 1, emblem.size[1] - 1), fill=255)
alpha = Image.composite(emblem.getchannel('A'), Image.new('L', emblem.size, 0), mask)
emblem.putalpha(alpha)
emblem = emblem.crop(emblem.getbbox())

# Sit the emblem on a white disc so its white centre stays white on dark tabs and backgrounds.
disc = Image.new('RGBA', emblem.size, (255, 255, 255, 0))
ImageDraw.Draw(disc).ellipse((0, 0, emblem.size[0] - 1, emblem.size[1] - 1), fill=(255, 255, 255, 255))
disc.alpha_composite(emblem)
emblem = disc

fit(emblem, 512, 0.02).save(f'{OUT}/brand/omab-mark.png', optimize=True)

# Favicons: transparent for browser tabs, white tile for home screens (iOS ignores transparency).
fit(emblem, 32, 0.0).save(f'{OUT}/favicon-32x32.png')
fit(emblem, 16, 0.0).save(f'{OUT}/favicon-16x16.png')
fit(emblem, 256, 0.0).save(f'{OUT}/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
fit(emblem, 180, 0.1, (255, 255, 255, 255)).convert('RGB').save(f'{OUT}/apple-touch-icon.png', optimize=True)
fit(emblem, 192, 0.1, (255, 255, 255, 255)).convert('RGB').save(f'{OUT}/icon-192.png', optimize=True)
fit(emblem, 512, 0.1, (255, 255, 255, 255)).convert('RGB').save(f'{OUT}/icon-512.png', optimize=True)
# Maskable: Android crops to a circle/squircle, so keep the emblem inside the 80% safe zone.
fit(emblem, 512, 0.16, (255, 255, 255, 255)).convert('RGB').save(f'{OUT}/icon-maskable-512.png', optimize=True)

# Social share image (1200x630): full logo centred on white.
og = Image.new('RGBA', (1200, 630), (255, 255, 255, 255))
logo = full.copy(); logo.thumbnail((520, 520), Image.LANCZOS)
og.alpha_composite(logo, ((1200 - logo.width) // 2, (630 - logo.height) // 2))
og.convert('RGB').save(f'{OUT}/brand/og-image.png', optimize=True)
print('full', full.size, 'emblem', emblem.size)
