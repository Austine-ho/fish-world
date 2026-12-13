# 光影垂釣 釣具商店圖示：產圖需求（給 Gemini，一次批次）

> 檔名固定（程式用商品 id 讀圖），交件後由 Claude 去白底、裁邊、縮圖放進 public/shop/。

Please read this whole file and generate **all 46 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; these are item icons in the fishing tackle shop. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `shop/`.
2. Sizes and formats:
   - `shop/*.jpg` — square 1:1, **1024×1024**, JPEG quality ~85, each ≤ 350 KB, **plain pure white background (#FFFFFF)**
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `shop-icons-part1.zip`, `shop-icons-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. Each item is shown alone as a single hero product shot, centered, filling about 80% of the canvas; long items (rods) are placed diagonally from bottom-left to top-right so they fit.
7. No hands, no people, no water, no scenery, no ground shadow, no labels, no logos, no brand names.
8. White or very light objects get a subtle dark outline so they separate from the white background.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Polished semi-realistic game item icon, high detail, soft studio lighting with gentle rim light, slightly saturated colors, consistent 3/4 view angle across the whole set. No text, no letters, no numbers, no watermark.`
- **[ICON]** = `Single item, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`

## Image list (46)

### 釣竿（8）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `shop/rod_bamboo.jpg` | 竹製手竿 | An old natural bamboo fishing pole with visible nodes, simple line wrapped at the tip, warm aged golden-brown color. [ICON] |
| 2 | `shop/rod_glass.jpg` | 玻璃纖維竿 | A white-and-yellow fiberglass spinning rod with a cork grip and simple metal guides. [ICON] |
| 3 | `shop/rod_ultralight.jpg` | 超輕量溪流竿 | A very slim ultralight trout stream rod, pale green blank, small cork grip, delicate tiny guides. [ICON] |
| 4 | `shop/rod_carbon.jpg` | 碳纖維路亞竿 | A matte black high-modulus carbon fiber lure rod with split EVA grip and titanium guides, carbon weave visible. [ICON] |
| 5 | `shop/rod_sakura.jpg` | 櫻花漆藝竿 | A lacquered bamboo-style rod painted glossy black with pink cherry blossom patterns, gold thread wraps, Japanese craftsmanship. [ICON] |
| 6 | `shop/rod_deep.jpg` | 深海重型拖釣竿 | A thick heavy offshore trolling rod, navy blue blank, roller guides, aluminum gimbal butt, big grip. [ICON] |
| 7 | `shop/rod_titan.jpg` | 鈦合金巨物竿 | A heavy brushed-titanium monster-fish rod with gunmetal finish, reinforced guides and chunky grip. [ICON] |
| 8 | `shop/rod_mythril.jpg` | 星光秘銀神竿 | A legendary fantasy rod made of silvery-blue mythril with glowing star-like sparkles along the blank and a crystal butt cap. [ICON] |

### 捲線器（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 9 | `shop/reel_basic.jpg` | 基本紡車輪 | A simple grey plastic spinning reel with a black handle. [ICON] |
| 10 | `shop/reel_smooth.jpg` | 精密培林捲線器 | A sleek silver precision spinning reel with machined aluminum spool and wooden handle knob. [ICON] |
| 11 | `shop/reel_baitcast.jpg` | 雙軸鼓式捲線器 | A low-profile red and black baitcasting reel with star drag and thumb bar. [ICON] |
| 12 | `shop/reel_drag.jpg` | 強力碳纖剎車輪 | A rugged black and orange carbon spinning reel with large drag knob. [ICON] |
| 13 | `shop/reel_abyss.jpg` | 深淵電動捲線器 | A large electric deep-sea reel, dark blue body with small digital display panel (blank, no characters), power cable. [ICON] |
| 14 | `shop/reel_gold.jpg` | 黃金典藏捲線器 | A luxurious collector gold-plated spinning reel with engraved ornamental details and ivory handle knob. [ICON] |

### 釣線（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 15 | `shop/line_mono.jpg` | 尼龍單絲線 | A spool of clear nylon monofilament fishing line on a plain spool. [ICON] |
| 16 | `shop/line_fluoro.jpg` | 碳氟隱形線 | A spool of nearly invisible fluorocarbon fishing line on a smoky translucent blue spool. [ICON] |
| 17 | `shop/line_rainbow.jpg` | 彩虹螢光線 | A spool of vivid rainbow multicolor fluorescent fishing line, glowing slightly. [ICON] |
| 18 | `shop/line_pe.jpg` | PE 八股編織線 | A spool of green braided PE fishing line showing the 8-strand weave texture. [ICON] |
| 19 | `shop/line_ghost.jpg` | 幽靈極細線 | A spool of ghostly pale white ultra-thin line on a frosted glass spool with faint mist. [ICON] |
| 20 | `shop/line_dragon.jpg` | 龍鬚金線 | A spool of shimmering golden braided line on an ornate red lacquer spool with a small dragon scale motif. [ICON] |

### 浮標（7）

| # | File | Used for | Prompt |
|---|---|---|---|
| 21 | `shop/bob_std.jpg` | 標準浮標 | A classic red and white round fishing float bobber with a small stick on top. [ICON] |
| 22 | `shop/bob_duck.jpg` | 小黃鴨浮標 | A cute yellow rubber duck shaped fishing bobber with a tiny orange beak. [ICON] |
| 23 | `shop/bob_glow.jpg` | 夜光浮標 | A slender glowing neon green night fishing float with a light stick inside. [ICON] |
| 24 | `shop/bob_feather.jpg` | 孔雀羽浮標 | A traditional peacock quill feather fishing float, teal and gold eye pattern, slim and elegant. [ICON] |
| 25 | `shop/bob_sonar.jpg` | 聲納感應浮標 | A high-tech fishing bobber with blue LED ring and small antenna, sonar device style. [ICON] |
| 26 | `shop/bob_lantern.jpg` | 孔明燈浮標 | A fishing bobber shaped like a tiny glowing paper sky lantern, warm orange light. [ICON] |
| 27 | `shop/bob_aurora.jpg` | 極光特效浮標 | A magical crystal fishing bobber glowing with purple-green aurora light and sparkles. [ICON] |

### 魚餌（11）

| # | File | Used for | Prompt |
|---|---|---|---|
| 28 | `shop/bait_worm.jpg` | 蚯蚓 | A few pink-brown earthworms in a small heap of dark soil. [ICON] |
| 29 | `shop/bait_mealworm.jpg` | 麵包蟲 | A small open tin of golden mealworms. [ICON] |
| 30 | `shop/bait_corn.jpg` | 甜玉米粒 | A small pile of sweet yellow corn kernels with a few on a hook-shaped curve, no hook. [ICON] |
| 31 | `shop/bait_shrimp.jpg` | 活溪蝦 | Three small translucent live freshwater river shrimp. [ICON] |
| 32 | `shop/bait_krill.jpg` | 南極磷蝦 | A small pile of pink Antarctic krill. [ICON] |
| 33 | `shop/bait_squid.jpg` | 魷魚切片 | Fresh white squid strips cut for bait on a small wooden board. [ICON] |
| 34 | `shop/bait_cricket.jpg` | 螢光蟋蟀 | A glowing fluorescent green cricket in a little mesh bait cage. [ICON] |
| 35 | `shop/bait_golden.jpg` | 黃金亮片 | Shiny golden spoon lure flashers and sequins sparkling. [ICON] |
| 36 | `shop/bait_lure.jpg` | 發光路亞 | A glowing fishing minnow lure with luminous blue body and treble hooks. [ICON] |
| 37 | `shop/bait_frog.jpg` | 仿生青蛙路亞 | A realistic soft rubber frog fishing lure, green with spots, hollow body. [ICON] |
| 38 | `shop/bait_king.jpg` | 魚王秘製餌 | A legendary golden ornate bait jar glowing with warm light, wax-sealed lid, mysterious premium bait. [ICON] |

### 道具（8）

| # | File | Used for | Prompt |
|---|---|---|---|
| 39 | `shop/tool_chum.jpg` | 誘魚粉 | A paper bag of fish attractant chum powder, spilling brownish groundbait crumbs (no printing on the bag). [ICON] |
| 40 | `shop/tool_charm.jpg` | 幸運御守 | A Japanese omamori good-luck charm pouch in red silk with gold embroidery of a fish (no characters), with a cord. [ICON] |
| 41 | `shop/tool_thermos.jpg` | 熱可可保溫瓶 | A retro green thermos flask with steaming hot cocoa in its cup. [ICON] |
| 42 | `shop/tool_magnet.jpg` | 尋寶磁鐵 | A strong red horseshoe magnet on a rope with a small sparkle. [ICON] |
| 43 | `shop/tool_energy.jpg` | 能量飲料 | A cold energy drink can, blue and lime green, condensation droplets, no logo and no text. [ICON] |
| 44 | `shop/tool_net.jpg` | 大抄網 | A large landing net with wooden handle and green mesh. [ICON] |
| 45 | `shop/tool_finder.jpg` | 手持魚群探測器 | A handheld fish finder sonar device with a screen showing colorful sonar fish arcs (no numbers, no text). [ICON] |
| 46 | `shop/tool_tacklebox.jpg` | 職人釣具箱 | An open premium tackle box with trays full of colorful lures, hooks and floats. [ICON] |
