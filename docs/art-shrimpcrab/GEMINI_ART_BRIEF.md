# 光影垂釣 App 圖示＋釣蝦場／潮間帶抓螃蟹：產圖需求（給 Gemini，一次批次）

> app_icon 三選一（滿版）；emblem 與 shop 去白底；fish/ 用 tools/fish_art.py 去白底做圖鑑圖示與 3D 貼圖，檔名就是程式裡的 id。

Please read this whole file and generate **all 22 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
The 4 attached reference images show the existing art style of this app (a realistic 3D fishing game (Taiwan-made); this batch is the new app icon, two new fishing-place badges (an indoor shrimp-fishing pond and a sunset tidal mudflat for catching crabs), one bait icon, and encyclopedia photos of shrimps, crabs and mudflat fish that are also wrapped onto 3D bodies as skin textures) — match their style, palette, outline thickness and level of detail:
`ref-1-rainbow.jpg` (dex photo style for fish/), `ref-2-kingcrab.jpg` (dex photo style for crabs and prawns), `ref-3-emblem_08.jpg` (badge style for world/emblem_*), `ref-4-bait_corn.jpg` (icon style for shop/).

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `fish/`, `icon/`, `shop/`, `world/`.
2. Sizes and formats:
   - `icon/app_icon_a.jpg`, `icon/app_icon_b.jpg`, `icon/app_icon_c.jpg` — square **1024×1024**, **full-bleed artwork edge to edge** (NOT on white, NO rounded corners, NO border; the phone adds the rounded mask)
   - `world/emblem_*.jpg`, `shop/*.jpg` — square **1024×1024**, **plain pure white background (#FFFFFF)**
   - `fish/*.jpg` — horizontal 2:1, **1536×768**, JPEG quality ~85, each ≤ 350 KB, **plain pure white background (#FFFFFF)**
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `fish-shrimpcrab-part1.zip`, `fish-shrimpcrab-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images (same as the references).
6. App icons: one bold, simple, instantly readable subject that still reads clearly at 48×48 px; strong silhouette, high contrast, rich glowing light (the game is called 'Light & Shadow Fishing'); keep important content inside the central 80% (safe zone) because Android crops a circle.
7. fish/ images: EVERY animal faces RIGHT (head on the right, tail on the left), exact flat side (lateral) view, level, centered; the whole animal including every leg, claw, antenna and tail fan inside the frame with ~6% white margin; body fills ~88% of the image width. Long antennae and legs trail backwards (to the left) or tuck under the body so the silhouette stays wide and low.
8. No ground shadow, no water, no mud, no rocks, no props, no hands, no hooks, no labels or rulers in fish/ images.
9. Real species must be scientifically accurate (correct leg count, claw shape and color); fantasy species still look like believable real animals.
10. Badges match the style of the attached badge reference exactly (round painted landscape inside a thin ornate gold ring).
11. No people, no logos, no brand names, no readable text, letters or numbers anywhere in any image.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Photorealistic, ultra-detailed natural-history studio photograph style, like a high-end field-guide plate: crisp shell texture, wet glossy surface with soft specular highlights, realistic eyes with catchlight, soft even studio lighting. No text, no letters, no numbers, no watermark.`
- **[C]** = `Single animal, facing right, exact side view, level, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`
- **[BADGE]** = `painted landscape inside a circle with an ornate thin gold ring frame, vivid colors. Single badge centered, plain pure white background (#FFFFFF), no shadow, no text.`
- **[ICON]** = `Polished semi-realistic game UI icon, high detail, soft studio lighting with gentle rim light, slightly saturated colors, 3/4 view, single item centered filling ~80% of the canvas, plain pure white background (#FFFFFF), no shadow. No text, no letters, no numbers, no watermark.`

## Image list (22)

### App 圖示（三選一）（3）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `icon/app_icon_a.jpg` | App 圖示候選 A | App icon: a glowing golden-orange fish leaping out of the water in a graceful arc, silhouetted against a huge warm setting sun on the horizon; a thin bright fishing line comes down from the top-right corner to the fish's mouth; water droplets sparkle with light; sky goes from deep indigo at the top to coral and amber near the horizon; calm dark teal sea with a golden sun-reflection path. Semi-realistic painted game-icon style, cinematic rim light. Full-bleed square, no text. |
| 2 | `icon/app_icon_b.jpg` | App 圖示候選 B | App icon: close-up of a classic red-and-white fishing bobber floating on glassy dark-blue water at night, sending out concentric glowing ripple rings; beneath the surface a large luminous golden fish silhouette rises toward the bobber, its glow lighting the water from below; a few fireflies and soft caustic light patterns. Semi-realistic painted game-icon style. Full-bleed square, no text. |
| 3 | `icon/app_icon_c.jpg` | App 圖示候選 C | App icon: a stylized bent fishing rod forming a dynamic curve across the square, its line pulled tight down into turquoise water where a big shiny rainbow trout explodes from the surface in a burst of spray; strong golden-hour backlight with god rays through the spray; deep teal to sunset-orange background. Bold, clean, semi-realistic painted game-icon style with strong silhouette. Full-bleed square, no text. |

### 新釣點徽章（2）

| # | File | Used for | Prompt |
|---|---|---|---|
| 4 | `world/emblem_16.jpg` | 地圖 16 夜市釣蝦場徽章 | A round circular badge illustration of a Taiwanese night-time indoor shrimp-fishing pond: a big rectangular concrete pond under a corrugated metal roof on steel posts, bright white fluorescent tube lights reflected on green water, rows of small blue plastic stools along the edge, short fishing rods, bubbling aerator streams, a glowing grill with skewered prawns in the corner; warm lively night-market mood, [BADGE] |
| 5 | `world/emblem_17.jpg` | 地圖 17 夕陽潮間帶徽章 | A round circular badge illustration of a vast shiny tidal mudflat at low tide during sunset: wet mud reflecting the orange sky, small crabs and crab burrows in the foreground, a wooden boardwalk leading out, a line of tall white wind turbines along the horizon, a few mangrove bushes on one side, [BADGE] |

### 新魚餌圖示（1）

| # | File | Used for | Prompt |
|---|---|---|---|
| 6 | `shop/bait_liver.jpg` | 釣蝦用雞肝餌 | A small open plastic bait tub filled with glossy dark-red chopped chicken liver pieces for shrimp fishing, a couple of pieces beside it. [ICON] |

### 地圖 16 釣蝦場（7）（7）

| # | File | Used for | Prompt |
|---|---|---|---|
| 7 | `fish/prawn_f.jpg` | 泰國蝦（母蝦） | Female giant freshwater prawn (Macrobrachium rosenbergii): translucent blue-grey body with faint olive tint, orange-tipped tail fan, short thin claws (second pair of legs) held forward, long antennae swept back along the body, curved slender rostrum. [C] |
| 8 | `fish/prawn_m.jpg` | 泰國蝦（公蝦） | Male giant freshwater prawn (Macrobrachium rosenbergii): big head, sturdy body, two very long slender blue claws (second walking legs) longer than the body reaching forward to the right and slightly bent, banded blue-grey body, orange joints. Keep the long claws inside the frame. [C] |
| 9 | `fish/whiteleg.jpg` | 白蝦 | Whiteleg shrimp (Litopenaeus vannamei): translucent pale grey-white body with tiny dark speckles, white legs, slightly pinkish tail fan, long thin antennae swept back. Add a subtle darker outline so the pale shrimp separates from the white background. [C] |
| 10 | `fish/redclaw.jpg` | 澳洲淡水龍蝦（紅螯螯蝦） | Australian redclaw crayfish (Cherax quadricarinatus): blue-green olive body, large claws held forward with a bright red patch on the outer edge of each claw, segmented tail, antennae swept back. [C] |
| 11 | `fish/bluepaw.jpg` | 藍鉗大公蝦（稀有） | An exceptionally large champion male giant freshwater prawn (Macrobrachium rosenbergii, 'blue claw' morph): thick body, huge vivid cobalt-blue spiny claws (second legs) longer than the body reaching forward, deep blue banding on the body, orange joints. Keep the claws inside the frame. [C] |
| 12 | `fish/goldprawn.jpg` | 黃金泰國蝦（史詩） | A rare golden-yellow color morph of the giant freshwater prawn: whole body shining warm gold with translucent amber shell, long golden claws reaching forward, antennae swept back; still looks like a believable real prawn. [C] |
| 13 | `fish/prawnking.jpg` | 蝦王（傳說） | A legendary giant 'Prawn King': a massive old giant freshwater prawn with dark sapphire-blue armored shell, faint iridescent purple sheen, battle-scarred heavy blue claws reaching forward, thick antennae, regal and imposing but still a believable real animal. [C] |

### 地圖 17 夕陽潮間帶（9）（9）

| # | File | Used for | Prompt |
|---|---|---|---|
| 14 | `fish/fiddler.jpg` | 弧邊招潮蟹 | Male arcuate fiddler crab (Tubuca arcuata): square brown-grey carapace with turquoise-blue speckles, one huge orange-red major claw and one tiny claw, long stalked eyes, seen from the side-front with the big claw raised. [C] |
| 15 | `fish/soldier.jpg` | 短指和尚蟹 | Soldier crab (Mictyris brevidactylus): round pale-blue spherical body like a small ball, long white-and-purple-jointed legs, small white claws, standing tall, seen from the side. Subtle outline so the pale parts separate from the white background. [C] |
| 16 | `fish/ghostcrab.jpg` | 角眼沙蟹 | Horn-eyed ghost crab (Ocypode ceratophthalmus): sandy beige square carapace, long eyestalks topped with dark horn-like styles, long fast running legs, unequal white claws, seen from the side. Subtle outline against the white background. [C] |
| 17 | `fish/hermit.jpg` | 寄居蟹 | A small land hermit crab (Coenobita) living in a spiral sea-snail shell: purple-red claws and legs coming out of a cream-and-brown spiral shell, stalked eyes, long antennae, facing right. [C] |
| 18 | `fish/bluemudskipper.jpg` | 大彈塗魚 | Great blue-spotted mudskipper (Boleophthalmus pectinirostris): olive-brown elongated goby body covered with shiny blue spots, bulging eyes on top of the head, tall spotted dorsal fins raised, muscular pectoral fins like little arms. [C] |
| 19 | `fish/mullet.jpg` | 烏魚 | Flathead grey mullet (Mugil cephalus): silvery grey streamlined body with faint dark horizontal stripes, blunt broad head, two separate dorsal fins, forked tail. [C] |
| 20 | `fish/mudcrab.jpg` | 鋸緣青蟹（紅蟳） | Mud crab (Scylla serrata): large smooth dark olive-green carapace with serrated front edge, massive heavy claws with orange tips, paddle-shaped back swimming legs, seen from the side-front. [C] |
| 21 | `fish/twfiddler.jpg` | 臺灣招潮蟹（保育） | Male Taiwanese fiddler crab (Tubuca formosensis): dark carapace with bright turquoise and orange-red markings, one huge orange major claw with white tips, long stalked eyes, seen from the side-front with the big claw raised. [C] |
| 22 | `fish/goldcrab.jpg` | 夕照黃金蟹（傳說） | A legendary 'Sunset Golden Crab': a large fiddler-type crab whose whole shell shines like polished gold with warm orange-red sunset gradients, one giant gleaming golden claw, glittering texture, believable real-animal anatomy. [C] |
