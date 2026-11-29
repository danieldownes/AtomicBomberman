# Gold Bomberman parity fixes

The roulette award now targets a winning player or team for every round of the next
match. Each new roulette result replaces the previous one; no prizes stack across
matches. Local play retains the award in `AB.match.bonus`. The network host freezes it
as `room.matchGold`, includes it in every round configuration and sends the team with
the roulette result. Individual recipients are resolved by stable player key at the
first round. Team awards remain valid if the representative leaves. A later-round
join receives the same prize from its round configuration. Protocol version 5 excludes
older clients that applied a prize to only one player in only the first round.

The original `goldman` sequence in MISC.ANI is reused for glitter; HD uses the existing
remaster and Classic/8-bit keeps sharp sampling. Default VALUELST #1010 is five seconds;
zero means continuous twinkling. New particles spawn for that duration after the
countdown, then the existing short particle animations finish. The drawing reconstructs
their positions and ages from the round seed, slot and simulation tick. It stores no
particles in game state and consumes no gameplay randomness. Dead players do not spawn
glitter. The bonus and effect work for both human and AI recipients.

Original evidence in `decompiled/BM95_decompiled.c`:

- `sub_4214bc`: round initialization resets powerups, then grants the roulette result to
  every member whose team matches the previous winner (or to the individual winner).
- `sub_420f07`: applies the same team/player eligibility to spawning gold particles.
- `sub_420d4e` / `sub_420e39`: randomly scatter short-lived goldman animation particles
  around eligible players, with a configurable spawn-time limit.
- `web/data/sprites.js`: original 13-state `misc` / `goldman` sequence.
- `web/data/gamedata.js`: original roulette help names the previous winning player/team.

Validation: `tools/test_gold_bomberman.cjs` covers the real local roulette flow, local
round setup, network host award and round configuration, slot changes, late joins,
departed representatives, team/solo prize persistence and match reset. It renders all
three modes and checks recipients, countdown/five-second/zero-duration timing,
repeatable pixels and unchanged simulation state. Captures/results are regenerated in
`qa/`, which is ignored by Git.
