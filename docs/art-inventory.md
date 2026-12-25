# Art inventory

Where every piece of Stardew Valley art on the site comes from. Art by ConcernedApe.

The game's own files were unpacked into `art-source/`, which is ignored by git and never ships. `tools/art/build.py` cuts out only the pieces listed here and packs them into `public/art/`. Every choice lives in `tools/art/art.config.json`. No music, sound, dialogue, map file, data file or full sheet is copied.

Positions are in art pixels (x, y, width, height) unless they say tiles. A tile is 16 x 16.

## How the game builds a scene
- **Layer order in a map file:** Back (ground), Back2 and Back3 (soft wall shadows), Buildings (walls, cliffs, fences, trunks), Buildings2, then the farmer, then Front (roofs, lamp tops) and AlwaysFront (treetops). Paths holds markers and is never drawn.
- **Our order:** ground, moving water, shadows, small ground details, cliffs and banks, then everything that stands up, sorted by where it meets the ground. The farmer and the animals are sorted in with them, so they pass behind roofs and treetops. A tree or building in front of the farmer turns see-through.
- **Ground edges:** each tile is chosen by its four corners. L is light grass, D dark grass, S dirt, C cobble. The table is `ground` in the config. Dark grass has a three-tile wave along its lower edge (276, 277, 278), and dirt has the same idea (179, 180, 205 and 229, 230, 204).
- **Cobble next to dirt:** the kerb has its own pieces (742 to 807 on spring_outdoorsTileSheet2). They only work head on, never at a corner.
- **Cliffs:** rim, two rows of face, and foot. There are two-tile pieces that step down or up one level, and end pieces beside stairs. Shaded grass (355, then 405) runs along the foot.
- **Buildings:** each one has dark grass around it, a soft shadow on the left and in front, and its own doorstep.
- **Farm buildings** have no shadow in the sheet. The game draws one from three small pieces in LooseSprites/Cursors at 656,394.

## Maps studied
- **Town:** buildings, cobbles, cliff, stairs, fences, wall shadows.
- **Farm:** pond, banks and dirt.
- **Forest:** grass shading, trails and river banks.

## Ground tiles that ship
Tile numbers count left to right, top to bottom. They are packed into `tiles.png`.

- **Maps/spring_outdoorsTileSheet** (157): 150-151, 153, 175-180, 183-185, 200-205, 207-211, 225-230, 232-233, 235, 250-253, 257-260, 275-278, 283-284, 300, 304-305, 307-309, 325-328, 342, 350-353, 355, 367-368, 375-378, 391-394, 403, 405, 416-419, 440-448, 464-465, 467-469, 488-494, 513-519, 539-544, 560, 585, 587, 589, 598, 610, 660, 812, 838, 972-974, 1227-1230, 1243-1247, 1249, 1252-1255, 1266-1274, 1277-1281, 1293, 1299, 1304-1305, 1318
- **Maps/spring_town** (67): 608-611, 640-643, 672-675, 704-707, 736-738, 768-769, 858-863, 874, 890-895, 922-927, 932, 954-959, 963-964, 986-991, 993-994, 998-999, 1018-1023, 1109-1110
- **Maps/spring_outdoorsTileSheet2** (28): 742-743, 758-759, 774-775, 790, 805-807, 820, 835, 848-852, 896-897, 912-913, 960-961, 976-977, 1024-1026
- **Maps/spring_Shadows** (21): 1-2, 5, 9, 24, 39, 43-44, 46-49, 57-58, 61-64, 86, 95, 114

## Things that stand up
Packed into `sprites.png`. For pieces taken from the Town map, only the building's own tiles are kept, and the config lists what is left out.

| Name | Source | Size |
|---|---|---|
| store | Town map, tiles 38,46 to 47,56 | 160 x 176 |
| smith | Town map, tiles 89,73 to 103,81 | 240 x 144 |
| museum | Town map, tiles 99,82 to 107,89 | 144 x 128 |
| post | Town map, tiles 7,75 to 14,85 | 128 x 176 |
| lamp | Town map, tiles 24,50 to 24,53 | 16 x 64 |
| cabin | Buildings/Log Cabin, 160,0,80,96 | 80 x 96 |
| mailbox | Buildings/Mailbox, 0,0,16,32 | 16 x 32 |
| stand | Maps/Festivals, 464,112,48,64 | 48 x 64 |
| oak | Maps/spring_outdoorsTileSheet, 0,0,48,64 and 16,64,16,32 | 48 x 96 |
| maple | Maps/spring_outdoorsTileSheet, 48,0,48,64 and 64,64,16,32 | 48 x 96 |
| pine | Maps/spring_outdoorsTileSheet, 160,0,48,64 and 176,64,16,32 | 48 x 96 |
| cherry | Maps/spring_outdoorsTileSheet, 256,0,96,64 and 288,64,32,48 | 96 x 112 |
| elm | Maps/spring_town, 224,384,64,80 and 240,464,32,32 | 64 x 112 |
| bush | Maps/spring_outdoorsTileSheet, 208,0,48,48 | 48 x 48 |
| shrub | Maps/spring_outdoorsTileSheet, 208,48,32,32 | 32 x 32 |
| berrybush | TileSheets/bushes, 32,96,32,32 | 32 x 32 |
| bench | Maps/spring_town, 432,528,48,32 | 48 x 32 |
| barrels | Maps/spring_outdoorsTileSheet, 320,944,32,32 | 32 x 32 |
| pots | Maps/spring_town, 368,480,48,32 | 48 x 32 |
| scarecrow | TileSheets/Craftables, 0,32,16,32 | 16 x 32 |
| coop | Buildings/Coop, 16,112,16,16 and 0,0,96,112 | 96 x 112 |
| fence | Maps/spring_outdoorsTileSheet, tiles 358-361, 383-386 | 176 x 32 |
| fenceside | Maps/spring_outdoorsTileSheet, tiles 386 | 16 x 48 |
| shade | LooseSprites/Cursors, 656,394,48,16 | 48 x 16 |
| hay | Maps/spring_outdoorsTileSheet, 320,128,32,32 | 32 x 32 |
| well | Buildings/Well, 0,0,48,80 | 48 x 80 |

