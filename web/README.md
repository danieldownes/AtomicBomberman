# Atomic Bomberman: HTML5 port

A browser version of Interplay/Hudson's *Atomic Bomberman* (1997). It uses the original game's
graphics, sounds, music, arenas and tuning tables, converted from your CD image.

## How to play

* **Easiest:** double-click `index.html`. It runs straight from disk (`file://`) in Chrome, Edge or
  Firefox.
* **Or serve the folder:** for example `python -m http.server` inside this folder, then open
  http://localhost:8000.

The intro movie from the CD plays first; press any key to skip it. If the browser starts it muted
(browsers need one key press or click before they allow sound), the first key turns the sound on.
You can turn the intro off under Options > Intro Movie on Start.

### Graphics modes

The main menu uses editable gold lettering, with **Local Play**, **Network Game**, then
**Campaign Game**. **HD Mode: Off**, directly below Campaign Game, toggles the graphics pack
with Enter or Left/Right. Retro is the default and downloads no HD assets.

Enabling HD shows a loading bar while the menu art, characters and effects arrive. Escape
cancels; a failed download leaves Retro active and can be retried. The choice is remembered.
HD draws at 1920 x 1440 while preserving the original 640 x 480 game coordinates, animation
timing, player colours and simulation. Arena backgrounds, tiles and destruction frames load
when their arena is needed, separately from the initial switch. Decoded artwork is reused
when switching modes again during the same session. HD works opened from disk too: the
pictures the game recolours (the bombermen, the victory scene) also come as scripts, because
Chrome won't let a page opened from disk read the pixels of its picture files.

The optional pack remasters the still screens and most animation artwork, including Bedrock.
Classic stays 8-bit, drawn with sharp pixels. The apple-eating and knuckle-blowing idles, corner
reactions, conveyors, Aliens enemies, timer and teleport effects use reviewed HD repairs.
The Aliens wall has a smooth reflective face without the invented leaf. Meditation, head polishing
and several deaths still use the original sprites because their generated poses failed review.
HD flames are cut from connected blast artwork to keep their segment joins continuous.
HD draws its
bombs from the biggest bomb frame, scaled and leaned like the original animation. The intro movie and real people in the credits retain their original assets.
Main-menu lettering uses the bundled Amarante outline font. Elsewhere HD writes in Chakra
Petch (bundled, OFL), whose cut corners echo the original bitmap fonts, sized to match them;
Retro keeps the bitmap fonts.

### Default controls (from the original INPUT.BM; change them under Options > Define keyboard layouts)

| Player | Move | Drop bomb | Action (punch / stop kick / trigger) |
|---|---|---|---|
| KEY 0 | Arrow keys | Space | Enter |
| KEY 1 | R D F G | S | A |
| KEY 2 | I J K L | U | O |
| KEY 3 | Numpad 8 4 5 6 | Numpad 0 | Numpad Enter |
| Gamepads (JOY n) | Stick / D-pad | Button A | Button B / X |

**Drop bomb** also works as in the original:

* Press it again while standing on your own bomb to **spooge** (lay all your bombs in a line).
* With the blue glove, hold it while standing on your bomb to **grab** it, then release to throw.

Other keys:

* Esc: back, or quit the match
* P: pause
* F10: force a draw (in a network game, press it twice to forfeit the round)
* F9: network figures (network games only)
* F1: help for the current screen
* M: mute music
* + / - (main keyboard or numpad): game volume, effects and music together (handy over voice
  chat). Not while typing a name, and not in a round if a player's keys use them.
* F11: fullscreen

