#!/usr/bin/env python3
"""世界地圖、我的家、介面圖示：Gemini zip → public/
- world/world_map.jpg → public/world/world_map.webp（滿版 1920）
- world/emblem_XX.jpg → public/world/emblem_XX.webp（去白底，320px）
- home/home_room.jpg  → public/home/home_room.webp（滿版 1920）
- ui/<id>.jpg         → public/ui/<id>.webp（去白底，192px）
- shop/<id>.jpg       → public/shop/<id>.webp（去白底，256px）
用法：python3 tools/world_art.py ~/Downloads/fish-world-art-3.zip"""
import sys, io, zipfile
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from fish_art import cutout

PUB = Path(__file__).resolve().parent.parent / 'public'
SIZES = {'world': 320, 'ui': 192, 'shop': 256}

def square(im, px):
    im = cutout(im); bb = im.getchannel('A').getbbox(); im = im.crop(bb) if bb else im
    s = max(im.size); sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    return sq.resize((px, px), Image.LANCZOS)

z = zipfile.ZipFile(sys.argv[1]); n = 0
for name in z.namelist():
    if not name.lower().endswith(('.jpg', '.jpeg', '.png')) or '__MACOSX' in name: continue
    folder, stem = Path(name).parent.name, Path(name).stem
    im = Image.open(io.BytesIO(z.read(name))).convert('RGB')
    out = PUB / folder; out.mkdir(parents=True, exist_ok=True)
    if stem in ('world_map', 'home_room'):
        im.resize((1920, round(1920 * im.height / im.width)), Image.LANCZOS).save(out / f'{stem}.webp', 'WEBP', quality=84, method=6)
    elif folder in SIZES:
        square(im, SIZES[folder]).save(out / f'{stem}.webp', 'WEBP', quality=88, method=6)
    else:
        continue
    n += 1
print(f'{n} images -> {PUB}')
