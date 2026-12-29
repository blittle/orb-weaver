// Loads the Blood core and gives pages a typed view of its memory.
// Byte offsets come from the layout documented in src/web.blood.
const NODE = 80, THREAD = 88;
export const FRAME = 0, RADIAL = 1, SPIRAL = 2;

export async function loadCore({ webs = 1 } = {}) {
  const { instance } = await WebAssembly.instantiateStreaming(fetch("web.wasm"), {});
  const core = instance.exports;
  core.__wasm_call_ctors?.();
  if (core.web_node_bytes() !== NODE || core.web_thread_bytes() !== THREAD)
    throw new Error("the page and the core disagree about the memory layout");

  const maxNodes = core.spider_max_nodes() * webs, maxThreads = core.spider_max_threads() * webs;
  const nodes = core.blood_alloc(maxNodes * NODE, 16) >>> 0;
  const threads = core.blood_alloc(maxThreads * THREAD, 16) >>> 0;
  const out = core.blood_alloc(16, 16) >>> 0;
  if (!nodes || !threads || !out) throw new Error("could not allocate the web");

  let f64, u32;
  // WebAssembly memory can grow, which detaches old views.
  const fresh = () => {
    if (!f64?.length) { // a detached view has no length, and asking for memory.buffer each time is slow
      f64 = new Float64Array(core.memory.buffer);
      u32 = new Uint32Array(core.memory.buffer);
    }
  };
  const nf = (i, byte) => (fresh(), f64[(nodes + i * NODE + byte) >> 3]);
  const tf = (i, byte) => (fresh(), f64[(threads + i * THREAD + byte) >> 3]);
  const tu = (i, byte) => (fresh(), u32[(threads + i * THREAD + byte) >> 2]);

  const web = {
    core, maxNodes, maxThreads, nodeCount: 0, threadCount: 0, strands: 0, hub: 0,
    spin({ seed, stiffness = 1, limit = 1, spacing = 0.075 }) {
      if (!core.spider_build(nodes, maxNodes, threads, maxThreads, out, seed, stiffness, limit, spacing)) return false;
      fresh();
      [web.nodeCount, web.threadCount, web.strands, web.hub] = u32.subarray(out >> 2, (out >> 2) + 4);
      return true;
    },
    step: ticks => core.web_step(nodes, web.nodeCount, threads, web.threadCount, ticks),
    load: (node, amount) => !!core.web_set_load(nodes, web.nodeCount, node, amount),
    nudge: (node, dx, dy) => !!core.web_nudge(nodes, web.nodeCount, node, dx, dy),
    x: i => nf(i, 0), y: i => nf(i, 8), carried: i => nf(i, 56),
    pinned: i => (fresh(), u32[(nodes + i * NODE + 72) >> 2] === 1),
    a: i => tu(i, 0), b: i => tu(i, 4), kind: i => tu(i, 8), broken: i => tu(i, 12) === 1, strand: i => tu(i, 20),
    /** How close a thread is to snapping, from 0 to 1. */
    danger: i => Math.min(Math.max(tf(i, 56) / tf(i, 48), 0), 1),
  };
  web.memory = { nodes, threads, fresh, f64: () => (fresh(), f64), u32: () => (fresh(), u32) };
  return web;
}

const WORLD = ["version", "tick", "seed", "stiffness", "limit", "spacing", "nodes", "threads", "strands", "hub", "moves", "applied", "caught", "escaped", "score", "broken"];
const PREY = 280, MOVE = 24;
export const KINDS = ["Gnat", "Moth", "Beetle"];
export const REFUSED = ["", "That throw is out of range.", "The log is full. Reset to keep throwing.", "Too many insects at once. Wait for some to fall, or reset.", "Wait for the replay to finish."];

