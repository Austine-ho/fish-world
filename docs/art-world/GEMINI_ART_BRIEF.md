# 光影垂釣 世界地圖、我的家、介面圖示：產圖需求（給 Gemini，一次批次）

> 檔名固定；ui/、shop/、emblem 去白底；world_map 與 home_room 滿版。

Please read this whole file and generate **all 58 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; a world map screen, a home aquarium screen, and all UI icons. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `home/`, `shop/`, `ui/`, `world/`.
2. Sizes and formats:
   - `world/world_map.jpg` and `home/home_room.jpg` — **1920×1080** landscape full-bleed
   - `world/emblem_*.jpg`, `ui/*.jpg`, `shop/*.jpg` — square **1024×1024**, **plain pure white background (#FFFFFF)**
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `fish-world-art-3-part1.zip`, `fish-world-art-3-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. Icons: one consistent polished semi-realistic game icon style (glossy, soft studio light, gentle rim light), single object centered filling ~80% of the canvas, 3/4 view.
7. No hands, no people, no logos, no brand names, no readable text, letters or numbers anywhere in any image.
8. White or very light objects get a subtle dark outline so they separate from the white background.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Polished semi-realistic game UI icon, high detail, soft studio lighting with gentle rim light, slightly saturated colors. No text, no letters, no numbers, no watermark.`
- **[ICON]** = `Single item, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`

## Image list (58)

### 世界地圖（1）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `world/world_map.jpg` | 出發釣魚的世界地圖 | A beautiful hand-painted fantasy world map for a fishing game, top-down view like an illustrated adventure map: one big continent with mountains, forests, rivers and lakes, surrounded by ocean and small islands, soft parchment-and-watercolor style with rich saturated colors and subtle relief shading. It must clearly show these 15 distinct places as small illustrated vignettes at these positions (percent of image width from left, height from top): #01: a misty pine-forest river valley with a small waterfall at about 30% from left, 42% from top; #02: a snowy alpine mirror lake surrounded by snow peaks at about 16% from left, 18% from top; #03: a tiny white-sand coral atoll island with a turquoise lagoon at about 10% from left, 82% from top; #04: a mountain with a glowing turquoise cave entrance at about 42% from left, 26% from top; #05: a small neon-lit harbor town on the west coast at night at about 20% from left, 62% from top; #06: a desert with golden dunes and a palm oasis pond at about 80% from left, 52% from top; #07: stormy open ocean with a fishing trawler and dark clouds at about 90% from left, 74% from top; #08: a misty mangrove swamp delta at about 40% from left, 66% from top; #09: a half-flooded abandoned city with skyscrapers in water at about 58% from left, 70% from top; #10: an active volcano with a yellow-green sulfur lake at about 72% from left, 28% from top; #11: a frozen tundra with aurora and a small tent camp at about 58% from left, 10% from top; #12: overwater wooden villas on stilts in a pink-purple lagoon at about 72% from left, 88% from top; #13: green karst limestone peaks with a winding river (Guilin style) at about 52% from left, 46% from top; #14: a deep-blue ocean trench with a faint sunken shipwreck and a luxury yacht at about 44% from left, 90% from top; #15: a floating sky island above a sea of clouds with a glowing crystal pool at about 88% from left, 14% from top. Leave the area around each place readable (no clutter on top). NO text, NO labels, NO numbers, NO legend, NO compass text. 16:9, 1920x1080, full-bleed. |

### 釣點徽章（15）

| # | File | Used for | Prompt |
|---|---|---|---|
| 2 | `world/emblem_01.jpg` | 地圖 01 釣點徽章 | A round circular badge illustration of a misty pine-forest river valley with a small waterfall, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 3 | `world/emblem_02.jpg` | 地圖 02 釣點徽章 | A round circular badge illustration of a snowy alpine mirror lake surrounded by snow peaks, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 4 | `world/emblem_03.jpg` | 地圖 03 釣點徽章 | A round circular badge illustration of a tiny white-sand coral atoll island with a turquoise lagoon, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 5 | `world/emblem_04.jpg` | 地圖 04 釣點徽章 | A round circular badge illustration of a mountain with a glowing turquoise cave entrance, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 6 | `world/emblem_05.jpg` | 地圖 05 釣點徽章 | A round circular badge illustration of a small neon-lit harbor town on the west coast at night, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 7 | `world/emblem_06.jpg` | 地圖 06 釣點徽章 | A round circular badge illustration of a desert with golden dunes and a palm oasis pond, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 8 | `world/emblem_07.jpg` | 地圖 07 釣點徽章 | A round circular badge illustration of stormy open ocean with a fishing trawler and dark clouds, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 9 | `world/emblem_08.jpg` | 地圖 08 釣點徽章 | A round circular badge illustration of a misty mangrove swamp delta, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 10 | `world/emblem_09.jpg` | 地圖 09 釣點徽章 | A round circular badge illustration of a half-flooded abandoned city with skyscrapers in water, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 11 | `world/emblem_10.jpg` | 地圖 10 釣點徽章 | A round circular badge illustration of an active volcano with a yellow-green sulfur lake, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 12 | `world/emblem_11.jpg` | 地圖 11 釣點徽章 | A round circular badge illustration of a frozen tundra with aurora and a small tent camp, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 13 | `world/emblem_12.jpg` | 地圖 12 釣點徽章 | A round circular badge illustration of overwater wooden villas on stilts in a pink-purple lagoon, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 14 | `world/emblem_13.jpg` | 地圖 13 釣點徽章 | A round circular badge illustration of green karst limestone peaks with a winding river (Guilin style), painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 15 | `world/emblem_14.jpg` | 地圖 14 釣點徽章 | A round circular badge illustration of a deep-blue ocean trench with a faint sunken shipwreck and a luxury yacht, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |
| 16 | `world/emblem_15.jpg` | 地圖 15 釣點徽章 | A round circular badge illustration of a floating sky island above a sea of clouds with a glowing crystal pool, painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text. |

### 我的家（1）

| # | File | Used for | Prompt |
|---|---|---|---|
| 17 | `home/home_room.jpg` | 我的家客廳背景 | A luxurious modern living room interior at golden hour, eye-level view facing a back wall: floor-to-ceiling windows showing a lake and mountains at sunset on both sides, warm wood floor, a cozy sofa and potted plants at the far left and right edges, soft warm lamp light. The CENTER of the image (middle 60% width, lower 75% height) must be an empty clean wall and floor area with nothing in it (a large aquarium will be placed there later). No people, no aquarium, no text. 16:9, 1920x1080, photoreal-painterly game art. |

### 介面圖示（31）

| # | File | Used for | Prompt |
|---|---|---|---|
| 18 | `ui/icon_map.jpg` | icon_map | a rolled fishing treasure map with a small fishing rod (menu icon for Go Fishing). [ICON] |
| 19 | `ui/icon_dex.jpg` | icon_dex | a thick leather field guide book with a fish emblem on the cover (fish encyclopedia). [ICON] |
| 20 | `ui/icon_shop.jpg` | icon_shop | a small wooden fishing tackle shop stall with an awning. [ICON] |
| 21 | `ui/icon_cook.jpg` | icon_cook | a grilled fish on a skewer over small campfire flames. [ICON] |
| 22 | `ui/icon_home.jpg` | icon_home | a cozy little house with a fish-shaped weathervane and warm windows. [ICON] |
| 23 | `ui/icon_wardrobe.jpg` | icon_wardrobe | a fishing vest and bucket hat on a hanger. [ICON] |
| 24 | `ui/icon_album.jpg` | icon_album | a photo album with a polaroid of a lake landscape. [ICON] |
| 25 | `ui/icon_settings.jpg` | icon_settings | a brass gear cog with a small fishing hook. [ICON] |
| 26 | `ui/icon_play.jpg` | icon_play | a glossy green round play button. [ICON] |
| 27 | `ui/icon_cooler.jpg` | icon_cooler | a fishing cooler box with a fish tail sticking out. [ICON] |
| 28 | `ui/icon_back.jpg` | icon_back | a wooden signpost arrow pointing left. [ICON] |
| 29 | `ui/icon_coin.jpg` | icon_coin | a shiny gold coin embossed with a fish (game currency). [ICON] |
| 30 | `ui/icon_quest.jpg` | icon_quest | a rolled parchment quest scroll with a red wax seal. [ICON] |
| 31 | `ui/icon_fullscreen.jpg` | icon_fullscreen | four white corner brackets on a rounded dark-blue glossy button (fullscreen). [ICON] |
| 32 | `ui/icon_view.jpg` | icon_view | a stylized eye on a rounded dark-blue glossy button (switch camera view). [ICON] |
| 33 | `ui/icon_camera.jpg` | icon_camera | a vintage camera. [ICON] |
| 34 | `ui/icon_menu.jpg` | icon_menu | three horizontal bars on a rounded dark-blue glossy button (menu). [ICON] |
| 35 | `ui/icon_close.jpg` | icon_close | a white X on a rounded dark-red glossy button (close). [ICON] |
| 36 | `ui/icon_download.jpg` | icon_download | a downward arrow into a tray on a rounded dark-blue glossy button. [ICON] |
| 37 | `ui/icon_trash.jpg` | icon_trash | a small metal trash bin. [ICON] |
| 38 | `ui/icon_lock.jpg` | icon_lock | a golden padlock (locked). [ICON] |
| 39 | `ui/icon_star.jpg` | icon_star | a shiny golden star. [ICON] |
| 40 | `ui/icon_dawn.jpg` | icon_dawn | a sun rising over a lake horizon with pink sky (dawn). [ICON] |
| 41 | `ui/icon_day.jpg` | icon_day | a bright midday sun. [ICON] |
| 42 | `ui/icon_dusk.jpg` | icon_dusk | an orange sunset half-sun over water (dusk). [ICON] |
| 43 | `ui/icon_night.jpg` | icon_night | a crescent moon with stars (night). [ICON] |
| 44 | `ui/icon_clear.jpg` | icon_clear | a sun with a tiny white cloud (clear weather). [ICON] |
| 45 | `ui/icon_rain.jpg` | icon_rain | a grey cloud with raindrops. [ICON] |
| 46 | `ui/icon_fog.jpg` | icon_fog | a cloud with horizontal fog streaks. [ICON] |
| 47 | `ui/icon_snow.jpg` | icon_snow | a cloud with snowflakes. [ICON] |
| 48 | `ui/icon_storm.jpg` | icon_storm | a dark storm cloud with a lightning bolt. [ICON] |

### 水族箱商品（10）

| # | File | Used for | Prompt |
|---|---|---|---|
| 49 | `shop/food_flakes.jpg` | food_flakes | a small tub of colorful fish food flakes, lid open. [ICON] |
| 50 | `shop/food_premium.jpg` | food_premium | a premium jar of red bloodworm fish food. [ICON] |
| 51 | `shop/food_magic.jpg` | food_magic | a magical glowing potion bottle of fish growth food with sparkles. [ICON] |
| 52 | `shop/decor_coral.jpg` | decor_coral | a colorful aquarium coral reef decoration piece, pink and orange corals. [ICON] |
| 53 | `shop/decor_castle.jpg` | decor_castle | an aquarium sunken castle ornament, stone towers. [ICON] |
| 54 | `shop/decor_chest.jpg` | decor_chest | an aquarium treasure chest ornament with gold coins and bubbles. [ICON] |
| 55 | `shop/decor_driftwood.jpg` | decor_driftwood | a twisted aquarium driftwood branch with green moss. [ICON] |
| 56 | `shop/decor_lights.jpg` | decor_lights | an aquarium LED light bar glowing blue and white. [ICON] |
| 57 | `shop/aqua_lv2.jpg` | aqua_lv2 | a medium glass aquarium tank on a wooden cabinet, with plants and fish. [ICON] |
| 58 | `shop/aqua_lv3.jpg` | aqua_lv3 | a huge luxurious panoramic glass aquarium with gold trim, corals and colorful fish. [ICON] |