- **On the project stands** (Maps/springobjects, object numbers): trade: 336, 72, 336, 768, 336, 268; gridiron: 192, 192, 192, 388, 709, 390; teachly: 102, 79, 102, 102, 434, 102; minewatch: 378, 60, 380, 64, 384, 66.
- **Crops** (TileSheets/crops, cells of 16 x 32): 22, 5, 30, 45. **Ploughed soil:** TerrainFeatures/hoeDirt.
- **Moving water:** LooseSprites/Cursors, 0,2064,640,192, reduced to 160 x 48. 10 frames, 5 per second.

## Animals

| Name | Sheet | Frame | Animation |
|---|---|---|---|
| chicken | Animals/White Chicken | 16 x 16 | 4 per direction, 180 ms |
| hen | Animals/Brown Chicken | 16 x 16 | 4 per direction, 180 ms |
| duck | Animals/Duck | 16 x 16 | 4 per direction, 260 ms |
| cow | Animals/Brown Cow | 32 x 32 | 4 per direction, 240 ms |

## Farmer
One 16 x 32 frame, built from layers in this order: body, trousers, shirt, hair, arms. All come from Characters/Farmer. The body, trousers and arms share one frame number, and the head bob comes from the game's own table for each frame.

- **Walk frames:** down [1, 0, 2, 0], right [7, 6, 8, 6], up [13, 12, 14, 12]. Left is right, flipped, as in the game. 130 ms a frame.
- **Choices now:** hair 0, shirt 43, trousers 0, skin 5, shoes 2. Change them in `farmer` in the config and run the build.
- Only the finished frames ship, in `farmer.png`.

## Visitor characters
`wardrobe.png` and `src/village/wardrobe.json` hold only the choices offered. The browser puts them together in the same layer order as the farmer.

- **Hair styles** (24): 0, 1, 2, 3, 4, 5, 8, 9, 11, 13, 14, 16, 17, 19, 21, 24, 26, 29, 30, 33, 41, 43, 44, 47.
- **Shirts** (24): 0, 1, 8, 11, 13, 22, 23, 25, 28, 40, 43, 46, 54, 62, 66, 67, 84, 105, 126, 144, 190, 200, 229, 254.
- **Skin rows** (15): 23, 22, 0, 3, 2, 1, 11, 15, 4, 5, 6, 14, 16, 17, 19.
- **Trousers** (4): long trousers, shorts, long skirt, short skirt.
- **Colours:** 12 for hair and 10 for trousers. The game lets players mix any colour, so these are my own list.
- **Preview backdrop:** `mirror.png`, cut from LooseSprites/daybg.

## Sam
- **Playing guitar:** Characters/Sam, frames 20 to 23, in the order the game itself uses (its `sam_guitar` animation), 100 ms a frame. Frame 0 is packed as his still pose.
- **Portraits:** Portraits/Sam, 0 (calm, when he offers the soundtrack) and 1 (happy, when he offers a picked song).
- **Music bubble:** TileSheets/emotes, row 14, 4 frames.

## Menus and lettering

| Use | Sheet | Position |
|---|---|---|
| frame | Maps/MenuTiles | [[0, 0], [32, 0], [48, 0], [0, 32], [16, 32], [48, 32], [0, 48], [32, 48], [48, 48]] |
| box | LooseSprites/Cursors | [384, 373, 18, 18] |
| scroll | LooseSprites/Cursors | [325, 318, 25, 18] |
| board | LooseSprites/Billboard | corner pieces, joined by plain edge |
| wood | LooseSprites/Billboard | [269, 56, 58, 57] |
| paper | LooseSprites/Billboard | [66, 18, 204, 162] |
| grass | Maps/spring_outdoorsTileSheet | [16, 224, 16, 16] |
| cursor | LooseSprites/Cursors | [0, 0, 16, 16] |
| hand | LooseSprites/Cursors | [32, 0, 16, 16] |
| left | LooseSprites/Cursors | [352, 495, 12, 11] |
| right | LooseSprites/Cursors | [365, 495, 12, 11] |
| dice | LooseSprites/Cursors | [381, 361, 10, 10] |

- **Tab icon:** `favicon.png` is my initials in the same lettering on a small card.
- **Lettering:** Fonts/font_bold, turned into a small web font with only the characters needed. It is used for short headings and signs. Reading text is Bitter, a normal web font.
- The words and notes on the game's notice board were painted out before packing.
