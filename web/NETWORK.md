# Network play

Main menu > **Network Game**. Browsers meet in one of three fixed rooms and play over WebRTC. The port
needs no server of its own, so it works from GitHub Pages as it is.

## Playing

**Lobby**

* **Your name** is at the top: press Enter on it to type a new one. The first time, it's one of the
  original's random node names (MESSAGES.TXT 500+), and the cursor starts there.
* **Players here** picks the keyboards and joysticks this computer brings, up to four, and each
  player's name and colour. It works like the local Player Setup: Right changes a player's control,
  Left turns it off. Enter on a name row types that player's own name (empty: the computer's name,
  numbered, e.g. "Bob 2"). On a colour row, Left and Right step through the ten colours.
  * The host sorts out clashes in joining order. A player who asks for a colour someone earlier
    already has gets the next free one, and computer players take what's left, in a random order
    that changes whenever the host changes how many there are. Black always comes last, so a
    computer player is only black when every other colour is taken.
* The lobby lists Room 1, 2 and 3. Each shows whether it is empty, waiting for players or playing.
  It also shows the host, who is in the room with their pings, and the host's match settings.
* Enter on an **empty** room makes you its host. Enter on a **waiting** room joins it. A room that
  is **playing** can't be joined until its match ends.

**Room**

* The room lists each computer, its players and its ping to the host. A room holds up to five
  computers and ten players, as in the original.
* The host has a menu:
  * **Computer players**: Left/Right. Enter opens Skill and teams.
  * **Skill and teams** (everyone can open it, only the host changes it):
    * how many computer players there are, and each one's skill: Easy, Medium, Original, Hard or
      Dangerous (Left/Right on its line), or all of them at once. Players whose computer leaves
      carry on at the skill set for all of them.
    * **Teams**: off, **humans against computers** (everyone on a keyboard or joystick is team 1,
      the computer players team 2), or **chosen by the host**: Enter on a player puts them on the
      other team (starting from humans against computers).
    * The room shows each player's team as a bar under their head, white for team 1 and red for
      team 2, the colours they turn in the game.
  * **Match settings**: the local Arena & Match choices, plus the gameplay options a network match
    uses. These are the arenas, ticked schemes (with presets; the host picks one for each round), wins or kills needed, play time, random start, conveyor
    speed, stomped bombs, enclosement depth, destroyable diseases, "Lost net players revert to
    AIs", Gold Bomberman and Bad Bomber.
  * **Start the match**: at least two players are needed, and with teams someone on each.
* Everyone in the room sees the settings change as the host picks them. Most settings carry
  over to local play. **Bad Bomber** defaults to **Super** in network games and remembers
  the host's choice separately from local play.

**Match**

* The match uses the host's match settings.
* **Teams** score as in local team play: a round won by a team counts for all of its players, and
  the match goes to the first team to the wins (or kills) needed. Each player keeps their team for
  the whole match, and a player whose computer leaves carries on (as a computer player) on it.
