// How a day ended: what happened in this one, what might have changed it, and what happens to real orb weavers.
// The biology only says what a source in LIFE.md supports.

const BIRD = { WARNING: 1, WATCHING: 2, STRIKING: 3 }, WASP = { QUIET: 0, COMING: 1, SEARCHING: 2, CHASING: 3 }, PORTIA = { GONE: 0, STALKING: 1, CROUCHING: 2 };

export const newTale = () => ({ last: null, leaf: 0, open: 0, shook: 0, bird: null, wasp: null, portia: null });

/** Note what led up to this moment. Call it after each step, before a new day replaces the old one. */
export function follow(tale, { s, w, q, m, hidden, phases }) {
  const was = tale.last, dt = was ? Math.max(0, s.tick - was.tick) / 120 : 0, out = s.phase === phases.DAY;
  const doing = s.shaking ? "shaking the web" : w.hanging ? "hanging on her line" : s.doing && s.work > 0 ? "busy with prey" : w.moving ? "walking" : "keeping still";
  if (out) { if (hidden) tale.leaf += dt; else tale.open += dt; if (s.shaking) tale.shook += dt; }
  if (s.bird === BIRD.WARNING && was?.bird !== BIRD.WARNING) tale.bird = { from: s.tick, moved: 0, still: 0, seen: null, wasHidden: hidden, left: false };
  const b = tale.bird; if (b && s.bird) {
    if (hidden) b.wasHidden = true; else if (b.wasHidden) b.left = true;
    if (s.bird === BIRD.WATCHING && !hidden) { if (doing === "keeping still" || doing === "hanging on her line") b.still += dt; else b.moved += dt; }
    if (s.bird === BIRD.STRIKING && was?.bird !== BIRD.STRIKING) { b.seen = was?.doing ?? doing; b.dives = s.dives; }
  }
  if (m.state === WASP.COMING && was?.wasp !== WASP.COMING) tale.wasp = { from: s.tick, found: null, seen: null, dropped: false, ran: false, wasHidden: hidden, left: false };
  const f = tale.wasp; if (f && m.state) {
    if (hidden) f.wasHidden = true; else if (f.wasHidden) f.left = true;
    if (m.state === WASP.CHASING) { if (was?.wasp !== WASP.CHASING) { f.found = s.tick; f.seen = was?.doing ?? doing; f.dropped = f.ran = false; } else { if (doing === "hanging on her line" && f.seen !== doing) f.dropped = true; if (doing === "walking" && f.seen !== doing) f.ran = true; } }
  }
  if (q.state === PORTIA.STALKING && !was?.portia) tale.portia = { from: s.tick, x: w.x, y: w.y, shook: 0, walked: 0, guise: q.guise };
  const p = tale.portia; if (p && q.state) { if (s.shaking) p.shook += dt; if (was) p.walked += Math.hypot(w.x - was.x, w.y - was.y); p.hidden = hidden; }
  tale.last = { tick: s.tick, bird: s.bird, wasp: m.state, portia: q.state, doing, x: w.x, y: w.y };
}

