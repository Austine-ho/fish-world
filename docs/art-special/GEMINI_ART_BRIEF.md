# 光影垂釣 特殊水生生物：產圖需求（給 Gemini，一次批次）

> 22 種特殊生物（美人魚、虎鯨、大王魷魚、鱷魚…）。檔名就是程式裡的 id，交件後用 tools/fish_art.py 去白底、做圖鑑圖示與 3D 貼圖。

Please read this whole file and generate **all 22 images** listed below in this one task, then package them into **one ZIP file (under 28 MB total)** for download.
This is the art for a realistic 3D fishing game; these images are encyclopedia illustrations of special sea creatures and are also wrapped onto 3D bodies as skin textures. Keep one consistent style across all images.

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders. Inside the ZIP use these folders: `fish/`.
2. Sizes and formats:
   - `fish/*.jpg` — horizontal 2:1, **1536×768**, JPEG quality ~85, each ≤ 350 KB, **plain pure white background (#FFFFFF)**
3. Total ZIP ≤ 28 MB. If it does not fit in one ZIP, deliver `fish-special-part1.zip`, `fish-special-part2.zip`… (each ≤ 28 MB) and list which files are in each. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, watermarks or signatures anywhere in any image.** (Names and numbers are added by the app.)
5. Keep the same style across all images.
6. EVERY creature faces RIGHT (head on the right, tail on the left), in an exact flat side (lateral) view, body horizontal and level, as if swimming straight to the right.
7. The whole creature including every fin, leg, tentacle, antenna and the full tail must be inside the frame, with about 6% white margin; the body length fills ~88% of the image width.
8. No ground shadow, no water, no rocks, no props, no hands, no hooks, no labels or rulers.
9. Real species must be scientifically accurate; fantasy creatures should still look like believable real animals with natural-history realism.
10. Long tentacles, antennae and legs should trail backwards (to the left) along the body so the silhouette stays wide and low, never hanging far down.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Photorealistic, ultra-detailed natural-history studio photograph style, like a high-end field-guide plate: crisp texture, wet glossy skin with soft specular highlights, realistic eye with catchlight, soft even studio lighting. No text, no letters, no numbers, no watermark.`
- **[C]** = `Single creature, facing right, exact side view, level, centered, plain pure white background (#FFFFFF), no shadow. [STYLE]`

## Image list (22)

### 海洋巨物與鯊魚（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `fish/orca.jpg` | 殺人鯨（07） | Adult male orca killer whale (Orcinus orca): glossy jet-black body, crisp white eye patch, white chin and belly, grey saddle patch behind the very tall straight dorsal fin, paddle-shaped pectoral fin, black flukes seen edge-on. Massive and powerful. [C] |
| 2 | `fish/giantsquid.jpg` | 大王魷魚（14） | Giant squid (Architeuthis dux): long torpedo-shaped deep red-orange mantle pointing LEFT with two small rounded fins at the left tip, huge eye the size of a dinner plate near the head on the right, eight thick arms and two extremely long feeding tentacles with suckered clubs all streaming straight out to the RIGHT ahead of the head in a neat horizontal bundle. [C] |
| 3 | `fish/tigershark.jpg` | 虎鯊（12） | Tiger shark (Galeocerdo cuvier): blunt broad square snout, grey-brown back with faded dark vertical tiger stripes, white belly, long upper tail lobe. [C] |
| 4 | `fish/narwhal.jpg` | 一角鯨（11） | Male narwhal (Monodon monoceros): mottled grey-black spots on pale cream body, no dorsal fin, small rounded head, a very long straight spiral ivory tusk projecting horizontally forward to the right from the upper lip, flukes edge-on. [C] |
| 5 | `fish/coelacanth.jpg` | 腔棘魚（14） | Coelacanth (Latimeria chalumnae): deep steel-blue body with irregular white blotches, thick armoured scales, fleshy lobed limb-like fins, distinctive three-lobed tail with a small middle lobe. Living fossil. [C] |
| 6 | `fish/anglerfish.jpg` | 深海鮟鱇（14） | Deep-sea humpback anglerfish (Melanocetus): rounded black-brown body, enormous mouth with long needle-like translucent teeth, tiny eye, a thin fishing-rod spine on the forehead curving forward with a glowing blue-white bioluminescent lure bulb at its tip. [C] |

### 傳說與奇幻（4）

| # | File | Used for | Prompt |
|---|---|---|---|
| 7 | `fish/mermaid.jpg` | 美人魚（03，傳說） | A graceful mermaid swimming horizontally to the right in full side view, like a classic natural-history plate of a mythical creature: upper body of a young woman with long flowing sea-green hair streaming backwards, wearing a modest top made of overlapping pearly seashells and seaweed, arms stretched forward, lower body a long iridescent teal-and-gold fish tail with large translucent fan-shaped fluke at the left. Tasteful, family friendly, elegant. [C] |
| 8 | `fish/goldarowana.jpg` | 金龍魚（13，傳說） | Asian arowana, golden variety (Scleropages formosus 'Super Red Gold'): long sword-shaped body, large metallic gold scales each outlined in shining gold, upturned mouth with two chin barbels, long dorsal and anal fins set far back, regal dragon-like appearance. [C] |
| 9 | `fish/skydragon.jpg` | 雲海飛龍魚（15，傳說） | Fantasy sky dragon fish: a long slender serpentine fish-dragon floating horizontally, pearlescent white and pale sky-blue scales, flowing translucent ribbon fins like silk along the whole back, two long whiskers, small antler-like crest, cloud-like wispy tail fin. Believable natural-history realism. [C] |
| 10 | `fish/lavasalamander.jpg` | 熔岩蠑螈（10） | Fantasy lava salamander: a large salamander with cracked black basalt-like skin and glowing orange-yellow molten seams between the plates, four short legs tucked along the body, long flattened tail, small gold eyes. [C] |

### 鱷魚、龜與兩棲（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 11 | `fish/saltcroc.jpg` | 灣鱷（08） | Saltwater crocodile (Crocodylus porosus): huge armoured olive-grey body with dark bands, raised bony scutes along the back, long broad snout with interlocking teeth visible, legs folded back alongside the body as when swimming, long tail with double crest. [C] |
| 12 | `fish/desertcroc.jpg` | 撒哈拉遺存鱷（06） | West African desert crocodile (Crocodylus suchus), a relict population living in Sahara oasis pools: slimmer sandy-tan body with brown bands, narrow snout, legs folded back along the body, long tail. [C] |
| 13 | `fish/seaturtle.jpg` | 綠蠵龜（03） | Green sea turtle (Chelonia mydas): smooth heart-shaped olive-brown carapace with radiating mahogany scute pattern, scaly head with beak, large front flippers swept back, small rear flippers. [C] |
| 14 | `fish/snapturtle.jpg` | 鱷龜（09） | Alligator snapping turtle (Macrochelys temminckii): massive dark grey-brown shell with three rows of tall spiky ridges, huge hooked beak head, thick scaly legs swept back, long tail, algae patches on the shell. [C] |
| 15 | `fish/giantsalamander.jpg` | 中國大鯢（13） | Chinese giant salamander (Andrias davidianus): very long flat brown body with dark mottling and wrinkled skin folds along the sides, broad flat head with tiny eyes, short stubby legs swept back, long paddle-like tail. [C] |
| 16 | `fish/olm.jpg` | 洞螈（04） | Olm cave salamander (Proteus anguinus): long slender pale pinkish-white eel-like body, translucent skin, no visible eyes, three pairs of feathery bright pink-red external gills behind the head, tiny thin legs. [C] |

### 海蛇、水母、甲殼與軟體（6）

| # | File | Used for | Prompt |
|---|---|---|---|
| 17 | `fish/seasnake.jpg` | 青環海蛇（03） | Banded sea krait (Laticauda colubrina), stretched out straight horizontally: bright blue-grey body with crisp black rings, yellow snout, flattened paddle tail. [C] |
| 18 | `fish/jellyfish.jpg` | 幽光水母（12） | Large glowing jellyfish lying sideways as if drifting to the right: translucent bell on the RIGHT with soft pink-violet bioluminescent glow and radial canals, frilly oral arms and long fine tentacles all trailing straight back to the LEFT horizontally. [C] |
| 19 | `fish/lobster.jpg` | 錦繡龍蝦（05） | Ornate spiny lobster (Panulirus ornatus): turquoise-green carapace with blue and white patterns, banded black-and-yellow legs tucked under, two very long spiny antennae extending forward to the right, segmented tail fan on the left. [C] |
| 20 | `fish/octopus.jpg` | 巨型章魚（05） | Giant Pacific octopus (Enteroctopus dofleini): reddish-brown wrinkled skin, large mantle on the LEFT, eye with horizontal pupil, eight long arms with pale suckers streaming forward to the RIGHT in a neat horizontal bundle. [C] |
| 21 | `fish/seahorse.jpg` | 大海馬（12） | Big-belly seahorse (Hippocampus abdominalis) drawn horizontally as if lying on its side swimming right: golden-yellow with brown spots, horse-like snout pointing right, coiled tail on the left, small dorsal fin. [C] |
| 22 | `fish/piranha.jpg` | 紅腹食人魚（08） | Red-bellied piranha (Pygocentrus nattereri): deep silvery-grey body with glittering spots, bright red-orange belly and throat, heavy underbite jaw with triangular razor teeth visible, dark tail band. [C] |
