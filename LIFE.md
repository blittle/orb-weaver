# One day as an orb weaver

Plan for the single-player game on the `experiment` branch. `PLAN.md` still describes the duel, which stays playable on `main`.

## Goal

You are the spider. Build a web before dawn, catch enough to eat, stay hidden from what eats you, and take the web down at dusk.

The question this version must answer: **is it tense to choose between waiting in the open and hiding?** If one day isn't fun, seasons won't save it.

## Status on 2026-12-29

All six steps are built and playable at `web/life.html`. The rules are in `src/life.blood`, walking in `src/walk.blood`, the real-order web in `src/weave.blood`, and the page in `web/life.js` and `web/wild.js`. Whether it is fun still needs a person to say.

What scripted spiders showed in the first, 6-minute version, 8 days for each of 9 combinations of place and size:

| Spider | Survived |
|---|---|
| Waits in the open and ignores the bird | 20 of 72 |
| Lives in the leaf but ignores the bird when out | 30 of 72 |
| Hunts from the center and hides when warned | 72 of 72, ending with 48 to 98 energy on average |

A player that never hunts starves. A large web pays best but leaves her down to 14 to 19 energy at the low point. A perfect player always lives, so the day may be too easy once learned. These predate the mud dauber and the riskier bird; see her section for current numbers. After the day was shortened, the careful spider still survived every run, and the two careless ones were still mostly taken.

## First version

* One day, about 3 minutes: before dawn, morning, afternoon, dusk
* One garden scene with three places to build
* A web that is built strand by strand in the real order
* A spider that walks along threads and twigs to where you click
* A curled leaf to hide in, joined to the hub by a signal thread
* Gnats, moths, beetles, the rare butterfly, and one dangerous visitor: a wasp
* Three predators: a bird, a mud dauber wasp, and *Portia*, a jumping spider
* A result at dusk: survived or not, and energy left

Added since: a run of harder days, a courting male, eggs as the score, and the hatching in spring.

Not in this version: molting, seasons, rain, rival females, a fourth predator, playing on as a daughter, saving a life after the page closes, two players, turns, or throwing insects.

## The day

| Part | Length | What happens |
|---|---|---|
| Before dawn | About 20 seconds for a medium web | Pick a place and a web size. She builds it. No predators. |
| Morning | 1 min | Mostly gnats and moths. The bird comes once. |
| Afternoon | 1.5 min | Beetles, the wasp, more wind. The bird comes once or twice. |
| Dusk | 30 seconds | The light goes. Eat the web, then reach the leaf. |

The first version took 6 minutes and dragged. Scripted play showed why: about half of it had nothing stuck, nothing to do, and no bird, with gaps of up to 43 seconds. The day is now half as long, insects come about twice as fast, and meals are shorter. For a medium web that leaves 40 to 70 quiet seconds, with a longest gap of 10 to 20. The bird comes about 3 times.

## Rules

### Energy

One number, shown as a bar. It starts at 60 out of 100, and the day is lost at 0.

| Action | Energy |
|---|---|
| Small, medium, or large web | -15, -25, -38 |
| Mending | By length of silk |
| Living | -0.26 a second, or half that while resting in the leaf |
| Walking or working | Another -0.10 a second |
| Shaking the web | Another -0.7 a second |
| Dark falling before she is in her leaf | -15 |
| Eating a gnat, moth, beetle, butterfly, or wasp | +2, +6, +14, +10, +12 |
| Eating the web at dusk | About a third of what the sticky silk still standing cost |

### Controls

Everything is done with the pointer, on the thing itself. Space is the only key needed, for dropping in a hurry. A hint beside the pointer names the moves and fades after three uses.

Nothing is held down or dragged. A job carries on by itself, and clicking anywhere else stops it.

| Click | Does |
|---|---|
| Silk, a branch, the leaf, the center, or torn silk | Walk, hide, wait, or mend |
| A stuck insect | She runs over and bites it (gnat, moth, butterfly) or wraps it (beetle, wasp) |
| A wasp she is wrapping | Cut it loose |
| A bitten or wrapped insect | Eat it there |
| The leaf, while she is beside a bitten or wrapped insect | Carry it home and eat it there. A second click drops the job and runs |
| Her, or press Space | Drop. Again to climb back |
| Portia | One jolt of the web. Keep going until it leaves |
| A male | She runs after him and eats him |
| Before dawn; the leaf during the sticky spiral | Build faster or slower; stop building early |
| At dusk, the center | Eat the web |
| At dusk, the leaf she is in | Lay eggs if she has mated, click again to stop, then again to sleep |