/** A sandbox round: the web plus prey, settings, and the log of throws. */
export function openWorld(web) {
  const { core, maxNodes, maxThreads } = web, m = web.memory;
  if (core.world_bytes() !== WORLD.length * 4 || core.prey_bytes() !== PREY || core.move_bytes() !== MOVE)
    throw new Error("the page and the core disagree about the memory layout");
  const maxPrey = core.max_prey(), maxMoves = core.max_moves(), points = 40;
  const [w, prey, moves, path] = [WORLD.length * 4, maxPrey * PREY, maxMoves * MOVE, points * 16].map(n => core.blood_alloc(n, 16) >>> 0);
  if (!w || !prey || !moves || !path) throw new Error("could not allocate the round");

  const state = () => { const u = m.u32(); return Object.fromEntries(WORLD.map((k, i) => [k, u[(w >> 2) + i]])); };
  const sync = () => { const s = state(); web.nodeCount = s.nodes; web.threadCount = s.threads; web.strands = s.strands; web.hub = s.hub; };
  return {
    state, maxPrey,
    start({ seed, stiffness, limit, spacing }) {
      const ok = !!core.world_start(w, m.nodes, maxNodes, m.threads, maxThreads, prey, maxPrey, seed, stiffness, limit, spacing);
      if (ok) sync();
      return ok;
    },
    rewind() { const ok = !!core.world_rewind(w, m.nodes, maxNodes, m.threads, maxThreads, prey, maxPrey); if (ok) sync(); return ok; },
    /** Returns 0 when accepted, or an index into REFUSED. */
    throw: t => core.world_throw(w, prey, maxPrey, moves, maxMoves, t.side, t.kind, t.height, t.angle, t.power),
    step(ticks) { return core.world_step(w, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey, moves, maxMoves, ticks); },
    hash: () => BigInt.asUintN(64, core.world_hash(w, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey)),
    aim(t) {
      const n = core.aim_path(path, points * 2, t.side, t.kind, t.height, t.angle, t.power);
      return Array.from({ length: n }, (_, i) => [m.f64()[(path >> 3) + i * 2], m.f64()[(path >> 3) + i * 2 + 1]]);
    },
    prey(i) {
      const f = m.f64(), u = m.u32(), at = prey + i * PREY;
      return { x: f[at >> 3], y: f[(at >> 3) + 1], vx: f[(at >> 3) + 2], vy: f[(at >> 3) + 3], radius: f[(at + 56) >> 3], kind: u[(at + 232) >> 2], state: u[(at + 236) >> 2] };
    },
    move(i) {
      const u = m.u32(), at = (moves + i * MOVE) >> 2;
      return { tick: u[at], side: u[at + 1], kind: u[at + 2], height: u[at + 3] | 0, angle: u[at + 4] | 0, power: u[at + 5] };
    },
  };
}

const LIFE = 5432, MALE = 3688, DAUBER = 3600, PORTIA = 1904;
const LIFE_F = ["energy", "eaten", "rate", "notice", "keen", "aimX", "aimY", "mendX", "mendY", "airX", "airY", "gust", "carried", "spent", "back", "lean"];
const LIFE_U = ["version", "tick", "seed", "place", "size", "phase", "clock", "fate", "nodes", "threads", "hub", "leaf", "first", "cursor", "rng", "doing", "slot", "work", "load", "shaking", "stunned", "bird", "birdLeft", "nextPrey", "wasp", "birds", "gnat", "moth", "beetle", "butterfly", "wasps", "slipped"];
export const TEMP = 3, SIGNAL = 4, TWIG = 5;
export const NONE = 4294967295;
/** What she can be told to do. The numbers come from src/life.blood. */
export const DO = { VISIT: 0, WRAP: 1, BITE: 2, CUT: 3, EAT: 4, FETCH: 5, MEND: 6, EAT_WEB: 7, HUB: 8, LEAF: 9, DROP: 10, CLIMB: 11, SHAKE: 12, STILL: 13, STOP_BUILDING: 14, SLEEP: 15, LAY: 16, STOP_LAYING: 17, BITE_HIM: 18, JOLT: 19 };
export const BUILDING = 0, DAY = 1, DUSK = 2, NIGHT = 3;
export const ABSENT = 0, COURTING = 1, NEARING = 2, MATING = 3, THIEVING = 4, FLEEING = 5;
export const QUIET = 0, COMING = 1, SEARCHING = 2, CHASING = 3, GOING = 4;
export const GONE = 0, STALKING = 1, CROUCHING = 2, RETREATING = 3, AWAY = 0, WARNING = 1, WATCHING = 2, STRIKING = 3, LEAVING = 4;

