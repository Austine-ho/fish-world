#!/usr/bin/env python3
"""暗場景貼圖：Gemini zip → public/
- tex/<name>.jpg  → public/textures/<name>/diff.jpg、nor.jpg、rough.jpg（由亮度推算高度→法線；亮度反推粗糙度）
- neon/<name>.jpg → public/decor/neon_<name>.webp（黑底，給加法混合用）
- win/<name>.jpg  → public/decor/win_<name>.webp（4×4 窗戶格）
- art/<name>.jpg  → public/decor/art_<name>.webp
用法：python3 tools/dark_art.py ~/Downloads/fish-world-dark.zip [更多 zip…]"""
import sys, io, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

PUB = Path(__file__).resolve().parent.parent / 'public'
# 每種材質的粗糙度範圍與法線強度（濕的東西比較亮滑）
ROUGH = {'cave_wet_rock': (0.25, 0.75), 'cave_flowstone': (0.2, 0.6), 'wet_asphalt': (0.15, 0.7), 'clear_ice': (0.05, 0.3),
         'sulfur_crust': (0.4, 0.8), 'deck_steel': (0.3, 0.8), 'teak_floor': (0.3, 0.6), 'glow_cap': (0.3, 0.6)}
STRENGTH = {'clear_ice': 0.6, 'linen': 1.2, 'canvas_tent': 1.5, 'sleeping_bag': 2.0, 'glow_cap': 1.0}


def seamless(im):
    """邊緣交叉淡化，保證可平鋪（Gemini 偶爾有接縫）。"""
    a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]; b = 48
    sh = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    m = np.ones((h, w), np.float32)
    ramp = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / b, 0, 1)
    rampy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / b, 0, 1)
    m = np.minimum(m * ramp[None, :], rampy[:, None])
    out = a * m[..., None] + sh * (1 - m[..., None])
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def maps(im, name):
    im = seamless(im.resize((1024, 1024), Image.LANCZOS))
    g = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    s = STRENGTH.get(name, 2.5)
    dx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * s
    dy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * s
    n = np.dstack([-dx, dy, np.ones_like(g) * 0.5]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    nor = Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))
    lo, hi = ROUGH.get(name, (0.6, 0.95))
    r = lo + (1 - g) * (hi - lo)
    rough = Image.fromarray((r * 255).astype(np.uint8))
    out = PUB / 'textures' / name; out.mkdir(parents=True, exist_ok=True)
    im.save(out / 'diff.jpg', quality=86); nor.save(out / 'nor.jpg', quality=88); rough.save(out / 'rough.jpg', quality=80)


def main():
    n = 0
    for zp in sys.argv[1:]:
        z = zipfile.ZipFile(zp)
        for name in z.namelist():
            if not name.lower().endswith(('.jpg', '.jpeg', '.png')) or '__MACOSX' in name: continue
            folder, stem = Path(name).parent.name, Path(name).stem
            im = Image.open(io.BytesIO(z.read(name))).convert('RGB')
            if folder == 'tex': maps(im, stem)
            elif folder in ('neon', 'win', 'art'):
                out = PUB / 'decor'; out.mkdir(parents=True, exist_ok=True)
                w = 1024 if folder != 'art' else 1200
                im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(out / f'{folder}_{stem}.webp', 'WEBP', quality=86, method=6)
            else: continue
            n += 1; print(folder, stem)
    print(f'{n} images')


if __name__ == '__main__':
    main()
