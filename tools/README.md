# Conversion tools

These are the scripts used to build `../web` from the CD. They need Python 3 with Pillow and
pycdlib, plus ffmpeg. The victory-art build also needs Node.js with `sharp` available to it.

1. Extract the CD: `python extract_iso.py ../AtomicBomberman.iso ../extracted`
2. Build the game data, sprites, fonts and pictures:
   * `python build_data.py ../extracted ../web/data`
   * `python build_sprites.py ../extracted ../web`
   * `node build_victory.cjs` builds one victory scene and its colour masks from the original
     variants exported to `../output/victory/source` by `build_sprites.py`.
3. Convert the audio: `bash convert_audio.sh ../extracted/DATA/SOUND ../web/audio`
4. Sounds: convert the unused `.RSS` clips to MP3 in a folder too, then
   * `python build_voices.py ../extracted/DATA/RES/SOUNDLST.RES voice_transcripts.json <unused mp3 folder> voices_classified.js <scratch>/pack.js`
     sorts the unused takes into events and writes the uncensored and child-friendly lists. Ignore
     `pack.js` and the `voices_report.json` it also writes.
   * `python build_sounds.py ../extracted/DATA/RES/SOUNDLST.RES voice_transcripts.json voices_classified.js <sfx mp3 folder> <unused mp3 folder> ../web`
     writes `data/sounds.js` (events > phrases > takes) and one `audio/clips/<name>.js` per clip.
     It ends by running `python add_port_sounds.py`, which adds the port's own sounds (the
     Wilhelm scream, from `port_sounds/`; `--wilhelm SESSION.flac` cuts it from the CC0 session
     recording) and can be run on its own (from the repository root, with ffmpeg).
5. Port additions:
   * `python build_campaigns.py ../extracted/DATA/RES ../web` converts the campaign stages (`*.CAM`).
   * `python build_classic.py ../web` draws the Classic arena (`data/classic.js`, `img/field11.png`).
     `python make_chiptune.py classic.wav` writes its music; encode that to `audio/music/classic.mp3`.
   * `web/audio/music/bedrock.mp3` is a 140 BPM instrumental from Suno (Free plan, personal
     non-commercial use). The 72-bar edit of *Bedrock Boogie* runs from 20.738 to 144.163 seconds
     in the first take, with a 95 ms crossfade into the lead-in before the first beat.
   * `web/audio/music/arabesquerush.mp3` is the supplied Qibla Court theme by justaddice.
     Its game copy uses 44.1 kHz joint stereo at 112 kb/s, retaining 0.16–213.16 seconds
     of the source with 0.65 dB of attenuation. It fades out naturally and loops through
     the browser's audio element both online and from disk.
   * `python tools/build_music_loops.py` (from the repository root) writes `audio/music/<name>.js`
     for the seamlessly looped tracks, so they loop from disk (file://) too; `--measure` (ffmpeg,
     numpy, scipy) prints where each track's opening comes round again (`AB.audio.MUSIC_LOOPS`).
   * `python build_ui_fonts.py` (from the repository root; Pillow, numpy and fontTools required)
     embeds the vendored Amarante menu font, removes the old lettering from the Retro menu
     background, and embeds the vendored Chakra Petch (600 and 700, Latin, from
     `@fontsource/chakra-petch`) as `data/uifont.js`, HD mode's text font.
     Menu labels and their actions live together in `web/js/screens.js`.
   * The intro: `INTRO/BMINTRO.EXE` on the CD has an Interplay MVE movie starting at byte 52850.
     Cut it out and re-encode it with ffmpeg:
     * `ffmpeg -i bmintro.mve -c:v libvpx-vp9 -crf 30 -b:v 0 -c:a libopus intro.webm`
     * `ffmpeg -i bmintro.mve -c:v libx264 -crf 17 -c:a aac intro.mp4`

About the voice files:

* `voice_transcripts.json` has a Whisper transcript for every `.RSS` clip. They were made with
  `whisper_stt.py`, which needs sherpa-onnx and the Whisper base.en model. The transcripts are
  approximate.
* `VOICE_LINES.csv` lists every clip with:
  * whether the shipped game uses it;
  * the category it is filed under;
  * which voice modes play it;
  * whether the Child friendly mode removes it;
  * its transcript.