/** One day as an orb weaver. */
export function openLife(web) {
  const { core, maxNodes, maxThreads } = web, m = web.memory;
  if (core.life_bytes() !== LIFE || core.prey_bytes() !== PREY) throw new Error("the page and the core disagree about the memory layout");
  const maxPrey = core.max_prey(), l = core.blood_alloc(LIFE, 16) >>> 0, prey = core.blood_alloc(maxPrey * PREY, 16) >>> 0;
  if (!l || !prey) throw new Error("could not allocate the day");
  const all = () => [l, m.nodes, web.nodeCount, m.threads, web.threadCount], f = byte => m.f64()[(l + byte) >> 3], u = byte => m.u32()[(l + byte) >> 2];
  let log = [];
  const note = (code, ...what) => { if (code === 0) log.push([u(1780), ...what]); return code; };
  const life = {
    maxPrey, log: () => log,
    /** `day` counts from 1 and `energy` runs from 25 to 80. Leave both out for a full day at 60.
     *  `tall`, from 1 to 2.4, is how much higher than wide her web is. */
    start(seed, place, size, day = 5, energy = 60, mated = false, tall = 1) {
      if (!core.life_start(l, m.nodes, maxNodes, m.threads, maxThreads, prey, maxPrey, seed, place, size, tall) || !core.life_dawn(l, day, energy, mated)) return false;
      const s = life.state(); web.nodeCount = s.nodes; web.threadCount = s.threads; web.hub = s.hub; log = [];
      return true;
    },
    state: () => ({ ...Object.fromEntries(LIFE_F.map((k, i) => [k, f(1648 + i * 8)])), ...Object.fromEntries(LIFE_U.map((k, i) => [k, u(1776 + i * 4)])), dives: u(3592), low: u(3596), day: u(3680), laid: f(5376), mated: u(5384) === 1, eggs: u(5388), supper: u(5392), last: u(3684) - 1, waned: u(5396), chill: f(5400), high: Math.sqrt(f(5408)) }),
    walker: () => ({ x: f(0), y: f(8), vx: f(16), vy: f(24), line: f(32), at: f(40), gx: f(56), gy: f(64), hanging: u(72) === 1, thread: u(76), goal: u(80), tie: u(84), stay: u(92) === 1, heading: u(96), lost: u(104) === 1, moving: u(108) === 1 }),
    /** The male that courts her. */
    male: () => ({ x: f(MALE), y: f(MALE + 8), hanging: u(MALE + 72) === 1, moving: u(MALE + 108) === 1, nerve: f(MALE + 1648), ...Object.fromEntries(["state", "left", "here", "shivers", "due", "door", "work", "stolen"].map((k, i) => [k, u(MALE + 1656 + i * 4)])) }),
    /** The mud dauber that hunts her. */
    dauber: () => ({ x: f(DAUBER), y: f(DAUBER + 8), vx: f(DAUBER + 16), vy: f(DAUBER + 24), eye: f(DAUBER + 48), state: u(DAUBER + 56), left: u(DAUBER + 60), visits: u(DAUBER + 64), due: u(DAUBER + 68), locked: u(DAUBER + 72) }),
    /** The jumping spider that hunts her. */
    portia: () => ({ x: f(PORTIA), y: f(PORTIA + 8), line: f(PORTIA + 32), hanging: u(PORTIA + 72) === 1, tie: u(PORTIA + 84), moving: u(PORTIA + 108) === 1, nerve: f(PORTIA + 1648), brave: f(5416), ...Object.fromEntries(["state", "left", "plucks", "beat", "guise", "visits", "due", "door"].map((k, i) => [k, u(PORTIA + 1656 + i * 4)])) }),
    way: node => u(112 + node * 4),
    step(ticks) { let left = ticks; while (left > 0) { const n = core.life_step(...all(), prey, maxPrey, left); if (!n) break; left -= n; } },
    /** Orders return 0 when accepted. Accepted ones are logged with their tick. */
    go: (x, y) => note(core.life_go(...all(), x, y), "go", x, y),
    mend: (x, y) => note(core.life_mend(...all(), x, y), "mend", x, y),
    order: (what, slot = 0) => note(core.life_order(...all(), prey, maxPrey, what, slot), "order", what, slot),
    /** Make this her last day, before it starts. 0 a freeze, 1 a drought, 2 a mantis. */
    makeLast: which => core.life_last(l, which),
    /** The mantis, on a last day that ends with it. */
    mantis: () => ({ x: f(PORTIA), y: f(PORTIA + 8), left: u(PORTIA + 1660) }),
    /** Ticks her present job takes, or 0. */
    job: () => core.life_job(l, prey, maxPrey),
    hash: () => BigInt.asUintN(64, core.life_hash(...all(), prey, maxPrey)),
    torn: i => web.broken(i) && m.u32()[(m.threads + i * THREAD + 76) >> 2] === 1,
    prey(i) {
      const F = m.f64(), U = m.u32(), p = prey + i * PREY; let bonds = 0;
      for (let k = 0; k < 6; k++) if (U[(p + 208 + k * 4) >> 2] !== NONE) bonds++;
      const state = U[(p + 236) >> 2], side = U[(p + 240) >> 2];
      return { slot: i, x: F[p >> 3], y: F[(p >> 3) + 1], vx: F[(p >> 3) + 2], vy: F[(p >> 3) + 3], radius: F[(p + 56) >> 3], kind: U[(p + 232) >> 2], out: state === 1 || state === 2, held: (state === 1 || state === 2) && side !== 2 && bonds > 0, bonds, busy: U[(p + 248) >> 2], wrap: U[(p + 252) >> 2], clear: U[(p + 260) >> 2] };
    },
  };
  return life;
}