Bitten insects are wound in silk right after the bite. That is only drawn: a bite already holds them, so it costs no time or energy.

She can no longer bite a wasp by mistake, because she chooses.

### Building

1. Click one of three places. Each differs in how many insects pass, how much wind it gets, and how exposed it is.
2. Choose the size.
3. She builds: bridge line, frame, spokes, a wide temporary spiral from the hub outward, then the sticky spiral from the outside in. She removes the temporary spiral as she goes.
4. Last, she runs the signal thread to the leaf.

One click speeds the build up, and another slows it down. Stopping early is allowed and saves energy, but leaves a thinner web.

### Moving

* Click a place and she takes the shortest path along unbroken threads and twigs. No path means she cannot go there.
* If a thread on her route breaks, she finds another route. If the thread under her breaks, she hangs from her safety line and climbs back.
* She moves quickly on spokes and slowly across the sticky spiral.
* She has weight, so the web dips where she stands.

### Waiting: hub or leaf

| | Hub | Leaf |
|---|---|---|
| What you know | You see prey land and where | You feel it: strength and rhythm on the signal thread, not what it is |
| Time to reach prey | Short | Longer |
| Bird | Can take her | Cannot see her |
| Mud dauber | Can find her, even keeping still | Cannot find her |
| Portia | Can reach her | Can reach her |

From the leaf the web is dimmed and softly out of focus, and stuck prey is drawn only as shaking silk. Sound and a pulse along the signal thread carry the rest. A steady light buzz suggests a gnat, bursts suggest a moth, and slow heavy pulls suggest a beetle or the wasp.

### Prey

Click stuck prey to send her. There are three choices:

* **Wrap:** safe for her, slower. Best for beetles, and the only safe way to take the wasp.
* **Bite:** quick. Best for moths and butterflies, which shed their scales and slip free. Biting an unwrapped wasp gets her stung, which costs 25 energy. A butterfly's bite and winding together take 2.5 seconds, the longest of any insect she bites. Its wings need the silk, which goes on as she works.
* **Slipping:** when the web swings prey out of her reach, she loses 3 ticks of work for each tick away. It used to start over from nothing.
* **Cut loose:** loses the prey and a little silk, but ends the damage at once.

Prey nobody reaches bites through the silk or escapes, as in the duel. Wrapped prey stays in the web. Eating takes a few seconds, during which she cannot do anything else. She can carry one bundle to the leaf and eat it there in safety.

### The bird

1. **Warning:** birdsong stops and a shadow crosses, 2.4 seconds ahead (4.5 the first time).
2. **Look:** it perches in view for 4 to 8 seconds.
3. **Strike:** if it has noticed her, it dives and follows her. If it misses, it comes round again, up to three dives, each faster, unless she has hidden.

No text or bar announces it. The player reads the birdsong, the shadow, the wingbeats, and the bird's head, which steadies on her as it notices.

Its attention rises the whole time she is in the open, much more when she moves, and falls only in the leaf. She can:

* **Run to the leaf** if there is time
* **Drop** or climb once the dive has begun, which dodges it. Hanging there beforehand does not
* **Shake the web** to blur herself. Slows the bird's attention but does not stop it
* **Keep still**, which only buys time

A bird that strikes and misses tears a hole in the web. Birds spot a large web sooner and a small one later.

### Day after day

Each day she survives leads to a harder one. Death ends the run, and day 6 is always her last (see How it ends). If she left eggs, the hatching follows. The core can still play later days, but the page never asks for them. She wakes with the energy she had left, kept between 45 and 80. The page remembers the most days survived.

### How it ends

On day 6 something kills her however well she plays. The three endings take turns from one life to the next. Each begins about 30 seconds before dusk, once the ordinary hunters have gone, and from then on she can lay eggs in her leaf without waiting for dusk. The rules are in `src/ending.blood`.