* `build_voices.py` holds the rules that file each clip under a category and pick the
  uncensored and child-friendly sets. To change what Child friendly removes, edit
  `CHILD_RE`, `CHILD_LINES`, `CHILD_NAMES` or `KEEP_CHILD` there.

To inspect the files:

* `node tools/test_hd.cjs` (from the repository root, with `@napi-rs/canvas` and `sharp` available)
  checks the Retro default, zero HD requests on Retro boot, menu toggle and persistence,
  loading progress, cancellation, failure/retry, complete frame/image coverage, source sizes,
  per-arena lazy loading and unchanged simulation. It renders menu, arena and winner-colour
  previews into `output/hd/` using native Canvas, entirely offline.
* `node tools/test_sprite_registration.cjs` uses the same dependencies to check the original
  sprite anchors in Retro and HD. It exercises a left punch, all 13 corner reactions, the last
  row of Green Acres, flame offsets and the opacity of every power-up frame.
* The optional HD pack is in `web/hd/`. `output/hd/jobs.json` records imagegen jobs and
  `output/hd/prompts/` records their prompts. `node tools/build_hd.cjs accept ID IMAGE.png`
  copies a generated image into the local build cache, registers animation cels against the
  original silhouettes, and packs WebP assets without changing frame rectangles or hotspots.
  `node tools/build_hd.cjs repack` rebuilds accepted jobs from that cache;
  `node tools/build_hd.cjs manifest` refreshes the catalog and derived power-up icons/masks.
  The manifest is a script so both HTTP and `file://` work. It includes HD font bytes and
  byte weights for progress reporting, and marks arena assets for deferred loading.
  `ORIGINAL` in `build_hd.cjs` lists what stays original in HD: Classic, and the remasters that
  came out wrong. `python tools/check_hd_cels.py` compares every HD frame (including left-out
  atlases still in `web/hd/atlases`), scaled back down, with the CD's frame: it ranks them in
  `output/hd/check-cels.txt` and draws the 60 worst side by side in `output/hd/check-cels.png`
  (`--worst 120` for more). `python tools/check_hd_cels.py zen kick` draws every frame of those
  atlases, original above HD, into `output/hd/check-<name>.png`. Scores find candidates; look.
  `python tools/build_bomb_transforms.py` fits the biggest bomb frame onto each of the CD's bomb
  frames (scale, lean, shift) and prints the `BOMB_XF` table `js/render.js` draws HD bombs with.
  `manifest` also runs `node tools/build_pixel_scripts.cjs`: opened from disk, Chrome won't let
  the game read a picture file's pixels, which recolouring needs, so each recoloured atlas and
  the victory pictures (HD and Retro) also come as `<picture>.js` holding a data: URL, loaded
  only from file:// (`AB.gfx.readableSrc`). `build_victory.cjs` runs it too.
  Reference/generated/packed PNG build caches are ignored by Git. Keep those local sources
  if you want to repack later; the generated runtime WebPs are the deployed deliverables.

  Repairs use `python tools/align_hd.py <atlas>` (numpy and Pillow): fit each **whole** generated
  cell before cropping, without painting the original RGB beneath a misplaced figure. Review
  the comparisons in `output/hd/repair/`; scores are diagnostics, not approval. For genuinely
  wrong poses, `prepare_hd_repairs.py <atlas> <1-4 frame numbers>` creates widely padded imagegen
  references and `accept_hd_repair.py <job-id>` registers their replacements as candidates.
  `align_hd.py --gallery <atlas>` refreshes comparisons after replacement. Candidates do not
  enable themselves. `promote_hd_repairs.py` contains the explicit reviewed selection and packs
  it into retained PNG sources under `output/hd/repairs/`, indexed by `repairs.json`. These take
  precedence during `manifest` and `repack`, so old generation pages cannot undo the repairs.
  The conveyor uses one shared material with the original stripe phases. The Aliens wall and
  four wobble/fall cels have new imagegen artwork; prompts are under `output/hd/prompts/repair-*`.
  `repair_hd_flames.py prepare|accept` builds five connected blast references and slices the
  new imagegen results at the original frame offsets, avoiding independently generated joins.
  The meditation and head-polishing idles, plus `xplode2/3/4/10/12/14/16`, still fail pose review
  and retain the original animations. Do not remove their fallback entries based on score alone.
  `node tools/preview_hd_repairs.cjs` renders the repair gallery and playback frames offline.

