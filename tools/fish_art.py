#!/usr/bin/env python3
"""把 Gemini 產的魚類白底側面照（zip 或資料夾）處理成遊戲素材：
  public/fish/skin/<id>.webp  去背、裁到魚的外框、寬 1024（3D 魚身貼圖）
  public/fish/icon/<id>.webp  去背、寬 300（圖鑑圖示）
  public/fish/manifest.json   有圖的魚 id 清單
去背：從圖片四邊往內 flood fill「接近白色」的像素（魚身上的白色不會被挖掉），再柔化邊緣。
用法：python3 tools/fish_art.py <zip 或資料夾> [...]
"""
import sys, io, json, zipfile
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops
from collections import deque

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'fish'

def cutout(im):
    im = im.convert('RGB')
    w, h = im.size
    sw, sh = max(1, w // 2), max(1, h // 2)
    small = im.resize((sw, sh))
    px = small.load()
    bg = bytearray(sw * sh)
    def white(x, y):
        r, g, b = px[x, y]
        return min(r, g, b) > 228 and max(r, g, b) - min(r, g, b) < 22
    q = deque()
    for x in range(sw):
        for y in (0, sh - 1):
            if white(x, y): q.append((x, y)); bg[y * sw + x] = 1
    for y in range(sh):
        for x in (0, sw - 1):
            if white(x, y) and not bg[y * sw + x]: q.append((x, y)); bg[y * sw + x] = 1
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < sw and 0 <= ny < sh and not bg[ny * sw + nx] and white(nx, ny):
                bg[ny * sw + nx] = 1; q.append((nx, ny))
    mask = Image.frombytes('L', (sw, sh), bytes(0 if b else 255 for b in bg)).resize((w, h), Image.BILINEAR)
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    # 邊緣的白色光暈：靠近背景的亮像素降低不透明度
    out = im.convert('RGBA'); out.putalpha(mask)
    bbox = mask.point(lambda v: 255 if v > 40 else 0).getbbox()
    return out.crop(bbox) if bbox else out

def save_webp(img, path, width, q=86):
    path.parent.mkdir(parents=True, exist_ok=True)
    r = width / img.width
    img.resize((width, max(1, round(img.height * r))), Image.LANCZOS).save(path, 'WEBP', quality=q, method=6)

def sources(args):
    for a in args:
        p = Path(a)
        if p.suffix == '.zip':
            with zipfile.ZipFile(p) as z:
                for n in z.namelist():
                    if n.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')) and not n.startswith('__MACOSX'):
                        yield Path(n).stem, Image.open(io.BytesIO(z.read(n)))
        else:
            for f in sorted(p.rglob('*')):
                if f.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'):
                    yield f.stem, Image.open(f)

def main():
    man_p = OUT / 'manifest.json'
    have = set(json.loads(man_p.read_text())) if man_p.exists() else set()
    n = 0
    for fid, im in sources(sys.argv[1:]):
        c = cutout(im)
        save_webp(c, OUT / 'skin' / f'{fid}.webp', 1024)
        save_webp(c, OUT / 'icon' / f'{fid}.webp', 300, 82)
        have.add(fid); n += 1
    man_p.write_text(json.dumps(sorted(have)))
    print(f'處理 {n} 張，manifest 共 {len(have)} 張')

if __name__ == '__main__':
    main()
