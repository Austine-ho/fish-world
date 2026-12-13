# 光影垂釣 商店圖示（第二批）與烤魚小遊戲：產圖需求（給 Gemini，一次批次）

> 檔名固定。shop/ 去白底；cook/cook_bg 為滿版背景。

Please read this whole file and generate **all 30 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; item icons in the tackle shop plus art for a campfire fish-grilling mini-game. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `cook/`, `shop/`.
2. Sizes and formats:
   - `shop/*.jpg` — square 1:1, **1024×1024**, JPEG ~85, **plain pure white background (#FFFFFF)**
   - `cook/cook_bg.jpg` — **1536×864** landscape, full-bleed scene
   - `cook/cook_plate.jpg` — 1024×1024, white background
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `shop-icons-2-part1.zip`, `shop-icons-2-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. Same icon style as the first batch: single item, centered, filling about 80% of the canvas, consistent 3/4 view; long items placed diagonally.
7. No hands, no people, no labels, no logos, no brand names, no readable text anywhere.
8. White or very light objects get a subtle dark outline so they separate from the white background.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Polished semi-realistic game item icon, high detail, soft studio lighting with gentle rim light, slightly saturated colors. No text, no letters, no numbers, no watermark.`
- **[ICON]** = `Single item, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`

## Image list (30)

### 商店圖示（28）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `shop/rod_telescopic.jpg` | rod_telescopic | A collapsible telescopic travel fishing rod shown partly extended, silver and teal segments, compact grip. [ICON] |
| 2 | `shop/rod_ice.jpg` | rod_ice | A short stubby ice-fishing rod, white and icy-blue blank, small built-in spool reel, frosty details. [ICON] |
| 3 | `shop/rod_dragon.jpg` | rod_dragon | A legendary fishing rod carved from pale ivory dragon bone with vertebra-like segments, small red gems and gold wraps. [ICON] |
| 4 | `shop/reel_fly.jpg` | reel_fly | A classic vintage fly-fishing reel with polished wood side plates and brass frame, round shape. [ICON] |
| 5 | `shop/reel_crystal.jpg` | reel_crystal | A transparent crystal spinning reel with tiny glowing stars swirling inside, silver accents. [ICON] |
| 6 | `shop/line_neon.jpg` | line_neon | A spool of glowing neon cyan fishing line on a dark spool, softly luminous. [ICON] |
| 7 | `shop/line_silk.jpg` | line_silk | A spool of shimmering pearl-white silk thread fishing line on an elegant jade spool. [ICON] |
| 8 | `shop/bob_bamboo.jpg` | bob_bamboo | A handmade bamboo fishing float with segmented bamboo nodes and a thin painted tip. [ICON] |
| 9 | `shop/bob_koi.jpg` | bob_koi | A fishing bobber shaped like a red and white koi fish, glossy, cute. [ICON] |
| 10 | `shop/bob_star.jpg` | bob_star | A glowing yellow five-pointed star shaped fishing bobber with sparkles. [ICON] |
| 11 | `shop/bait_bread.jpg` | bait_bread | Small balls of soft white bread dough for fishing bait, a few pieces. [ICON] |
| 12 | `shop/bait_cheese.jpg` | bait_cheese | A few cubes of yellow cheese bait. [ICON] |
| 13 | `shop/bait_firefly.jpg` | bait_firefly | A small glass bait jar with glowing fireflies inside, warm yellow light. [ICON] |
| 14 | `shop/bait_crab.jpg` | bait_crab | Two small live green-brown shore crabs. [ICON] |
| 15 | `shop/bait_spinner.jpg` | bait_spinner | A shiny rotating spinner fishing lure with a silver blade and red bead body, treble hook. [ICON] |
| 16 | `shop/tool_lamp.jpg` | tool_lamp | A fishing attractor lamp, green LED underwater light with a cable, glowing. [ICON] |
| 17 | `shop/tool_map.jpg` | tool_map | An old rolled-open treasure map parchment with a red X and dotted path (no readable words). [ICON] |
| 18 | `shop/tool_bell.jpg` | tool_bell | A pair of small brass fishing rod bells on a clip. [ICON] |
| 19 | `shop/tool_umbrella.jpg` | tool_umbrella | A large green fishing umbrella shelter, opened, with a ground spike. [ICON] |
| 20 | `shop/tool_cooler.jpg` | tool_cooler | A large blue and white fishing cooler box with handle, lid slightly open showing ice. [ICON] |
| 21 | `shop/cook_salt.jpg` | cook_salt | A small wooden bowl of coarse sea salt crystals. [ICON] |
| 22 | `shop/cook_lemon.jpg` | cook_lemon | A fresh lemon with one lemon half and a wedge. [ICON] |
| 23 | `shop/cook_soy.jpg` | cook_soy | A small glass bottle of dark soy sauce with a small dish (no label text). [ICON] |
| 24 | `shop/cook_herb.jpg` | cook_herb | A bundle of fresh green rosemary sprigs tied with string. [ICON] |
| 25 | `shop/cook_chili.jpg` | cook_chili | A small bowl of red chili powder with two dried red chilies. [ICON] |
| 26 | `shop/cook_bbq.jpg` | cook_bbq | A jar of glossy dark barbecue sauce with a basting brush (no label text). [ICON] |
| 27 | `shop/cook_grill.jpg` | cook_grill | A square cast-iron grill grate with handles, heavy black iron. [ICON] |
| 28 | `shop/cook_fan.jpg` | cook_fan | A traditional woven bamboo hand fan, round. [ICON] |

### 烤魚小遊戲（2）

| # | File | Used for | Prompt |
|---|---|---|---|
| 29 | `cook/cook_bg.jpg` | 烤魚小遊戲背景 | Cozy night camping scene for a cooking mini-game: a campfire with glowing embers and logs at the bottom center, an empty iron grill grate placed over the fire, warm orange firelight, dark pine forest and starry sky behind, a lake faintly visible. View from slightly above, the grill occupies the lower middle. No people, no fish on the grill, no text. 16:9 landscape, 1536x864, full-bleed painterly-realistic game art, rich colors. |
| 30 | `cook/cook_plate.jpg` | 上菜盤子 | An empty rustic wooden serving plank plate with a green banana leaf and a lemon wedge on the side, top-down 3/4 view, centered. Plain pure white background (#FFFFFF), no shadow. [STYLE] |