* `node tools/test_victory.cjs` (from the repository root, with `@napi-rs/canvas` available)
  checks runner-up selection, score ties, both scoring modes, teams, independent recolouring,
  preserved background/display pixels, all 100 colour pairs, cached rendering and loading
  recovery. It writes six full-size previews and `output/victory/colour-combinations.png`.
* `node tools/build_victory.cjs` regenerates `web/img/victory-base.png` and `victory-mask.png`
  from `output/victory/source/` (requires `sharp`). The base is the original green/blue scene.
  The mask's R/G channels select winner/loser material indices; its bottom ten rows hold RGB
  palette tables, winners at columns 0-255 and losers at 256-511. Winner colours use the CD's
  ten original palettes. Loser colours retain the original white/red/blue references and derive
  the remaining colours from the white suit's shading. The runtime caches up to four colour
  pairs. Original reference PNGs stay outside the deployed `web/` folder.

* `node tools/build_favicon.cjs` exports `output/favicon/green-bomberman-master.png` into the
  green PNG favicons, a 16/32/48 px ICO, and the 180/192/512 px home-screen icons. It requires
  `sharp` and `@napi-rs/canvas` on Node's module path. The master was generated with the built-in
  imagegen tool from the game's title/victory artwork; its prompt and a light/dark preview at
  actual tab sizes are in `output/favicon/`. Transparency is preserved in all icon sizes.

* `node tools/test_classic_mounts.cjs` checks hidden eggs across all schemes, riding, blast
  protection, kill credit, computer players and replay after restoring a saved game.
* `node tools/test_bedrock_tnt.cjs` checks TNT placement across all schemes, blast coverage,
  chain reactions, powerups, kill credit and AI predictions. Run `node tools/net_check.cjs --only tnt`
  to compare network games under packet loss against a replay of the confirmed inputs.
* `node tools/test_qibla.cjs` checks Qibla Court starts, kick paths, cue timing, audio selection,
  blast rewards and rollback. `node tools/net_check.cjs --only qibla` replays the arena with
  network delays and packet loss. `node tools/test_qibla_gfx.cjs` uses `@napi-rs/canvas` and
  `sharp` to capture the picker and match in Retro and HD under `output/qibla-court/`.
* `node tools/test_tilesets.cjs` (from the repository root, with `@napi-rs/canvas` available to
  Node) checks that the original arenas still draw exactly as with the renderer in commit
  `c77e4b4`, that drawing Bedrock never changes the simulation, that Bedrock is in the Arenas list
  and gets picked, and that a failed texture download falls back to Green Acres' terrain and is
  retried next round. It checks music selection, the offline MP3, all ten miner colours, both teams
  and five death animations across all 24 timers. It also renders PNG previews into `output/tilesets/`,
  entirely offline. Keep the reference commit in the local Git history when running this check.
* The Bedrock textures are in `web/img/tilesets/bedrock/textures.png`: three 40 x 36 panels side by
  side (grass, bedrock, grass-topped dirt), the size of the original arenas' tiles, so the game
  draws them 1:1 (9 KB). They were box-filtered down from the generated 2172 x 724 sheet in
  `output/tilesets/bedrock-textures-source.png`, with the colours made more vivid (saturation
  x1.4, contrast x1.08, brightness x1.04). Runtime code in `web/js/tilesets.js` caches the floor,
  border, blocks and nine break frames from it.
  The concept sheet and exact generation prompts are in `output/tilesets/`. Rebuilding CD assets
  does not replace these files. For a direct art review, append `?test=1&level=12` to the game
  URL (Bedrock is arena 12, counting from 0).

* `anidump.py` / `aniseq.py <file.ani>` dump the chunk and sequence structure of an `.ANI` file.
* `anilib.py` is the `.ANI` decoder: `CHFILEANI` header, `FRAM`/`CIMG` 16-bit RLE images, and
  `SEQ`/`STAT` sequences.
* `fon.py` decodes the `.FON` bitmap fonts.

To test the computer players:

* `node tools/ai_arena.cjs` (Node 18 or later, no packages) plays computer-only rounds of the game
  headless, with `web/js/game.js`, `ai.js`, `original.js` and `dangerous.js` exactly as the browser
  runs them, spread over worker threads, and reports how each AI did. The AIs are `easy`, `medium`,
  `original` (the 1997 game's), `hard` (the port's own) and `dangerous`:
  `--lineup original*2,hard*2 --rounds 400` plays two Originals against two Hards. `--help` lists
  the options (arenas, schemes, teams, round length, closing walls, any other setting with `--set`,
  the Dangerous AI's weights with `--param`, seed) and `--list` the arenas and schemes.
  * For each AI it prints the rounds won, as a share of all rounds and of the rounds someone won,
    with a 95% confidence interval and the share it would have if all the AIs were equally strong;
    how often its players died to their own bomb, to another player's and to the closing walls;
    their kills; and its thinking time per player per tick. Then the draws, the diseases its players
    had when their own bomb killed them, and the speed. `--by-arena` adds a table per arena, and
    `--json FILE` saves the lot, every round included.
  * Small differences need many rounds: at 200 rounds the 95% interval is still about 15 points wide.
  * Each of the Dangerous AI's tactics has a weight of its own (`P` in `web/js/dangerous.js`), and 0
    switches it off: `--param runLay=0` plays it without the bombs it lays on the run. The same rounds
    with it and without show what a tactic is worth.
  * A round is a pure function of the options and its number. The results don't depend on the
    number of workers, `--first N --rounds 1` plays round N again on its own, and at the end the
    last two rounds are played again to check they come out the same (`--check`). They don't if an
    AI uses `Math.random` or the clock, or carries something over from one game to the next; in a
    network game, where every computer runs every AI, that would put the computers out of step.
  * The thinking times are only right with `--workers 1`: under Node 18 (WSL's, on Windows)
    Dangerous takes about 40 µs per player per tick, Hard 9, Medium 3, Original 1 and Easy under 1. With more
    workers they come out high, and the rounds stop getting faster from about 8 workers: 110,000 to
    145,000 ticks a second in all on a 12-core Ryzen 9 3900X, some 20 four-player rounds a second.
    Separate processes and Chrome's Web Workers stop at the same point, while plain arithmetic scales
    on all 24 threads, so memory traffic is the likely limit: the Hard AI allocates new arrays for
    every decision.
  * `--ai my_ai.js` loads another AI. The file runs like the game's own scripts (`window.AB` is the
    game) and registers the AI by name, which `--lineup` then takes (`--lineup mine,hard*3`):

    ```js
    window.AB.arena.register('mine', (g, p) => {
      // g: the game (js/game.js), p: the player; returns this tick's input bits (AB.IN)
      return window.AB.arena.builtin(g, p);   // the game's AI (playing Hard for a name it doesn't know)
    });
    ```

    Like the game's AI, it must take any randomness from the game (`g.rng`) and keep its state in
    `p.ai` (under names the game's AI doesn't use, if it calls that too), or the check above fails.
* `node tools/ai_tune.cjs --sessions 3 --generations 30 --rounds 300 --json tune.json` trains the
  Dangerous AI's weights (`P` in `web/js/dangerous.js`) by play, with a separable CMA-ES (an evolution
  strategy, not a neural network).
  * Generation by generation, a cloud of weightings (`--size`, 14 for all 35 weights) each play the
    same rounds of the arena, and so do the weights as they stand. A weighting scores the rounds its
    Dangerous wins beyond theirs (draws count against it), so the luck of the draw mostly cancels out.
    The next cloud is drawn around the better ones.
  * `--lineup` sets the opponents. Several, joined by `+`, share the rounds, so it doesn't learn to beat
    one kind of player only: `dangerous,hard*3+dangerous,hard+dangerous,original*3`. `--only kill,cut`
    trains just those weights.
  * Every few generations (`--validate`) the cloud's centre plays the weights as they stand on fresh
    rounds (`--vrounds`). The best centre to beat them by more than chance (95%) is the champion,
    printed as `--param` options for the arena.
  * A run is a few sessions in a row: the first starts from `P`, each later one from a random spread
    about it (`--spread`), so they look in different places.
  * The whole state goes to the `--json` file after every generation, and `--resume tune.json` carries
    on from it (add `--sessions` or `--generations` to make the run longer). Stop it with Ctrl+C at
    any time. A crash or a power cut loses only the generation it was in, since a save is never left
    half written.
  * A generation of 14 weightings and 300 rounds takes about 5 minutes on 16 workers. Check a
    champion against `P` on more seeds before writing it into `P`. `output/training/` (git-ignored)
    is the place for runs.