const secs = n => { const r = Math.max(1, Math.round(n)); return `${r} second${r === 1 ? "" : "s"}`; }, cap = t => t[0].toUpperCase() + t.slice(1);
const LINKS = {
  frost: ["South Dakota State, on garden spiders and frost", "https://extension.sdstate.edu/black-and-yellow-garden-spiders"],
  later: ["NC State, on shifting frost dates", "https://newhanover.ces.ncsu.edu/2025/11/first-last-frost-dates-are-drifting-what-does-it-mean-for-gardeners/"],
  thirst: ["Drought.gov, on heat and drought", "https://www.drought.gov/news/new-research-finds-rising-heat-driving-western-us-droughts-2024-11-08"], swiss: ["Nyffeler and Bonte 2020, on vanishing garden spiders", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7240396/"],
  ipbes: ["IPBES, on invasive species and extinctions", "https://www.eurekalert.org/news-releases/1000413"], guam: ["Guam's lost birds and its spiders", "https://www.eurekalert.org/news-releases/545875"], joro: ["Joro spiders and native orb weavers in Atlanta", "https://mdpi.com/2075-4450/16/5/443"],
  mantis: ["Wikipedia, on the Chinese mantis", "https://en.wikipedia.org/wiki/Chinese_mantis"], eaten: ["Missouri Department of Conservation, on what eats garden spiders", "https://mdc.mo.gov/discover-nature/field-guide/black-and-yellow-garden-spider"], plots: ["A field experiment with mantises and spiders", "https://pubmed.ncbi.nlm.nih.gov/28313902"],
  orbYear: ["Wisconsin field station: big orb weavers", "https://uwm.edu/field-station/bug-of-the-week/big-orb-weaving-spiders/"], balloon: ["How spiders balloon", "https://en.wikipedia.org/wiki/Ballooning_(spider)"],
  birds: ["Gunnarsson 2007, on birds and spiders", "https://bioone.org/journals/the-journal-of-arachnology/volume-35/issue-3/RT07-64.1/Bird-Predation-On-Spiders-Ecological-Mechanisms-And-Evolutionary-Consequences/10.1636/RT07-64.1.full"],
  defend: ["Cushing and Opell 1990, on orb weavers' defenses", "https://www.americanarachnology.org/journal-joa/joa-all-articles/article/download/JoA_v18_p87.pdf/?no_cache=1"],
  leaf: ["Australian Museum, on leaf-curling spiders", "https://www.australianmuseum.net.au/Leaf-curling-Spider"],
  wasps: ["Blackledge and Pickett 2000, on mud daubers and orb weavers", "https://archive.org/download/biostor-214716/biostor-214716.pdf"],
  nest: ["University of Florida, on mud daubers", "https://ask.ifas.ufl.edu/publication/IN1478"],
  portia: ["Jackson and Wilcox 1998, on Portia", "https://www.gwern.net/doc/biology/portia/1998-jackson.pdf"],
  smoke: ["Wilcox, Jackson and Gentile 1996, on Portia", "https://www.gwern.net/doc/biology/portia/1996-wilcox.pdf"],
  food: ["McNett and Rypstra 1997, on fed and unfed orb weavers", "https://archive.org/download/biostor-214688/biostor-214688.pdf"],
};

export const YEAR = "Many orb weavers live one year. The frost kills the adults, and only the eggs last the winter in their silk. In spring hundreds of spiderlings come out, let out threads, and drift away. It's a gamble: they can't choose where they land.";
/** The three endings of a life that reached its last day: 0 a freeze, 1 a drought, 2 a mantis. */
export function closing(which, eggs, mated) {
  const after = eggs ? "Nothing could have saved her, but her eggs are safe in their silk." : mated ? "Nothing could have saved her, and she never laid her eggs. Next time, lay them in the leaf as evening comes." : "Nothing could have saved her, and she left no eggs. Next time, let a male near. The first comes on day 4.";
  return [
    { head: "The cold took her.", what: `The temperature fell all at once. Insects dropped out of the air, frost stiffened her web, and she slowed until she stopped. ${after}`,
      real: "The first hard frost kills most adult garden spiders. As the climate warms, that frost is mostly coming later: in Wilmington, North Carolina, by nine days over 75 years. Climate change makes the weather more unpredictable for wildlife, and makes it harder for them to survive.",
      links: ["frost", "later"] },
    { head: "The drought took her.", what: `The bush dried out, the insects stopped coming, and her strength drained away faster than she could replace it. ${after}`,
      real: "A real drought takes weeks or months, not an evening. Warmer air pulls more water from the land, which accounted for 61% of the severity of the western US drought of 2020 to 2022. Climate change is making droughts more common and less predictable. By 2019 the cross orb weaver had almost vanished from places in Switzerland where it was once common, and researchers blame a lack of prey.",
      links: ["thirst", "swiss"] },
    { head: "Caught by a Chinese mantis.", what: `It came through the branches and followed her wherever she went. Neither her leaf nor her line could keep it off. ${after}`,
      real: "The Chinese mantis reached Philadelphia by accident in 1896. At up to 11 centimeters it's the largest mantis in North America, and some experts call it invasive, though its overall effect may be small. Mantises do eat garden spiders and their egg cases. In field experiments, small hunting spiders left plots where young Chinese mantises were released.",
      links: ["ipbes", "guam", "joro", "mantis", "eaten", "plots"],
      wider: "This mantis is a mild case. Others are devastating. Invasive species have played a part in 60% of the world's recorded animal and plant extinctions, and were the only cause of 16%. On Guam, one introduced snake had wiped out 10 of the 12 native bird species by the 1980s. With so few birds left to eat them, spiders there became up to 40 times as common as on nearby islands. Orb weavers can lose too. As the introduced Joro spider spread through Atlanta's forests from 2022 to 2024, native orb weavers fell by about 40% a year, though the study can't prove the Joro caused it." },
  ][which];
}

/** The four parts of the ending card. `real`, `wider`, and `survive` are missing when she lived. */
export function explain(fate, tale, s, meals) {
  const at = tale.last?.tick ?? 0;
  if (fate === 0) return { head: "You lived.", what: "She's safe in her leaf until tomorrow night." };
  if (fate === 3) return { head: "You lived, just.", what: "Dark fell while she was still in the open. The cold night cost 15 energy." };
  if (fate === 1) {
    const ate = meals.reduce((a, b) => a + b, 0), idle = tale.open + tale.leaf, spent = Math.round(s.spent);
    const why = ate === 0 ? `She never ate. ${s.slipped ? `${s.slipped} insect${s.slipped === 1 ? "" : "s"} got away before she could.` : "Nothing she caught was eaten."}` : s.slipped > ate ? `She ate ${ate}, but ${s.slipped} got away.` : `She ate ${ate}, but it wasn't enough to cover what she spent.`;
    const top = tale.shook > 15 ? `Shaking the web for ${secs(tale.shook)} used a lot of energy. Shake only while something is close.` : ate === 0 || s.slipped > ate ? "Go to stuck prey sooner, before it works loose. Bite gnats and moths at once, because wrapping takes longer." : spent > 32 ? "Let small tears be, and eat the old web at dusk. Silk was her biggest single cost." : tale.leaf < idle * 0.3 ? "Rest in the leaf when nothing is stuck. It uses half the energy." : "Go for beetles and butterflies, which are worth the most.";
    return { head: "She starved.", what: `Her energy ran out. ${why} Silk cost her ${spent} energy.`, better: top,
      real: "Real orb weavers don't starve in a day. They burn energy slowly and can go a long time without food.",
      survive: "They move house. In one field study, fed spiders stayed at a web site about 12 days, and unfed ones about 9, moving more often. Many also eat their old web to reuse the silk.", links: ["food"] };
  }
  if (fate === 2) {
    const b = tale.bird ?? {}, time = secs((at - (b.from ?? at)) / 120), what = [];
    what.push(`A robin's shadow crossed ${time} before the end.`);
    what.push(b.left ? "She had been hidden, but she came out while it was still there." : "She stayed in the open.");
    what.push(b.moved > b.still ? "It noticed her mostly because she was moving." : b.seen === "hanging on her line" ? "She was hanging on her line, but it could still see her there." : "She kept still, which slowed it down, but it had time to look.");
    if (b.dives > 1) what.push(`She dodged ${b.dives === 2 ? "one dive" : "two dives"}, and it came round again faster.`);
    return { head: "Taken by a bird.", what: what.join(" "), better: b.left ? "Stay in the leaf until the birds start singing again." : "Go to the leaf as soon as the birdsong stops. If she's caught out, drop or climb just after the dive begins, then hide before the next one.",
      real: "Birds are a major danger to spiders. A review of 17 field experiments, mostly in forests, found that birds often changed spider numbers, and they tend to pick off the biggest ones.",
      survive: "When disturbed, orb weavers drop on a line, run to the edge of the web, keep still, or shake the web. Some spend the day in a curled leaf, feeling the web through a thread.", links: ["birds", "defend", "leaf"] };
  }
  if (fate === 5) {
    const f = tale.wasp ?? {}, what = [`You could first hear its hum ${secs((at - (f.from ?? at)) / 120)} before the end.`];
    what.push(f.left ? "She had been hidden, but she came out while it was still searching." : "She stayed out of her leaf.");
    what.push(f.seen === "keeping still" ? "She was keeping still, so it took longer to notice her, but it passed close enough." : f.seen === "hanging on her line" ? "It searched below the web and found her on her line." : `It noticed her ${f.seen ?? "moving"}, and movement catches its eye.`);
    if (f.dropped) what.push("She dropped, and it followed her down."); else if (f.ran) what.push("She ran, but it flies faster than she can walk.");
    return { head: "Taken by a mud dauber.", what: what.join(" "), better: f.left ? "Stay in the leaf until the hum has faded away." : "Go to the leaf at the first hum. Once it has found her, it's usually too late.",
      real: "The wasp's sting paralyzes a spider without killing it. She seals it in a mud cell with others, sometimes 25 or more, and her young eats them alive.",
      survive: "Dropping is an orb weaver's most common answer, but one kind of mud dauber is good at finding spiders that drop. Others run to the edge of the web and freeze. Mud daubers often fly right past a spider that keeps still.", links: ["wasps", "nest"] };
  }
  const p = tale.portia ?? {}, what = [`Portia came onto the web ${secs((at - (p.from ?? at)) / 120)} before the end, plucking it like ${p.guise === 0 ? "a gnat" : "a beetle"}.`];
  what.push(p.hidden ? "She was in her leaf, which doesn't keep Portia out." : p.walked > 0.5 ? "She moved about while it was there, and her own footsteps hid its approach." : "She stayed where she was, and it crept up to her.");
  what.push(p.shook > 0.3 ? `She shook the web for ${secs(p.shook)}, but not for long enough.` : "It crouched for a moment, then pounced.");
  return { head: "Caught by Portia.", what: what.join(" "), better: "Listen for a beat that is too even and slowly changes place. Keep clicking or tapping Portia until it lets go, because it steadies itself when you stop. Once it crouches, drop.",
    real: "Portia is a real jumping spider that eats other spiders. It plucks their webs like a trapped insect, repeats whatever works, and lunges when the owner comes to look. It creeps closer while wind or something else shakes the web.",
    survive: "How orb weavers defend themselves against Portia seems to be little studied. The trick is risky for Portia too, because a big spider may attack it.", links: ["portia", "smoke"] };
}
export const source = key => LINKS[key];
