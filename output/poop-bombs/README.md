# Poop bomb art candidates

Generated with the built-in imagegen tool on 29 November 2026 using actual current
in-game bomb images exported by `prepare-references.cjs`. The reference art comes
from the default regular-green bomb, HD `bombs` cel 0 (the game's active HD base),
and the Classic/8-bit `nes bomb` sequence.

Selected transparent PNG concepts:

| Graphics mode | Selected image | Final prompt set |
| --- | --- | --- |
| Default | poop-bomb-default-v1.png | default-prompt.txt |
| HD | poop-bomb-hd-v1.png | hd-prompt.txt |
| 8-bit | poop-bomb-8bit-v2.png | 8bit-prompt.txt, then 8bit-refinement-prompt.txt |

HD and 8-bit use the generated Default image as an additional shape reference.
The 8-bit refinement also uses the initial 8-bit candidate as its edit target.
All source PNGs are retained without changing their generated alpha. The large
generated 8-bit image is a style candidate, not a packed or palette-validated native
sprite. The selected images are now packed into the runtime assets described below.

`make-preview.cjs` creates `comparison-preview.png` and validates genuine transparent
backgrounds in all three selected PNGs. Both scripts use the project's existing
native Canvas test environment (`@napi-rs/canvas` and `sharp`). The comparison sheet
places the original game bomb above its generated variant, with a checkerboard only
on the presentation sheet.

## Runtime implementation

`node tools/build_poop_bombs.cjs` crops the generated source margins and packs
`web/data/poopbombs.js`, `web/img/poopbomb*.png` and `web/hd/atlases/poopbomb.png`.
Default uses hard alpha and reduced colour precision; 8-bit uses seven flat colours,
two-pixel blocks and three pulse cels. HD keeps smooth alpha and existing pulse/lean
transforms. The sprites keep their brown body and fuse colours.

Only bombs laid while `AB.DIS.CRACKPOOPS` is active receive `poop: true` at placement.
Ordinary `POOPS` keeps its existing bomb appearance. The flag stays with the bomb after
cure, pickup, kicking or throwing, including when someone else holds it. Bomb types,
fuses, explosion range and damage stay the same. The flag is saved/restored for rollback
and included in the multiplayer checksum. Reusing a dead bomb slot cannot inherit it.

HD uses a 120x120 source image but a 40x40 logical frame, with visible art fitting
32x34 logical pixels inside a 40x36 grid cell. Tested at 3840x2160: the existing viewport
fit produces a 2880x2160 game with side bars; the visible HD poop bomb measures 146x150
display pixels within its 180x162 cell. Image resolution does not enlarge the game sprite.

`node tools/test_poop_bombs.cjs` checks the real disease input path, placement history,
other diseases, bomb types, pickup/kick/throw, rollback, checksum, all pulse sizes in
all three modes, disk-opened HD loading, and the actual main.js viewport fit at 4K.
Regenerated game captures and size results are under `qa/` (git-ignored).