To test network play:

* `node tools/test_gold_bomberman.cjs` (`@napi-rs/canvas` and `sharp`) exercises the real
  local roulette/match flow and network round configurations: whole-team awards, every
  round, reordered slots, later-round joins, option disabling and clean match resets.
  It also checks the original glitter animation in all three graphics modes, its timing,
  deterministic rendering and simulation purity. Captures are under
  `output/gold-bomberman/qa/`.
* `node tools/build_poop_bombs.cjs` (`sharp`) packs the reviewed poop-bomb images into
  Default/HD/8-bit runtime sprites at fixed logical grid sizes. Sources and prompts
  are kept in `output/poop-bombs/`.
* `node tools/test_trigger_balance.cjs` checks Trigger frequency on 20,000 seeded boards,
  placement over arrows and conveyors, scheme exclusions and local early-round swaps.
* `node tools/test_swap.cjs` checks the spoken Swap cue for ordinary and triple disease
  pickups, Gold Bomberman prizes, voice selections and seeded network playback.
* `node tools/test_poop_bombs.cjs` (`@napi-rs/canvas` and `sharp`) checks human and AI
  POOPS and CRACKPOOPS drops, persistent appearance through cure/pickup/throws, bomb rules and rollback,
  all three graphics modes and HD sprite size against the grid at a 4K viewport.
  Rendered captures and results are in `output/poop-bombs/qa/`.
* `node tools/test_bad_bomber.cjs` checks human-only carts, movement, throws, Super revival,
  attribution, immunity, round endings and save/restore determinism without packages.
* `node tools/test_bad_bomber_gfx.cjs` uses `@napi-rs/canvas` and `sharp` to check all sixteen
  cart cels in Original/HD/8-bit, ten player colours, both team tints, fixed chassis colours,
  file-opened HD recolouring, arena layouts and the actual local/network setup controls.
  Review images are saved to `output/bad-bomber/qa/`.
* `node tools/preview_bad_bomber.cjs` uses the same packages to render Original, HD and
  8-bit previews with a cart on each side. Cyan guides show the character-centre rail;
  coloured guides show each cart's nearest throwing lane. Guides are only in the previews.
  It also checks that top carts only graze the upper edge of the first row. The contact sheet is
  `output/bad-bomber/qa/rails-preview.png`; `rails-{mode}-clean.png` captures the game
  without review guides.
* `python tools/build_bad_bomber.py` (Pillow) rebuilds the reviewed hover sources into the
  runtime atlases, Original/HD head masks and HD pixel-readable script. Source art and
  generation prompts are retained in `output/bad-bomber/`; the separate HD character-refresh
  previews are not used by the game.

* `node tools/net_check.cjs` (Node 18 or later, no packages) plays network rounds headless through
  the real rollback session (`web/js/net.js`), each computer with its own copy of the game's code as
  in separate browsers, over a simulated bad network, and checks they stay in step. `--list` lists
  the scenarios: 300 and 600 ms pings with jitter, 5% loss and lag spikes; a computer leaving (its
  player an AI, or out), timed out after its input stops reaching the host, or in a background tab;
  forfeits; five computers and ten players; every AI; other schemes and arenas; drifting clocks; a
  member that hears nothing for 5 seconds as the round ends; team play (humans against computers,
  and mixed teams) with a Gold Bomberman prize. `--only drop,far --runs 10` picks some.
  * Every tick a computer has confirmed, its whole saved state (`saveState()`, the AIs' memory
    included) has to equal a clean replay of the final inputs. When one doesn't, it says where they
    first differ (`state.finaleT: undefined vs 175`).
  * It also fails a round if a computer reports a desync, or if the round ended on one computer but
    another never got to see the end confirmed.
  * All 14 scenarios, 4 rounds each, take about a minute on 12 workers.

To redo the decompilation (needs `angr`, `r2pipe` and radare2):

* `decomp_all.py` writes every function of `BM95.EXE` to pseudo-C.
* `valuemap.py` maps each `VALUELST.RES` id to the functions that read it.

Paths inside the scripts may need adjusting.