* **Freeze.** Frost creeps over the bush, the web, and her. Insects drop, and she slows until she stops, after about 38 seconds in the open or 51 in her leaf
* **Drought.** The bush is dry all day. Insects stop coming, and she loses energy faster every second, a little slower in her leaf
* **Chinese mantis.** It stalks across the web toward her wherever she is. The leaf and the line don't stop it. After 45 seconds it rushes

There is no text warning. The birdsong stops, and the picture shows the rest.

Three limits of the evidence behind the ending cards. Warming mostly makes first frosts later, and its link to cold snaps is disputed. The effect of drought on orb weavers is little studied. The freeze and drought cards leave these two out, to keep the message simple. The Chinese mantis is introduced, but only some experts call it invasive.

For testing only, `life.html?last=freeze`, `?last=drought`, and `?last=mantis` skip to the last afternoon and save nothing.

The three last-day cards leave out how orb weavers survive it, since she can't. The mantis card adds a part on what invasive species do to local wildlife: global extinctions, Guam's birds, and Atlanta's orb weavers. It says plainly that this mantis is a mild case.

The hatching scene picks up where the ending left off. After a freeze the bush starts icy, and after a drought it starts withered. After any other death it starts in autumn.

**One home for life.** She chooses the place and her species on day 1 only. The same seed then grows the same bush, leaf, and web shape every day, so her egg sacs stay where she hung them. Weather, insects, and hunters are drawn anew each day. A new web never costs more than 65% of the energy she wakes with. When she is short, it's the same web in thinner, cheaper silk.

**The web fits the screen.** On an upright screen she builds a true tall web (`src/tall.blood`), up to 2.4 times as high as wide. It isn't a stretched round one: the sticky rows keep the same gap everywhere, the spokes meet the frame at even steps, and extra rows fill the space above and below. The branches stay close to the web, so it fills about 70% of a phone's width and 75% of its height. The shape is chosen from the window when she settles on day 1 and kept for life. On a wide screen it's the round web as before. In 36 scripted lives each, she lasted 4.8 days on average with a round web and 5.1 with a phone's.

**The three places look different.** Open gap: pale sky, a far meadow, bare twigs, grass. Hedge edge: leafy and green. Deep bramble: dark crossing canes, thorns, dense leaves, berries. They also play differently: insects come 1.35, 1, and 0.7 times as often, birds notice her 1.35, 1, and 0.65 times as fast, and wind is strongest in the gap.

Butterflies are 10, 5, and 1 in every hundred daytime insects in the gap, hedge, and bramble.

**Screens, not dialogs.** The title, new-day, and ending screens are serif lettering over the live bush, with no boxes or form buttons. Choosing a place changes the scene behind the words. Web sizes are small drawn webs. Screens fade in and out, unless the system asks for less motion.

**Three spiders instead of three web sizes.** Core field `size` now holds the kind: 0 `SPINY`, 1 `CROSS`, 2 `GARDEN`. All rules are arrays by kind at the top of `src/life.blood`. Each is drawn in code (`uTeam` 3, 1, 4 in `web/scene.js`), and the start screen paints all three at one scale.

| | Spinybacked orbweaver | Cross orbweaver | Yellow garden spider |
|---|---|---|---|
| Web | small, 15 energy, silk tufts | medium, 25 | large, 38, zigzag |
| Birds | half the time spit her out, for 12 energy | | see her 15% faster, but shaking hides her better |
| Mud dauber | | | makes her out 35% slower |
| Wrapping time | 20% longer | | 25% shorter |
| Energy used | 15% less | | 15% more |
| Eggs for the same energy | 0.6 | 1 | 2.4 |

