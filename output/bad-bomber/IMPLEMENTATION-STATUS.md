# Bad Bomber implementation

Completed in the workspace on 13 November 2026. Reviewed and committed on 15 November 2026, with
these fixes (the simulation itself was unchanged):

- Network play, drawing: a computer that confirmed a death late kept the dead player's powerups
  hidden for the rest of the round once a cart took over (the cart ends the death animation, so its
  counter stopped short of the moment the powerups were waiting for). They now show as the cart
  takes over.
- Network play, drawing: a Super return showed at once on the other computers, before the victim's
  death (which waits until confirmed), and a return a correction then undid flashed in and out. It
  now waits until confirmed too, with the player still drawn in the cart.
- Network play, drawing: a correction moved a remote cart in one jump, up to 80 px at a 300 ms
  ping. It now slides there over a few frames, as players do.
- tools/net_check.cjs `cartRevive`: the scripted Bomb press went by frames, and a computer
  holding for the others' input could miss it altogether (it failed on its third run). It now goes
  by tick.
- The QA captures in `qa/` are left out of git (`.gitignore`); the graphics test regenerates them.

Local Arena & Match and the network host's Match settings offer **Off / On / Super**, default Off. The host's choice is published to the room and copied into deterministic round settings. The network protocol version was advanced for compatibility.

Only human players get carts. AI players, forfeits and disconnected players cannot use them. A disconnected player converted to AI loses their cart and cannot earn another. Campaigns and menu demos are excluded.

After defeat, a human enters a hovering cart after sixty ticks. Direction controls glide continuously along four connected sides/corners while facing inward. A fresh Bomb press throws one ordinary radius-two bomb at a time, with a short windup. A visual hand-to-arc transition connects the outer rail to the arena's airborne bomb path. Flight is bounded so blocked layouts cannot lock the allowance forever. Carts do not count as survivors; they leave when walls close or the round is decided. A human cart prevents premature AI fast-finish.

Super returns a player on an enemy kill caused by their cart bomb's own flames. Ordinary pre-death bombs, friendly kills, crushing and chain-triggered ordinary bombs cannot earn a return. Provenance survives bomb-array reuse and residual flames; a cart generation can earn only one return. Death/re-entry resolves before last-survivor checks. The returning player has basic powers and 120 ticks of flame immunity; closing walls still crush them.

Original/HD/8-bit hover atlases contain sixteen registered cels with fixed cockpit/chassis anchors. Original and HD have separate authored head masks, including raised-glove regions, so the existing green-chroma technique preserves player helmet colour while applying team body/glove colour. Classic follows its existing team convention. The fixed cart and violet lights retain their colours. The corrected HD pixel companion works from disk. As updated on 27 November 2026, the arena remains full size with no additional border or scaling. Carts sit at the screen edges with slight side/bottom clipping. The top route overlaps the scoreboard and grazes the first row's upper edge, with carts drawing over the scoreboard text. Carts are 25% larger (0.775 scale) and move twice as fast (four rail units per tick). Simulation and renderer share the same rail geometry and fixed sprite centre for nearest-row/column targeting, initial placement and bomb launch visuals. Cosmetic bobbing does not change the target lane. Names/countdown/talk overlays use the original world coordinates.

The revised HD running/death/idle character animations in ../hd-character-refresh/ are **not installed or referenced by the game**. Existing character atlases, backgrounds and tiles have not been replaced.

## Verification

27 November rail update: all 18 mechanic checks passed, including twice-speed movement,
initial lane alignment and exhaustive nearest-lane checks across all four rails. All five
cart network scenarios passed with latency/loss/rollback. The graphics suite passed all
25 full-size arena renders and all three colour/team modes. `tools/preview_bad_bomber.cjs`
generated annotated rail previews and clean captures in qa/, and verified pixel-for-pixel
that top carts leave the lower two thirds of the first row and every subsequent row
unchanged in Original, HD and 8-bit. Following preview feedback, the top rail was lowered
17 screen pixels, approximately one third of the visible cart height, from y=52 to y=69.

- tools/test_bad_bomber.cjs: all 15 mechanic checks passed, including Off equivalence, human-only eligibility, corners, bomb limits, bounded flight, Super reset/immunity, attribution, repeated/simultaneous kills, forfeits/disconnects, endings and deterministic save/restore/checksum.
- tools/net_check.cjs --runs 2 --workers 4: all 36 cases from the initial 18-scenario matrix passed, including cart modes, ten humans, leavers/forfeits and the existing latency/loss/clock/rollback matrix.
- tools/net_check.cjs --only cartRevive --runs 2 --workers 2: both additional scripted Super throw/kill/re-entry cases passed at 600 ms ping with jitter/loss, comparing confirmed full state against a clean replay. There are now 19 scenarios and 38 tested cases in total.
- After the final continuous-rail/launch correction, the 10 cart-specific network cases and all 15 mechanic checks were rerun successfully.
- tools/test_bad_bomber_gfx.cjs: all 3 modes, 16 cels in 10 colours and 2 team combinations, raised-glove landmarks, fixed chassis, padding, 25 arena renders, file-opened remaps and local/network host controls passed. Review images/results are under qa/.
- tools/test_hd.cjs: existing HD coverage/loading/rendering/colour checks passed, including the new cart disk-readable companion.
- tools/test_tilesets.cjs: original-arena pixel regression, renderer/simulation purity and texture loading/fallback checks passed.
- git diff --check: passed.

Network validation used the actual rollback session with simulated conditions; no external multiplayer session was launched. QA images and machine-readable results are in qa/.

Review, 15 November 2026: tools/test_bad_bomber.cjs 15 of 15; tools/net_check.cjs all 76 cases
(19 scenarios, 4 runs each) and `--only cartRevive --runs 12` 12 of 12; ai_arena with
`--set badBomber=2` replays identically. A headless three-computer harness at a 300 ms ping, with
the people playing on from carts, measured the drawing fixes above. In the browser: a local Super
round (cart takeover, rail movement, throw) and js/screens.js drawNet with a stand-in session. The
two graphics tests that need @napi-rs/canvas and sharp were not rerun: those packages weren't
installed.
