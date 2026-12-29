// The page for one day as an orb weaver. It draws what the core says and passes on orders.
import { loadCore, openLife, ticker, DO, NONE, FRAME, RADIAL, SPIRAL, TEMP, SIGNAL, TWIG, BUILDING, DAY, DUSK, NIGHT, AWAY, WARNING, WATCHING, STRIKING, LEAVING, ABSENT, COURTING, NEARING, MATING, THIEVING, FLEEING, QUIET, COMING, SEARCHING, CHASING, GOING, GONE, STALKING, CROUCHING, RETREATING } from "./core.js";
import { openSpider } from "./scene.js";
import { openSteady, note as logged, report, troubled } from "./steady.js";
/** Show what went wrong, with the details ready to copy or screenshot. */
function fail(text, problem) { const box = document.getElementById("trouble"); box.hidden = false; box.firstElementChild.textContent = text; document.getElementById("details").textContent = report(problem); for (const id of ["details", "copy", "retry"]) document.getElementById(id).hidden = false; }
async function copy(button) { const text = document.getElementById("details").textContent || report(); try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { document.getElementById("details").textContent = text; button.textContent = "Couldn't copy. Take a screenshot instead."; } }
import { openSound } from "./sound.js";
import { newTale, follow, explain, closing, YEAR, source } from "./endings.js";
import { openSpring, sacsAt, stalks } from "./spring.js";
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(Math.max(v, a), b), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GNAT = 0, MOTH = 1, BEETLE = 2, BUTTERFLY = 3, WASP = 4;
const NAMES = ["Gnat", "Moth", "Beetle", "Butterfly", "Wasp"], FEELS = ["Something small", "Something fluttering", "Something heavy", "Something fluttering", "Something heavy"], FOOD = [2, 6, 14, 10, 12], SIZE = [1.7, 1.25, 1.2, 1, 1.15];
const MORNING = 7200, DAYLONG = 18000, DUSKLONG = 3600, REFUSED = ["", "Nothing to hold on to there.", "She can't get there. No silk leads that way.", "Not now.", "She's already carrying something. Eat that first."];

/** Light through the day: color, where the sun is, and how much dew is left. */
const HOURS = [[0, [0.34, 0.46, 0.74], [-0.62, 0.10], 1], [0.10, [0.62, 0.62, 0.80], [-0.55, 0.18], 1], [0.17, [1.10, 0.90, 0.74], [-0.42, 0.30], 1], [0.34, [1.12, 1.05, 0.96], [-0.18, 0.42], 0.45], [0.50, [1.10, 1.08, 1.04], [0.05, 0.46], 0],
  [0.74, [1.14, 1.02, 0.86], [0.30, 0.38], 0], [0.88, [1.16, 0.80, 0.54], [0.50, 0.22], 0], [0.95, [0.72, 0.50, 0.56], [0.60, 0.10], 0], [1, [0.26, 0.31, 0.52], [0.66, 0.02], 0.2]];
function skyAt(t) {
  let i = 1; while (i < HOURS.length - 1 && HOURS[i][0] < t) i++;
  const [a, b] = [HOURS[i - 1], HOURS[i]], k = smooth(a[0], b[0], t); return { tint: a[1].map((v, n) => mix(v, b[1][n], k)), light: a[2].map((v, n) => mix(v, b[2][n], k)), wet: mix(a[3], b[3], k) };
}