/** Turns animation frames into whole simulation ticks. */
export function ticker() {
  const TICK = 1 / 120;
  let last, owed = 0;
  return now => {
    last ??= now;
    // Never go backwards, and cap the catch-up after a paused tab.
    owed += Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    // Round to the nearest tick, so each frame gets an even share. Some phones round their clock to whole
    // milliseconds, and rounding down would then give 1, 2, or 3 ticks at random, which looks like stutter.
    const ticks = Math.max(0, Math.round(owed / TICK));
    owed -= ticks * TICK;
    return ticks;
  };
}

const DUEL = 200, DUEL_MOVE = 24;
export const SECTORS = 8, REPAIR = 0, THICKEN = 1, REINFORCE = 2;
export const TURN = 0, RESOLVE = 1, OVER = 2, DRAW = 2;
const JOB = 0, THROW = 1, END = 2, UNDO = 3, WRAP = 4;
export const NO_BOT = 3;
const NO_PREY = 4294967295;
export const NO_JOB = 3;
export const DUEL_REFUSED = ["", "It is not your turn.", "That move is out of range.", "Not enough silk.", "There is nothing to do there.",
  "You have none of those left this round.", "The move log is full. End your turn.", "Wait for the replay to finish.", "Nothing is left to attach to there. Mend a neighboring section first."];