In the menus, holding Up/Down (or a gamepad's stick) moves once, then after a moment keeps
moving, stopping at the end of a list (a single press goes round from the last item to the
first). The long lists (Options, Schemes, Sounds & Voices, Gameplay Music, the manual) also take
PgUp/PgDn and Home/End, glide as they scroll, and show a scrollbar when they don't fit.

### Disease effects

Poops and Crack Poops both make human and computer players drop poop-shaped bombs
in Default, HD and 8-bit graphics. Crack Poops also speeds the player up. Each bomb
keeps its appearance after the disease ends, including when picked up, kicked or
thrown. Fuse, range, damage and special bomb rules are unchanged.
HD uses higher-resolution artwork at the same logical size, fitting within one grid cell
even when the game is displayed at 4K.

With voices enabled, a pickup that includes Swap plays a spoken “Swap!” once,
even when it comes with two other diseases.

## Gold Bomberman

With Gold Bomberman enabled, the previous match's winner spins the roulette. The
winning player, or every member of the winning team, starts **each round of the next
match** with its prize. Winning again earns another spin; the award does not accumulate
across matches. This works in local and network play, including AI teammates.

Recipients glitter with the original `goldman` animation during the first five seconds
of play in every round, after the countdown. Default, HD and 8-bit graphics use the same
game-sized effect. It is cosmetic and does not alter the simulation or its random numbers.

## Bad Bomber

Local Play > Arena & Match > **Bad Bomber** and the network host's **Match settings**
offer **Off**, **On** and **Super**. Both default to **Super**.
The game remembers each choice separately. Bad Bomber applies
to human players in battle games, including teams. Computer players and campaigns do
not use it.

With On, a defeated human returns after one second in a hover cart outside the arena.
Use Left/Right along the top and bottom, and Up/Down along the sides, turning at the
corners. The cart keeps facing inward while moving sideways. Press Bomb to throw a
normal range-two bomb; another can be thrown once that cart bomb has exploded or left
the arena. Holding Bomb does not repeat throws. The arena stays at its normal full size.
Carts sit at the screen edges, with slight clipping at the sides and bottom; top carts
overlap the score bar and graze the upper edge of the first row. Carts are 25% larger and move twice
as fast as the initial version. Throws follow the nearest column or row to the character's
centre. Enabling Bad Bomber adds no border or arena scaling.

Super also lets a cart-bomb kill of an enemy return its owner at the victim's position,
or the nearest free cell, with one bomb, minimum flame range and two seconds of flame
immunity. Closing walls can still crush them. Old arena bombs and another bomb set off
in a chain reaction do not earn a return. Friendly kills do not earn one either.

Carts do not count as survivors. They leave when closing walls begin or the round is
decided. With walls disabled they can play until the round ends. A human still playing
in a cart prevents the early "only computers remain" fast-finish rule. Forfeiting or
disconnecting withdraws the cart; a disconnected player converted to AI cannot gain
another. In network play F10 twice also withdraws a player who is already in a cart.

Original, HD and the 8-bit Classic arena each have their own aligned hover sprites,
using the same player and team recolouring as the existing characters.

## Campaign Mode

The original has a hidden single-player campaign: pressing C five times on its Player Setup screen
opens it, and that still works here. The port also lists it as **Campaign Game** on the main menu;
network play is under **Network Game** (below).

* There are three campaigns from the CD: *Simple* (4 stages), *Croutons* (9) and *Ghost Towns* (4).
* Each stage sets the arena, the scheme, how many ghosts and rovers there are and how fast they
  move, and how many computer players you face.
* Ghosts drift through bricks, but rovers can't. Both wander the maze, mostly towards you, and kill
  you on contact; flames kill them. They don't harm computer players.
* Clear every enemy to move on to the next stage. If you lose, you get "Oh Well! Campaign
  unsuccessful!" and replay that stage.
* The humans are the keyboard and joystick players from Local Play > Player Setup (KEY 0 if there
  are none).
* Stages you have cleared are remembered. Left/Right on the campaign screen picks a starting stage.

## Network Game

Main menu > **Network Game** plays against people on other computers, straight from the browser.
There is nothing to install or host.

* In the lobby you set your name, and the keyboards, joysticks and colours of the players your
  computer brings (up to four). If two players want the same colour, the one who joined first keeps
  it.
* The lobby has three fixed rooms. Pick an empty one to host it, or a waiting one to join. Each
  room shows who is in it, their pings and the host's settings.
* In the room, the host picks the number of computer players, and under **Skill and teams** each
  one's skill and the teams: none, humans against computers, or chosen player by player. Match
  settings has the arenas, scheme, wins, play time, Gold Bomberman and gameplay options, as in local
  play's Arena & Match. Everyone sees the choices as they change.
* Up to five computers and ten players can play, as in the original. With Gold Bomberman on, the
  host spins the roulette for everyone after the match. The winning player or whole team starts
  every round of the next match with the prize.
* Every computer runs the same simulation, and only key presses are sent. Each computer guesses
  the others' keys until they arrive and corrects itself (rollback), so play stays smooth even at
  a 300-500 ms ping. F9 shows the network figures. If someone leaves, their players carry on as
  computer players.
* When a player dies, the powerups they collected fly out across the arena once their death
  animation is over, a few seconds later, as in the original. They land in the same places on
  every computer.
* On the results screen only the host goes on. Pressing bomb there tells everyone you're waiting;
  after a few presses you can pick one of 15 sounds to send them.
* F10 twice gives up the round for the players on your computer. Once no human survivors or
  Bad Bomber carts remain, HURRY sounds, and 3 seconds later the walls close in four times as fast and fill the arena.
  An AI that wins by knocking out the last other player just wins.
* Keep the game in the front tab while playing: browsers slow down background tabs.

It runs over WebRTC. PeerJS's free public server does the matchmaking, and most home connections then
link directly. Players on strict networks (some mobile, office or school connections) also need a
relay. Metered's free tier works for that once its key is in `js/netconfig.js`. Details are in
NETWORK.md.

## Computer players

Local Play > Player Setup: Right cycles a player through *AI easy*, *AI medium*, *AI original*,
*AI hard* and *AI dangerous*, then the keyboards and joysticks.

Typing on Player Setup gives the highlighted player its own name in place of "Player 3" (up to 12
characters); Backspace deletes, and an empty name is "Player 3" again. The name shows on the name
tags at the round start, the results and the victory screen. Tab switches a player's team (T now
types). In team games each bomberman's suit turns its team's colour (white or red) two seconds into
the round, as in the original, but the head keeps the player's own colour, so you can still tell who
is who. A diseased player flashes black (white on a black player): the whole bomberman, or in team
games the head. It used to flash through every colour, and recolouring the sprites for each new one
mid-round stalled the game for a moment, which in a network game holds up everyone.