* **Gold Bomberman**: after the victory screen the host spins the roulette for everyone. The host
  picks the prize and how fast the wheel starts, and sends both (`roulette {spin}`). Each computer
  starts its wheel just far enough back that it stops on that prize, so everyone watches the same
  spin. The winner (in team play the winning team's first player) starts the next match's first
  round with the prize. The host keeps it by who the player is (their key), not their slot, so it
  still finds them if the line-up changes. The room says who has it.
* Sounds, voices, music and graphics are cosmetic, so they stay each player's own choice.
* Pause, Force Draw and F1 help are off, because every computer has to stay in step (the help page
  would hold this computer's game, and everyone else's with it). Esc then Y leaves.
* **F10 twice** forfeits the round for the players on your computer. It goes out with your next
  input (`AB.IN.FORFEIT`), so every computer drops them at the same tick.
* **Only computer players left:** HURRY sounds, and 3 seconds later the walls close in four times
  as fast and keep going until the arena is full. This applies whether the humans died, forfeited or
  left. If an AI's kill leaves a single player standing (with teams, a single team), that's an
  ordinary win.
* **Voice chat**: everyone in the room hears everyone else (see *Voice chat* below). V mutes you.
* **Names and colours** (Room > Names and colours, everyone): change this computer's name, your
  players' names and colours without leaving the room. Everyone sees the change; a match in
  progress keeps its names until it ends. Keyboards and joysticks can only change in the lobby.
* The room plays the same music as local match setup. Press **M** in the room or on the
  results screen to toggle music on both screens. The game remembers your choice and
  keeps playing the arena music during matches.
* **F9** shows input delay, corrections and stalls. Compare the two players' readings during a hitch.
  * **Auto send** shows the route carrying your inputs. **Direct** and **relay** show the
    measured round trips in milliseconds. A dash means there is no recent reply. If the
    other computer picked a different path, **receive** shows it. **Control** measures the
    separate reliable host connection. When only one channel is available, **game** shows its ping.
  * **Input gap p95/max** shows the 95th percentile of the last 120 gaps and the largest gap
    between advancing direct packets this round. **Age** measures time since the last such
    packet. A growing send queue means the browser is still sending older traffic.
  * **Local frame gap** measures drawing. **Loop max** includes the intervening simulation updates.
    A long frame with a short loop gap means the game kept sending inputs between draws.
  * **Via host** means another guest's direct inputs have gone quiet. **Reliable** means the
    incoming game path is unconfirmed. **Backup** means the other end has yet to confirm ours.
  * With a compulsory VPN, keep it connected and use the [regular game link](https://danieldownes.github.io/AtomicBomberman/web/).
    The game tests both paths automatically. Direct here means without TURN. The VPN still applies.
* Between rounds only the host continues to the next round. The others see "Waiting for the
  host...". If they press bomb anyway, they get the original's "not allowed" sound, and the host
  and the rest hear it too, with a "!" marker (and the count) by that computer's players. From the
  third press on, a list of 15 sounds opens (hurry-ups, poops, disease groans, a couple of
  taunts): Up/Down picks one, bomb sends it to everyone, Esc closes the list.
* The scores are the host's. Each round's start and the victory carry the host's tally, so a
  computer that never saw the end of a round (see *After the round* below) still has every result.
* Long distances play smoothly: each computer runs on with a guess for the others' keys and
  corrects itself when the real ones arrive (see *Rollback* below). Only if a computer's input
  stops arriving altogether (for about a quarter of a second or more) does the game hold and show
  "Waiting for <name>...".
* Keep the game in the front tab. Some browsers can suspend a background page entirely.
  A computer that sends no input for 20 seconds during a round is dropped. On the results screen
  between rounds only the pings count, so the host can take as long as it likes.

**When someone leaves**

* If a computer leaves (or goes quiet for 8 seconds), its players become computer players from the
  same tick on every screen. If "Lost net players revert to AIs" is off, those players die instead.
  A message over the top of the screen says who left or lost connection.
* **Rejoining.** That computer can come back while the match is on: its room shows "Enter: rejoin"
  in the lobby (the browser keeps an id of its own, `netCid`, and the host remembers the ids that
  dropped out). It waits in the room and plays again from the next round, with its players back in
  their slots, names, colours and scores. A computer that drops out of a lobby, or a match that
  has ended, simply joins again as usual.
* Later rounds keep everyone in the same slot, so scores stay with the right player.
* If the host leaves, the room closes and everyone goes back to the lobby.

## Voice chat (js/voice.js)

* **In the room and in game.** As soon as you are in a room, you hear everyone else in it and they
  hear you: in the room, between rounds and while playing. The browser asks once for the
  microphone; without one (or if you say no) you still hear the others.
* **V** mutes or unmutes your microphone, in the room and in game (unless V is one of your
  keyboard layout's keys). A speaker by a name in the room, over a bomberman, or after a line on
  the results screen shows who is talking; a crossed-out microphone, who is muted or has none.
* **Voice and sound settings** (Room > Voice and sound, or the same row in the lobby to choose and
  test the microphone before joining; each player's own): the game's sound and music volume (the
  same as in Options), *Quieter game while others talk* (on by default: the game's sound and music
  drop to 30 % while someone else speaks, back half a second after), and for voice chat: voice chat on or off, the
  microphone (and Enter to ask the browser again after a refusal), which microphone, the
  **voice gate** (sends only while you speak: the level meter shows your voice, the yellow mark
  where the gate opens; levels 1-10 are -60 to -24 dBFS, it stays open 0.45 s after you stop),
  the volume of all voices and of each person (remembered by name), and *Keep game sounds out*.
* **No outside service.** Each pair of computers in the room has its own audio call over WebRTC,
  through the same STUN/TURN as the game: members call the host, and of two members the one that
  joined first calls the other. A room holds at most five computers, so each sends its voice to
  at most four others (about 30-40 kbps each with Opus); nothing mixes them on a server.
  Echo cancellation, noise suppression and automatic gain come from the browser.
* **Game sounds and the microphone.** Browsers cancel the echo of what a page plays, but Chrome
  only does that for `<audio>`/`<video>` elements, not for Web Audio, which plays every game sound
  (music already plays through an `<audio>` element). With *Keep game sounds out* on (the default),
  while your microphone is on the game sounds go Web Audio -> a WebRTC connection inside the page
  -> an `<audio>` element, so the browser cancels them like the voices. That adds a few hundredths
  of a second to them; if it can't connect, the game sounds play directly as before. Echo
  cancellation needs a real microphone and speakers, so it can only be tried out by playing:
  headphones avoid the question altogether.
* Messages: `vstate {on, mic, muted}` member -> host (the host puts it in the room info, so
  everyone sees who has voice), `talk {id, on}` when someone's gate opens or closes.

## The same sounds on every computer

* The host picks **Sounds (everyone)** (child friendly, original, extended, uncensored, voices off)
  and **Sound variety (everyone)** in Match settings. During the match every computer plays that
  set, without anyone's own ticks; your own Sounds & Voices settings come back after it
  (`AB.audio.forceProfile`).
* **Seeded choices.** Each round picks a handful of takes per sound event (`A.newRound`); a
  network round seeds that from the round's seed, so every computer loads the same takes. Each
  sound the game asks for then picks its take from a key made of the round seed, the event's tick
  and its place among that tick's events (`seq`, from js/net.js), not from `Math.random`, and
  doesn't prefer whatever happens to be loaded already. The countdown, announcer, draw and victory
  voices are keyed on the round seed.
* **With rollback.** A sound plays when its tick is first simulated, guesses included. A re-run of
  the same ticks plays nothing again (see *What you see* above), and the same event a tick or
  three later is still the same event. So a sound only differs between computers when one of
  them guessed an event that then didn't happen (it can't be unplayed) or heard of a real one
  late. In testing (three computers, 240 ms ping, 2% loss) all three played the same set of
  takes.

## Services used

* **PeerJS 1.5.5** (`js/vendor/peerjs.min.js`, MIT licence) is a WebRTC wrapper. It loads only
  when Network Game opens.
* **Signalling** (free, no account): the public PeerJS server (`0.peerjs.com`) introduces the
  browsers to each other over a WebSocket. After that, game traffic goes browser to browser over
  WebRTC data channels.
* **STUN** (free, no account): Google's and Cloudflare's public STUN servers tell each browser its
  public address, so most home connections can link directly.
* **TURN relay** (optional): some networks can't link directly, so a relay has to carry the game.
  Examples are some mobile, office, school and guest networks, and a PC whose firewall treats its
  network as public. The published game uses Cloudflare TURN when needed.
  * PeerJS's own free TURN hosts (`eu-0`/`us-0.turn.peerjs.com`) no longer exist. They had no DNS
    records when tested in October 2026, so the port doesn't use them.
  * **Recommended: Cloudflare Realtime TURN.** It's free for the first 1,000 GB a month (shared
    with Cloudflare's SFU), then $0.05/GB. Its API token must stay secret, so a small Cloudflare
    Worker (`cloudflare/turn-worker.js`) hands the game 24-hour logins instead. The game stays on
    GitHub Pages. Setup is in `cloudflare/README.md`.
  * Or Metered's [Open Relay](https://www.metered.ca/tools/openrelay/): 20 GB a month on a free
    account, with its key in the public `js/netconfig.js`.
  * The lobby shows "auto route" when automatic comparisons are available. Even if direct wins,
    a small amount of relay traffic keeps the alternate path measured and ready.

Checked from a home connection in October 2026: the PeerJS server answered in about 3 seconds, and two
browsers on one machine connected in under a second. These are shared community services with no
uptime guarantee. If the PeerJS server can't be reached, the lobby says "Cannot reach the
matchmaking server". If two computers can't link directly and no relay is set up, joining fails
with "Could not reach the room host (a strict network may need a relay)."

## How the rooms work

* **Room ids.** Each room is a well-known PeerJS id: `atomic-bomberman-dd-v1-room-1` to `-3`. An id
  can only be held by one browser at a time, so whoever claims it first becomes the host.
  * If two people pick an empty room at the same moment, one gets the id. The other gets
    `unavailable-id` and joins that room instead.
* **Lobby.** The lobby has its own random id. Every few seconds it opens a *probe* connection to
  each room id.
  * A host answers with the room's info and then pushes updates every second.
  * If nobody holds the id, the server reports `peer-unavailable` and the room shows as empty.
    That takes about 5 seconds, so a room reads "checking..." at first. Enter works on it anyway.
* **Connections.** Each member has a reliable connection to the host and one or two game channels.
  * a reliable, ordered one for JSON messages (room state, pings, round start, drops, checksums,
    nudges). The host relays these to the others, as with the original's IPX host;
  * The **game channels** carry input packets, binary (`serialization: 'raw'`), unordered and never
    resent (`maxRetransmits: 0`; PeerJS's own "unreliable" only drops the ordering, so the port
    sets this on unordered channels). A resent input would come too late to matter, and every packet
    repeats all inputs the others haven't confirmed, so a lost one costs nothing.
  * **Automatic route selection** runs separately for each player pair and each direction.
    When both ends support it, they open a STUN-only path and a TURN-only path in parallel.
    The first open path can carry inputs immediately. Five-byte probes measure both paths
    during the first second and approximately once a second thereafter. The spare carries probes
    only. Control messages and voice chat keep their existing WebRTC connections.
  * The selector considers the last ten probes, penalizing slow replies and missed echoes.
    With at least three samples per path it requires two consecutive wins to switch. A relay
    must improve the score by at least 6 ms. Direct wins within 3 ms of a tie. A five-second
    hold prevents rapid changes. A closed, congested or unresponsive route can fail over sooner.
    A missing relay login or a manual ICE override keeps the single game channel.
  * Members also open game channels to each other (a mesh: of each pair, the one that joined first
    calls). The host forwards each direction until the recipient reports three advancing packets
    in a row. Reports change immediately after a gap over 125 ms, refresh every 500 ms and
    expire after 1.5 s. Unconfirmed or congested host links also use a reliable copy at most
    once every 50 ms per source. End-of-round resends bypass that interval.
* **Leaving.** A host that leaves frees the room's id at once.
  * PeerJS fires its "disconnected" event from inside `destroy()`, so the port never reconnects a
    peer it is closing (`closePeer`). Earlier, that left a ghost holding the room, and re-hosting or
    rejoining failed.
  * A lobby whose link to the matchmaking server has dropped reconnects. After 10 seconds it starts
    over with a new connection.
* **Compatibility.** Rollback needs the same game code on every computer.
  * A deployed build carries its commit hash (see the root README's *Versions*). A host turns away
    a computer on another commit: "The host has v1.0.9, you have v1.0.8: the older one should
    reload". The lobby shows the same warning on the room.
  * The Pages entry lists the content hashes of its startup bundles. If an old entry points to
    a missing bundle, the loader requests fresh HTML once, keeping the game options in the URL.
  * A dev copy (run from disk or a local server, with no commit) is only checked against
    `NP.PROTO`, the protocol number in js/netplay.js.
  * To give a fork its own rooms, change the id prefix.

| Message | Direction | Purpose |
|---|---|---|
| `hello {v, role, name, players, peer, cid, auto}` | to host | probe or join, with browser ID for rejoining and support for automatic routes |
| `room {info}` | host to members and probes | state, host, members, pings, settings (every second and on change) |
| `welcome {id, auto}` / `reject {reason}` | host to joiner | member ID and host route support, or the reason for rejection |
| `ping {ts}` / `pong {ts}` | host and member | round trip every second; the shown ping is smoothed |
| `start {cfg}` | host to members | one round: number, seed, arena, rules, players (slot, key, name, owner computer, team, AI and skill), computers, input delay, rollback limit, in round 1 the Gold Bomberman prize, and from round 2 the scores so far |
| `ready {round}` | member to host | arena loaded |
| `go {round}` | host to members | everyone has loaded the arena picture and sound effects (or 45 s passed): start the clock. The host starts half its worst ping later, so all start together |
| `ls {r, m:{t:'sum', tick, h}}` | each to all (via host) | checksum of a confirmed tick of round `r` |
| `drop {round, c, from, fill, name, why}` | host to members | computer `c` has left (`why`: left or timeout): its players are AIs (or out) from tick `from`; `fill` is the host's copy of its last inputs |
| `paths {r, ids}` | member and host | round and sources with recent direct inputs |
| `g {d}` | any (via host) | backup input packet over the reliable connection |
| `nudge {n, pick}` | member to host to others | pressed bomb on the results screen (`pick`: a sound from the list, or -1) |
| `notice {text}` | host to members | a message for the top of the screen (someone rejoined) |
| `victory {score}` | host to members | the match is won: show the victory screen (with the host's final scores) |
| `roulette {spin}` | host to members | Gold Bomberman: the winner's slot, the prize and the wheel's speed |
| `end {reason?}` | host to members | match over, back to the room; with a reason, the room has closed |
| `leave` | member to host | leaving (also sent when the tab closes) |

## Rollback (js/net.js)

Until October 2026 the port used plain lockstep: a tick ran only once every computer's input for it
had arrived, with an input delay of half the ping plus 30 ms. Between Europe and Asia (300 ms ping)
that meant about 200 ms between pressing a key and seeing it, and a freeze every time a packet came
late. Now it uses **rollback**, the way fighting games do it:

* **Pure simulation.** `AB.Game` never reads the clock, the DOM, `Math.random` or devices.
  * One `game.step(inputs)` is 1/60 s. `inputs[i]` is a bit mask for player `i`.
  * AI players are computed inside `step()` from the shared state and seeded RNG, so nothing is
    sent for them. Only input bits travel: one byte per human player per tick.
  * `game.saveState()` / `loadState()` copy the whole simulation (7-14 KB, about 0.1 ms).
    `loadState()` also removes what the save doesn't have: a field first set later (such as
    `finaleT`, from when only computer players are left) would otherwise outlive the rollback.
* **Short input delay.** Local input for tick `t` is used at `t + delay`. A short bomb or action tap
  survives a stall until the next input slot. Each round, the host uses the highest recent game
  ping, falling back to control ping and then 100 ms if unknown. The delay is 1 tick under 80 ms,
  2 under 200 ms, 3 under 350 ms and 4 otherwise. If a host link has at least 30 samples and
  its 95th percentile gap exceeds 32 ms, add one tick up to a total of 4. The host can override
  the delay with `?netdelay=N` for testing.
* **Guess, then correct.** When another computer's input for a tick hasn't arrived, the game uses
  its last one (players mostly keep holding the same keys; forfeit is never guessed). The state is
  saved every tick. When the real input arrives and differs from the guess, the game goes back to
  that tick, applies it, and runs forward to now again, all before the next frame is drawn. The
  outcome is exactly what lockstep gives (same inputs at the same ticks), so death checks and bomb
  timings are never "compensated" or approximated: they are simply decided by the real inputs.
* **Rollback limit.** The game runs at most `maxRollback` ticks beyond the last tick it has
  everyone's input for (15-30, from the slowest path). Past that it holds ("Waiting for ...").
  Going back 15 ticks costs about 5 ms with ten players.
* **What you see.**
  * Sounds and effects of re-run ticks are matched against what was already played, so nothing
    plays twice. A real event the guess missed plays late.
  * A death waits until it is *confirmed* (the inputs up to that tick are final), so nobody is seen
    dying and then coming back. The player stands still meanwhile, a few frames at most.
  * The powerups a dead player had fly out when the death animation is over (as in the original),
    and on each computer when it's over there: the animation started late there, so they wait too.
    Where each one lands comes from dice of its own (`game.dice`: the round's seed, the tick, who
    threw it), not from `game.rng`. A computer rolls `game.rng` for its guesses as well (computer
    players think about where everyone is), so with it a correction used to move the powerups
    elsewhere: they showed for a few frames, then vanished from there.
  * Bad Bomber carts (js/badbomber.js): a cart taking over ends the death animation, and the
    powerups come out then. A Super return waits until it's confirmed, like the death that earned
    it: until then the player is still drawn in the cart. A correction slides a cart along the rail
    instead of jumping it there (at a 300 ms ping one could jump 80 px).
  * A player moved by a correction slides to the right place over a few frames instead of jumping.
  * The round ends (and scores count) only once the end itself is confirmed.
* **Slow drawing.** During network loading and play, a worker wakes the fixed-step loop if
  animation frames slow down. Both use the same elapsed time. A catch-up batch sends one packet
  before drawing. The simulation still runs on the main thread, so heavy work can delay it.
  The loading screen prepares player colours before sending ready. Optional voices can finish
  in the background after half a second. A 40-second loading limit leaves time for the ready
  message before the host's 45-second timeout.
* **Time sync.** Every packet carries the sender's tick. Each computer measures "their tick when
  sent minus my tick on arrival" for each other one, and they swap the figures; half the difference
  is how far ahead one is, with the latency cancelled out. A computer more than 2 ticks ahead
  skips an occasional frame, one that has fallen behind (a background tab, a hiccup) runs extra
  ticks, so all run at 60 ticks a second together.
* **Game pings** use a separate five-byte packet with a type (4 request or 5 echo) and a
  32-bit probe ID. Each sender times the echo locally. These never count towards input delivery.
* **Input packets** use type 1 for original inputs, 2 for forwarded or backup copies and 3 for
  a resend after the round. The binary layout is
  `u8 type, u8 round, u8 source, u8 computers, u32 sender's tick`, then per computer
  `u32 newest tick I have all of its inputs up to, i16 lead x8`, then
  `u32 first tick, u16 count, u8 players`, and `count x players` input bytes: everything since the
  oldest tick some other computer hasn't confirmed. Sent every frame: about 7-8 KB/s each way.
* **Final ticks.** The host decides when a computer has left, so a member's input only counts as
  final once the host has it too. A tick whose inputs are all final can't change any more.
* **After the round.** A computer that has seen the end confirmed stays on the game screen a few
  seconds, then goes to the results, where nothing runs the game any more. Until the next round
  starts it sends its last inputs again five times a second (type 3; its clock has stopped, so the
  others leave these out of time sync). Without them, a computer whose last packets were lost
  would wait for them for good, and miss that round's result.
* **Desync checks.** Every 60 ticks the checksum of the final state goes to everyone, and any
  mismatch stops the round with a message. A member sends one only once the host has its own
  inputs up to that tick too: a host that times it out cuts it off after the last of them it has,
  so later ticks could still change, and its checksum would look like a desync to everyone else.
* **Drops.** When a computer leaves, the host cuts it off at the tick after the last input of it the
  host has, and sends its copy of the last inputs along. Every computer then turns those players
  into AIs (or kills them) inside the game at that tick, rolling back to it if needed.
* **Testing.** `?netsim=oneway,jitter,loss` (ms, ms, 0..1) on each computer delays incoming
  messages and drops game packets, e.g. `?netsim=150,20,0.02` on both for a 300 ms ping.
  `AB.net.selfTest()` (browser console) runs three computers through a host with latency, jitter,
  loss and a drop, and compares every confirmed checksum with a plain run of the same inputs.
  `node tools/net_check.cjs` does much more, headless: each computer with its own copy of the code,
  every AI, lag spikes, blackouts, background tabs, drops, timeouts, forfeits, ten players, drifting
  clocks; it compares the whole state of every confirmed tick with a replay, and checks every
  computer gets to see the end (see tools/README.md).

Measured with two browsers on `?netsim=<oneway>,20,0.02` (both moving the whole time, 25 s):

| Ping | Old lockstep input delay | Input delay now | Rollbacks | Average depth | Frames held in 25 s | Speed |
|---|---|---|---|---|---|---|
| 120 ms | 100 ms, freezes on late packets | 33 ms | 1.5-3 a second | 1-2 ticks | 0 | 60 ticks/s |
| 320 ms | 200 ms, freezes on late packets | 50 ms | about 3 a second | 5-7 ticks | 3-4 | 60 ticks/s |
| 520 ms | 233 ms, freezes on late packets | 67 ms | about 3 a second | 11 ticks | 4-8 | 60 ticks/s |

Most of the held frames come at the start of a round, during the 3-2-1, while the clocks line up.

## Relay and server settings

Edit `js/netconfig.js`. The published game uses the Cloudflare Worker, and the file has examples.

**Cloudflare relay.** After following `cloudflare/README.md`, set:

```js
window.AB_NET_CONFIG = { turnCredentialsUrl: 'https://atomic-bomberman-turn.YOUR-SUBDOMAIN.workers.dev/' };
```

* The Worker only answers pages on `danieldownes.github.io`, `localhost`/`127.0.0.1` and copies
  opened from disk. Edit `ALLOWED_ORIGINS` in the Worker for a fork.
* That check only stops other websites. A script could still ask the Worker for logins, so keep an
  eye on the usage in Cloudflare's dashboard.
* Logins last 24 hours. The lobby fetches fresh ones whenever it opens with ones over an hour old.

**Metered relay.** Sign up at metered.ca and create an app. Then set:

```js
window.AB_NET_CONFIG = {
  turnCredentialsUrl: 'https://YOUR-APP.metered.live/api/v1/turn/credentials?apiKey=YOUR-KEY',
};
```

* The game fetches that URL once when Network Game opens and adds the servers it returns to the
  free STUN servers.
* If the fetch fails, the lobby says "relay unavailable" and direct links still work.
* The key sits in a public file, so anyone could use your monthly allowance.

**Other servers.**

```js
window.AB_NET_CONFIG = {
  peer: { host: 'peer.example.com', port: 443, path: '/', secure: true },   // your PeerServer
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' },                    // replaces the default STUN list
               { urls: 'turn:turn.example.com:3478', username: 'u', credential: 'p' }],
};
```

* A PeerServer is `npx peer --port 9000` (the `peer` npm package). Every computer in a room must use
  the same one.
* You can also run your own TURN server with coturn.

URL overrides, mainly for testing:

* `?peerserver=127.0.0.1:9000` uses a PeerServer over plain http.
* `?ice=none` uses no STUN/TURN, which is enough on one machine or a LAN.
* `?ice=relay` sends everything through the relay. Two tabs with it can only connect through the
  relay, so this checks that the relay works.

**Local test.** Run `npx peer --port 9000 --host 127.0.0.1`, serve this folder, and open two browser
profiles (or one normal and one private window) at
`http://localhost:8000/?peerserver=127.0.0.1:9000&ice=none`.

`server/relay.js` is an earlier WebSocket relay sketch. The game doesn't use it.

## What the original did

* `BM95.EXE` imports `WSOCK32.dll` and supports IPX, modem, serial and TCP/IP. `VALUELST.RES`
  #1100–#1110 hold per-protocol retransmit timeouts for "critical" packets.
* The host uploads the settings, the scheme and the extras to the clients (MESSAGES.TXT 300–310:
  *Receiving Level Data...*).
* Up to five computers share one battle of up to ten players, and lost net players can turn into
  AIs (option #262).
* Its NETWORK.BM lists features it turned off online: some animations, the trampolines, and the
  "Diseases Can Be Destroyed" option. Lockstep keeps every computer identical, so the port keeps
  them all. F1 on the network screens shows the port's own help page instead.

## Keeping the simulation deterministic

* Don't use `Math.random()` or `Date.now()` in js/game.js, js/ai.js, js/original.js or js/dangerous.js.
  `node tools/ai_arena.cjs` plays its last rounds twice and says so if they come out differently.
* Keep floating point out of the simulation. Positions, timers and speeds are integers. Only
  cosmetic values, such as the height of a thrown bomb's arc, use `Math.sin`.
* What changes during a round lives in the game (`this.*` in js/game.js, `p.ai` for a computer
  player), so a rollback restores it. Module-level scratch is fine if each call fills it before
  reading it, and caches go in `_`-prefixed fields (`g._dangerousKey`), which a restore drops.
  `node tools/net_check.cjs` finds anything that breaks this.
* Cosmetic choices, such as which taunt or explosion sample plays, can stay local and random.
* A random outcome that shows across the arena and should stay put through corrections, such as
  where thrown-out powerups land, can come from `game.dice(who, k)` instead of `game.rng`: the same
  on every computer, and the same before and after a correction.
