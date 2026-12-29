# Orb-weaver duel in Blood

## Goal

A browser game for two players on one screen, or one player against a bot. Each player has an orb web spun by a virtual spider. In each round, players spend silk on their own web and fling insects at the other's.

**Core rule: whatever your web catches becomes your silk.** Every throw can damage your opponent or feed them.

The simulation is written in Blood (https://blood-lang.org, repo `anomalyco/blood`) and compiled to WebAssembly.

## First version

* Two seeded webs, spun strand by strand: anchors, frame, radii, sticky spiral
* Threads that stretch, sag, and break
* Round-based duel: build, fling, resolve, digest
* Same-screen play for two people, and a simple bot for solo play
* A somewhat photorealistic look: glinting silk, dew, blurred natural backgrounds, detailed insects
* Sandbox mode with one web, free throws, and sliders for silk stiffness, breaking strain, and spiral spacing

Out of scope: online play, accounts, a server, Blood's native UI library, 3D gameplay or physics, realistic insect behavior.

## Game rules

All numbers are starting guesses to tune in step 7. They are at the top of `src/duel.blood`, with thread costs in `src/build.blood`: 60 silk to start, 15 each round, 4 insects per hand, and 6, 12, or 48 silk for a wrapped gnat, moth, or beetle. No beetles come before round 4, at most one a round in rounds 4 and 5, and at most two after that.

### Round

1. **Build.** Each player spends silk on their own web. The spider does the spinning; the player chooses what and where, by sector:
   * Repair broken threads
   * Add spiral turns, which catch more
   * Reinforce threads, which break less easily
2. **Fling.** Each player picks prey from a hand dealt from the seed, then sets angle and power. Unused prey expires at the end of the round.
3. **Resolve.** Both volleys launch on the same tick. The simulation runs for a fixed number of ticks.
4. **Digest.** Both players get a small fixed silk income, so a damaged web can recover. Nothing else resets: stuck bugs, spiders, and swinging silk carry on into the next turn.

On one screen, players take their build and fling turns one after the other. Amber, the right-hand side and the bot, goes first every round, and Blue goes second, so Blue's Fling always starts the volley. The order used to swap each round. That let one side build just before a volley and again just after it, which felt unfair. An opponent's loaded bugs and aim stay hidden until the volley flies, and the bot does not read yours. Repairs stay visible, because they change the web. Two people sharing a screen can still watch each other aim.

### Prey

| Prey | Mass | Damage | Silk if caught |
|---|---|---|---|
| Gnat | Light | Low | Low |
| Moth | Medium | Medium | Medium |
| Beetle | Heavy | High | High |

### Winning

* A web **collapses** at the end of Resolve when its hub hangs more than 100 hundredths of a unit below its planned place, or when fewer than 2 whole spokes run from hub to frame.
* If one web collapses, its owner loses.
* If both collapse in the same round, or round 10 ends with both standing, the web with more of its silk still standing wins. If that is equal, the player with more silk from catches wins, and then it is a draw.

## Architecture

* **Blood core:** all physics, spider logic, game rules, and the bot. No I/O, clock, or ambient randomness. The same version, seed, settings, and inputs give the same state.
* **JavaScript page:** plain HTML and WebGL2, no framework. It reads the state buffer from WebAssembly memory, draws it, and forwards input. It contains no game rules.
* **Two renderers:** a plain 2D canvas debug view, built first and kept for testing, and the WebGL2 view players see. Both read the same state buffer.
* **Boundary:** a small set of exports:
  * `duel_start(seed)` and `duel_rewind()`, which returns to the start and keeps the log
  * `duel_submit(...)`: one build, fling, or end-turn move. The core rejects illegal moves and returns a reason code. A rejected move changes nothing and is not logged.
  * `duel_step(ticks)`, which runs during turns as well as volleys. After a rewind it also plays the logged moves, so it does replays too.
  * `duel_quote`, `duel_sector`, and `duel_aim`, for prices, highlighting, and the aim line
  * `duel_hash()`: used to check replays and determinism
* Blood has no mutable globals, so the page owns the simulation memory: one array of nodes and one of threads. Every export takes them as a pointer and a count, and Blood checks every index.
* The memory layout is documented in `src/web.blood`, `src/prey.blood`, and `src/duel.blood`. The page compares struct sizes at startup and refuses to run on a mismatch. Refresh JS views if WebAssembly memory grows.

These choices cost little now and keep online play possible:

* Settings and moves use integers, for example angle and power in fixed steps.
* Every accepted move goes into an ordered log. Seed, settings, and log are enough to replay a match.
* Replays carry a simulation version, because physics changes break old ones.
* Any trigonometry runs inside the core. Do not import JavaScript's `Math.sin` or `Math.cos`, which may differ between browsers.

## Simulation model

* 2D point masses joined by damped springs
* Both webs live in one simulation, and each node, thread, and prey has an owner index
* Threads only pull, never push; they break permanently past a strain limit. A repair creates a new thread.
* Separate properties for frame, radial, and spiral silk
* Fixed timestep of 1/120 second with semi-implicit Euler, split into 16 substeps. With 8, the stiffest allowed silk gained energy; with 16 it did not.
* Silk stiffness can be scaled from 0.25 to 4 times normal, and breaking strain from 0.5 to 4. Below 0.5, webs tear themselves apart. The core refuses anything outside those ranges.
* Spiral spacing can be 0.06 to 0.14 of the distance from hub to frame.
* Generated silk keeps enough mass to stay stable but feels only a tenth of its weight, because real silk is nearly weightless.
* Prey is a mass with velocity that flies in the plane of the webs, launched from the thrower's side. It glues itself to spiral threads it touches, bounces off radii, and snaps threads that cannot hold it.
* Prey exchanges momentum with the spiral and radial threads it hits. It can stick only to spiral threads. It ignores frame threads, which fail only through the load they carry.
* Prey passes through its thrower's own web

The intended result was that light prey stops in the outer spiral while heavy prey punches in toward the hub. Step 5 measured 42 throws of each insect at each power, and it works:

| Prey | At low power | At full power |
|---|---|---|
| Gnat | Sticks in the outer spiral, breaks nothing | Gets about halfway in, breaks about 6 threads |
| Moth | Sticks near the edge | Nearly reaches the hub, breaks about 11 |
| Beetle | Gets about two thirds of the way in, breaks about 4 | Tears about 48 threads, and passes through in 18 of 42 throws |

## Visual style

The target is a macro photograph of a web at dawn: backlit, shallow focus, dark soft background. Gameplay stays 2D.

* **Silk:** thin, smooth strands that catch the light at certain angles and brighten as they stretch. Frame, radial, and spiral silk look different.
* **Dew:** small droplets along the spiral that refract the background and shake with the thread. They have no mass and do not affect the physics.
* **Background:** out-of-focus foliage with soft light spots, and slight parallax
* **Insects and spiders:** small lit 3D shapes modeled in the graphics code, with beating wings, struggling legs, and spiders that walk to the section being built
* **Finish:** soft bloom, slight film grain, and a gentle vignette

Rules:

* Visual effects never write to the simulation or change its state hash. Any randomness in them is separate from the core's seed.
* Readability comes first. Strands near breaking, ownership, and the aim line must be clear at a glance.
* Aim for 60 frames per second on an ordinary laptop. Dew, bloom, and background blur can each be turned down.
* Everything is drawn in code. There are no image files and no outside art.
* The realistic view is `web/scene.js`. Game markings, such as the aim line and repair marks, are drawn on a separate layer above it. The plain view stays available and takes over if WebGL2 is missing or fails.

### Sound

* Every sound is made in code in `web/sound.js`. There are no audio files or outside recordings.
* Sound listens to the match and never changes it. A test match can run without it.
* Silk plucks share one scale: rising while you aim, and different for mending, strengthening, and adding spiral. Each bug has its own wingbeat, launch, and impact. Snaps grow with the number of threads that break.
* The opponent's loading makes no sound, because its choices are hidden.
* Sound starts when Play is pressed. Volume is in the start screen's options, and M mutes during a match.

### Mending

* New silk starts as long as the gap it spans and is wound in to its planned length, so nothing jumps. While being wound it can pay out a little line, up to 1.3 times its planned length, so a swinging web does not snap it.
* Before this, mending cut threads to reach pieces that had fallen away, up to 352 times too long.
* Falling pieces are let go before a mend. Scraps out of sight are put away every 60 ticks.
* Bugs that tear free during a turn leave without touching the web again.
* A volley waits up to 240 ticks for fresh silk to be wound in, and winding stops while bugs fly. Slack silk is tougher, which gave whoever mended last a large edge.
* Over 40 badly torn webs, 25 of 1,392 mended threads broke while settling, never more than 5 in one web. Mending again fixed all of them in the 20 webs checked.
* Torn silk is marked where it belongs, not where its loose ends have fallen.

### Wrapping

* A bug stuck in a web bites through the nearest sticky thread or spoke: a gnat every 150 ticks, a moth every 80, a beetle every 50.
* At any time, players click a stuck bug to send their spider to it. She runs at 1.6 units a second and needs 24, 48, or 96 ticks to wrap a gnat, moth, or beetle. A bug she is holding cannot bite, and progress stays on it if she leaves.
* Only wrapped bugs pay silk, and they pay at once. The cocoon is put away after 2 seconds.
* Stuck bugs stay after the volley and can be wrapped until the next one. Left alone, a gnat tears free after 15 seconds, a moth after 12.5, and a beetle after 10, unless it bites through sooner. The next volley scares off any thrown bugs still loose, except one a spider is already after. A volley ends once nothing thrown has been in the air for 90 ticks.
* A volley lasts at most 900 ticks. Bot volleys average about 3.6 seconds.
* Wraps are logged with their exact tick, so replays stay exact. This raised the duel version to 4.
* Bots react every 90, 40, or 15 ticks by skill, and pick the most silk for the time it takes.
* Bot results: normal against normal 79-81 over 160 matches, 6.4 rounds on average. A normal bot beats one that never wraps 18-6, one that never throws 24-0, one that never mends 20-4, and an easy bot 18-6. Hard beats normal 15-9 and easy 23-1.
* About a quarter of even matches still end in round 4, when beetles arrive.

### Wind and stray bugs

* Each round has one steady wind, set by the match seed and visible before anyone aims. Rounds go in pairs: the second has the mirror image of the first, so neither side is favored.
* At full strength it speeds up gnats by 16 units per second each second, moths by 6, and beetles by 1. The aiming dots include it. Stuck bugs do not feel it.
* Silk sways in gusts. Wind alone never broke a fresh web in tests. The core moves the silk for the whole match, and the page adds the sway only before and after.
* Pollen drifts with the wind, in both looks. It is only drawn and never affects the match.
* In the realistic look, everything moves in the same gusts. Pollen swirls, blurs along its path, and goes out of focus away from the webs. Twigs lean from their anchors, which stay put. The background foliage stirs and light shafts shift. A few leaves and dandelion seeds drift behind the webs, slightly blurred so they are not taken for bugs. The plain look keeps simple streaks.
* Drawn gusts average out to the round's steady wind. Flights use only the steady wind, so gusts never spoil an aim.
* Three to five stray gnats and moths roam the whole scene, during turns and volleys alike. They belong to nobody. About 1 flight in 10 heads into a web, and the rest pass in front. One that sticks bites 3 times slower than a thrown bug, and pays silk only if that web's owner wraps it.
* The core runs live during turns, and every move is logged with its tick. This is duel version 9. Every 480 ticks a missing stray can be replaced. Before that, the bot could wrap them all during a long turn and leave the scene empty.
* With live turns, before strays were replaced: strays spent 52% of their time on the right, and each web would catch about 2 every 30 seconds.
* Bot results on version 9, with 8 seconds simulated per turn: normal against normal 91-109 over 200 matches, 41 of them (about 20%) ending in round 4. Normal beats one that never throws 20-0 and one that never wraps 18-2.
* Version 10 fixes the turn order. Normal against normal is 152-148 over 300 matches, and 49 of them (16%) end in round 4.
* A butterfly comes by about one and a half times a match, from round 2 on. It visits 5 places, about 4 in 10 get stuck, and it leaves afterward. Left alone it tore out 7 to 24 threads in tests, against 2 to 6 for a moth. Wrapped in time, it cost 3. It takes 1 second to wrap and pays 30 silk. Nobody can throw one.
* **Open:** with smooth mending (duel version 12), normal against normal leans to Blue: 346-254 over the last 600 matches. Blue mends last, just before the volley.
* **Open:** waiting during a turn lets both spiders collect stray silk with no limit. If players stall to farm it, cap the strays per round.
* The duel block is 200 bytes and each prey is 280. The rules are in `src/wind.blood`.
* Bot results with wind and the earlier, rarer strays: normal against normal 335-284 for the left over 620 matches, with one draw. The first 320 leaned left (182-137), but 300 on new seeds were even (153-147). Normal beats one that never wraps 17-7, never throws 24-0, and easy 22-2. Hard beats normal 19-5. Never mending was not rerun.
* Whoever has the wind behind them in round 4, when beetles arrive, wins about 58% of matches (169 of 300).

### Duel controls

* A pull keeps tracking when the mouse leaves the window. The bug is drawn at the edge, and letting go outside still loads it.
* The picture fills the window, and everything in a match happens inside it. Nothing sits below it.
* The start screen holds the opponent choice, rules, and options. It appears only before a match.
* During a match the page shows your own silk and web strength, the round, and one button. It shows no numbers for the other web, whose state should be clear from the picture. With two players, the numbers belong to whoever's turn it is.
* Drag a bug from its twig to stretch a slingshot from your web's center. An arrow shows direction and power, and dots show the first part of the flight. Letting go loads the bug, and clicking a loaded bug takes it back.
* Click a section of your web to build. The core picks the job with `duel_next_job`: mend, then strengthen, then add spiral.
* Taking a throw back is a logged move, so replays include it. This raised the duel version to 3.

The state buffer must include each thread's silk type, strain, owner, and broken flag, and each prey's type, angle, and stuck flag.

## Build order

Finish and test each step before starting the next.

1. **Toolchain:** a Blood project passes its tests, and the page calls one exported Blood function.
2. **One spring:** settles at its rest length, natively and in the browser. Check `sqrt` and compare state hashes between the two.
3. **Web physics:** a hand-built web sags, holds a load, and snaps when overloaded.
4. **Spider:** a seed produces a complete web, and the page can show construction strand by strand. Then make a short visual test: one web in WebGL2 with silk, dew, and a background, to prove the look and frame rate.
5. **Prey and sandbox:** impacts transfer momentum, stick, or break through. Add sliders, reset, and the move log.
6. **Duel:** two webs, silk, repair and reinforcement, rounds, win conditions, and same-screen turns.
7. **Bot and balance:** a simple bot, then many native bot-against-bot matches to tune the numbers.
8. **Final look:** finished insects, spider, lighting, and effects in the WebGL2 view.

Use the debug view for steps 1 to 7, apart from the visual test in step 4.

Repair and extension of a damaged web is the largest new piece in step 6. Build and test it before the round logic.

### Bot

* Plays through the same `submit_move` rules as a person, with no hidden information or extra silk
* Uses its own seeded random stream, so matches still replay exactly
* Build: repair threads nearest the hub first, then spend what is left on spiral or reinforcement
* Fling: try a small set of angles and powers, score each with a cheap estimate, and pick one of the best with some random error
* Difficulty comes from the size of that error

### What step 7 found

* The old rules rewarded never throwing. With the new round 10 and collapse rules, throwing wins.
* **The beetle decides matches.** At full power near the hub, one beetle cuts whole spokes from about 19 to 3. Moths and gnats do about as much harm as they pay.
* When beetles could come at any time, bot matches averaged 3 rounds. Holding them until round 4 gives both players time to build, and matches average 6 to 7.
* Measure again with `node tools/balance.mjs SKILL0 STYLE0 SKILL1 STYLE1 FIRST_SEED MATCHES` after changing any number.

Normal bot against itself, 288 matches: 144 wins each, 249 ended by collapse, 6.5 rounds on average. 79 ended in round 4, when the first beetle can arrive, which may still be too sudden. Against a bot that never throws it won 24 of 24, and against one that never mends, 21 of 24.

### Balance checks

Run these with bot matches and adjust the numbers when they fail:

* Neither seat wins much more than half the time
* Most matches end by collapse, not the round limit
* The player ahead after round 3 still loses a fair share of matches
* A bot that never throws and a bot that never repairs both lose to the normal bot

## Tests

Use property tests where possible, and keep the replay token for any failure.

Physics:

* No thread pushes; a broken thread never carries load again
* Positions and velocities stay finite across the allowed settings
* With no input, energy trends down within a tolerance (small integrator wobble is expected)
* Every newly generated web is connected to its anchors

Game:

* The same seed, settings, and moves give the same state hash, and replaying a log reproduces the match
* Silk never goes negative, and it changes only through income, catches, and spending
* Illegal moves are rejected and leave the state unchanged
* A repair never attaches to a missing node or to the opponent's web
* Each caught prey pays out exactly once
* Every match ends by the round limit
* With mirrored webs and mirrored moves, neither player gains an advantage beyond a small tolerance

## Later: online play

Not part of this version. Likely order:

1. **Links:** send the seed, settings, and move log as a URL. The second player could see the first player's move, so this needs alternating turns or a sealed-move exchange.
2. **Live play:** two browsers run the same simulation and exchange moves over WebRTC. This needs connection setup, usually through a small signaling server, and hash checks to detect desync.

## Toolchain notes

Verified in step 1 on 2026-12-28, on an Apple silicon Mac:

* Blood 0.0.26 (`#26b18274`), pinned by `toolchain` in `package.blood`
* Apple Clang 21.0.0 from Xcode works. Blood's own docs ask for Clang 16 or later, not 20.
* `wasm-ld` is not included with Blood or Xcode. LLD 23.1.8 from `brew install lld` works.
* Build: `blood build orbweaver --target wasm32-unknown-unknown --emit cdylib -o web/web.wasm`
* The compiler exports memory by itself. The result has no imports, so the page needs no support code.

Rules learned:

* Every exported function must also be listed in `package.blood`, under `ffi: Ffi { symbols: [...] }`.
* JavaScript sees a returned `u32` as signed, so use `value >>> 0`. A `u64` arrives as a `BigInt`.
* Call `__wasm_call_ctors()` once after loading, if it is exported.
* Randomized tests run in Blood's interpreter by default. Also run `blood test --release` to cover optimized native code.
* The page can own the state: it allocates with `blood_alloc`, and Blood edits it through a `mut` parameter of a `@repr(C)` struct.
* A negative number passed as `u32` becomes a huge count. The core caps loop counts it receives from the page.
* `tools/reference.mjs` and `tools/web_reference.mjs` are separate JavaScript versions of the spring and the web. The native tests and the page both check against its values.
* References: `blood guide <topic>`, and `SKILL.md` in `~/.blood/toolchains/v0.0.26/share/skill/`

## Open points from steps 3 to 7

* The balance is tuned with bots only. Two people still need to try it.
* Repairs work from the blueprint the seed re-creates. The spider lays threads in their original order, each from something already attached, and pulls a junction back to its planned place once all its threads are intact. Fully repaired webs held the same load as new ones in all 200 webs tested.
* Player 2's web is an exact mirror image of player 1's, and both get the same hand, so neither seat has an advantage. Identical play ends in an exact tie.
* The duel runs at about 120 frames per second between volleys on this Mac, with the realistic view on. A tick of both webs takes about 0.18 ms in the browser on this Mac.
* The move log and replay work: a replay ends in exactly the same state. The log format and rules version are in `src/world.blood`. Raise `VERSION` whenever a change alters how a round plays out.
* The spider plans the whole web first, and the page replays it strand by strand. Physics starts when the web is finished, so the web does not sag while it is being spun.
* A generated web holds a sudden load of about 2 to 3.5 on its hub, depending on the seed. The duel is fair because both players share a seed.
* The finished look takes about 1.6 ms per frame at 1840 x 920 on this Mac, counting the graphics chip. It has not been tried on a slower computer or in another browser. The page lowers its sharpness if frames run slow.
* The small web holds a load of 2 added in small steps, and up to 2.5 in very fine ones, but only about 1.5 added at once. Sudden loads hit harder, which suits thrown prey. Keep this in mind when setting prey masses in step 5.
* In a duel, loose pieces are cleared at the end of each round. In the sandbox they still fall forever.

## Risks

* **Blood is early pre-alpha.** Record the working compiler version and do not update mid-project.
* **The ownership checker has known gaps.** Keep data structures simple: flat arrays and integer indexes.
* **WebAssembly may be troublesome.** Fallback for steps 2 to 5: run natively, write frames to JSON, and replay them in the page. The duel needs live input, so it would need a different fallback. Step 1 showed that integer code builds and runs in the browser, and step 2 showed the same for floats.
* **Native and browser results could drift apart.** Step 2 found them identical bit for bit for one spring, for `sqrt` (10,000 values), and in step 3 for the small web, including its breakage (2,400 ticks), on one Mac and one browser engine. Repeat the comparison as the physics grows, and before relying on it for online play. Step 4 found the same for eight generated webs, which also use sine and cosine.
* **Thin strands may shimmer or disappear.** Check this on both standard and high-density screens in the step 4 visual test.
* **The duel may not be fun.** Snowballing and purely defensive play are the likeliest problems. Try step 6 with two people before polishing it.

## Instructions for Claude Code

* Blood is newer than your training data. Read the installed guide and `SKILL.md` before writing code, and do not guess syntax from Rust.
* Steps 1 to 8 are done. Do one step at a time, then report what worked and any corrections to this plan.
* Run `tools/test.sh` after each change. It runs `blood check` and every test in default and release modes, in about 4 seconds. Run `blood lint` before finishing a step, and try the randomized tests on several hundred seeds with `--seeds`.
* If a compiler bug blocks progress, make a minimal reproduction and stop to discuss it.

## Decisions to review

* Rounds instead of real time
* Prey flies in the plane of the webs, so it enters from the edge and not face-on
* The player directs the spider by sector and does not place individual threads
* WebGL2 and a plain JavaScript page instead of `blood-web`
* Lit 2D sprites for insects instead of 3D models
* Plausible, playful physics instead of measured silk properties