* **Original** (js/original.js): the 1997 game's own AI, ported from its executable (BM95.EXE). The
  comments name the original function behind each part, so it reads side by side with
  decompiled/BM95_decompiled.c.
  * Each frame it tries eight behaviours in the original's order until one acts:
    1. throw or pick up its own bomb with the blue glove;
    2. punch a bomb next to it;
    3. run from danger to the least dangerous cell in reach;
    4. drop a bomb next to bricks (1 in 5);
    5. drop one when someone is on or next to it (1 in 5, but not near where it started);
    6. now and then go for a power-up;
    7. now and then go after a player, people before computers;
    8. otherwise wander.
  * It drops bombs without checking it can get away from them.
  * In teams it neither bombs a teammate next to it nor goes after one, as in the original, but it
    doesn't otherwise look out for them.
  * Reversed Controls don't affect it, as in the original.
  * Its quirks are kept. For example, after half a second of going for power-ups in a round it stops
    going for them, because the original resets the wrong timer.
* **Hard:** the port's own AI, called Original until the 1997 one was ported. It works out when each
  cell will burn and walks round it, bombs bricks and anyone in its blast, and goes for power-ups
  nearby. In teams it won't lay a bomb with a teammate in its blast, or one that would cut a
  teammate off from every safe cell, and it won't fire a remote bomb with a teammate in it.
* **Medium:** Hard, but it thinks it over less often, notices other players' bombs later, chases less
  and grabs fewer power-ups.
