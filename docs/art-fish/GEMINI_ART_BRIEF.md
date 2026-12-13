# 光影垂釣 魚類圖鑑：產圖需求（給 Gemini，一次批次）

> 檔名固定（程式用魚 id 讀圖），交件後由 Claude 去白底、裁邊，做成圖鑑圖示與 3D 魚身貼圖。

Please read this whole file and generate **all 81 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; these images are encyclopedia (fish dex) illustrations and are also wrapped onto 3D fish bodies as skin textures. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `fish/`.
2. Sizes and formats:
   - `fish/*.jpg` — horizontal 2:1, **1536×768**, JPEG quality ~85, each ≤ 350 KB, **plain pure white background (#FFFFFF)**
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `fish-dex-part1.zip`, `fish-dex-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. EVERY fish faces RIGHT (head on the right, tail on the left), in an exact flat side (lateral) view, body perfectly horizontal and level, not tilted, not curved, mouth closed.
7. The whole fish including every fin and the full tail must be inside the frame, with about 6% white margin; the body length fills ~88% of the image width.
8. No ground shadow, no water, no rocks, no props, no hands, no hooks, no labels or rulers.
9. Real species must be scientifically accurate (correct fin count, shape and color pattern); fantasy species should still look like believable real animals.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Photorealistic, ultra-detailed natural-history studio photograph style, like a high-end field-guide plate: crisp individual scales, wet glossy skin with soft specular highlights, translucent fins with visible fin rays, realistic eye with catchlight, soft even studio lighting. No text, no letters, no numbers, no watermark.`
- **[FISH]** = `Single fish, facing right, exact side view, level, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`

## Image list (81)

### 地圖 01（11）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `fish/zacco.jpg` | 溪哥（地圖 01） | Pale chub (Zacco platypus), breeding male: olive-green back, iridescent blue-green vertical bars on silvery sides, pink-orange flush on belly, very long pink-red anal fin. [FISH] |
| 2 | `fish/kuhua.jpg` | 苦花（地圖 01） | Taiwan shovel-jaw carp (Onychostoma barbatulum): dark olive-grey back, silvery-grey sides with large regular scales, brownish fins, blunt snout with flat lower jaw. [FISH] |
| 3 | `fish/rainbow.jpg` | 虹鱒（地圖 01） | Rainbow trout (Oncorhynchus mykiss): olive back, broad pink-magenta lateral band, many small black spots on back, sides, dorsal fin and tail. [FISH] |
| 4 | `fish/brown.jpg` | 褐鱒（地圖 01） | Brown trout (Salmo trutta): golden-brown body, large black spots and red spots with pale halos on the sides, buttery yellow belly. [FISH] |
| 5 | `fish/shibin.jpg` | 臺灣石𩼧（地圖 01） | Taiwan stone barbel / Acrossocheilus paradoxus: olive-gold body with 6 bold black vertical bars, orange-brown fins. [FISH] |
| 6 | `fish/ayu.jpg` | 香魚（地圖 01） | Ayu sweetfish (Plecoglossus altivelis): slim olive-green back, silvery body, yellow-orange spot behind the gill, yellowish fins with small adipose fin. [FISH] |
| 7 | `fish/loach.jpg` | 臺灣間爬岩鰍（地圖 01） | Taiwan hillstream loach (Formosania lacustre): flattened body, broad round pectoral and pelvic fins forming a sucker, brown marbled pattern, seen from the side with fins spread. [FISH] |
| 8 | `fish/spinibarbus.jpg` | 何氏棘魞（地圖 01） | Spinibarbus hollandi: large barbel, dark green-grey back, big silvery scales with dark edges, reddish-brown fins, small barbels at mouth. [FISH] |
| 9 | `fish/catfish01.jpg` | 鯰魚（地圖 01） | Amur catfish (Silurus asotus): long scaleless dark olive-brown mottled body, broad flat head, long whisker barbels, very long anal fin, tiny dorsal fin. [FISH] |
| 10 | `fish/eel01.jpg` | 日本鰻鱺（地圖 01） | Japanese eel (Anguilla japonica): long snake-like body, dark olive-grey back, pale yellowish belly, continuous low dorsal-tail-anal fin, small pectoral fin. [FISH] |
| 11 | `fish/formosana.jpg` | 櫻花鉤吻鮭（地圖 01） | Formosan landlocked salmon (Oncorhynchus masou formosanus): olive back, row of large dark oval parr marks along the side, pinkish-red lateral blush, black spots on back. [FISH] |

### 地圖 02（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 12 | `fish/minnow.jpg` | 歐亞鱥（地圖 02） | Eurasian minnow (Phoxinus phoxinus), breeding colors: dark green-gold back, dark blotchy bars, red belly. [FISH] |
| 13 | `fish/whitefish.jpg` | 高山白鮭（地圖 02） | Lake whitefish (Coregonus clupeaformis): silvery-white body, light blue-grey back, small head with small mouth, adipose fin. [FISH] |
| 14 | `fish/char.jpg` | 北極紅點鮭（地圖 02） | Arctic char (Salvelinus alpinus) in spawning colors: dark blue-green back, pale pink spots, bright red-orange belly, red fins with white leading edges. [FISH] |
| 15 | `fish/laketrout.jpg` | 湖鱒（地圖 02） | Lake trout (Salvelinus namaycush): dark grey-green body covered in pale cream worm-like spots, deeply forked tail. [FISH] |
| 16 | `fish/taimen.jpg` | 哲羅鮭（地圖 02） | Siberian taimen (Hucho taimen): huge salmonid, copper-brown back, reddish tail and fins, many small black X-shaped spots. [FISH] |

### 地圖 03（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 17 | `fish/clown.jpg` | 小丑魚（地圖 03） | Clownfish (Amphiprion ocellaris): bright orange body with three white bands outlined in thin black, rounded orange fins with black edges. [FISH] |
| 18 | `fish/bluetang.jpg` | 藍倒吊（地圖 03） | Blue tang (Paracanthurus hepatus): royal blue oval body, black palette-shaped marking, bright yellow tail. [FISH] |
| 19 | `fish/parrot.jpg` | 鸚哥魚（地圖 03） | Parrotfish (Scarus species): teal-green body with pink-edged scales, beak-like fused teeth, colorful pink and blue fins. [FISH] |
| 20 | `fish/gt.jpg` | 浪人鰺（地圖 03） | Giant trevally (Caranx ignobilis): massive steep-headed silver-grey jack, dark fins, scutes along the tail. [FISH] |
| 21 | `fish/napoleon.jpg` | 蘇眉魚（地圖 03） | Humphead wrasse (Cheilinus undulatus): green-blue body, prominent bulging forehead hump, thick lips, intricate wavy lines on face. [FISH] |

### 地圖 04（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 22 | `fish/cavefish.jpg` | 盲眼洞穴魚（地圖 04） | Blind cave tetra (Astyanax mexicanus cave form): pale pinkish translucent body, no eyes (skin over eye sockets), small rounded fins. [FISH] |
| 23 | `fish/ghostlamp.jpg` | 幽靈燈魚（地圖 04） | Fantasy deep-cave lanternfish: dark teal translucent body with glowing cyan bioluminescent stripe and photophores along the side, glowing fins. [FISH] |
| 24 | `fish/stalakoi.jpg` | 鐘乳石鯉（地圖 04） | Fantasy stalactite carp: pale stone-grey carp with marbled limestone-like texture on the scales, pale fins. [FISH] |
| 25 | `fish/cavecat.jpg` | 巨型洞穴鯰（地圖 04） | Fantasy giant cave catfish: dark slate-grey catfish, small pale eyes, very long whiskers, ghostly pale fins. [FISH] |
| 26 | `fish/abysswhite.jpg` | 深淵白龍魚（地圖 04） | Fantasy abyssal white dragon fish: long pearl-white arowana-like serpentine body with large shimmering scales, soft blue glow, flowing fins. [FISH] |

### 地圖 05（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 27 | `fish/neonsardine.jpg` | 霓虹沙丁（地圖 05） | Fantasy neon sardine: sardine shape, dark blue back, silver belly, glowing hot-pink neon stripe along the side. [FISH] |
| 28 | `fish/blackbream.jpg` | 港口黑鯛（地圖 05） | Blackhead seabream (Acanthopagrus schlegelii): deep-bodied dark grey-black bream with faint vertical bars, black fins. [FISH] |
| 29 | `fish/hairtail.jpg` | 深海帶魚（地圖 05） | Largehead hairtail (Trichiurus lepturus): very long ribbon-like shining silver body tapering to a thin point, fang-like teeth, long low dorsal fin. [FISH] |
| 30 | `fish/cyberbass.jpg` | 機械改裝鱸魚（地圖 05） | Fantasy cyber-modded bass: largemouth bass shape with gunmetal-grey scales, a few subtle metal plates and glowing cyan seams along the body. [FISH] |
| 31 | `fish/voltgeel.jpg` | 變異電鰻（地圖 05） | Fantasy mutant electric eel: dark navy eel body with glowing yellow electric patterns along the sides. [FISH] |

### 地圖 06（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 32 | `fish/pupfish.jpg` | 沙漠鱂魚（地圖 06） | Desert pupfish (Cyprinodon macularius) breeding male: bright iridescent blue deep body, darker bars, black-tipped tail. [FISH] |
| 33 | `fish/tilapia.jpg` | 綠洲吳郭魚（地圖 06） | Tilapia (Oreochromis): deep body, grey-green with faint vertical bars, reddish-tinged fins. [FISH] |
| 34 | `fish/lungfish.jpg` | 沙漠肺魚（地圖 06） | African lungfish (Protopterus annectens): long eel-like brown body covered in dark spots, thread-like whip pectoral and pelvic fins. [FISH] |
| 35 | `fish/nileperch.jpg` | 尼羅河尖吻鱸（地圖 06） | Nile perch (Lates niloticus): large silvery-grey perch, concave head profile, big rounded tail, two dorsal fins. [FISH] |
| 36 | `fish/tigerfish.jpg` | 巨型虎魚（地圖 06） | Goliath tigerfish (Hydrocynus goliath): silver body with dark horizontal stripes, huge exposed fangs, red-tipped fins and tail. [FISH] |

### 地圖 07（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 37 | `fish/mackerel.jpg` | 白腹鯖（地圖 07） | Chub mackerel (Scomber japonicus): streamlined, blue-green back with black wavy tiger lines, silvery-white belly, small finlets. [FISH] |
| 38 | `fish/mahi.jpg` | 鬼頭刀（地圖 07） | Mahi-mahi / dolphinfish (Coryphaena hippurus) bull: blunt high forehead, iridescent green-blue back, golden-yellow sides with blue spots, long dorsal fin. [FISH] |
| 39 | `fish/swordfish.jpg` | 劍旗魚（地圖 07） | Swordfish (Xiphias gladius): long flat sword bill, dark purple-black back, bronze-silver sides, tall crescent dorsal fin, lunate tail. [FISH] |
| 40 | `fish/bluefin.jpg` | 藍鰭黑鮪魚（地圖 07） | Pacific bluefin tuna (Thunnus orientalis): torpedo body, dark navy back, silver belly, yellow finlets, lunate tail. [FISH] |
| 41 | `fish/greatwhite.jpg` | 大白鯊（地圖 07） | Great white shark (Carcharodon carcharias): grey back, sharp white belly line, conical snout, black eye, tall triangular dorsal fin. [FISH] |

### 地圖 08（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 42 | `fish/mudskipper.jpg` | 彈塗魚（地圖 08） | Mudskipper (Periophthalmus): brown spotted goby with bulging eyes on top of the head, muscular pectoral fins, blue-spotted tall dorsal fin. [FISH] |
| 43 | `fish/archer.jpg` | 射水魚（地圖 08） | Banded archerfish (Toxotes jaculatrix): silvery-white deep body with 4-5 black wedge-shaped bars, large eyes, pointed snout. [FISH] |
| 44 | `fish/elcat.jpg` | 電鯰（地圖 08） | Electric catfish (Malapterurus electricus): plump sausage-shaped tan body with scattered dark blotches, whisker barbels, no dorsal fin. [FISH] |
| 45 | `fish/gar.jpg` | 鱷雀鱔（地圖 08） | Alligator gar (Atractosteus spatula): long armored body with diamond ganoid scales, wide crocodile-like snout full of teeth, dark spots on fins. [FISH] |
| 46 | `fish/arapaima.jpg` | 巨骨舌魚（地圖 08） | Arapaima (Arapaima gigas): huge long body, olive-grey front with large scales, scales edged in bright red toward the tail. [FISH] |

### 地圖 09（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 47 | `fish/sewertilapia.jpg` | 下水道吳郭魚（地圖 09） | Grimy urban tilapia: dull grey-olive deep-bodied tilapia with murky faded bars, slightly ragged fins. [FISH] |
| 48 | `fish/wastecarp.jpg` | 廢土變異鯉（地圖 09） | Fantasy wasteland mutant carp: common carp with mismatched mottled olive and rust-yellow scales, a few oversized armored scales. [FISH] |
| 49 | `fish/rustsnake.jpg` | 鏽鱗雷龍魚（地圖 09） | Fantasy rust-scale snakehead: long snakehead fish with rust-orange and dark brown blotches, scales looking like weathered metal. [FISH] |
| 50 | `fish/ironsturgeon.jpg` | 鐵甲鱘（地圖 09） | Fantasy ironclad sturgeon: sturgeon with gunmetal grey body and rows of large bony scutes like iron armor plates. [FISH] |
| 51 | `fish/citycat.jpg` | 城市巨鯰（地圖 09） | Fantasy metro giant catfish: huge dark charcoal catfish with a broad flat head, long barbels, grey marbled skin. [FISH] |

### 地圖 10（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 52 | `fish/heatcrucian.jpg` | 耐高溫火山鯽（地圖 10） | Fantasy thermal crucian carp: deep-bodied crucian with gold-ochre scales tinged with heat-orange edges. [FISH] |
| 53 | `fish/sulfurgoby.jpg` | 硫磺蝦虎（地圖 10） | Fantasy sulfur goby: goby with sulfur-yellow body and dark brown spots, big head, fused pelvic fins. [FISH] |
| 54 | `fish/obsidianeel.jpg` | 黑曜石鰻（地圖 10） | Fantasy obsidian eel: glossy jet-black eel with volcanic-glass reflections and subtle dark purple sheen. [FISH] |
| 55 | `fish/lavalotus.jpg` | 熔岩紅蓮魚（地圖 10） | Fantasy lava lotus fish: deep-bodied fish, dark crimson body with cracks of glowing orange like cooling lava, flowing lotus-petal fins in orange-red. [FISH] |
| 56 | `fish/phoenix.jpg` | 火山口鳳凰魚（地圖 10） | Fantasy crater phoenix fish: slender fish with blazing red-orange to gold gradient scales and long flame-like flowing fins and tail. [FISH] |

### 地圖 11（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 57 | `fish/arcticcod.jpg` | 極地鱈魚（地圖 11） | Arctic cod (Boreogadus saida) / Atlantic cod look: brown-olive spotted back, pale belly, chin barbel, three dorsal fins. [FISH] |
| 58 | `fish/sculpin.jpg` | 北極杜父魚（地圖 11） | Arctic sculpin (Myoxocephalus): big spiny head, mottled brown and tan camouflage, large fan-like pectoral fins. [FISH] |
| 59 | `fish/grayling.jpg` | 北極茴魚（地圖 11） | Arctic grayling (Thymallus arcticus): silver-grey body with small black spots, huge sail-like dorsal fin with purple and turquoise spots. [FISH] |
| 60 | `fish/kingcrab.jpg` | 帝王蟹（地圖 11） | Red king crab (Paralithodes camtschaticus): spiny red-orange shell, long spiky legs, seen from the side. [FISH] |
| 61 | `fish/sleepershark.jpg` | 格陵蘭睡鯊（地圖 11） | Greenland shark (Somniosus microcephalus): heavy slow grey-brown shark, small dorsal fins, rounded snout, small pale eye. [FISH] |

### 地圖 12（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 62 | `fish/damsel.jpg` | 雀鯛（地圖 12） | Damselfish (yellowtail blue damsel, Chrysiptera parasema): bright electric blue body with yellow tail and belly. [FISH] |
| 63 | `fish/snapper.jpg` | 紅寶石鯛（地圖 12） | Ruby red snapper (Lutjanus): bright ruby-red body, pinkish belly, red fins. [FISH] |
| 64 | `fish/grouper.jpg` | 石斑魚（地圖 12） | Grouper (Epinephelus): brown body covered in dark blotches and spots, large mouth, rounded tail. [FISH] |
| 65 | `fish/barracuda.jpg` | 大梭魚（地圖 12） | Great barracuda (Sphyraena barracuda): long silver body with dark diagonal bars, underslung jaw with fangs, forked tail. [FISH] |
| 66 | `fish/manta.jpg` | 魔鬼魚（鬼蝠魟）（地圖 12） | Manta ray (Mobula birostris) seen from above-side three-quarter view: black diamond-shaped wings, cephalic horns, white underside visible at the edges. [FISH] |

### 地圖 13（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 67 | `fish/carp.jpg` | 鯉魚（地圖 13） | Common carp (Cyprinus carpio): golden-bronze body with large scales, barbels, reddish-orange lower fins. [FISH] |
| 68 | `fish/grasscarp.jpg` | 草魚（地圖 13） | Grass carp (Ctenopharyngodon idella): long olive-brown back, silvery-gold sides, large dark-edged scales. [FISH] |
| 69 | `fish/mandarin.jpg` | 鱖魚（桂魚）（地圖 13） | Mandarin fish (Siniperca chuatsi): yellow-olive body with irregular dark brown blotches and stripes, big mouth, spiny dorsal fin. [FISH] |
| 70 | `fish/rouge.jpg` | 胭脂魚（地圖 13） | Chinese high-fin banded shark (Myxocyprinus asiaticus) adult: rouge red body with a pinkish band and high sail-like dorsal fin. [FISH] |
| 71 | `fish/csturgeon.jpg` | 中華鱘（地圖 13） | Chinese sturgeon (Acipenser sinensis): long grey-blue body, pointed snout, five rows of white bony scutes, shark-like tail. [FISH] |

### 地圖 14（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 72 | `fish/amberjack.jpg` | 紅甘（地圖 14） | Greater amberjack (Seriola dumerili): bronze-violet back, silver belly, yellow-amber lateral stripe, dark diagonal eye band. [FISH] |
| 73 | `fish/yellowfin.jpg` | 黃鰭鮪（地圖 14） | Yellowfin tuna (Thunnus albacares): dark blue back, golden lateral stripe, very long bright yellow second dorsal and anal fins, yellow finlets. [FISH] |
| 74 | `fish/sailfish.jpg` | 旗魚（地圖 14） | Sailfish (Istiophorus platypterus): huge blue sail-like dorsal fin with dark spots, long bill, dark blue back with light blue vertical stripes, silver belly. [FISH] |
| 75 | `fish/sunfish.jpg` | 翻車魚（地圖 14） | Ocean sunfish (Mola mola): huge flattened disc-shaped grey body, tall dorsal and anal fins, no real tail (clavus). [FISH] |
| 76 | `fish/oarfish.jpg` | 皇帶魚（地震魚）（地圖 14） | Giant oarfish (Regalecus glesne): very long silver ribbon body with dark streaks, bright red crest and continuous red dorsal fin along the whole back. [FISH] |

### 地圖 15（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 77 | `fish/stardust.jpg` | 星塵飛魚（地圖 15） | Fantasy stardust flying fish: flying fish shape with huge wing-like pectoral fins spread, deep blue body speckled with golden star-like sparkles. [FISH] |
| 78 | `fish/prism.jpg` | 虹霓鰭魚（地圖 15） | Fantasy prism finfish: deep-bodied fish with iridescent purple-pink body and translucent rainbow prism fins. [FISH] |
| 79 | `fish/crystalkoi.jpg` | 晶羽鯉（地圖 15） | Fantasy crystal-plume koi: koi made of pale icy-blue translucent crystal with long feather-like flowing fins. [FISH] |
| 80 | `fish/moonkoi.jpg` | 月光錦鯉（地圖 15） | Moonlight koi: pearl-white butterfly koi with a few red patches, very long flowing veil fins with soft moonlit glow. [FISH] |
| 81 | `fish/cloudwhale.jpg` | 雲鯨幼體（地圖 15） | Fantasy cloud whale calf: small baby whale with soft periwinkle-blue body, white belly, faint star sparkles on its skin. [FISH] |
