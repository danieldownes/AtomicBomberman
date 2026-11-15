# Bad Bomber: review, proposed design and art drafts

Historical design plan, 13 November 2026. Implementation is now complete for **human players only**, as requested after this plan was written. See `IMPLEMENTATION-STATUS.md` for final behaviour and verification. The hover cart strafes around the perimeter while facing inward, with **Original/Retro, HD and 8-bit Classic** art using the existing colour remapping. Proposals below are retained as design history; references to cart AI are superseded by the human-only rule.

## Rules and proposed scope

The linked [Bad Bomber rules](https://bomberman.fandom.com/wiki/Bad_Bomber) describe defeated players throwing bombs from the perimeter, one bomb at a time, with fire range two. Carts leave at sudden death. The optional Super variant returns a player who earns a kill to the arena, with basic abilities and temporary invulnerability. The timings and edge cases below are proposals for this port, rather than claims about every Bomberman version.

- Add `badBomber: 0 | 1 | 2` for **Off / On / Super**, default Off. Offer it in local Arena & Match, Options and the host's network match settings. Show the choice to joining players. Apply to battle games, including teams and kill-scoring matches; disable it for campaigns and menu demos.
- A normally eliminated player remains `alive: false` and gets a separate cart state after a fixed simulation delay. Carts never count toward surviving players or surviving teams, collect items, spread diseases, block movement or suffer arena flames. Repeated defeat after Super re-entry can create another cart.
- Proposed transition delay: 60 simulation ticks. Death-to-cart timing must be identical in all graphics modes, independent of death-animation length. Suppress any remaining corpse animation once its cart becomes active.
- Spawn on the nearest edge to the death cell; resolve equal distances in a fixed N/E/S/W order. Store a separate perimeter position, leaving the dead player's arena coordinates intact. Multiple carts may share a position; avoid physical blocking, and keep overlap treatment cosmetic.
- Direction controls move tangentially along the current edge and connect around corners. On the top/bottom edges use Left/Right; on the side edges use Up/Down. At a corner, the direction along the adjacent edge continues around it. No diagonal firing. Keep pilot/cart facing inward, independent of sideways movement. Turn to the new inward-facing pose on crossing a corner. Cosmetic hover bobbing must not affect bomb origin or collision.
- A fresh Bomb press throws one ordinary, non-remote, non-jelly, non-dud bomb with radius two. Existing powerups and diseases cannot alter a cart bomb. Permit another throw only after that cart projectile explodes or is explicitly removed. Track its unique bomb ID, not its reusable array index. Existing arena bombs left by the dead player do not consume the separate cart allowance.
- Proposed first version uses a fixed three-cell inward throw, counted from a virtual border cell. Reuse the existing airborne arc, landing, head-bonk and normal bomb behaviour where appropriate. Add a deterministic flight limit/cancellation rule for schemes with no valid landing; a bomb must not bounce forever and permanently consume the cart allowance. Charge-to-throw can be considered later.
- Stop new cart entries, movement and throws when actual closing walls start, including the AI fast finale, and when the round enters `ending` or `over`. Existing bombs continue under the normal round rules. This port's HURRY warning precedes the first closing walls by five seconds: use wall activation as the proposed sudden-death boundary. With enclosement disabled, carts can operate until round ending/time expiry.
- Forfeit permanently withdraws the player and their cart for that round. Disconnect follows `lostNetToAI`: either cart AI takes over or the player/cart withdraws. Do not infer forfeit from the existing `crushed` argument, which is also used for wall deaths.

## What the project already provides

| Area | Existing code and implication |
| --- | --- |
| Simulation | `web/js/game.js` runs a deterministic 60 Hz simulation. Dead players currently only advance death animation in `updatePlayer`; cart movement needs its own branch. |
| Bombs | `throwBomb`, `punchBomb`, `flyBomb`, `bonk` and `explode` already support airborne bombs, landing, head hits and chain reactions. Current throws wrap through a virtual border; cart entry needs explicit inward origin and bounded flight. |
| End conditions | `checkRoundEnd` counts only alive players and has an ending grace period. Keep carts out of that count. Resolve Super deaths/re-entry before deciding whether the round has ended. |
| AI finale | `updateAIFinale` accelerates closing walls when no living humans remain. An active human cart is still participating: suppress that shortcut until the cart withdraws or the ordinary sudden-death cutoff is reached. |
| Rollback | `saveState` and `loadState` clone mutable state, excluding config and underscore-prefixed caches. Store cart state, provenance, immunity and cart AI memory in ordinary serializable fields. `checksum` explicitly selects fields and must be extended. |
| Network | `web/js/netplay.js` explicitly whitelists simulation settings and separately publishes the room summary; both need the option. `web/js/netscreens.js` contains host controls and disconnection handling. |
| Art | `web/js/render.js` selects the 8-bit Classic arena separately from Original/HD. `web/js/hd.js` lazily loads a 3x pack while retaining the same 640x480 logical coordinates. |
| Recolouring | `web/js/gfx.js` remaps green chroma using `AB.PLAYER_RGB`; teams can use separate head/body colours. 8-bit sprites currently tint primarily the helmet. |

## Super mode: resolve causality before reviving

`flameOwner` currently records only a player slot. That cannot distinguish a new cart bomb from an ordinary bomb laid before death. Add stable bomb source metadata and matching flame provenance, and carry them through all flame-death paths, including movement into a flame and the end-of-tick death scan.

Proposed policy:

1. Keep normal kill scoring. Only a qualifying enemy death directly attributed to that player's cart bomb can earn re-entry. Self-kills, friendly kills, crushing, forfeits and old arena-bomb kills cannot. Preserve the existing chain-reaction ownership policy; triggering another bomb does not silently transfer its kill credit to the cart.
2. Collect deaths for the tick before changing anyone back to alive. In stable victim-slot order, award at most one revival per cart participation. Keep provenance attached to residual flames after the bomb object is marked dead/reused. A second victim from the same blast must not revive the same player twice or revive a later cart incarnation.
3. Return at the qualifying victim's cell, or the nearest valid floor cell using a documented deterministic neighbour order if it is blocked. Exclude solid/closing blocks, bombs and living players. If no legal cell exists, leave the player in their cart. Allow existing flames at the spawn cell under temporary immunity.
4. Proposed immunity: 120 ticks against flames. Closing-wall crush still kills. Clear diseases, held bombs, special moves, movement/input accumulators and stale AI plans; preserve identity, control ownership, team and accumulated kills. Restore basic one-bomb/one-range abilities. Do not blindly call `newPlayer`: it grants scheme born-with powers and can lead to reapplying Gold Bomberman bonuses.
5. Complete the death/re-entry batch before `checkRoundEnd`. Once `ending` has started, no new Super returns occur. Add an explicit invulnerability check to every applicable flame-death path rather than just the final death scan.

## Rendering and space for hovering

The existing world occupies x=20..620 and y=64..460 of a 640x480 screen. Simply adding full-size sprites outside it will clip them, particularly on the left/right sides and below the arena.

Prototype a renderer-only arena inset while Bad Bomber is enabled, reserving a visible outer rail and compact HUD. A scale near 0.88 is a starting point to review, not a final layout specification. Transform the complete arena/world together, including tiles, background, bombs, flames, actors, closing walls and world-space effects. Keep simulation geometry and input unchanged. Draw hover carts in the reserved border with their own anchors and keep the HUD readable. Review all thirteen arenas, ten-player overlaps and raised-bomb clearance before selecting final cel sizes. Preserve the present layout when the option is Off.

The hover presentation needs four inward-facing poses, not a cart rotating to face its travel direction. Movement can use a subtle vertical hover loop/pod pulse while reusing idle art. Use existing bombs/flames and, initially, blinking for return immunity. Optional cart arrival, dismissal, bank-at-corner and Super-return effects can follow after the core mechanic is reviewed.

## Art deliverables and existing colour technique

Selected hover drafts, generated with the built-in imagegen tool:

| Style | Source sheet | Reference |
| --- | --- | --- |
| Original/Retro | `bad-bomber-hover-original-v1.png` | Original stand atlas, plus HD hover design for vehicle consistency |
| HD | `bad-bomber-hover-hd-v1.png` | Existing HD stand art through the recorded cart revisions |
| 8-bit Classic | `bad-bomber-hover-8bit-v1.png` | Existing `classics` atlas through the recorded cart revision |

Each sheet proposes 16 poses: rows N/E/S/W, columns idle, windup, release, recovery. These are generated source illustrations, **not registered runtime atlases**. Canvas dimensions and spacing are not guaranteed to divide into exact cells; segment and register them individually. The held bomb is drawn only during windup. Plan a clean hand/projectile swap to avoid two bombs appearing at release.

Use exactly the existing green-chroma algorithm. For an RGBA pixel `(r,g,b,a)`, when `g > r && g > b`, compute `m = max(r,b)` and `k = g-m`; output each channel as `min(255, m + k * playerChannel/100)` with unchanged alpha. Player colours come from `AB.PLAYER_RGB`, not a new palette or generated coloured variants. The exported `player-colours.json` records those ten current entries.

Green-dominant helmet/body pixels are intentionally tintable. Cart metal, faceplate, joints and antenna stalk should be neutral grey. Pods use violet light and the cart rear uses red, so they remain fixed under that formula. Avoid green reflections and spill on fixed materials. In team play, preserve the existing helmet/body split for Original and HD and the current Classic behaviour. Test the seated geometry against the existing head-detection heuristic; do not assume the new poses will classify correctly.

Before shipping: remove remaining exterior green speckles/halo pixels, make Classic pixels conform to one exact logical pixel grid, neutralize any unintended green cast on fixed materials, normalize alpha, align cockpit anchors and character scale, and review the N/S throwing silhouettes at game size. These imagegen drafts have true transparent regions, but that alone does not make their contours production-ready. Review all ten recolours and both team tint combinations. Reuse the same accepted pose order, logical dimensions and hotspots in Original and 3x HD; keep Classic pixel-sharp. Add atlas metadata and pixel-readable JS companions for recolouring under `file://`, following the existing pipeline.

Prompt files in this folder preserve every generation/edit prompt. Wheeled `bad-bomber-classic-v1.png`, `bad-bomber-hd-v2.png` and `bad-bomber-hd-v3.png` are earlier, superseded concepts. Do not integrate those. `references/` contains copies decoded from the project's existing source atlas, not new art.

Colour verification completed: `hover-player-colours.png` shows the south-idle pose from each of the three hover sheets in all ten actual player colours. `make-colour-preview.ps1` applies the formula above using the exported runtime palette; it leaves the source art untouched. The preview shows helmet/glove recolouring while cart metal and violet pod lights retain their colours. This is an offline sample check, not full per-frame or in-browser/team validation. `hover-inspection.json` records source dimensions and sample tintable-pixel counts. The earlier `asset-inspection.json` describes superseded wheeled sheets, not the selected hover assets.

## Proposed implementation sequence, after approval to implement

1. Finalize hover-art cleanup, runtime sizes, recolouring/team checks and the reserved-border layout. Add Off/On/Super settings, persistence, host controls, room summary and simulation propagation.
2. Implement normal On mode: deterministic cart state/input, corner traversal, inward throws, separate bomb allowance, cutoff, forfeit/disconnect rules, AI dispatch and rendering for all three art styles. Dispatch cart AI before the existing living-player AI implementations, which currently return zero for dead players.
3. Add Super provenance, batched death/revival, reset and immunity. Extend rollback checksums for cart position/side, movement accumulator, active projectile ID, participation generation, immunity, bomb/flame source metadata and relevant AI state. Update network compatibility/version gating for the changed simulation and setting; preserve the existing commit checks.
4. Add focused deterministic scenarios using the existing headless infrastructure, then network and visual verification. Update controls/help and project documentation only once behaviour is accepted.

## Acceptance checks for the eventual implementation

- Off remains behaviourally identical under the same seed and inputs. Campaign and demo behaviour stay unchanged.
- Movement around every corner is deterministic and inward-facing; held Bomb cannot autofire through re-entry, cart activation or cooldown. Up to ten carts cannot block the simulation.
- One cart bomb remains the limit while airborne, on the ground, kicked, grabbed or chain-exploded. A reused bomb-array slot cannot reset/lock the allowance incorrectly. Fully blocked landing paths terminate.
- Ordinary pre-death bombs never earn Super re-entry. Cart flame provenance survives bomb removal, overlap and a later tick; self/team kills cannot revive. Simultaneous victims, simultaneous cart kills, repeated deaths and last-enemy kills produce one deterministic result.
- Revival immunity covers movement into flames and later scans but not crushing; basic stats and inventory resets do not duplicate scheme powers, bonuses or scattered items.
- Closing walls, disabled enclosement, infinite time, round ending, all-dead draws, team survival, kill scoring, pause, forced draws, forfeits and disconnect-to-AI are explicit scenarios. Human cart participation prevents premature AI fast-finish.
- Extend `tools/net_check.cjs` with enabled-mode scenarios under delayed/lost inputs, rollback across a throw/kill/revival/cutoff, disconnection and five computers/ten players. Compare full saved state with a clean replay, and verify the extended checksum detects cart-only divergence.
- Extend `tools/test_hd.cjs` and visual captures for Original/HD/Classic, all colours, team tints, every edge, all arenas, lazy loading and `file://` recolouring. Existing AI arena repeatability checks should include cart AI.

## Work completed in this review

Read the game logic, renderer, colour remapping, HD loader, AI dispatch, local/network settings, disconnection paths and existing test documentation. Generated and visually reviewed the three hover-cart draft sheets. Art-only inspection/recolour evidence lives alongside this plan. No game implementation or runtime regression suite was run for these documentation/art additions; future test work above is planned, not completed.