async function main() {
  const web = await loadCore(), life = openLife(web), sound = openSound(), trouble = text => { $("trouble").hidden = !text; $("trouble").firstElementChild.textContent = text; $("details").textContent = ""; $("copy").textContent = "Copy error details"; for (const id of ["details", "copy", "retry"]) $(id).hidden = true; };
  const scene = await openSteady("scene", { maxNodes: web.maxNodes, maxThreads: web.maxThreads }, { nature: true }, {
    waiting: () => trouble("One moment. Your device paused the graphics."), back: () => trouble(""), gone: blocked => fail(blocked ? "Your browser has turned off the graphics for now. Leave this open and the game will carry on if they come back, or close it and try again in a few minutes." : "Your device won't give the graphics back. Closing other tabs or apps may help.", `lost on day ${run.day}, and not given back`) });
  const canvas = $("view"), g = canvas.getContext("2d"), KINDS = [openSpider(3, 0.066), openSpider(1, 0.078), openSpider(4, 0.094)], stalker = openSpider(2, 0.074), suitor = openSpider(1, 0.046), calmer = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let spider = KINDS[1], s = life.state(), w = life.walker(), playing = false, fast = false, ticks = ticker(), now = 0, last = 0, toastUntil = 0, heard = 70, half = 1.9, home = [], perch = [0, 0], pointer = null, inside = 0, felt = [], beats = new Map(), pops = [], drift = [0, 0], wasBird = AWAY, birdSide = 1, was = {}, daylight = 0, shake = 0, stoppedAt = 0, roundAt = -9, poses = new Map(), tale = newTale(), hunter = 0, q = null, wasQ = {}, he = null, wasHe = {}, heShown = 0, shiveredAt = -9, stepAt = 0, stepTo = [0, 0], lurk = 0, bush = null, spring = null;
  const known = (() => { try { return JSON.parse(localStorage.getItem("weaver-known") ?? "{}"); } catch { return {}; } })();
  /** Say something once per player, the first time it matters. */
  const teach = (what, text) => { if (known[what]) return false; known[what] = true; try { localStorage.setItem("weaver-known", JSON.stringify(known)); } catch { /* it just says it again */ } say(text, 7000); return true; };
  const say = (text, long = 2800) => { $("toast").textContent = text; toastUntil = now + long; };
  const pan = x => sound.panOf(x);

  // The web as drawn has two more nodes and one more thread: her safety line, or the strand she is laying.
  const N = () => web.nodeCount, T = () => web.threadCount; let line = null, dryHere = new Set();
  const silk = { get nodeCount() { return N() + 2; }, get threadCount() { return T() + 1; }, x: i => i < N() ? web.x(i) : line ? line[(i - N()) * 2] : 0, y: i => i < N() ? web.y(i) : line ? line[(i - N()) * 2 + 1] : 0, pinned: i => i < N() && web.pinned(i),
    a: i => i < T() ? web.a(i) : N(), b: i => i < T() ? web.b(i) : N() + 1, kind: i => i < T() ? web.kind(i) : FRAME, broken: i => i < T() ? web.broken(i) || web.kind(i) === TWIG || spring && (now - spring.from) / 1000 > 0.3 + 2.4 * (i * 0.618 % 1) : !line || !!spring, danger: i => i < T() && web.kind(i) !== TWIG && web.kind(i) !== SIGNAL ? web.danger(i) : 0, dry: i => i >= T() || web.kind(i) === TEMP || web.kind(i) === SIGNAL };

  /** Grow the bush around the branches she can walk on. For show only. */
  function plant(seed) {
    let r = seed * 6271 % 2147483647 || 7; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, branches = [], leaves = [], ends = new Map(), hub = [web.x(web.hub), web.y(web.hub)], retreat = s.leaf;
    const open = s.place === 0, deep = s.place === 2;
    const bough = (x, y, x2, y2, r0, r1, along) => branches.push([x, y, x2, y2, r0, r1, along, rnd() * 40]);
    const leafAt = (x, y, angle, size, z = 0) => leaves.push([x, y, angle, size, clamp(0.12 + rnd() * 0.55 + z, 0, 1), rnd(), 0, 0]);
    /** A short, sharp prickle on a bramble cane. */
    const thorn = (x, y, along, thick) => { const a = along + (rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 0.3), d = 0.055 + rnd() * 0.03; bough(x, y, x + Math.cos(a) * (d + thick), y + Math.sin(a) * (d + thick), 0.011, 0.0015, 0); };
    /** A side shoot that bends as it goes and carries leaves. */
    const shoot = (x, y, angle, long, thick) => { let px = x, py = y, a = angle, run = 0; const parts = Math.max(3, Math.round(long / 0.28)); for (let i = 0; i < parts; i++) { a += (rnd() - 0.5) * 0.42; const d = long / parts, nx = px + Math.cos(a) * d, ny = py + Math.sin(a) * d, k = i / parts, k2 = (i + 1) / parts; bough(px, py, nx, ny, thick * (1 - 0.55 * k), thick * (1 - 0.55 * k2), run); if (deep) thorn(nx, ny, a, thick * 0.55); if (rnd() < (open ? 0.22 : deep ? 0.92 : 0.72)) leafAt(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.6), 0.17 + rnd() * 0.17); px = nx; py = ny; run += d; } };
    let run = 0; const twigs = []; for (let i = 0; i < s.first; i++) twigs.push([web.a(i), web.b(i)]);
    // The arch is drawn as one bending branch through the points she walks between.
    const arch = twigs.filter(([, b]) => b !== retreat), at = n => [web.x(n), web.y(n)], salt = rnd() * 40; for (const [a, b] of twigs) for (const n of [a, b]) ends.set(n, (ends.get(n) ?? 0) + 1);
    arch.forEach(([a, b], i) => { const p1 = at(a), p2 = at(b), p0 = i && arch[i - 1][1] === a ? at(arch[i - 1][0]) : p1.map((v, k) => 2 * v - p2[k]), p3 = arch[i + 1]?.[0] === b ? at(arch[i + 1][1]) : p2.map((v, k) => 2 * v - p1[k]); let last = p1;
      for (let j = 1; j <= 6; j++) { const t = j / 6, q = [0, 1].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)); branches.push([...last, ...q, 0.041, 0.041, run, salt]); if (deep && j % 2) thorn(...q, Math.atan2(q[1] - last[1], q[0] - last[0]), 0.041); run += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; } });
    { const [a, b] = twigs.find(([, b]) => b === retreat); bough(...at(a), ...at(b), 0.018, 0.010, 0); }
    for (const [n, count] of ends) if (n !== retreat) {
      const x = web.x(n), y = web.y(n), out = Math.atan2(y - hub[1], x - hub[0]);
      // Loose ends of the arch run on out of the picture, thicker toward the root.
      if (count === 1) { let px = x, py = y, a = Math.atan2(1.2, x < hub[0] ? -0.55 : 0.55), t = 0.044; for (let i = 0; i < 18; i++) { a += (rnd() - 0.5) * 0.3 + (Math.PI / 2 - a) * 0.12; const nx = px + Math.cos(a) * 0.36, ny = py + Math.sin(a) * 0.36; bough(px, py, nx, ny, t, t + 0.006, i * 0.36); t += 0.006; px = nx; py = ny; } }
      if (rnd() < (open ? 0.45 : 0.8)) shoot(x, y, out + (rnd() - 0.5) * 0.9, (0.7 + rnd() * 1.6) * (open ? 0.6 : 1), (0.026 + rnd() * 0.01) * (open ? 0.7 : 1));
      if (deep) for (const turn of [-0.8, 0.7]) shoot(x + Math.cos(out) * 0.1, y + Math.sin(out) * 0.1, out + turn + (rnd() - 0.5) * 0.5, 0.9 + rnd() * 1.4, 0.022 + rnd() * 0.012);
      if (rnd() < (open ? 0.2 : deep ? 0.95 : 0.6)) leafAt(x, y, out + (rnd() - 0.5) * 1.6, 0.16 + rnd() * 0.12);
    }
    // Grass stands along the bottom of an open gap, below the web.
    if (open) for (let i = 0; i < 46; i++) { let px = (rnd() - 0.5) * 8, py = 2.5 * s.high, a = -Math.PI / 2 + (rnd() - 0.5) * 0.35; const tip = 1.05 * s.high + rnd() * 0.6, bend = (rnd() - 0.5) * 0.22, d = (py - tip) / 6, thick = 0.007 + rnd() * 0.005; for (let k = 0; k < 6; k++) { a += bend; const nx = px + Math.cos(a) * d, ny = py + Math.sin(a) * d; bough(px, py, nx, ny, thick * (1 - k / 7), thick * (1 - (k + 1) / 7), k * d); px = nx; py = ny; } }
    // Her leaf: a rolled one hanging from its stalk, with its open end toward the web.
    const lx = web.x(retreat), ly = web.y(retreat), long = 0.52, a = Math.atan2(hub[1] - ly, hub[0] - lx) * 0.35 + Math.PI / 2 * 0.65;
    bush = { branches, leaves }; scene.grow({ place: s.place, branches, leaves, nook: [lx - Math.cos(a) * long * 0.80, ly - Math.sin(a) * long * 0.80, a, long, 0.8, rnd(), 1] });
    home = [lx, ly];
    // The bird sits on the arch, across from her leaf.
    let best = -9; birdSide = lx < hub[0] ? 1 : -1; for (const n of ends.keys()) if (n !== retreat) { const v = (web.x(n) - hub[0]) * birdSide - Math.abs(web.y(n) - hub[1] + 0.75 * s.high) * 1.3; if (v > best) { best = v; perch = [web.x(n), web.y(n)]; } }
  }
  let nest = [];
  // One life runs from day to day until she dies. Each day is harder, and she wakes with what she had left.
  // The last day always ends her: a hard freeze, a drought, or a mantis, in turn from one life to the next.
  const LAST_DAY = 6, closed = () => s.fate >= 6, lasted = () => s.fate === 0 || s.fate === 3 || closed(), over = () => !lasted() || run.day >= LAST_DAY;
  let seenTint = [1, 1, 1], iceAt = 0, dryAt = 0, scrapeAt = 0, prowl = 0, lunge = 0;
  const newLife = () => ({ day: 1, energy: 60, mated: false, eggs: 0, sacs: [], seed: null, tall: 0 }); let run = newLife(), best = 0, bestEggs = 0; try { best = Number(localStorage.getItem("weaver-best")) || 0; bestEggs = Number(localStorage.getItem("weaver-eggs")) || 0; } catch { /* not kept */ }
  const NEWS = ["Only the robin hunts today. When the birdsong stops, it's near.", "Portia is about. It plucks the web like stuck prey, a little too evenly.", "The first mud dauber flies today. Listen for its hum, and go to the leaf.", "A male will come courting, with long shivers and pauses. Wait still at the center to let him near. The mud dauber may come twice.", "All three hunters are out, and they come often.", "Autumn is almost here, and few orb weavers outlive it. Insects are fewer, she needs more food, and the hunters are sharper."];
  const ABOUT = ["Half an inch long and a little wider, with six hard spines. A bird that grabs her may spit her out. Her small web costs 15 energy, but she's slow to wrap prey and lays the fewest eggs.",
    "Named for the white cross on her back. She can wait beside her web, holding a thread that shakes when prey lands. Each day she eats the old web and spins a new one, for 25 energy.",
    "About an inch long, on a web that can be three feet wide. Its white zigzag seems to put off mud daubers. She wraps prey fast and can lay the most eggs. But her web costs 38 energy, she needs more food, and birds see her sooner."];
  /** Which ending this life gets. They take turns, so three lives show all three. */
  let turn = Math.floor(Math.random() * 3); try { turn = Number(localStorage.getItem("weaver-ending") ?? turn) % 3; } catch { /* random */ }
  // For testing only: ?last=freeze, drought, or mantis skips to the last afternoon. Nothing it does is saved.
  const trial = ["freeze", "drought", "mantis"].indexOf(new URLSearchParams(location.search).get("last")), ending = () => trial >= 0 ? trial : turn;
  const days = n => `${n} day${n === 1 ? "" : "s"}`;
  /** The opening is three short steps: the title, her home, her kind. Later days need only one. */
  const STEPS = { open: ["A Day in the Web", "Begin"], home: ["Choose her home", "Next"], kind: ["Choose your spider", "Begin"], day: ["", "Begin"] };
  let step = "open"; function go(to, moved = false) {
    step = to; $("start").dataset.step = to; $("title").textContent = to === "day" ? `Day ${run.day}` : STEPS[to][0]; $("play").textContent = STEPS[to][1]; $("intro").hidden = to === "kind"; $("news").hidden = to !== "day";
    if (moved) { $("note").textContent = ""; $("intro").textContent = to === "home" ? "She keeps it all her life." : OPENING; $("start").scrollTop = 0; $("title").focus({ preventScroll: true }); }
  }
  const OPENING = "You are an orb weaver. Spin, hunt, hide, and leave as many eggs as you can.";
  $("back").onclick = () => go(step === "kind" ? "home" : "open", true);
  addEventListener("keydown", e => { if (e.key === "Escape" && !playing && !$("start").hidden && (step === "home" || step === "kind")) go(step === "kind" ? "home" : "open", true); });
  function greet() {
    go(run.day === 1 ? "open" : "day");
    $("intro").textContent = run.day === 1 ? OPENING : `She wakes with ${Math.round(run.energy)} energy, and spins a new web in the same place.${run.eggs ? ` She has left ${run.eggs} eggs so far.` : run.mated ? " She has mated, so she can lay eggs in her leaf at dusk." : ""}`;
    $("news").textContent = run.day === 1 ? "" : NEWS[run.day - 1] + (run.day === LAST_DAY && run.mated ? " Don't save her energy for tomorrow. Lay every egg you can before dark." : ""); $("best").textContent = best ? `Your best is ${bestEggs ? `${bestEggs} eggs, and ` : ""}${days(best)}.` : "";
  }
  /** On an upright screen the web and its bush are a tall oval. The shape is set for life when she settles. */
  const shape = () => clamp(Math.round(innerHeight / Math.max(innerWidth, 1) * 20) / 20, 1, 2.4);
  function open(seed) {
    if (!run.tall || run.day === 1 && !playing) run.tall = shape();
    const form = new FormData($("setup")); if (!life.start(seed, +form.get("place"), +form.get("size"), run.day, run.energy, run.mated, run.tall) || (run.day === LAST_DAY && !life.makeLast(ending()))) { $("note").textContent = "The game could not make that web."; return false; }
    s = life.state(); spider = KINDS[s.size]; w = life.walker(); q = life.portia(); wasQ = { ...q }; he = life.male(); wasHe = { ...he }; heShown = 0; lurk = 0; tale = newTale(); nest = Array.from({ length: N() }, (_, i) => [web.x(i), web.y(i)]); line = null;
    scene.dress(silk, [[web.x(web.hub), web.y(web.hub)]], seed || 1, [], true); plant(seed || 1);
    beats.clear(); felt = []; pops = []; poses.clear(); was = { ...s }; wasBird = AWAY; inside = 0; stoppedAt = 0; roundAt = -9; hunter = 0; spider.jump(w.x, w.y); lookOverWeb(); $("about").textContent = ABOUT[s.size]; if (!playing && run.day === 1) portraits(); return true;
  }
  // She chooses her home once. Every later day grows the same bush, with the same leaf and the same egg sacs.
  const fresh = () => open(run.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] % 1000000);
  $("setup").onchange = () => open(s.seed);
  addEventListener("resize", () => { if (!playing && !spring && run.day === 1 && !$("start").hidden && run.tall !== shape()) open(s.seed); });
  $("setup").onsubmit = e => { e.preventDefault(); if (step === "open" || step === "home") return go(step === "open" ? "home" : "kind", true); $("note").textContent = ""; if (!open(s.seed)) return; if (trial >= 0 && run.day === LAST_DAY) skip(); else remember(); sound.start(); $("start").hidden = true; playing = true; fast = false; ticks = ticker(); canvas.focus({ focusVisible: false }); say(trial >= 0 ? "Her last afternoon. Click where she should go." : run.day === 1 ? NEWS[0] : "She starts with a single line across the gap.", run.day === 1 ? 8000 : 5000); };
  // If the phone shuts the page down in the middle of a day, she comes back at the start of that day. Leaving on purpose forgets it.
  const KEPT = "weaver-day", forget = () => { try { sessionStorage.removeItem(KEPT); } catch { /* not kept */ } };
  const remember = () => { const form = new FormData($("setup")); try { sessionStorage.setItem(KEPT, JSON.stringify({ run: { ...run, seed: s.seed }, place: form.get("place"), size: form.get("size") })); } catch { /* not kept */ } };
  const recall = () => { let kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEPT)); } catch { /* none */ } forget(); if (!(kept?.run?.day >= 1)) return false;
    run = kept.run; for (const k of ["place", "size"]) { const pick = document.querySelector(`#setup input[name=${k}][value="${+kept[k]}"]`); if (pick) pick.checked = true; } return true; };
  addEventListener("pagehide", forget); addEventListener("pageshow", e => { if (e.persisted && playing && !spring && s.phase !== NIGHT && trial < 0) remember(); });
  /** For testing only: go to her last afternoon as the ending begins, on a seed whose web is still mostly whole by then. */
  function skip() {
    run.seed = 10; open(10); while (life.state().phase === BUILDING) life.step(60); life.order(DO.LEAF);
    while (life.state().phase === DAY && !life.state().waned) { if (life.state().clock > 14000) life.order(DO.HUB); life.step(60); }
    s = life.state(); w = life.walker(); was = { ...s }; spider.jump(w.x, w.y); poses.clear();
  }
  /** Each clutch she has laid in this life, the newest last. */
  const clutches = () => playing && s.eggs ? [...run.sacs, s.eggs] : run.sacs, outside = () => home[0] < web.x(web.hub) ? -1 : 1;
  /** After her death, see what became of her eggs. A click skips to the end. */
  function beginSpring() { $("over").hidden = true; spring = { ...openSpring({ eggs: clutches(), home, side: outside(), leaves: bush.leaves, branches: bush.branches, half, wide: half * canvas.clientWidth / Math.max(canvas.clientHeight, 1), seed: s.seed + 1, frozen: s.fate === 6 ? [...seenTint] : null, dried: s.fate === 7 ? [...seenTint] : null }), from: now, tune: null, done: false }; sound.quiet(); spring.tune = sound.spring(spring.count); canvas.focus({ focusVisible: false }); }
  function endSpring(early = false) {
    if (early) spring.tune?.stop(); spring.done = true; $("toast").textContent = ""; $("fate").textContent = "Her young are on the wind."; $("tally").textContent = `She left ${spring.total.toLocaleString("en")} eggs.`; $("why").textContent = "She never met them. Somewhere the wind sets one down, and it spins a web of its own.";
    $("real").textContent = YEAR; $("real").parentElement.hidden = false; for (const k of ["better", "wider", "survive"]) $(k).parentElement.hidden = true;
    $("read").replaceChildren(...["orbYear", "balloon"].flatMap((k, i) => { const [text, href] = source(k), a = document.createElement("a"); a.href = href; a.textContent = text; a.target = "_blank"; a.rel = "noopener"; return i ? [" · ", a] : [a]; })); $("read").hidden = false; $("sums").hidden = true; $("again").textContent = "Begin a new life"; $("over").hidden = false; $("over").scrollTop = $("tale").scrollTop = 0; $("again").focus({ preventScroll: true });
  }
  $("again").onclick = () => { if (!spring && over() && clutches().length) return beginSpring(); $("sums").hidden = false; $("over").hidden = true; $("start").hidden = false; playing = false; const lived = !spring && !over(); run = lived ? { day: run.day + 1, energy: Math.min(80, Math.max(s.eggs ? 25 : 45, s.energy)), mated: s.mated, eggs: run.eggs + s.eggs, sacs: s.eggs ? [...run.sacs, s.eggs] : run.sacs, seed: s.seed } : newLife(); spring?.tune?.stop(); spring = null; greet(); fresh(); $("play").focus(); };

  // Where things are on the screen.
  const scale = () => canvas.clientHeight / 2 / half, X = x => canvas.clientWidth / 2 + x * scale(), Y = y => canvas.clientHeight / 2 + y * scale(), point = e => [(e.clientX - canvas.clientWidth / 2) / scale(), (e.clientY - canvas.clientHeight / 2) / scale()];
  const hidden = () => w && !w.hanging && Math.hypot(w.x - home[0], w.y - home[1]) < 0.06;
  const active = () => playing && (s.phase === DAY || s.phase === DUSK);
  function obey(code, quietly = false) { if (code) { if (!quietly) { sound.play("refuse"); say(REFUSED[code]); } } s = life.state(); w = life.walker(); return !code; }
  const preyNear = ([x, y], reach = Math.max(0.17, 24 / scale())) => { let best = null, near = reach; for (let i = 0; i < life.maxPrey; i++) { const p = life.prey(i); if (!p.held) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < near) { near = d; best = p; } } return best; };
  function tornNear([x, y]) {
    let best = null, near = Math.max(0.11, 16 / scale()), whole = 0.045;
    for (let i = s.first; i < T(); i++) { if (web.kind(i) === TEMP || web.kind(i) === SIGNAL) continue; const torn = life.torn(i); if (web.broken(i) && !torn) continue;
      const a = torn ? nest[web.a(i)] : [web.x(web.a(i)), web.y(web.a(i))], b = torn ? nest[web.b(i)] : [web.x(web.b(i)), web.y(web.b(i))], ex = b[0] - a[0], ey = b[1] - a[1], v = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1), d = Math.hypot(x - a[0] - ex * v, y - a[1] - ey * v);
      if (!torn) { if (d < whole) return null; } else if (d < near) { near = d; best = [a[0] + ex * v, a[1] + ey * v]; } }
    return best;
  }
  // Everything is one click on the thing itself. Work carries on by itself until it's done or she is sent elsewhere. Space drops her.
  const sticky = () => { for (let i = T() - 1; i >= s.first; i--) if (web.kind(i) === SPIRAL && !web.broken(i)) return true; return false; };
  const spiralBegun = () => s.phase === BUILDING && s.cursor < T() && web.kind(s.cursor) === SPIRAL, apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** Portia is on the web, and whether she can be seen or only felt. */
  const stalking = () => active() && (q.state === STALKING || q.state === CROUCHING), seen = () => inside < 0.5 || Math.hypot(q.x - home[0], q.y - home[1]) < 0.5;
  /** The male is on the web. She can bite him only once he is close. */
  const wooing = () => active() && he.state !== ABSENT, heSeen = () => inside < 0.5, heNear = () => Math.hypot(he.x - w.x, he.y - w.y) < 0.25 && !w.hanging, canLay = () => (s.phase === DUSK || s.waned > 0) && s.mated && hidden() && !s.load;
  let joltAt = -1e9, joltSpot = [0, 0], touch = false, lastClick = { at: -1e9, type: "", slot: NONE }, wantTip = "";
  /** What the pointer is over: an insect, her, her leaf, the center, torn silk, or the web. */
  function under(p) {
    const slack = touch ? 1.35 : 1, leafy = apart(p, [home[0], home[1]]) < 0.2 * slack;
    if (s.phase === BUILDING) return { type: leafy && spiralBegun() ? "leaf" : "build" };
    const bug = preyNear(p), her = apart(p, [w.x, w.y]), foe = stalking() && seen() ? apart(p, [q.x, q.y]) : 9;
    // While she is being tapped at, a near miss still counts.
    if (foe < Math.min(now - joltAt < 900 ? 0.3 : 0.17 * slack, her, bug ? apart(p, [bug.x, bug.y]) : 9)) return { type: "portia" };
    if (bug && (s.slot === bug.slot ? 0.6 : 1) * apart(p, [bug.x, bug.y]) <= her + 0.02) return { type: "bug", slot: bug.slot };
    if (wooing() && apart(p, [he.x, he.y]) < Math.min(0.13 * slack, her)) return { type: heSeen() ? "male" : "shiver" };
    if (leafy && !s.load) return { type: "leaf" };
    if (her < Math.max(0.11, 17 / scale()) * slack) return { type: "her" };
    if (leafy) return { type: "leaf" };
    if (apart(p, [web.x(web.hub), web.y(web.hub)]) < 0.1 * slack) return { type: "hub" };
    if (stalking() && !seen() && apart(p, [q.x, q.y]) < 0.17 * slack) return { type: "lure" };
    const torn = tornNear(p); return torn ? { type: "torn", torn } : { type: "web" };
  }
  const nearHub = p => apart(p, [web.x(web.hub), web.y(web.hub)]) < 0.13, canEatWeb = p => s.phase === DUSK && s.doing !== DO.EAT_WEB && nearHub(p) && sticky();
  /** She bites moths, gnats, and butterflies, which slip away, and wraps the rest. */
  const subdue = kind => kind === BEETLE || kind === WASP ? DO.WRAP : DO.BITE;
  /** How much silk is on the insect she is working on, from 0 to 1. A butterfly is bitten first, then wound. */
  const winding = kind => { const k = s.work / Math.max(life.job(), 1); return s.doing === DO.WRAP ? k : s.doing === DO.BITE && kind === BUTTERFLY ? clamp((k - 0.25) / 0.75, 0, 1) : 0; };
  /** She is standing over a finished parcel, so going home means taking it along. */
  const parcel = () => { if (s.slot === NONE || s.doing !== DO.VISIT) return null; const b = life.prey(s.slot); return b.held && b.wrap && Math.hypot(b.x - w.x, b.y - w.y) < 0.3 ? b : null; };
  /** Count a move she has made, so its hint can fade. */
  const did = what => { known[`n-${what}`] = (known[`n-${what}`] ?? 0) + 1; try { localStorage.setItem("weaver-known", JSON.stringify(known)); } catch { /* hints just stay */ } return true; };
  const tell = (what, slot, quietly) => obey(life.order(what, slot), quietly);

  function climbOrDrop() { if (w.stay) return tell(DO.CLIMB); if (tell(DO.DROP, 0, true)) { sound.play("drop", pan(w.x)); did("drop"); } }
  function shakeOff() { if (s.shaking) return tell(DO.STILL, 0, true); if (!tell(DO.SHAKE, 0, true)) say(w.hanging ? "She can't shake the web from her line." : "She can only shake the web from out on it."); }
  /** One tap on Portia is one jolt of the web. She wins her nerve back between them. */
  function joltHer(p) { if (tell(DO.JOLT, 0, true)) { if ((known["n-shook"] ?? 0) < 3 && now - joltAt > 3000) say(touch ? "Keep tapping!" : "Keep clicking!", 3000); joltAt = now; joltSpot = p; } else say(w.hanging ? "She can't shake the web from her line." : "She can only shake the web from out on it."); }
  canvas.onpointerdown = e => {
    if (spring && !spring.done && !e.button && now - spring.from > 600) return endSpring(true);
    if (e.button || !playing || s.phase === NIGHT) return; e.preventDefault(); touch = e.pointerType === "touch"; const p = pointer = point(e), on = under(p), again = on.type === lastClick.type && (on.slot ?? NONE) === lastClick.slot && now - lastClick.at < 300;
    lastClick = { at: now, type: on.type, slot: on.slot ?? NONE };
    if (on.type === "portia") return joltHer(p);
    // The last taps of a flurry must not send her after Portia.
    if (!stalking() && now - joltAt < 1200 && (apart(p, joltSpot) < 0.4 || apart(p, [q.x, q.y]) < 0.35)) return;
    if (again && on.type !== "web" && on.type !== "torn") return; // a double click counts once
    if (on.type === "build") { fast = !fast; did("faster"); }
    else if (on.type === "bug") {
      const b = life.prey(on.slot), job = b.wrap ? DO.EAT : subdue(b.kind), busy = s.slot === on.slot && s.doing === job;
      if (busy && b.kind === WASP && !b.wrap) { if (tell(DO.CUT, on.slot)) did("cutwasp"); }
      else if (!busy && !(s.slot === on.slot && s.doing === DO.CUT) && tell(job, on.slot)) { sound.play("load", pan(p[0])); did(b.wrap ? "eat" : "catch"); }
    }
    else if (on.type === "torn") { if (obey(life.mend(...on.torn), true)) { say("Mending."); did("mend"); } else obey(life.go(...p)); }
    else if (on.type === "leaf") {
      if (s.phase === BUILDING) { if (tell(DO.STOP_BUILDING, 0, true)) say("She stops there and ties the signal thread."); }
      else if (s.doing === DO.LAY) tell(DO.STOP_LAYING, 0, true);
      else if (canLay() && !s.eggs && tell(DO.LAY, 0, true)) { did("lay"); sound.play("lay", pan(w.x)); }
      else if (s.phase === DUSK && hidden()) { if (!s.load && s.last < 0) tell(DO.SLEEP); }
      else if (parcel()) { if (tell(DO.FETCH, s.slot)) did("carryhome"); }
      else if (!hidden() && tell(DO.LEAF)) did("hide");
    }
    else if ((on.type === "hub" || on.type === "her") && canEatWeb(p)) { if (tell(DO.EAT_WEB)) { did("web"); say("Taking the web down."); } }
    else if (on.type === "hub") { if (s.doing !== DO.EAT_WEB && tell(DO.HUB)) did("hub"); }
    else if (on.type === "her") { if (s.doing === DO.EAT_WEB) return; if (w.stay) { if (tell(DO.CLIMB)) did("climb"); } else if (s.load) { if (s.doing !== DO.EAT && tell(DO.EAT)) did("eatload"); } else climbOrDrop(); }
    else if (on.type === "male") { if (heNear()) tell(DO.BITE_HIM, 0, true); else shakeOff(); }
    else { obey(life.go(...p)); if (on.type === "lure") did("send"); }
  };
  canvas.onpointermove = e => { const p = pointer = point(e); scene.look(p[0] / 3, p[1] / 2); };
  /** She stops shaking once whatever she was shaking off has gone. */
  function settle() { if (s.phase !== BUILDING && fast) fast = false; if (s.shaking && !stalking() && !(wooing() && he.state !== FLEEING)) tell(DO.STILL, 0, true); }
  canvas.onpointerleave = () => { pointer = null; }; canvas.oncontextmenu = e => e.preventDefault();
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !playing || e.target.matches?.("input, button, summary")) return;
    if (e.key.toLowerCase() === "m" && !e.repeat) { if (sound.level > 0) { heard = sound.level * 100; sound.level = 0; } else sound.level = heard / 100; return say(sound.level ? "Sound on." : "Sound off."); }
    if (e.key === " ") { e.preventDefault(); if (!e.repeat && active()) climbOrDrop(); }
  });

  /** A few words beside the pointer. Each move's hint goes away once she has done it three times. */
  function tip() {
    const box = $("tip"), show = (title, moves, red = false) => { const fresh_ = moves.filter(([k]) => k === "" || (known[`n-${k}`] ?? 0) < 3).map(([, t]) => t).join(", "), text = [title, fresh_ && fresh_[0].toUpperCase() + fresh_.slice(1)].filter(Boolean).join("\n"); if (text !== wantTip) { wantTip = text; box.textContent = text; } box.classList.toggle("red", red); return !!text; };
    let on = null, where = pointer, ok = false; if (playing && !spring && s.phase !== NIGHT) on = touch ? s.slot !== NONE && life.prey(s.slot).held ? { type: "bug", slot: s.slot } : null : pointer && under(pointer);
    if (on?.type === "bug") {
      const b = life.prey(on.slot), blind = inside > 0.5 || apart([w.x, w.y], home) < 0.3, title = blind ? FEELS[b.kind] : NAMES[b.kind], wasp = !blind && b.kind === WASP && !b.wrap; if (touch) where = [b.x, b.y + 0.1];
      const busy = s.slot === on.slot && s.doing === subdue(b.kind) && !b.wrap;
      if (b.wrap) ok = s.slot === on.slot && s.doing === DO.EAT ? show(title, []) : show(title, [["eat", "click to eat"], ...(parcel() ? [["carryhome", "click the leaf to carry it home"]] : [])]);
      else if (busy) ok = b.kind === WASP && !blind ? show("Wasp", [["cutwasp", "click again to cut it loose"]], true) : show(title, []);
      else ok = wasp ? show("Wasp: slow to wrap", [["", "click to wrap it"]], true) : show(title, [["catch", blind ? "click to catch it" : subdue(b.kind) === DO.WRAP ? "click to wrap it" : "click to bite and wrap it"]]);
    } else if (on) {
      const p = pointer; if (on.type === "leaf") ok = s.phase === BUILDING ? show("", [["", "click to stop building here"]]) : s.doing === DO.LAY ? show("", [["", "click to stop laying"]]) : hidden() && canLay() && !s.eggs ? show("", [["", "click to lay eggs"]]) : s.phase === DUSK && hidden() ? s.last < 0 && show("", [["", "click to sleep"]]) : parcel() ? show("", [["carryhome", "click to carry it home"]]) : !hidden() && show("", [["hide", "click to hide"]]);
      else if (on.type === "shiver") ok = show("Something shivering", [["send", "click to send her"]]); else if (on.type === "male") ok = heNear() ? show("A male", [["", s.mated ? "click to eat him" : "keep still to mate, or click to eat him"]]) : show("A male", [["", s.mated ? "click to shake him off" : "wait still at the center to let him come, or click to shake him off"]]); else if (on.type === "lure") ok = show(FEELS[q.guise], [["send", "click to send her"]]); else if (on.type === "portia") ok = show("Portia", [["", "keep clicking to shake it off"]], true);
      else if (canEatWeb(p)) ok = show("", [["", "click to eat the web"]]); else if (on.type === "hub") ok = show("", [["hub", "click to wait here"]]);
      else if (on.type === "her") ok = w.stay ? show("", [["climb", "click to climb back"]]) : s.load ? show("", [["eatload", "click to eat now"]]) : !hidden() && show("", [["drop", "click to drop"]]);
      else if (on.type === "torn") ok = show("", [["mend", "click to mend"]]); else if (on.type === "build") ok = show("", [["faster", fast ? "click to slow down" : "click to build faster"]]);
    }
    box.hidden = !ok || !where; if (box.hidden) return; const bw = box.offsetWidth, x = X(where[0]) + (touch ? -bw / 2 : 18), y = Y(where[1]) + (touch ? 14 : 16); box.style.left = `${clamp(x, 8, innerWidth - bw - 8)}px`; box.style.top = `${clamp(y, 8, innerHeight - box.offsetHeight - 8)}px`;
    canvas.style.cursor = "pointer";
  }

  /** Notice what changed since the last frame: sounds, words, and small numbers that float up. */
  function react() {
    const at = pan(w.x);
    if (s.phase !== was.phase) {
      if (s.phase === DAY) { fast = false; say("The web is ready. She waits in her leaf, holding the signal thread.", 6000); }
      if (s.phase === DUSK && s.last < 0) say("The light is going. Click the center to eat the web, then go to your leaf to " + (s.mated ? "lay eggs and sleep." : "sleep."), 8000);
      if (s.phase === NIGHT) { forget(); stoppedAt = now; sound.play(s.fate === 0 ? "win" : "lose"); if (closed() && trial < 0) { turn = (turn + 1) % 3; try { localStorage.setItem("weaver-ending", turn); } catch { /* not kept */ } } }
    }
    if (s.waned && !was.waned && s.mated && !s.eggs) say("She's heavy with eggs. She can lay them in her leaf now.", 6000);
    if (s.bird !== was.bird) {
      if (s.bird === WARNING) { sound.play("alarm", -birdSide * 0.4); sound.play("wingsBy", birdSide * 0.7, 0.8); }
      if (s.bird === WATCHING) { sound.play("wingsBy", birdSide * 0.5, 0.5); if (was.bird === STRIKING) { roundAt = now / 1000; } }
      if (s.bird === LEAVING && was.bird === STRIKING && s.size === 0 && was.energy - s.energy > 9) say("The bird dropped her. She's too hard and spiny to swallow.", 5000);
      if (s.bird === STRIKING) sound.play("wingsBy", 0, 1.4);
      if (s.bird === LEAVING) { sound.play("wingsBy", birdSide * 0.7, 0.8); }
    }
    if (q.state !== wasQ.state) {
      if (q.state === CROUCHING) sound.play("crouch", pan(q.x));
      if (q.state === RETREATING && s.bird === AWAY) { if (q.nerve <= 0) { did("shook"); say("Shaken off. Portia lets go."); } else if (wasQ.state === CROUCHING) { say("Portia missed her."); sound.play("drop", pan(q.x)); } else if (seen()) say("Portia gives up."); }
    }
    if (stalking() && q.plucks !== wasQ.plucks) { felt.push({ x: q.x, y: q.y, from: now / 1000, strong: q.guise === GNAT ? 0.35 : 1.15 }); if (inside > 0.5) sound.play("feel", q.guise, pan(q.x)); else sound.play("lay", pan(q.x)); }
    wasQ = { ...q };
    // He shivers in long bursts with rests between, unlike prey or Portia.
    if (wooing() && he.shivers !== wasHe.shivers) { if (now / 1000 - shiveredAt > 0.6) sound.play("court", pan(he.x), 1 - 0.3 * inside); shiveredAt = now / 1000; if (he.shivers % 4 === 0) felt.push({ x: he.x, y: he.y, from: now / 1000, strong: 0.55 }); }
    if (s.mated && !was.mated) say("They have mated. She can lay eggs in her leaf at dusk. He's still within her reach.", 5000);
    if (he.stolen > (wasHe.stolen ?? 0)) say("The male stole her catch.");
    if (s.supper > (was.supper ?? 0)) { pops.push({ x: w.x, y: w.y - 0.15, text: "+12", from: now }); sound.play("nip", at); say("She ate him."); }
    wasHe = { ...he };
    if (s.stunned > was.stunned) { sound.play("sting", at); say("Stung! Wrap a wasp before you bite it.", 4500); }
    { const k = s.slot === NONE ? 0 : winding(life.prey(s.slot).kind); if (k > 0 && Math.floor(s.work / 26) !== Math.floor(was.work / 26)) sound.play("wind", k, at); }
    if (s.doing === DO.EAT && Math.floor(s.tick / 24) !== Math.floor(was.tick / 24) && (s.work || s.load)) sound.play("munch", at);
    if (s.doing === DO.MEND && Math.floor(s.spent * 12) !== Math.floor(was.spent * 12)) sound.play("lay", at);
    if (s.shaking && s.tick % 14 < 2) sound.play("shiver", at);
    if (s.phase === BUILDING && s.cursor !== was.cursor && (s.cursor % (fast ? 9 : 3) === 0)) sound.play("lay", at);
    ["gnat", "moth", "beetle", "butterfly", "wasps"].forEach((k, i) => { if (s[k] > was[k]) { pops.push({ x: w.x, y: w.y - 0.15, text: `+${FOOD[i]}`, from: now }); sound.play("wrapped", i > 1 ? 2 : i, at); } });
    if (w.lost && !was.lost && active()) say("The silk that way is gone.");
    if (s.slipped > was.slipped && inside < 0.5 && now > toastUntil) say("It got away.", 1600);
    if (s.load > (was.load ?? 0)) teach("carry", "She takes it to the leaf, where she can eat without being seen.");
    was = { ...s, lost: w.lost };
  }

  /** Each kind shakes the web in its own way. Every shake is a pulse that runs down the signal thread. */
  function tremble(p, t) {
    let b = beats.get(p.slot); if (!b) beats.set(p.slot, b = { next: t, n: 0 }); if (t < b.next) return; b.n++;
    const [gap, strong] = [[0.17 + 0.05 * (b.n % 3), 0.35], [b.n % 5 ? 0.075 : 0.85, 0.6], [1.05 + 0.25 * (b.n % 2), 1.15], [b.n % 3 ? 0.24 : 0.7, 0.75], [b.n % 4 ? 0.62 : 0.16, 1.0]][p.kind];
    b.next = t + gap; felt.push({ x: p.x, y: p.y, from: t, strong }); if (inside > 0.5) sound.play("feel", p.kind, pan(p.x));
  }

  /** The nearest silk to a foot, so she holds on to what she stands on. */
  let nearSilk = []; const grip = (x, y) => {
    let bx = x, by = y, near = 0.0042; for (const i of nearSilk) { const a = silk.a(i), b = silk.b(i), ax = silk.x(a), ay = silk.y(a), ex = silk.x(b) - ax, ey = silk.y(b) - ay, v = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), px = ax + ex * v, py = ay + ey * v, d = (px - x) ** 2 + (py - y) ** 2; if (d < near) { near = d; bx = px; by = py; } } return [bx, by]; };

  const phone = matchMedia("(pointer: coarse)").matches, AIRY = [0.34, 0.2, 0.08], SOFT = [0.6, 0.45, 0.35], HUSH = [0.7, 0.5, 0.32]; // open gap, hedge edge, deep bramble
  function frame(time) {
    if (scene.lost()) { if (spring) spring.from += time - last; last = time; ticks(time); requestAnimationFrame(frame); return; } // wait for the graphics, with the day stopped
    if (playing && last) scene.pace(time - last);
    const dt = clamp((time - last) / 1000, 0, 0.1); if (spring && time - last > 100) spring.from += time - last - 100; last = time; // a hidden page pauses the scene, as it does the tune
    now = time; const t = time / 1000, n = ticks(time);
    if (playing && !spring && s.phase !== NIGHT) { life.step(s.phase === BUILDING ? n * (fast ? 5 : 1) : n); s = life.state(); w = life.walker(); q = life.portia(); he = life.male(); follow(tale, { s, w, q, m: life.dauber(), hidden: hidden(), phases: { DAY } }); settle(); react(); }
    const wide = canvas.clientWidth, high = canvas.clientHeight, dense = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2); // the markers need no more on a phone
    if (canvas.width !== Math.round(wide * dense) || canvas.height !== Math.round(high * dense)) { canvas.width = Math.round(wide * dense); canvas.height = Math.round(high * dense); }
    // Fit the whole arch, however big the web.
    let need = 1.2; for (let i = 0; i < N(); i++) if (web.pinned(i)) need = Math.max(need, Math.abs(web.y(i)) + 0.16, (Math.abs(web.x(i)) + (s.high > 1.05 ? i === s.leaf ? 0.19 : 0.05 : i === s.leaf ? 0.26 : 0.12)) * high / Math.max(wide, 1)); half = need;

    const part = s.phase === BUILDING ? 0.12 * clamp((s.cursor - s.first) / Math.max(T() - s.first, 1), 0, 1) : s.phase === DAY ? mix(0.12, 0.88, s.clock / DAYLONG) : s.phase === DUSK ? mix(0.88, 1, s.clock / DUSKLONG) : s.fate === 0 || s.fate === 3 ? 1 : daylight; daylight = mix(daylight, part, Math.min(1, dt * (s.phase === NIGHT ? 1.2 : 4)));
    const sky = skyAt(playing ? daylight : 0.13), here = active() && hidden(); inside += ((here ? 1 : 0) - inside) * Math.min(1, dt * (here ? 3 : 6)); sky.haze = [inside, home[0], home[1]]; sky.wet *= 1 - inside; const cast = [[1.04, 1.04, 1.02], [1, 1, 1], [0.80, 0.88, 0.94]][s.place]; sky.tint = (sky.tint ?? [1, 1, 1]).map((v, i) => v * cast[i]);
    // Her last afternoon: frost, or a bush that has been drying out all day.
    const icy = playing && s.last === 0 ? smooth(0.03, 1, s.chill) : 0, dry = playing && s.last === 1 && s.phase !== BUILDING ? 0.35 + 0.65 * smooth(0, 4200, s.waned) : 0;
    if (icy > 0) { sky.tint = sky.tint.map((v, i) => mix(v, [0.78, 0.90, 1.12][i], 0.8 * icy)); sky.wet *= 1 - icy; if (t > iceAt && s.phase !== NIGHT) { iceAt = t + (0.9 - 0.65 * icy) * (0.4 + Math.random()); sound.play("ice", (Math.random() - 0.5) * 1.4, icy * (1 - 0.4 * inside)); } }
    if (dry > 0) { sky.tint = sky.tint.map((v, i) => v * mix(1, [1.08, 1.00, 0.88][i], dry)); sky.wet = 0; if (t > dryAt) { dryAt = t + 0.25; scene.leaf(bush.leaves.map((l, i) => [l[0], l[1], l[2] + 0.35 * dry * Math.sin(i * 2.4), l[3] * (1 - 0.22 * dry), clamp(l[4] + 0.95 * dry, 0, 1), ...l.slice(5)])); } }
    const threat = s.bird === WARNING ? 1 : 0; shake = Math.max(0, shake - dt * 2);
    // The air moves most in the open gap and hardly at all in the bramble. This is only for the eye and ear: the insects and silk feel the core's own wind.
    const breeze = [playing ? s.airX * (s.gust || 1) : AIRY[s.place] * (0.8 + 0.3 * Math.sin(t * 1.3)), playing ? s.airY : 0], soft = SOFT[s.place], blow = [(breeze[0] * 1.1 + 0.05) * soft, (breeze[1] * 0.6 + 0.02) * soft]; if (!calmer) { drift[0] += blow[0] * dt; drift[1] += blow[1] * dt; }
    const resting = !playing && !spring && !$("start").hidden; // the start screen has the breeze and birdsong too
    sound.play("breeze", Math.min(1, Math.abs(resting ? breeze[0] : s.airX * (s.gust || 1))), HUSH[s.place]); sound.attend(web, life, { live: active(), birds: resting || (spring ? now - spring.from > 8500 : s.bird === AWAY && s.phase !== NIGHT && !s.waned && daylight > 0.08 && daylight < 0.93 && life.dauber().state === QUIET), inside: resting ? 0 : inside, spider: w, wide: half * wide / high });

    // Her line, or the strand she is laying.
    line = null; if (playing && s.phase === BUILDING && w.line > 0.5 && s.cursor < T()) line = [web.x(web.a(s.cursor)), web.y(web.a(s.cursor)), w.x, w.y]; else if (w.hanging) line = [web.x(w.tie), web.y(w.tie), w.x, w.y];
    nearSilk = []; for (let i = 0; i < T(); i++) if (!web.broken(i)) { const a = web.a(i), b = web.b(i), m = Math.hypot(web.x(b) - web.x(a), web.y(b) - web.y(a)) / 2 + 0.2; if (Math.hypot((web.x(a) + web.x(b)) / 2 - w.x, (web.y(a) + web.y(b)) / 2 - w.y) < m) nearSilk.push(i); }
    const pounced = s.phase === NIGHT && s.fate === 4, gone = s.phase === NIGHT && s.fate === 2, v = Math.hypot(w.vx, w.vy), dx = w.x - spider.x, dy = w.y - spider.y, bug = s.slot !== NONE ? life.prey(s.slot) : null;
    let face = null; if (w.hanging) face = w.stay || w.vy > 0.1 ? Math.PI / 2 : -Math.PI / 2; else if (here) face = Math.atan2(web.y(web.hub) - w.y, web.x(web.hub) - w.x) * 0.35 + Math.PI / 2 * 0.65; else if (bug?.held && !w.moving) face = Math.atan2(bug.y - w.y, bug.x - w.x); else if ((w.moving || s.phase === BUILDING) && Math.hypot(dx, dy) > 0.0005) face = Math.atan2(dy, dx); else if (w.moving) face = spider.angle;
    spider.walk(w.x, w.y, dt, 99, face, grip); if (s.shaking && !calmer) spider.x += Math.sin(t * 55) * 0.012;

    // Portia moves in short, halting steps, like a scrap of litter in the wind.
    const about = playing && q.state !== GONE && (inside < 0.6 || Math.hypot(q.x - home[0], q.y - home[1]) < 0.5 || pounced); if (q.state !== GONE && lurk === 0) { stalker.jump(q.x, q.y); stepTo = [q.x, q.y]; }
    lurk = clamp(lurk + (about ? dt * 1.6 : -dt * 3), 0, 1); if (q.state === GONE && lurk < 0.02) lurk = 0;
    if (t > stepAt || q.state === RETREATING) { stepAt = t + 0.28; if (q.state !== GONE) stepTo = [q.x, q.y]; }
    if (pounced) stepTo = [w.x, w.y - 0.05]; const looks = Math.atan2(w.y - stalker.y, w.x - stalker.x); stalker.walk(...stepTo, dt, pounced ? 4 : q.hanging ? 3 : 0.9, q.state === RETREATING ? null : looks, grip); stalker.size = 0.074 * (0.3 + 0.7 * lurk) * (q.state === CROUCHING ? 0.92 + 0.03 * Math.sin(t * 40) : 1);
    // Each jolt makes Portia flinch, more as its nerve goes.
    { const since = (now - joltAt) / 1000; if (stalking() && since < 0.3 && !calmer) { const loose = 1 - clamp(q.nerve / (q.brave || 1), 0, 1), f = (1 - since / 0.3) * (0.012 + 0.03 * loose); stalker.x += Math.sin(since * 70) * f; stalker.y += Math.cos(since * 52) * f * 0.7; } }

    // The male: small, slim, and shivering.
    const heIn = playing && he.state !== ABSENT; if (heIn && heShown === 0) suitor.jump(he.x, he.y); heShown = clamp(heShown + (heIn && inside < 0.6 ? dt * 2 : -dt * 4), heIn ? 0.01 : 0, 1);
    if (heIn) { suitor.walk(he.x, he.y, dt, he.hanging ? 4 : 2, he.state === FLEEING ? null : Math.atan2(w.y - he.y, w.x - he.x), grip); if (t - shiveredAt < 0.12 && !calmer) suitor.x += Math.sin(t * 70) * 0.006; } suitor.size = 0.046 * (0.3 + 0.7 * heShown);

    const insects = [], m = life.dauber(), stung = s.phase === NIGHT && s.fate === 5;
    if (playing && m.state !== QUIET) {
      // The mud dauber flies nose first, and faces the spider once she has found her.
      const toward = m.state === CHASING || stung ? Math.atan2(w.y - m.y, w.x - m.x) : Math.atan2(m.vy, m.vx); hunter += Math.atan2(Math.sin(toward - hunter), Math.cos(toward - hunter)) * Math.min(1, dt * 8);
      let mx = m.x + 0.012 * Math.sin(t * 9), my = m.y + 0.014 * Math.sin(t * 7.3);
      if (stung) { const f = Math.max(0, (now - stoppedAt) / 1000 - 0.7), away = m.x < 0 ? -1 : 1; mx += away * f * f * 1.6; my -= f * 0.7; if (f > 0) { hunter = away > 0 ? 0 : Math.PI; spider.jump(mx - 0.02 * away, my + 0.09); } }
      if (Math.abs(mx) < 6) insects.push({ key: "dauber", x: mx, y: my, angle: hunter, size: 0.092, kind: 5, held: 0, phase: 0.4, side: 2 });
    }
    // The mantis comes in from the side, rocking as it walks, and faces her.
    if (playing && s.last === 2 && s.waned) {
      const c = life.mantis(), far = Math.hypot(w.x - c.x, w.y - c.y), took = s.fate === 8, dir = Math.atan2(w.y - c.y, w.x - c.x), leftward = w.x < c.x, off = leftward ? Math.atan2(Math.sin(dir - Math.PI), Math.cos(dir - Math.PI)) : dir, tilt = clamp(off, -0.6, 0.6);
      prowl += ((leftward ? -1 : 1) - prowl) * Math.min(1, dt * 6); lunge += ((took || c.left && c.left < 9 ? 1 : 0) - lunge) * Math.min(1, dt * 22);
      const angle = (leftward ? Math.PI : 0) + tilt, long = 0.118, since = took ? (now - stoppedAt) / 1000 : 0, fold = took ? smooth(0.35, 1.2, since) : 0;
      if (took) { const hold = mix(3.4, 2.1, fold) * long, up = mix(-0.15, -0.55, fold) * long, flip = leftward ? -1 : 1; spider.jump(c.x + Math.cos(angle) * hold - Math.sin(angle) * up * flip, c.y + Math.sin(angle) * hold + Math.cos(angle) * up * flip); }
      if (!took && far < 1.6 && t > scrapeAt) { scrapeAt = t + 2.62; sound.play("scrape", pan(c.x), clamp(1.4 - far, 0.15, 1)); if (far < 0.9) felt.push({ x: c.x, y: c.y, from: t, strong: 0.8 }); }
      if (inside < 0.6 || took || Math.hypot(c.x - home[0], c.y - home[1]) < 0.9) insects.push({ key: "mantis", x: c.x, y: c.y, angle, size: long, kind: leftward ? 7 : 6, held: 0, phase: lunge * (1 - fold), side: 2 });
    }
    if (playing) for (let i = 0; i < life.maxPrey; i++) {
      const p = life.prey(i); if (!p.out) { poses.delete(i); beats.delete(i); continue; } if (p.held && !p.wrap) tremble(p, t);
      const go = Math.hypot(p.vx, p.vy) > 0.25 && !p.held ? Math.atan2(p.vy, p.vx) : null; let q = poses.get(i); if (!q) poses.set(i, q = { a: go ?? 0, held: 0, coat: 0 }); if (go !== null) q.a += Math.atan2(Math.sin(go - q.a), Math.cos(go - q.a)) * Math.min(1, dt * 9);
      q.held += ((p.held ? 1 : 0) - q.held) * Math.min(1, dt * 7); const goal = p.wrap === 2 ? 1 : s.slot === i ? winding(p.kind) : 0;
      // A bitten insect is wound in silk right after the bite. It's only for show: the bite already holds it.
      if (p.wrap === 1) { const before = q.coat; q.coat = Math.min(1, q.coat + dt / 0.9); if (Math.floor(q.coat * 4) !== Math.floor(before * 4)) sound.play("wind", q.coat, pan(p.x)); } else q.coat += (goal - q.coat) * Math.min(1, dt * 8);
      // From inside the leaf nothing in the web can be made out.
      if (inside > 0.6 && p.held) continue; const quiet = p.wrap === 1, eaten = p.wrap ? 1 - 0.45 * p.busy / [70, 160, 340, 220, 280][p.kind] : 1;
      insects.push({ key: i, x: p.x, y: p.y, angle: q.a, size: p.radius * SIZE[p.kind] * eaten, kind: p.kind, held: q.held + q.coat, phase: quiet ? -1 : i * 0.37, side: 2 });
    }
    // Egg sacs: balls of pale silk that hang beside her leaf from the night she lays them.
    const year = spring ? spring.at((now - spring.from) / 1000) : null, sacs = year ? year.sacs : sacsAt(clutches(), home, outside()), hang = stalks(sacs, home, outside()); if (year) insects.length = 0;
    for (const [i, c] of sacs.entries()) insects.push({ key: `sac ${i}`, x: c.x, y: c.y, angle: 0.9, size: c.size, kind: 2, held: 2, phase: -1, side: 2 });
    if (s.load && !year) insects.push({ key: "load", x: spider.x - Math.cos(spider.angle) * [0.11, 0.13, 0.20][s.size], y: spider.y - Math.sin(spider.angle) * [0.11, 0.13, 0.20][s.size], angle: spider.angle, size: [0.03, 0.055, 0.07, 0.09, 0.07][s.load - 1] * 1.1 * (0.6 + 0.4 * s.carried / FOOD[s.load - 1]), kind: s.load - 1, held: 2, phase: -1, side: 2 });

    // The bird. It crosses overhead, perches, looks, and strikes.
    let bird = null, shade = null; const size = 0.20, legs = 0.98 * size, sit = [perch[0], perch[1] - legs - 0.03], sideOut = [birdSide * (half * wide / high + 1), -half * 0.9], left = s.birdLeft / 120;
    if (s.bird === WARNING) { const all = s.birds === 1 ? 4.5 : 290 / 120, k = 1 - left / all, span = half * wide / high + 1.6; shade = { at: [mix(-birdSide * span, birdSide * span, smooth(0.02, 0.62, k)), mix(half * 0.5, -half * 0.4, k), 1.25, birdSide > 0 ? -0.25 : Math.PI + 0.25], deep: 0.72 }; if (k > 0.62) { const f = smooth(0.62, 1, k); bird = { at: [mix(sideOut[0], sit[0], f), mix(sideOut[1], sit[1], f) - Math.sin(f * Math.PI) * 0.12, size, -birdSide], pose: [1, -birdSide * 0.25 * (1 - f), 0, t * 46] }; } }
    if (s.bird === WATCHING) { const jerk = Math.floor(t * 1.7), peek = Math.sin(jerk * 12.9) * 0.9 * (1 - s.notice); bird = { at: [sit[0], sit[1] + 0.006 * Math.sin(t * 5), size, -birdSide], pose: [0, 0.05 * Math.sin(jerk * 7.1), peek, 0] };
      // After a miss it wheels back up to its perch.
      const f = (t - roundAt) / 1.1; if (f < 1) { const e = smooth(0, 1, f); bird = { at: [mix(s.aimX, sit[0], e) - birdSide * 0.5 * Math.sin(e * Math.PI), mix(s.aimY, sit[1], e), size * (1.5 - 0.5 * e), birdSide], pose: [1, birdSide * 0.3 * (1 - e), 0, t * 52] }; } }
    if (s.bird === STRIKING) { const f = clamp(1 - left / ([84, 66, 54][s.dives - 1] / 120), 0, 1), k = f * f; bird = { at: [mix(sit[0], s.aimX, k), mix(sit[1], s.aimY, k), size * (1 + 0.5 * k), -birdSide], pose: [1, birdSide * -0.5 * k, 0, t * 60] }; }
    if (s.bird === LEAVING) { const f = 1 - left / 1.25; bird = { at: [mix(was.aimed ? s.aimX : sit[0], -sideOut[0], f * f), mix(sit[1], sideOut[1] - 0.6, f), size * 1.1, -birdSide], pose: [1, birdSide * 0.3, 0, t * 48] }; }
    if (gone) { const f = clamp((now - stoppedAt) / 900, 0, 1); bird = f < 1 ? { at: [mix(s.aimX, -sideOut[0], f), mix(s.aimY, sideOut[1] - 0.8, f), size * (1.5 + f), -birdSide], pose: [1, birdSide * 0.35, 0, t * 48] } : null; }
    if (threat) sky.tint = sky.tint.map(c => c * 0.93);
    if (year) {
      scene.leaf(year.leaves); half = year.half; if (!spring.done) { $("toast").textContent = year.caption; toastUntil = now + 500; }
      const fall = year.flakes * dt; if (!calmer) { drift[0] += 0.10 * fall; drift[1] += 0.42 * fall; }
      scene.draw({ web: silk, insects, spiders: [], time: calmer ? 5 : t, half, center: year.center, air: { drift, speed: [blow[0] * 0.6, 0.05], dust: 0.35 + 0.65 * year.flakes }, sky: year.sky, threads: year.threads, young: year.babies, snow: year.snow, chill: year.chill, frost: year.frost, dry: year.dry });
      if (year.over && !spring.done) endSpring(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); tip(); hud(t); requestAnimationFrame(frame); return;
    }
    seenTint = sky.tint;
    scene.draw({ web: silk, insects, threads: hang, trim: trimmings(), spiders: [...(gone ? [] : [spider]), ...(lurk > 0.05 ? [stalker] : []), ...(heShown > 0.05 ? [suitor] : [])], time: calmer ? 5 : t, half, air: { drift, speed: blow, dust: 0.3 + 0.7 * smooth(0.1, 0.35, daylight) * (1 - smooth(0.88, 1, daylight)) * (1 - 0.85 * inside) * (1 - icy) + 0.5 * dry * (1 - inside) }, sky, bird, shade, frost: 0.64 * icy, snow: 0.34 * icy, chill: 0.55 * icy, dry: 0.75 * dry });
    overlay(t, dense, bird); tip(); hud(t);
    requestAnimationFrame(frame);
  }

  /** What each kind adds to her web: a garden spider's zigzag, or a spinyback's tufts. Purely visual, and it goes when the silk under it breaks. */
  let spokes = [];
  function lookOverWeb() {
    spokes = []; if (s.size !== 2) return;
    for (const up of [-1, 1]) { const path = [web.hub]; for (let grew = true; grew;) { grew = false; const at = path.at(-1); let best = 0.8, pick = null; for (let i = 0; i < T(); i++) if (web.kind(i) === RADIAL) { const a = web.a(i), b = web.b(i), to = a === at ? b : b === at ? a : -1; if (to < 0 || path.includes(to)) continue; const dx = web.x(to) - web.x(at), dy = web.y(to) - web.y(at), k = dy * up / (Math.hypot(dx, dy) || 1); if (k > best) { best = k; pick = [to, i]; } } if (pick) { path.push(pick[0]); spokes.push([at, pick[0], pick[1], up]); grew = true; } } }
  }
  function trimmings() {
    const out = [], strand = (x, y, x2, y2, a) => out.push([x, y, Math.hypot(x2 - x, y2 - y), Math.atan2(y2 - y, x2 - x), 1, a, 0, 0]); if (!playing) return out;
    if (s.size === 2 && s.phase !== BUILDING) { const hx = web.x(web.hub), hy = web.y(web.hub); let side = 1, last = null, was = 0;
      for (const [a, b, i, up] of spokes) { if (up !== was) { last = null; was = up; } if (web.broken(i)) { last = null; continue; } const ax = web.x(a), ay = web.y(a), dx = web.x(b) - ax, dy = web.y(b) - ay, L = Math.hypot(dx, dy) || 1, n = Math.max(1, Math.round(L / 0.034)); for (let k = 0; k < n; k++) { const f = k / n, x = ax + dx * f, y = ay + dy * f, far = Math.hypot(x - hx, y - hy); if (far < 0.13 || far > 0.72) { last = null; continue; } const wide = 0.052 * smooth(0.80, 0.45, far) * side, p = [x - dy / L * wide, y + dx / L * wide]; side = -side; if (last) for (let m = -2; m <= 2; m++) strand(last[0], last[1] + m * 0.0042, p[0], p[1] + m * 0.0042, 0.85 * (1 - inside)); last = p; } } }
    if (s.size === 0) for (let i = 0; i < T(); i++) if (web.kind(i) === FRAME && !web.broken(i) && (s.phase !== BUILDING || i < s.cursor)) { const ax = web.x(web.a(i)), ay = web.y(web.a(i)), dx = web.x(web.b(i)) - ax, dy = web.y(web.b(i)) - ay, L = Math.hypot(dx, dy); for (let d = 0.07; d < L - 0.03; d += 0.13) { const x = ax + dx * d / L, y = ay + dy * d / L; for (let m = -3; m <= 3; m++) { const e = 0.019 * Math.sqrt(1 - (m / 3.6) ** 2) * (0.85 + 0.3 * Math.abs(Math.sin(i * 7 + d * 40 + m))); strand(x - dx / L * e - dy / L * m * 0.0030, y - dy / L * e + dx / L * m * 0.0030, x + dx / L * e - dy / L * m * 0.0030, y + dy / L * e + dx / L * m * 0.0030, 0.9 * (1 - inside)); } } }
    return out;
  }
  /** Paint each kind on her card, all at one scale. */
  function portraits() {
    const from = $("scene"), tall = Math.max(1, from.clientHeight / Math.max(from.clientWidth, 1)); document.querySelectorAll("#kinds canvas").forEach((to, i) => { const who = openSpider([3, 1, 4][i], KINDS[i].size), sky = skyAt(0.4); sky.wet = 0;
      scene.draw({ web: null, spiders: [who], time: 5, half: 0.255 * tall, center: [0, [-0.02, 0, 0][i]], sky }); const c = to.getContext("2d"), side = Math.min(from.width, from.height); c.clearRect(0, 0, to.width, to.height); c.drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, to.width, to.height); });
  }

  function overlay(t, dense, bird) {
    g.setTransform(dense, 0, 0, dense, 0, 0); g.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight); if (!playing) return; g.lineCap = "round"; const k = scale(), hub = [web.x(web.hub), web.y(web.hub)], seen = 1 - inside;
    if (active()) {
      // Torn silk is marked where it belongs.
      g.strokeStyle = `rgb(255 120 90 / ${0.34 * seen})`; g.lineWidth = 1.2; g.setLineDash([3, 4]); g.beginPath(); for (let i = s.first; i < T(); i++) if (life.torn(i) && web.kind(i) !== TEMP) { const a = nest[web.a(i)], b = nest[web.b(i)]; g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); } g.stroke(); g.setLineDash([]);
      // Where she is headed.
      if (w.goal !== NONE && s.slot === NONE) { g.strokeStyle = "rgb(255 236 190 / .55)"; g.lineWidth = 1.5; g.beginPath(); g.arc(X(w.gx), Y(w.gy), 6 + Math.sin(t * 6), 0, 7); g.stroke(); }
      for (let i = 0; i < life.maxPrey; i++) { const p = life.prey(i); if (!p.held) continue; const r = (p.radius * 1.9 + 0.05) * k, mine = s.slot === i;
        if (!p.wrap) { const left = 1 - p.busy / [2400, 840, 3000, 1100, 2600][p.kind]; g.strokeStyle = `rgb(255 178 92 / ${(mine ? 0.9 : 0.5) * seen})`; g.lineWidth = 2; g.beginPath(); g.arc(X(p.x), Y(p.y), r, -Math.PI / 2, -Math.PI / 2 + left * 2 * Math.PI); g.stroke(); }
        const all = life.job(); if (mine && all && s.work) { g.strokeStyle = "#fff8e6"; g.lineWidth = 3; g.beginPath(); g.arc(X(p.x), Y(p.y), r + 4, -Math.PI / 2, -Math.PI / 2 + Math.min(1, (s.doing === DO.EAT ? p.busy : s.work) / all) * 2 * Math.PI); g.stroke(); } }
      // What she feels in her leaf: rings where the web shakes, and pulses running up the signal thread.
      felt = felt.filter(f => t - f.from < 0.9); if (inside > 0.05) for (const f of felt) { const age = (t - f.from) / 0.9, a = (1 - age) * inside, big = f.strong; g.strokeStyle = `rgb(255 226 170 / ${0.75 * a})`; g.lineWidth = 1 + 3 * big; g.beginPath(); g.arc(X(f.x), Y(f.y), (0.03 + age * 0.26 * big) * k, 0, 7); g.stroke();
        if (!web.broken(T() - 1)) { const run = clamp(age * 2.4, 0, 1), px = mix(hub[0], home[0], run), py = mix(hub[1], home[1], run); if (run < 1) { g.fillStyle = `rgb(255 240 205 / ${0.9 * inside})`; g.beginPath(); g.arc(X(px), Y(py), 1.5 + 4.5 * big, 0, 7); g.fill(); } } }
    }
    for (const p of pops = pops.filter(p => now - p.from < 1500)) { const a = (now - p.from) / 1500; g.fillStyle = `rgb(255 230 160 / ${1 - a})`; g.font = "22px Palatino, Georgia, serif"; g.textAlign = "center"; g.shadowColor = "#000"; g.shadowBlur = 5; g.fillText(p.text, X(p.x), Y(p.y) - 34 * a); g.shadowBlur = 0; }
  }

  // Writing to the page makes the browser lay it out again, so write only what changed.
  const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; }, stretch = (el, share) => { const v = `${(share * 100).toFixed(1)}%`; if (el.dataset.at !== v) { el.dataset.at = v; el.style.width = v; } };
  function hud() {
    const on = playing && !spring && s.phase !== NIGHT; $("hud").hidden = $("hour").hidden = !on; if (now > toastUntil || !on && (!spring || spring.done)) put($("toast"), "");
    if (on) { const laid = run.eggs + s.eggs; put($("eggs"), laid ? `${laid} eggs` : ""); const e = Math.ceil(s.energy); put($("energy"), e); $("hud").classList.toggle("low", e < 20); const bar = $("hud").querySelector(".bar"); if (bar.getAttribute("aria-valuenow") !== String(e)) bar.setAttribute("aria-valuenow", e); stretch(bar.firstElementChild, e / 100);
      put($("part"), `Day ${run.day} · ` + (s.phase === BUILDING ? "Before dawn" : s.phase === DUSK ? "Dusk" : s.clock < MORNING ? "Morning" : "Afternoon")); stretch($("hour").querySelector("i"), daylight); }
    if (active()) {
      let stuck = null; for (let i = 0; i < life.maxPrey; i++) { const p = life.prey(i); if (p.held && !p.wrap) stuck = p; }
      if (stuck && now > toastUntil) teach("stuck", hidden() ? "You feel the web shake. Click where it trembles to go and see." : "Something is stuck. Click it and she'll catch it.");
      if (!stuck && !stalking() && now > toastUntil && s.clock > 900 && !hidden()) teach("wait", "From the center she reaches prey fastest, but birds find her sooner there. Resting in the leaf also uses half the energy.");
    }
    if (s.phase === NIGHT && playing && !spring && now - stoppedAt > (closed() ? 4200 : 1500) && $("over").hidden) {
      const lived = lasted(), count = lived ? run.day : run.day - 1, record = count > best; if (record) { best = count; try { if (trial < 0) localStorage.setItem("weaver-best", best); } catch { /* not kept */ } }
      const eggs = run.eggs + s.eggs, most = eggs > bestEggs; if (most) { bestEggs = eggs; try { if (trial < 0) localStorage.setItem("weaver-eggs", eggs); } catch { /* not kept */ } }
      $("tally").textContent = lived ? `${closed() ? "She lived all six of her days" : `She has survived ${days(count)}`}.${record && count > 1 ? " That's your best yet." : ""}` : `${count ? `She survived ${days(count)} and died on day ${run.day}.` : "She died on her first day."}${record && count ? " That's your best yet." : best > count ? ` Your best is ${days(best)}.` : ""}`; if (eggs) $("tally").textContent = `She has left ${eggs} eggs${most ? ", your best yet" : bestEggs > eggs ? `. Your best is ${bestEggs}` : ""}. ` + $("tally").textContent; $("again").textContent = !over() ? `On to day ${run.day + 1}` : clutches().length ? "See what became of her eggs" : "Begin a new life";
      $("over").hidden = false; const end = closed() ? closing(s.last, eggs, s.mated) : explain(s.fate, tale, s, ["gnat", "moth", "beetle", "butterfly", "wasps"].map(k => s[k])); $("fate").textContent = end.head; $("why").textContent = end.what;
      for (const k of ["better", "real", "wider", "survive"]) { $(k).textContent = end[k] ?? ""; $(k).parentElement.hidden = !end[k]; }
      $("read").replaceChildren(...(end.links ?? []).flatMap((k, i) => { const [text, href] = source(k), a = document.createElement("a"); a.href = href; a.textContent = text; a.target = "_blank"; a.rel = "noopener"; return i ? [" · ", a] : [a]; })); $("read").hidden = !end.links; $("over").scrollTop = $("tale").scrollTop = 0;
      const ate = ["gnat", "moth", "beetle", "butterfly", "wasps"].map((k, i) => [s[k], NAMES[i].toLowerCase()]).filter(([c]) => c).map(([c, k]) => `${c} ${c === 1 ? k : k === "butterfly" ? "butterflies" : k + "s"}`).join(", ") || "nothing", rows = [["Energy left", Math.ceil(s.energy)], ["Ate", ate], ["Got away", s.slipped], ["Birds", s.birds], ...(s.eggs ? [["Eggs laid tonight", s.eggs]] : []), ...(s.supper ? [["Males eaten", s.supper]] : []), ["Spent on silk", Math.round(s.spent)], ["Regained from silk", Math.round(s.back)]];
      $("sums").replaceChildren(...rows.flatMap(([k, v]) => { const a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; const pair = document.createElement("div"); pair.append(a, b); return [pair]; })); $("again").focus({ preventScroll: true });
    }
  }
  window.demo = { web, life, scene, busy: () => playing, state: () => s, at: (x, y) => [X(x), Y(y)], set fast(v) { fast = v; } };
  if (trial >= 0) run = { day: LAST_DAY, energy: 80, mated: true, eggs: 240, sacs: [240], seed: 1 };
  const returned = trial < 0 && recall(); greet(); fresh(); if (returned) logged(`page was SHUT DOWN during day ${run.day}`); $("report").hidden = !troubled(); if (returned) $("note").textContent = `The page was shut down, so she's back at the start of day ${run.day}.`;
  // Browsers allow sound only after the first tap, click, or key, so the breeze and birds begin then.
  for (const k of ["pointerup", "touchend", "click", "keydown"]) addEventListener(k, () => sound.start(), { once: true, passive: true });
  // The test links open straight into the ending.
  if (trial >= 0) $("setup").requestSubmit();
  requestAnimationFrame(frame);
}
main().catch(e => { fail(`The game could not start: ${e.message}. Closing other tabs or apps may help.`, `could not start: ${e.message}`); console.error(e); });
for (const id of ["copy", "report"]) document.getElementById(id).onclick = e => copy(e.currentTarget);
document.getElementById("retry").onclick = () => location.reload();