Real basis: [spinyback size, spines, up to 260 eggs, nightly web](https://uwm.edu/field-station/bug-of-the-week/bug-othe-week-spinybacked-orbweaver-a-spider-for-snowbirds/); [garden spider size, colors, web](https://extension.psu.edu/yellow-garden-spider) and [its several hundred to a thousand or more eggs](https://content.ces.ncsu.edu/black-and-yellow-garden-spider); [zigzags and mud daubers](https://ideaexchange.uakron.edu/biology_ideas/155), which studied the closely related banded garden spider; [cross orbweaver markings, signal thread, daily web](https://animaldiversity.org/accounts/Araneus_diadematus/). Invented for play: the exact numbers, and a leaf shelter for all three. The sources describe no shelter for the spinyback or the garden spider. That spines put off birds is a field observation, not a tested result.

The start screen has no how-to or options. Hints in play teach the controls, and M mutes. `node tools/same_day.mjs` checks that the browser and native builds still agree.

| Day | Hunters |
|---|---|
| 1 | The bird, slow to notice |
| 2 | Portia joins |
| 3 | The mud dauber joins, once, around midday |
| 4 | The mud dauber up to twice. Portia up to twice in deep bramble |
| 5 | All three at full strength, the mud dauber up to three times |
| 6 | Her last day. Fewer insects, higher energy costs, sharper and more frequent hunters |

In 36 scripted lives, a spider that missed about one warning in seven died on days 1 to 5, mostly 2 to 4: 17 to the bird, 11 to Portia, 8 to the mud dauber. Three perfect ones starved on days 12, 16, and 24.

### The ending card

`web/endings.js` notes what she was doing as each hunter came, then explains the death in four parts: what happened, what could have saved her, how it works in real life, and how orb weavers survive it. The biology must have a source, and the card links to it. Bird facts come from the abstract of [Gunnarsson 2007](https://bioone.org/journals/the-journal-of-arachnology/volume-35/issue-3/RT07-64.1/Bird-Predation-On-Spiders-Ecological-Mechanisms-And-Evolutionary-Consequences/10.1636/RT07-64.1.full). Hunger facts come from [McNett and Rypstra 1997](https://archive.org/download/biostor-214688/biostor-214688.pdf), read in full, which found no significant effect of extra food on survival. Mud nest facts come from a search extract of the [University of Florida's page](https://ask.ifas.ufl.edu/publication/IN1478).

### The mud dauber

A black wasp that stocks her nest with live, paralyzed spiders. She is the main reason for the leaf. Her rules are in `src/dauber.blood`.

1. **Hum:** the only warning. It swells as she flies in, about 2 seconds before she reaches the web. No text.
2. **Search:** for 10 to 15 seconds she flies over the middle of the web and the space below it. She notices a moving spider within half a second and a still one more slowly, but only when close.
3. **Chase:** she hovers a quarter of a second, then flies at her faster than she can run. Dropping does not shake her off.

At full strength she comes first within 24 seconds of the morning, then up to twice more, never with a bird or Portia.

| Scripted spider, 36 days each | Survived | Bird | Mud dauber |
|---|---|---|---|
| Keeps still in the open | 2 | 7 | 27 |
| Drops and hangs | 23 | 4 | 9 |
| Runs only once the mud dauber has found her | 0 | 0 | 36 |
| Goes to the leaf at the first sign | 36 | 0 | 0 |

### The male and the eggs

Eggs are the score. Days survived come second.

* **He comes on day 4.** After that he comes on about 60% of days, or 25% once she has mated. He waits for a gap between hunters, and tries again if one scares him off before they mate.
* **His sign is a long shiver, then a rest,** about 1.4 seconds of each. Portia's beat is even. From the leaf he is only felt.
* **Let him come:** keep still at the center. She is in the open for about 11 seconds.
* **Eat him:** click him, near or far, before or after mating. She runs after him, and he is worth 12 energy. He bolts when he sees her coming, but some males are warier than others. In 108 scripted hunts she caught him 101 times. Eaten before they mate, he leaves her without eggs, and another male may not come for days.
* **Ignore him:** after 25 seconds he starts to steal stuck insects. Prey also comes more slowly while he is there.
* **Laying:** once she has mated, click the leaf she is in at dusk to start, and again to stop. Each point of energy makes 10 eggs, and she must keep 12. After laying she can wake with as little as 25 energy, instead of 45.

Measured with scripted spiders:

* On 40 fourth days he always came. A spider that hid from hunters and waited for him mated on 30.
* On 30 fourth days when she ignored him, he turned thief on 26 and took 30 insects.
* Whole lives of a spider that misses one warning in twenty (6 lives each, so only a rough guide):

| Energy she keeps when laying | Average eggs | Average last day |
|---|---|---|
| Never mates or lays | 0 | 6.2 |
| 45 | 504 | 5.8 |
| 30 | 624 | 5.3 |
| 12 | 850 | 5.3 |

What is real, from abstracts and summaries, not full papers: males [send a shudder that delays her attack](https://phys.org/news/2013-12-shudder-action-male-spider.pdf), females of one species [caught less while a male courted](https://www.doi.org/10.1007/s00265-002-0460-8), males of another [steal prey from the female's web](https://sicb.org/?p=24499), and a cobweb spider [can lose over half her weight making her first egg sac](https://link.springer.com/10.1007/s00265-020-02890-5).

What is invented: his timing, the numbers above, laying again every night, one mating lasting for life, and the thief and the suitor being one species.

### Spring

Drawn by `web/spring.js` from the time since it began. It never touches the rules.

* **Sacs stay.** Each clutch hangs below her leaf on every later day of that life. Six are drawn at most.
* **After her death,** if she left eggs, the ending card's button leads to about 30 seconds of autumn, snow, spring, and hatching. A click skips to the end.
* **Recorded sounds:** gnat, beetle, wasp, and mud dauber wings, birdsong (hermit thrush), and the alarm call (American robin) are real recordings. Moth and butterfly flutters and everything else are made in code. If a file fails to load, a sound made in code plays instead. Sources are in `tools/sounds/SOURCES.md`.
* **Birdsong:** it breaks off mid-phrase when the robin or the mud dauber comes, so silence stays the warning.
* **Stereo:** wing sounds follow each insect across, and the edges of the picture are the far left and right.
* **Music:** `web/music.js` plays a tune written in code, a music box over soft chords in D major. Its bars match the scene: sparse in winter, climbing in the thaw, upbeat from the hatching on, and a last chord as the scene ends. Skipping fades it out. A bigger family sparkles more.
* **More eggs, more young:** 10 to 150 are drawn, by the square root of the eggs.
* **Real:** [the adults die in autumn, the eggs last the winter in their silk](https://uwm.edu/field-station/bug-of-the-week/big-orb-weaving-spiders/), and the young [drift off on threads](https://en.wikipedia.org/wiki/Ballooning_(spider)). Some species hatch in autumn and wait inside the sac.
* **Invented:** the sac moving with her to each new web, every egg sac surviving, and the young being drawn larger than life. Their golden color is from memory.
* **Next, if wanted:** playing on as a daughter.

### Portia

A jumping spider that hunts other spiders. The bird punishes being seen; Portia punishes trusting what you feel. Her rules are in `src/portia.blood`.

1. **Arrive:** she comes in where silk meets a branch, on the far side from the leaf. Once a day, or up to twice in deep bramble. She stays away while a bird is about or due, and leaves if one comes.
2. **Pluck:** for 4.5 seconds she only plucks, playing a gnat or a beetle. From the leaf she reads as "Something small" or "Something heavy".
3. **Creep:** then she comes closer. She moves about twice as fast while something else shakes the web: stuck prey, a strong gust, or the orb weaver walking or working.
4. **Crouch and pounce:** within reach she crouches for 0.75 seconds, then pounces. The leaf is no protection.

**Telling her from prey:** her beat is perfectly even, where real prey is uneven, and her place slowly changes.

**Answers:** tap her again and again. Each tap is one jolt of the web, and she lets go after 8 to 13. Whenever the web goes still she wins back nerve worth two jolts a second, so stopping undoes the work. Taps closer than a tenth of a second count as one. She can't creep during a jolt, but once she crouches there is rarely time to finish, so drop then. Or walk out of reach. She also gives up after 45 seconds.

In scripted play it took about 1.8 seconds at 6 taps a second, 2.8 at 4, 4 at 3, and 8.5 at 2. Two taps a second begun only when she is close is too slow, and she pounces (measured with a slightly less stubborn Portia).

From arrival to crouch took 11 to 21 seconds with the orb weaver at the center, and at least 23 in the leaf. In 54 scripted days each, a spider that hid from the bird but ignored Portia was caught 48 times, and one that shook and dropped was never caught.

## What the research says

Checked on 2026-12-28 from search summaries, not the full papers, so treat these as good leads rather than settled facts.

| Fact | In the game | Source |
|---|---|---|
| Frame and spokes come first, then a wide temporary spiral that is removed while the sticky one goes down | Followed | [Zschokke 1993](https://conservation.unibas.ch/team/zschokke/pdf/zschokke1993bas.pdf) |
| Signal threads carry vibrations to the retreat and serve as the walkway back | Followed. The study was mainly on a sector web spider, not a classic orb weaver | [Oxford study, Phys.org](https://phys.org/news/2015-12-spider-threads-reveal-remote-secrets.pdf) |
| How much of an eaten web is reused is disputed: one early estimate says up to 97%, a later one found no more than 32% | A third is returned, the cautious figure | [Townley and Tillinghast 1988](https://www.americanarachnology.org/journal-joa/joa-all-articles/article/download/JoA_v16_p303.pdf/?no_cache=1) |
| *Argiope* bites moths and butterflies first, then wraps them, perhaps because their loose scales let them escape | Bite suits moths | [Psyche study](https://groups.csail.mit.edu/mac/projects/psyche/76/76-487.html) |
| Wrapping first protects her from dangerous prey | Wrap suits beetles and the wasp | [Bombardier beetle study](https://pmc.ncbi.nlm.nih.gov/articles/PMC430279) |
| Orb weavers respond to threats by dropping, moving to the web's edge, keeping still, or shaking the web | All four are choices | [Cushing and Opell 1990](https://www.americanarachnology.org/journal-joa/joa-all-articles/article/download/JoA_v18_p87.pdf/?no_cache=1) |

| Mud daubers hunt orb weavers, react to movement, and follow spiders that drop, searching below the web for 2 to 3 minutes | Followed, but shorter | [Blackledge and Pickett 2000](https://archive.org/download/biostor-214716/biostor-214716.pdf) |
| They often flew within 2 cm of spiders without reacting | Softened: in the game a still spider is found more often | Same study |
| One tore at a spider's silk retreat, and the spider usually fled out the other end | Left out, so the leaf stays safe | [Eberhard 1970](https://groups.csail.mit.edu/mac/projects/psyche/77/77-243.html) |
| Curled leaves protect leaf-curling spiders from birds and parasitic wasps | The leaf protects her from both hunters | [Australian Museum](https://www.australianmuseum.net.au/Leaf-curling-Spider) |
| *Portia* plucks webs like trapped prey, and lunges when the spider comes to look | Followed | [Wilcox and Jackson 1998](https://www.gwern.net/doc/biology/portia/1998-jackson.pdf) |
| *Portia* moves farther while something else disturbs the web | Followed | [Wilcox, Jackson and Gentile 1996](https://www.gwern.net/doc/biology/portia/1996-wilcox.pdf) |

**Made up for play:** Portia's even beat, that shaking drives her off, her visiting more in bramble, and all her timings. I found no study of how orb weavers defend themselves against her. *Portia* lives in Africa, Asia, and Australia (from memory, not checked), so she would not meet a European robin.

**Also made up:** every number on this page, the length of the day, how the bird's attention works, and cutting live wasps loose, for which I found no source. I also found no study comparing the catch or the danger at the hub with that at a leaf, so that trade-off is a sensible guess.

## What we keep and what is new

| Keep | Change | New |
|---|---|---|
| Thread physics, breaking, and mending | `spin`: one larger web, laid in the real order with a temporary spiral | Paths along threads |
| Insect flight, sticking, biting, and escaping | Spider movement: today she glides in a straight line | Energy and the clock |
| Wind, visuals, sound engine | Wrapping: add bite, cut loose, eat, and carry | Leaf and signal thread |
| Exact replay from seed and inputs | Camera and page: one web, no turns | Bird and wasp |

The simulation stays in Blood with no clock or outside randomness. Clicks are logged with their tick, so a day replays exactly. New code goes in new files, and the duel's rules, bot, and tests are removed only once the new game no longer uses anything from them.

## Build order

Finish and test each step before starting the next.

1. **Walk.** One web, one spider. Click anywhere and she walks there along threads, reroutes around breaks, and drops and climbs back when her thread snaps. *Play it: does moving her feel good?*
2. **Build.** The real order, strand by strand, with three places and three sizes. *Is the build pleasant to watch?*
3. **Hunt.** Prey arrives on its own. Wrap, bite, cut loose, eat, carry. Energy bar.
4. **Hide.** The leaf, the signal thread, and hunting by feel. *Can you tell a gnat from a beetle without seeing it?*
5. **Bird.** Warning, attention, strike, and the four ways to avoid it. *Is hub against leaf a real choice?*
6. **A whole day.** Light from dawn to dusk, the wasp, eating the web, and the result.

Steps 1, 4, and 5 carry the risk. If hunting by feel or the bird doesn't work, we change the design there before finishing the day.

## Tests

* She is always on an unbroken thread, a twig, the leaf, or her safety line
* Every route uses only unbroken threads, and one is found whenever one exists
* A finished web has no temporary spiral left, and every thread connects to an anchor
* Energy changes only through listed actions, and never passes 100
* The bird never takes her in the leaf, and never strikes without its full warning
* Same seed and same clicks give the same day, bit for bit
* Balance, with three scripted spiders over many seeds: always at the hub, always in the leaf, and one that moves between them. The third should do best.

## Risks

* **Real spiders mostly wait.** If the day drags, shorten it or bring more prey before adding features.
* **Death by bird may feel unfair.** The warning must be readable every time. If it still feels bad, the first strike costs a leg instead of the day.
* **Larger webs cost more to simulate.** Check the speed of the largest web in step 2.
* **Blood is still early.** The compiler stays at 0.0.26.

## Later, if the day is fun

A growing spider with molts, seasons, rain and dew, and a daughter who carries on after her mother dies.

## On a phone

- **Installing:** the published site can go on the home screen and opens full screen. The manifest, icon and worker are in `web/app/`, and `tools/site.py` adds them to the site. The local copy never uses the worker, so edits show at once. The start screen offers it on phones only.
- **Offline:** the worker keeps every file. Its version comes from the files, so a phone fetches the game again only after a change, and shows it the next time the game opens.
- **Losing the graphics:** `web/steady.js` stops the day, asks for the graphics back, and rebuilds the scene with fewer pixels. If the page itself is shut down, she returns to the start of that day.
- **Speed:** the soft background is stirred at a third of the size. Phones draw at most 1.1 million pixels, store them in half the space, and drop the resolution when frames come too slowly.
- **Even motion:** each frame gets the nearest whole number of simulation steps. Rounding down gave 1, 2 or 3 at random on browsers that round their clock to whole milliseconds. The page writes to its text only when something changed.
- **The view from the leaf:** the blur reads a small, softened copy of the picture 20 times, not the full picture 40 times.
- **Wind:** what you see and hear is softer than the core's own wind, and depends on her home: most in the open gap, less at the hedge edge, least in the bramble. Insects and silk still feel the core's wind.
- **Notes:** the musical notes play at 10% of their first level, about as loud as the birdsong, and the note an insect makes as it lands is cut to a fifth. The beats she feels from her leaf, from struggling insects, Portia, or the male, play at a fifth to a half of their first level, the thud of a landing insect at about a third to a half, and the hatching tune at 35%. They are the only sign of what is out there, so they stay just above the birdsong.
- **Creatures:** tracing them in 3D for every pixel of every frame was the heaviest drawing. On a phone, `web/stand.js` paints each one into a small picture that moves with it, and repaints about two per frame. Each kind has its own small program, prepared on the start screen, since a first use can hold up a phone long enough for the browser to cut off the graphics.
- **Failure reports:** `web/steady.js` logs what the graphics did, and the error screen can copy it. It stays on the device otherwise.
- **Sound:** the page asks to play as media, so an iPhone's silent switch should not mute it, and any tap wakes sound that a call or locked screen stopped.
- **Opening:** three steps, the title, her home, then her kind, with Back and Next in one place. Later days have a single screen. The breeze and birdsong start with the first tap.
- **Endings:** the title stays at the top and the button at the bottom, and the story scrolls between them.
