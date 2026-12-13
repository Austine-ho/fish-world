#!/usr/bin/env python3
"""商店圖示：Gemini zip（shop/<id>.jpg 白底）→ 去白底、裁邊、置中成正方形 → public/shop/<id>.webp（256px）
用法：python3 tools/shop_art.py ~/Downloads/shop-icons.zip"""
import sys, io, zipfile
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from fish_art import cutout

OUT = Path(__file__).resolve().parent.parent / 'public' / 'shop'
OUT.mkdir(parents=True, exist_ok=True)
z = zipfile.ZipFile(sys.argv[1]); n = 0
for name in z.namelist():
    if not name.lower().endswith(('.jpg', '.jpeg', '.png')) or '__MACOSX' in name: continue
    im = cutout(Image.open(io.BytesIO(z.read(name))).convert('RGB'))
    bb = im.getchannel('A').point(lambda a: 255 if a > 16 else 0).getbbox()
    if bb: im = im.crop(bb)
    side = int(max(im.size) * 1.08)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    sq.resize((256, 256), Image.LANCZOS).save(OUT / (Path(name).stem + '.webp'), 'WEBP', quality=88, method=6)
    n += 1
print(n, 'icons ->', OUT)