* **Easy:** all of that, more so.
* **Dangerous** (js/dangerous.js): the strongest.
  * It works out when every cell will burn. That includes chain reactions (a bomb a blast reaches goes
    off with it), a brick that burns away and lets a later blast through, a kicked bomb going off
    wherever it has slid to when its fuse runs out, and a punched one where it comes down (off one edge
    and back in at the other).
  * It times its own steps as the game moves it, from where it is in its cell, so it slips through the
    gaps between blasts. Running from one, it keeps on to where it was going if that will do, rather
    than turning back.
  * It never lays a bomb it can't get away from, nor one a nearby player could trap it with by laying
    another (where they stand, or a step nearer), and it keeps out of corridors where that could
    happen.
  * It minds Reversed Controls and Short Fuze. It keeps off diseases and trampolines unless there's no
    other way out, and keeps clear of players who have a disease. Penned into a corner by them for a
    while, it goes over a trampoline (or through a warp hole an enemy waits by), and in the end past
    the disease.
  * It goes through warp holes, as short cuts and to get away from its own bombs, so it lays bombs by a
    hole and then goes through. It won't come out of a hole with an enemy waiting by it.
  * It heads for where a bomb would do most. Early in the round that means power-ups and the bricks
    that hide them, above all.
  * It lays bombs to leave someone no way out, or only one or two (then it knows where they'll hide),
    and keeps up the pressure: a bomb that only takes away some of an enemy's room is worth laying
    too. Running from one bomb, it lays another on the way if that corners someone. It knows a player
    can wait for a blast to pass and go on through after, or kick or punch the bomb away, so it
    doesn't count on those being trapped.
  * It kicks bombs at people, timed to go off just as they get there, or as they pass the row or
    column someone is in. The game's other computer players see a bomb's blast only from where it is,
    not where it's sliding to, so they get next to no warning. It goes round behind a bomb to kick it
    and waits by it for the moment, more so as the bricks run out and the arena opens up, when a kick
    is the way to catch someone in the open.
  * Late in the round it keeps away from the edges the closing walls will fill, and gets between the
    middle and any enemy still out there. A bomb that leaves an enemy only cells the walls will fill
    counts as cornering them.
  * It fires its remote bombs when someone stands in the blast, stepping out of the way first if it's in
    it too (chain reactions included), and punches bombs at people. A punched bomb that lands on a head
    stuns them, usually for long enough.
  * In teams it spares its teammates. It won't lay, kick or punch a bomb that would leave one no way
    out, nor fire a remote bomb that would reach one. A bomb that makes a teammate run, or takes away
    some of their room, counts against it as much as the same against an enemy counts for it.
  * How much each of these counts was trained by play against Hards and Originals
    (`tools/ai_tune.cjs`), all but how long it waits penned in.
`node tools/ai_arena.cjs` plays computer-only rounds headless to compare them (see ../tools/README.md).
Measured with it on the 11 default arenas, counting the rounds someone won:

* **Two against two:**
  * Hard beat Medium 69% to 31%.
  * Original beat Medium 66% to 34% and Easy 76% to 24%.
  * Hard beat Original 58% to 42%.
* **One on one:** Hard beat Original 60% to 40%.
* **One Dangerous against three Hards:** Dangerous won 74% of 2,000 rounds, which is 81% of the rounds
  someone won (an even share is 25%).
* **Dangerous one on one against Hard:** 90% of 1,000 rounds (92%).
* **One Dangerous against three Originals:** 81% of 1,000 rounds (87%).
* **Teams of three, Dangerous against Hard:** the Dangerous team won 579 of 600 rounds. A Dangerous
  killed a teammate 19 times and a Hard 57 times (132 and 96 times before they spared their
  teammates). Most of the Hards' were bombs that were then kicked or punched, or that Poops laid.

Per player per tick, Original thinks for about 1 µs, Hard for 9 and Dangerous for about 40.

In network games the host sets each computer player's skill (Room > Skill and teams).

Hard, Medium and Easy each have their own random choices (seeded from the round and its slot, so
network games stay in step), and they keep out of each other's way: of equally near safe cells they take
the least crowded one, and they don't pick a cell another player stands on or another computer
player is heading for. Before, two that met made the same choices from then on and walked around
on top of each other: 8 computer players overlapped 3.6 % of the time (once for 25 s on end); now
0.5 % (at most 10 s, when cornered together).

## Arenas

Choose **Arenas** under Local Play > Arena & Match or the network host's Match settings.
Each match shuffles the ticked arenas and plays each once before reshuffling. With more than
one arena selected, the same arena never plays twice in a row, even across reshuffles.
With just two selected, the first is random and they alternate after that.

* *The Hockey Rink* and *Aliens* start unticked, because the original leaves them out of its
  random choice. Tick them to play them.
* *Classic (8-bit)* is an extra arena added by the port. It uses the NES-style bombermen and
  power-up icons found unused on the CD (CLASSICS.ANI). Its tiles, bricks, bombs, flames, floor
  and chiptune music are new, made for this port. Each round hides **two spotted eggs** in
  random breakable bricks, or fewer if the layout has fewer than two reachable bricks.
  Walk over an egg to ride a bird. A rider leaves the other egg for someone else.
  The bird takes the first blast and disappears. You keep your power-ups and flash for
  ¾ of a second while protected from flames. A thrown bomb can still stun you and knock
  loose ordinary power-ups. Closing walls crush both bird and rider.
* *Bedrock* scatters four red TNT blocks in place of solid walls each round. They stay clear
  of every player's starting square and its eight neighbours. Layouts with fewer than four
  eligible walls use as many as will fit. Hit TNT with a bomb flame to blast a 3×3 square
  centred on the TNT. The blast breaks even solid walls and sets off nearby bombs and TNT.
  The arena's textures load on first use. If the download fails, the round uses Green Acres'
  terrain with the same TNT rules and retries the textures next round.
  Miners wear their player colour on their shirt and headlamp band. Shorts are denim in free-for-all
  rounds and white or red in team play. Defeated miners can burst into blocks, sink into lava,
  get flattened by an anvil, float away as a ghost or turn into a chicken.
  Its theme, *Bedrock Boogie*, is a 72-bar techno loop made with [Suno](https://suno.com/terms)
  on the Free plan for personal, non-commercial use. Preview it in **Options > Gameplay Music**.
  Only Bedrock rounds can play it, including when shuffle is on.
* *Qibla Court* starts unticked. The Kaaba replaces the central 3×3 tiles, including hard
  walls. A clear walkway surrounds it. Eight turquoise arrows mark the approaches. Smaller
  arrows appear as you break the terracotta bricks. Both Retro and HD draw their own
  royal-blue paving, bronze mosaic frame and limestone walls on first use.
  * Its theme, *Arabesque Rush* by justaddice, plays only in Qibla Court, including in
    shuffle mode. Preview or untick it under **Options > Gameplay Music**.
  * With Kick, send a bomb down a lane. It turns towards the Kaaba and stops beside a face.
    Guided kicks run at 1.25× speed, with extra speed on long detours around fixed walls.
    Bricks, players and other bombs can stop it early. The fuse keeps running and Action can
    still stop a kick. Jelly bombs keep their usual bounce.
  * Each blast that reaches the Kaaba earns one random pickup allowed by the scheme.
    It appears on reachable, unoccupied ground away from flames and imminent wall impacts.
    If there's no room, it waits for a space. The landmark shields the opposite side.
  * A predicted hit starts a voice cue about a quarter second before the explosion.
    A successful manual Trigger plays it immediately anywhere in the arena. A last-second
    obstruction can change the outcome after a cue starts. Only actual hits earn pickups.
  * Preview or mute the three spoken takes in **Options > Sounds & Voices > Qibla Court**.
    The default Extended preset includes them. Original set and Voices off omit them.
    The takes come from the Arabic track of [Allah Akbar – Free Sound Effect](https://www.youtube.com/watch?v=jPuBEmpfyTE)
    at 1.52–2.78, 3.02–4.48 and 6.51–7.74 seconds. Redistribution rights are unverified.
  * The “A Lot” closing-wall setting stops after three rings to keep the walkway connected.
    Full closure still fills the remaining floor.

## Schemes

Local Play > Arena & Match > **Schemes** (the network host's Match settings and the Options
screen's *Scheme File* open the same list). Every .SCH layout has a tick box, and each round is
played on one of the ticked ones.

* The number after each name is who the layout was made for, read from the original's own tags.
  "(10)" means up to 10 players, "(8 ONLY)" exactly 8, "(5)(5)" two teams, and "(1+)" any number.
  Layouts that suit the current number of players are shown in green.
* The highlighted scheme gets a map with its start positions, what everyone starts with, which
  power-ups it rules out, and how full of bricks it is.
* **Preset** (Left/Right to browse, Enter to apply) ticks a whole set:
  * *Recommended for N players*: every layout made for that many.
  * *Original default*: just the BASIC SET.
  * *Classic grids*.
  * *Free-for-all layouts*.
  * *Team layouts*.
  * *Small games (made for 4 or fewer)*.
  * *Everything*.

### Finding Trigger

On the Basic scheme, the game rolls four times per round for Trigger. Each roll has a 10% chance
to hide one under a brick. That gives the whole board a **34.39% chance of at least one Trigger**.
You still have to uncover it. Other schemes can change the odds, disable Trigger or have too few
bricks left after the earlier pickups are placed. Bricks over arrows and conveyors can hold pickups too.

In the first 40 seconds of local play, breaking a brick containing Punch, Grab or Bad Disease
can reveal another hidden pickup, including Trigger. The displaced item moves to another brick.
Network games skip this swap.

## Match victory screens

The celebrating Bomberman uses the winner's colour; the defeated one uses the runner-up's colour.
Runner-up is decided by total wins (or total kills in a kill-based match), then the other score,
then the lower player slot if both scores are tied. Team games use the winning and opposing
teams' white/red colours. The original scene and lighting are preserved while each suit is
recoloured independently.

## Options added by the port

These are under main menu > Options, next to the original settings.

* **Gameplay Music** opens a track list with a tick box for each track. Move the cursor onto a
  track to hear it, and press Enter or Space to tick or untick it. **Track Order** chooses between
  *Each level's own track* (the original behaviour; a level whose track is unticked plays a
  random ticked one instead) and *Shuffle ticked tracks*. Untick everything for silent rounds.
  Leaving the list brings the menu music back. This replaces the original "Disable music during
  gameplay" switch.
* **Seamless loops.** The menu music and three level tracks (Battle, Pyramid, Sewer) end by
  repeating their opening bars (the menu: its first two bars, 3.8 s), so looping the whole file
  played those bars twice, after a small gap. The port finds where each track's opening comes
  round again (cross-correlating the opening with the end: 0.93-0.99 alike) and loops just the
  part before it, through Web Audio, with the first 20 ms blended in from what followed the cut so
  there is no click (`AB.audio.MUSIC_LOOPS` in js/audio.js). Opened from disk (file://), where the
  browser won't fetch files, the same tracks load from `audio/music/<name>.js` instead. The
  end-of-round tracks (results, draw, match won) run from their last note straight into their
  first, so they loop whole, the same way, for as long as the screen stays up.
* **Sounds & Voices** is a browser for every sound, including the roughly 1,050 recordings on
  the CD that the game never used. It has three levels:
  * game events, such as "Taunt after a kill" or "Explosion";
  * the phrases in an event, where takes that say the same words are grouped together;
  * the individual takes.

  The sound under the cursor plays after a moment; R plays another take. Space ticks or unticks
  an event, phrase or take, and Enter opens the next level.

  **Preset** sets every tick at once:
  * *Child friendly*: the extended set minus insults, swearing and rude lines. This also drops
    some lines the original shipped with, such as "You are a stupid man's idiot".
  * *Original set*: exactly the clips listed in SOUNDLST.RES.
  * *Extended* (the default): the original set plus the unused takes.
  * *Extended + uncensored*: adds the cut lines with real swearing.
  * *Voices off*: sound effects only.

  Your own ticks are kept on top of the preset. **Variety each round** sets how many different
  phrases each event gets per round. Every round picks a new handful of the ticked sounds and
  loads only those.

  One sound is the port's own: the **Wilhelm scream**, a third take of "Caught in the flames"
  (about one death in three). It is the fourth scream of the original 1951 recording session,
  which USC released into the public domain (CC0); see `tools/port_sounds/README.md`. It plays in
  the Child friendly, Extended and Uncensored presets, not in Original set.
* **Idle Animations**: four animations found unused on the CD (meditating, wiping his head,
  eating an apple, blowing on his knuckles). One plays when a player stands still for five
  seconds.
* **Intro Movie on Start**: plays the CD's intro movie before the title screen.
* **Round Start Countdown** (on by default): each round opens with the name of its scheme (the
  layout, e.g. "Just the BASIC SET! (10)") and a 3, 2, 1 countdown before anyone can move: each
  number starts screen-high and shrinks away, with a wall slam, and an explosion on "go". The
  round's music starts after it. The numbers fade out in an oval around each human player's
  bomberman, so nobody loses sight of themselves. During the countdown and for a second after,
  every bomberman has a name tag at its feet ("Player 1", "AI 3", or the player's own name). The
  loading screen shows the scheme's name too.
* **Status bar**: each player's head, name and score (S: rounds won, K: kills), laid out in one or
  two rows and sized to fill the bar, whether there are 2 players or 10. A player who is out is
  crossed out.
* **Only computer players left** (local and network games, not campaigns): once every human player
  is out, no human Bad Bomber carts remain and at least two computer players remain (in team play, on both teams), HURRY sounds, and 3 seconds later the walls
  close in four times as fast and fill the arena (at once, if they are already closing in). An AI that wins by knocking out the last human
  just wins.
  * The lettering copies the style of the original's HURRY!! picture. The CD has no letters in that
    style, so it uses Anton, a free font (SIL Open Font License) embedded in `data/titlefont.js`.
  * In network games the host's setting applies.
* **Closing walls you can see coming** (Enclosement Depth): each block drops straight down from
  above, larger and fading in, its shadow growing on the floor beneath, and lands with a thud, a
  flash and a puff of dust. A block landing on a block already there (an arena walled all round)
  thuds too and sends rock chips flying, so the walls are seen and heard closing in all the way
  round.
* **Demo (attract mode)**: left alone on the main menu, the game plays a round of computer
  players. It follows Options (arenas, schemes, play time, closing walls, sounds) instead of a fixed
  90-second round on the default arenas, and loads like any round, so it gets its own sounds and,
  in HD, its arena's art. Any key goes back to the menu.
* **Graphics**
  * *Enhanced*: soft sprite edges, translucent shadows and glowing flames. These are derived
    when the game loads.
  * *Original*: the hard colour key, as shipped. The data has no alpha channel.
* **Screen Scaling**: sharp pixels or smooth (bilinear) scaling.

## What's in here

```
index.html          the game
js/core.js          constants, VALUELST.RES access, deterministic RNG
js/game.js          the simulation (movement, bombs, flames, powerups, diseases, hurry walls...)
js/ai.js            computer players: Hard, and Easy and Medium built on it
js/original.js      the Original computer player: the 1997 game's AI, ported from BM95.EXE
js/dangerous.js     the Dangerous computer player
js/render.js        drawing with the original sprites
js/screens.js       menus, results, victory, roulette, online manual, credits, intro movie
js/screens2.js      Sounds & Voices browser, Arenas, Campaign Mode
js/gfx.js, audio.js, input.js
js/victory.js       one victory scene with independent winner/runner-up colours and cached palettes
js/tilesets.js      terrain loading, previews and cached rendering for Bedrock and Qibla Court
js/bedrock.js       Bedrock miners, cached outfits, death animations and minecarts
js/qibla.js         Qibla Court layout, kick guidance, voice cue timing and rewards
js/qibla-art.js     Qibla Court terrain, frame, arrows and landmark at both resolutions
js/net.js           rollback session: prediction, re-simulation, time sync, checksums, drop-outs (see NETWORK.md)
js/netplay.js       network rooms over PeerJS/WebRTC: hosting, joining, pings, relaying
js/netscreens.js    the network lobby and room screens, and the match controller
js/voice.js         voice chat in network rooms: microphone, voice gate, one WebRTC call per pair
js/netconfig.js     optional relay (TURN) and matchmaking server settings (empty by default)
js/vendor/          PeerJS 1.5.5 (MIT), loaded only for network games
data/gamedata.js    VALUELST.RES, MESSAGES.TXT, SOUNDLST.RES, all 67 .SCH schemes, EXTRA*.RES, *.BM help
data/sprites.js     the .ANI sprite files (frames + sequences) as atlases, plus the unused idle and classic sets
data/classic.js     the Classic arena's tiles, bombs, flames, eggs and riding birds (new art)
data/campaigns.js   the campaign stages from DATA/RES/*.CAM
data/sounds.js      sound catalog: game events -> phrases -> takes, with flags for each take
data/fonts.js       FONT0/1/6.FON
data/titlefont.js   the Anton font (OFL, licence in data/titlefont.LICENSE.txt) for arena names and the countdown
data/uifont.js      the Chakra Petch font (OFL, data/ui-chakra-petch.*) for HD mode's text
img/                every .PCX picture as PNG, mainmenu_port.png (relabelled menu), field11.png (Classic)
img/tilesets/       terrain textures for the Bedrock arena (new generated pixel art)
img/victory-base.png, victory-mask.png   the shared original win scene and its material/palette map
img/icons/green-*, favicon-green.ico, manifest.webmanifest   the site icon: a generated green
                    bomberman's head based on the original title and victory artwork (16-48 px
                    for tabs, 180 px for iPhones/iPads, 192/512 px for "add to home screen")
audio/music/        the 17 original tracks, plus classic.mp3, bedrock.mp3 and arabesquerush.mp3
audio/clips/        all 2,010 sound clips from the CD, one small script each, loaded when needed
intro/              the CD's intro movie, re-encoded (WebM, with MP4 as a fallback)
```

## How it was made

* The CD dump was a raw Mode-2 (2352-byte sector) image. It was converted to a plain ISO and
  extracted (see `../extracted`).
* **Sprites:** the `CHFILEANI` format was decoded. FRAM/CIMG chunks hold 16-bit RLE images with a key
  colour; SEQ/STAT chunks hold sequences with per-state frame offsets. The green player suit is
  recoloured at runtime for the ten player colours (VALUELST 200-247, the `.RMP` remap idea). For
  team games js/gfx.js also finds the head in every frame, so it can take a colour of its own.
* **Audio:** `.RSS` files are raw 22 kHz 16-bit stereo PCM, re-encoded to MP3.
* **Logic:** `BM95.EXE` (Watcom C) was decompiled with angr and radare2. The port follows it for
  per-pixel movement with corner sliding, multi-key direction preference, kick/punch/throw,
  oldest-first trigger detonation, trampoline relocation, disease spreading, the spiral HURRY
  enclosement (one block every 250 ms), a dead player's powerups flying out once the death
  animation is over, and more. All numbers come from the game's own `VALUELST.RES`.

* **Voices:** the CD holds 2,027 `.RSS` clips, but the game only uses the 974 named in
  SOUNDLST.RES; it never had voice modes. The unused clips were transcribed with Whisper. Each
  one was then filed under an event by its sibling takes, its file-name prefix and keywords, and
  grouped into phrases by line number and transcript. The transcripts, and so the phrase names
  and groups, are machine-made and approximate. The full list is in `../tools/VOICE_LINES.csv`.
  The rules that pick the uncensored and child-friendly sets are in `../tools/build_voices.py`.
* **Intro:** `INTRO/BMINTRO.EXE` is a player with an Interplay MVE movie inside, which was
  re-encoded. The game itself never plays it.

The conversion scripts are in `../tools` if you want to regenerate the assets.
