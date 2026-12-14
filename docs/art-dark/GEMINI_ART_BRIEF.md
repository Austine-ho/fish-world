# 光影垂釣 暗場景貼圖與室內：產圖需求（給 Gemini，一次批次）

> tex/ 是無縫貼圖（之後由腳本產生法線與粗糙度）；neon/ 黑底發光；win/ 4×4 窗戶格；art/ 室內掛畫。

Please read this whole file and generate **all 39 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; these are material textures and decals for night/cave maps. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `art/`, `neon/`, `tex/`, `win/`.
2. Sizes and formats:
   - `tex/*.jpg` — square **1024×1024**, seamless tileable texture
   - `win/*.jpg`, `neon/*.jpg` — square **1024×1024**
   - `art/*.jpg` — **1536×1024** landscape
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `fish-world-dark-part1.zip`, `fish-world-dark-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. Textures must be truly seamless (tile without visible edges), viewed straight on / orthographic top-down, flat even diffuse lighting, no shadows from objects, no perspective, no vignette, no objects or props on top.
7. Photographic realism for textures and windows.
8. No text, letters, numbers, logos or signatures anywhere.

## Shared prompt parts (expand these tokens in every prompt)

- **[TILE]** = `Seamless tileable photographic texture, orthographic top-down view, flat even lighting, no shadows, no perspective, high detail, no text.`
- **[NEON]** = `Single realistic glass neon tube sign, centered, filling about 75% of the canvas, on a pure black background (#000000), bright glow, no backing board, no wall, no text, no letters.`

## Image list (39)

### 04 溶洞（7）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `tex/cave_wet_rock.jpg` | 溶洞濕岩壁 | Wet dark grey-brown limestone cave wall, glistening moisture, mineral streaks, small pits and cracks. [TILE] |
| 2 | `tex/cave_flowstone.jpg` | 鐘乳石／流石 | Cream and amber calcite flowstone surface, rippled drapery layers, wet sheen. [TILE] |
| 3 | `tex/cave_floor.jpg` | 溶洞地面 | Cave floor of damp packed mud, small pebbles and shallow mineral puddles, dark brown and grey. [TILE] |
| 4 | `tex/canvas_tent.jpg` | 帳篷帆布 | Weathered khaki-olive cotton canvas tent fabric, visible woven threads, light stains and creases. [TILE] |
| 5 | `tex/sleeping_bag.jpg` | 睡袋 | Quilted orange nylon sleeping bag fabric, horizontal stitched baffles, slight sheen, small wrinkles. [TILE] |
| 6 | `tex/wood_crate.jpg` | 木箱 | Rough pine wood crate planks with nail heads, worn edges, horizontal boards. [TILE] |
| 7 | `tex/glow_cap.jpg` | 螢光菇傘面 | Close-up top of a bioluminescent mushroom cap, translucent teal-cyan skin with darker spots and fine radial gills showing through. [TILE] |

### 10 火山（4）

| # | File | Used for | Prompt |
|---|---|---|---|
| 8 | `tex/basalt_rock.jpg` | 黑色玄武岩 | Black porous volcanic basalt rock surface, vesicles and sharp edges, a few dark red oxidized spots. [TILE] |
| 9 | `tex/pahoehoe.jpg` | 繩狀熔岩 | Cooled black pahoehoe lava with ropy folded swirls, slight glassy sheen. [TILE] |
| 10 | `tex/sulfur_crust.jpg` | 硫磺結晶 | Bright yellow sulfur crystal crust with needle crystals, white and orange mineral deposits. [TILE] |
| 11 | `tex/volcanic_ash.jpg` | 火山灰地面 | Dark grey volcanic ash and fine gravel ground, footprints-free, scattered small pumice stones. [TILE] |

### 05 霓虹港（16）

| # | File | Used for | Prompt |
|---|---|---|---|
| 12 | `tex/wet_asphalt.jpg` | 雨夜柏油 | Wet black asphalt road with small puddles, fine aggregate, faded crack lines (no paint markings). [TILE] |
| 13 | `tex/grimy_tiles.jpg` | 港式磁磚牆 | Old small square ceramic wall tiles, pale mint green, grimy grout, water stains and a few chipped tiles. [TILE] |
| 14 | `tex/corrugated_metal.jpg` | 鐵皮 | Rusty corrugated metal sheet, vertical ridges, peeling blue paint and rust streaks. [TILE] |
| 15 | `tex/brick_grime.jpg` | 髒紅磚牆 | Grimy dark red brick wall with soot, water stains and patches of old plaster. [TILE] |
| 16 | `tex/posters_wall.jpg` | 撕破海報牆 | Wall covered in layers of torn, faded colorful paper posters with only abstract shapes and colors, NO letters or text. [TILE] |
| 17 | `tex/cardboard.jpg` | 紙箱 | Brown corrugated cardboard surface, slightly damp, creases and tape marks (no printing). [TILE] |
| 18 | `win/apartments_a.jpg` | 大樓窗戶（夜）A | A 4x4 grid of 16 separate apartment windows seen from outside at night, each square cell is one window filling the cell with a thin dark frame: varied interiors — warm lamp-lit living rooms, blue TV glow, closed curtains glowing orange, dark empty rooms, a window with plants, a kitchen with fluorescent light. Square 1024x1024, photographic, no people visible, no text. |
| 19 | `win/apartments_b.jpg` | 大樓窗戶（夜）B | A 4x4 grid of 16 separate office and shop windows seen from outside at night, each square cell is one window filling the cell with a thin dark frame: fluorescent offices, half-closed blinds, pink and cyan lit rooms, dark windows reflecting city light, a laundry with clothes hanging. Square 1024x1024, photographic, no people visible, no text. |
| 20 | `neon/fish.jpg` | 霓虹招牌：魚 | A neon tube sign shaped like a leaping fish, glowing hot pink and cyan. [NEON] |
| 21 | `neon/noodles.jpg` | 霓虹招牌：拉麵 | A neon tube sign shaped like a steaming noodle bowl with chopsticks, glowing warm orange. [NEON] |
| 22 | `neon/cocktail.jpg` | 霓虹招牌：雞尾酒 | A neon tube sign shaped like a cocktail glass with an olive, glowing magenta and green. [NEON] |
| 23 | `neon/dragon.jpg` | 霓虹招牌：龍 | A neon tube sign shaped like a coiled eastern dragon, glowing red and gold. [NEON] |
| 24 | `neon/arrow.jpg` | 霓虹招牌：箭頭 | A neon tube sign of a curved arrow made of dotted bulbs, glowing yellow. [NEON] |
| 25 | `neon/lotus.jpg` | 霓虹招牌：蓮花 | A neon tube sign shaped like a lotus flower, glowing purple and white. [NEON] |
| 26 | `neon/crab.jpg` | 霓虹招牌：螃蟹 | A neon tube sign shaped like a crab, glowing red-orange. [NEON] |
| 27 | `neon/teacup.jpg` | 霓虹招牌：茶杯 | A neon tube sign shaped like a steaming tea cup, glowing turquoise. [NEON] |

### 07 漁船、08 紅樹林、11 冰原、15 天空島（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 28 | `tex/deck_steel.jpg` | 防滑甲板鋼板 | Ship deck steel plate with raised diamond anti-slip pattern, worn grey-green paint, rust at the edges, wet. [TILE] |
| 29 | `tex/mangrove_bark.jpg` | 紅樹林樹皮 | Mangrove tree bark, reddish-grey, smooth with lenticels and barnacles near the bottom, wet. [TILE] |
| 30 | `tex/swamp_mud.jpg` | 沼澤泥 | Black-brown swamp mud with fallen leaves, small roots and shallow water films. [TILE] |
| 31 | `tex/clear_ice.jpg` | 透明湖冰 | Looking down into thick clear lake ice, dark blue-black depth with white crack lines and trapped round air bubbles. [TILE] |
| 32 | `tex/log_wall.jpg` | 原木牆 | Horizontal stacked round pine logs of a cabin wall with chinking between them, weathered. [TILE] |
| 33 | `tex/ancient_stone.jpg` | 古石磚 | Ancient pale stone blocks with moss in the joints, worn carved spiral ornaments (no letters). [TILE] |

### 12 水上屋室內（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 34 | `tex/teak_floor.jpg` | 柚木地板 | Polished teak wood floor planks, warm honey brown, fine grain. [TILE] |
| 35 | `tex/rattan.jpg` | 藤編 | Natural rattan cane weave, light tan, octagonal open pattern. [TILE] |
| 36 | `tex/linen.jpg` | 亞麻床單 | White linen bed sheet fabric, soft wrinkles, visible weave. [TILE] |
| 37 | `tex/bamboo_wall.jpg` | 竹牆 | Interior wall of vertical split bamboo poles, light golden, tied with cord. [TILE] |
| 38 | `art/seascape.jpg` | 室內掛畫：海景 | A tropical oil painting of a turquoise lagoon with an overwater villa at sunset, loose brushstrokes. Landscape 1536x1024, the painting fills the whole frame, no frame, no text, no signature. |
| 39 | `art/fish_print.jpg` | 室內掛畫：魚拓 | A traditional Japanese gyotaku style ink print of a large sea bream fish on cream rice paper, black ink with subtle red. Landscape 1536x1024, fills the frame, no frame, no text, no seal, no signature. |