/** A two-player match. Load the core with { webs: 2 } so both webs fit. */
export function openDuel(web) {
  const { core, maxNodes, maxThreads } = web, m = web.memory;
  if (core.duel_bytes() !== DUEL || core.duel_move_bytes() !== DUEL_MOVE || core.prey_bytes() !== PREY)
    throw new Error("the page and the core disagree about the memory layout");
  const maxPrey = core.max_prey(), maxMoves = core.duel_max_moves(), points = 40;
  const [d, prey, log, path, sectors] = [DUEL, maxPrey * PREY, maxMoves * DUEL_MOVE, points * 16, maxThreads * 4].map(n => core.blood_alloc(n, 16) >>> 0);
  if (!d || !prey || !log || !path || !sectors) throw new Error("could not allocate the match");
  const wrapTicks = [0, 1, 2, 3].map(k => core.duel_wrap_ticks(k));
  const at = i => m.u32()[(d >> 2) + i], pair = i => [at(i), at(i + 1)];
  const state = () => ({
    tick: at(1), seed: at(2), round: at(3), phase: at(4), active: at(5), first: at(6), winner: at(7), clock: at(8), hub: at(11),
    moves: at(12), applied: at(13), collapsed: at(14) === 1, silk: pair(16), earned: pair(18), spokes: pair(20), gain: pair(22),
    hands: [[at(24), at(25), at(26)], [at(27), at(28), at(29)]], loaded: pair(30), drop: pair(32), condition: pair(34),
    /** Percent of full strength: rightward, then downward. */
    wind: [at(46) | 0, at(47) | 0],
  });
  const sync = ok => { if (ok) { web.nodeCount = at(9); web.threadCount = at(10); core.duel_sector(d, sectors, maxThreads); } return !!ok; };
  const submit = (player, action, what, angle, amount) =>
    core.duel_submit(d, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey, log, maxMoves, player, action, what, angle, amount);
  return {
    state, maxPrey,
    start: seed => sync(core.duel_start(d, m.nodes, maxNodes, m.threads, maxThreads, prey, maxPrey, seed)),
    rewind: () => sync(core.duel_rewind(d, m.nodes, maxNodes, m.threads, maxThreads, prey, maxPrey)),
    /** Each move returns 0 when accepted, or an index into DUEL_REFUSED. */
    job: (player, job, sector) => submit(player, JOB, job, 0, sector),
    throw: (player, kind, angle, power) => submit(player, THROW, kind, angle, power),
    end: player => submit(player, END, 0, 0, 0),
    /** Take back a throw chosen this turn, by its place in the prey list. */
    undo: (player, slot) => submit(player, UNDO, slot, 0, 0),
    /** What a click on a section should do, and its price. */
    next(player, sector) { const job = core.duel_next_job(d, m.threads, web.threadCount, player, sector); return { job, cost: job === NO_JOB ? 0 : this.quote(player, job, sector) }; },
    health: player => core.duel_health(d, player),
    /** Let the bot make one move for the player whose turn it is. Skill 0 to 2; style 0 is normal play. */
    bot: (skill, style = 0) => core.duel_bot(d, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey, log, maxMoves, skill, style),
    /** The latest logged move: what it was, and its angle and amount. */
    lastMove() { return this.move(at(12) - 1); },
    move(i) { const u = m.u32(), p = (log + i * DUEL_MOVE) >> 2; return { player: u[p], action: ["job", "throw", "end", "undo", "wrap"][u[p + 1]], what: u[p + 2], angle: u[p + 3] | 0, amount: u[p + 4] }; },
    /** Send a player's spider to wrap a caught bug, by its place in the prey list. */
    wrap: (player, slot) => submit(player, WRAP, slot, 0, 0),
    /** Where a spider is during a volley, and which bug she is after, or -1. */
    spider(p) { const f = m.f64(), t = at(44 + p); return { x: f[(d + 144 + p * 8) >> 3], y: f[(d + 160 + p * 8) >> 3], target: t === NO_PREY ? -1 : t }; },
    /** Advance time, stopping if the phase changes. After a rewind this plays the logged moves too.
     * `bots` holds the skill of the bot running each spider, or NO_BOT. */
    step: (ticks, bots = [NO_BOT, NO_BOT]) => core.duel_step(d, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey, log, maxMoves, ticks, ...bots),
    quote: (player, job, sector) => core.duel_quote(d, m.threads, web.threadCount, player, job, sector),
    hash: () => BigInt.asUintN(64, core.duel_hash(d, m.nodes, web.nodeCount, m.threads, web.threadCount, prey, maxPrey)),
    sector: i => m.u32()[(sectors >> 2) + i],
    owner: i => m.u32()[(m.threads + i * THREAD + 16) >> 2],
    level: i => m.u32()[(m.threads + i * THREAD + 72) >> 2],
    planned: i => m.u32()[(m.threads + i * THREAD + 76) >> 2] === 0,
    aim(player, kind, angle, power) {
      const n = core.duel_aim(d, path, points * 2, player, kind, angle, power);
      return Array.from({ length: n }, (_, i) => [m.f64()[(path >> 3) + i * 2], m.f64()[(path >> 3) + i * 2 + 1]]);
    },
    prey(i) {
      const f = m.f64(), u = m.u32(), p = prey + i * PREY;
      let stuck = u[(p + 236) >> 2] === 2;
      for (let k = 0; k < 6; k++) if (u[(p + 208 + k * 4) >> 2] !== 4294967295) stuck = true;
      return { x: f[p >> 3], y: f[(p >> 3) + 1], vx: f[(p >> 3) + 2], vy: f[(p >> 3) + 3], radius: f[(p + 56) >> 3], kind: u[(p + 232) >> 2], state: u[(p + 236) >> 2], side: u[(p + 240) >> 2], calm: u[(p + 244) >> 2], stray: u[(p + 256) >> 2] === 1, busy: u[(p + 248) >> 2], stuck, wrap: Math.min(u[(p + 252) >> 2] / wrapTicks[u[(p + 232) >> 2]], 1) };
    },
  };
}
