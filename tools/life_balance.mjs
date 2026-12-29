// Play whole days with scripted spiders. TALL=2.15 tries the web a phone gets. node tools/life_balance.mjs <place> <size> <first seed> <days>
import fs from "node:fs"; import { pathToFileURL } from "node:url";
const [place, span, from, days] = process.argv.slice(2).map(Number);
globalThis.fetch = async () => new Response(fs.readFileSync("web/web.wasm"), { headers: { "content-type": "application/wasm" } });
const { loadCore, openLife, ABSENT, COURTING, NEARING, MATING, FLEEING, DO, NONE, BUILDING, DUSK, NIGHT, QUIET, COMING, SEARCHING, CHASING, GOING, GONE, STALKING, CROUCHING, AWAY, WARNING, WATCHING, STRIKING, LEAVING } = await import(pathToFileURL(process.cwd() + "/web/core.js"));
const web = await loadCore(), L = openLife(web), FOOD = [2, 6, 14, 10, 12];
/** Each style acts every half second, about as fast as a person. */
/** Ticks between the scripted player's taps on Portia. */
const TAP = +(process.env.TAP ?? 24);
function day(seed, wanted, number = 5, energy = 60, size = span, mated = false, keep = null) {
  let style = wanted;
  L.start(seed, place, size, number, energy, mated, +(process.env.TALL ?? 1));
  while (L.state().phase === BUILDING) L.step(60);
  const built = L.state().tick; let idle = 0, gap = 0, longest = 0, met = 0;
  let low = 100, home = style === "leaf" ? DO.LEAF : DO.HUB, at = null, ate = false;
  while (L.state().phase !== NIGHT) {
    L.step(60); const s = L.state(), w = L.walker(); low = Math.min(low, s.energy); if (s.phase === NIGHT) break;
    // "human" plays like "mixed", but misses about one warning in seven. "careful" misses one in twenty.
    if (wanted === "human" || wanted === "careful") { const n = Math.imul(seed * 31 + number * 1013 + L.state().birds * 7 + L.dauber().visits * 131 + L.portia().visits * 977, 2654435761) >>> 0; style = n % 100 < (wanted === "human" ? 14 : 5) ? "hub" : "mixed"; }
    // Dull time: nothing stuck, nothing to do, and no bird about.
    let stuck = 0; for (let i = 0; i < L.maxPrey; i++) if (L.prey(i).held) stuck++;
    if (s.phase !== DUSK) { if (!stuck && !s.doing && !w.moving && !s.load && s.bird === AWAY) { idle += 0.5; gap += 0.5; longest = Math.max(longest, gap); } else gap = 0; }
    const danger = ((style === "mixed" || style === "late") || style === "naive") && s.bird !== AWAY && s.bird !== LEAVING;
    if (s.phase === DUSK) {
      // `keep` is the energy she holds back when she lays. Leave it out and she never mates.
      if (s.doing === DO.LAY) { if (s.energy <= keep) L.order(DO.STOP_LAYING); continue; }
      if ((s.clock > 2000 || ate) && keep !== null && s.mated && s.energy > keep + 1 && at === "leaf" && L.order(DO.LAY) === 0) continue;
      if (s.clock > 2400 || ate) { if (L.order(DO.SLEEP) && at !== "leaf") { L.order(DO.LEAF); at = "leaf"; } continue; }
      if (at !== "eatweb" && !s.doing) { L.order(DO.EAT_WEB); at = "eatweb"; } else if (!s.doing) ate = true;
      continue;
    }
    // Spiders that never use the leaf: "freeze" keeps still, "drop" hangs on its line until the bird has gone,
    // and "dodge" keeps still, then drops a third of a second after the dive begins.
    // Against the mud dauber, "mixed" goes to the leaf as soon as she hears it, and "late" only once it has found her.
    // "drop" drops, and the rest sit still or carry on.
    const m = L.dauber(), dauber = m.state === COMING || m.state === SEARCHING || m.state === CHASING;
    if (dauber && (style === "mixed" || (style === "late" && m.state === CHASING))) { if (w.stay) L.order(DO.CLIMB); if (at !== "hide") { if (L.order(DO.LEAF)) at = "hide"; } continue; }
    if (dauber && style === "drop") { if (!w.hanging) L.order(DO.DROP); at = null; continue; }
    if (dauber && style === "freeze") { if (at !== "still") { L.go(w.x, w.y); at = "still"; } continue; }
    const wild = ["freeze", "drop", "dodge"].includes(style), near = s.bird === WARNING || s.bird === WATCHING || s.bird === STRIKING;
    if (wild && near) {
      if (style === "drop") { if (!w.hanging) L.order(DO.DROP); at = null; continue; }
      if (at !== "still") { L.go(w.x, w.y); at = "still"; }
      while (style === "dodge" && L.state().bird === WATCHING) L.step(6);
      if (style === "dodge" && L.state().bird === STRIKING) { L.step(36); L.order(L.walker().stay ? DO.CLIMB : DO.DROP); L.step(48); }
      continue;
    }
    if (wild && (at === "still" || w.stay) && s.bird === AWAY) { if (w.stay) L.order(DO.CLIMB); at = null; }
    if (danger) { if (at !== "hide") { L.order(DO.LEAF); at = "hide"; }
      if (s.bird === STRIKING || s.notice > 0.6) L.order(DO.DROP); continue; }
    // "mixed" knows Portia: shake when she is near and in sight, drop when she crouches. "naive" ignores her.
    const q = L.portia(); if (q.state === STALKING || q.state === CROUCHING) { met = Math.max(met, q.visits); }
    if (((style === "mixed" || style === "late") || wild) && (q.state === STALKING || q.state === CROUCHING)) {
      if (q.state === CROUCHING) { if (!w.hanging) L.order(DO.DROP); at = null; continue; }
      const gap = Math.hypot(q.x - w.x, q.y - w.y);
      if (w.stay) { L.order(DO.CLIMB); continue; }
      if (!w.hanging && gap < 1.0) { if (L.order(DO.JOLT)) L.order(DO.HUB); else for (let k = 0; k < 6 && L.portia().state === STALKING; k++) { L.step(TAP); L.order(DO.JOLT); } at = null; continue; }
    } else if (s.shaking) L.order(DO.STILL);
    if (((style === "mixed" || style === "late") || wild) && w.stay) L.order(DO.CLIMB);
    if (at === "hide") { L.order(DO.CLIMB); at = null; }
    const he = L.male(); if (keep !== null) {
      if (s.mated && he.state === FLEEING && L.order(DO.BITE_HIM) === 0) continue;
      if (!s.mated && (he.state === COURTING || he.state === NEARING || he.state === MATING)) { if (s.load) { if (!s.doing) L.order(DO.EAT); at = null; } else if (at !== "wait") { L.order(DO.HUB); at = "wait"; } continue; }
      if (at === "wait") at = null;
    }
    if (s.stunned || (s.doing && s.slot !== NONE && s.doing !== DO.VISIT)) continue;
    if (s.load) { if (style === "hub") { if (!s.doing) L.order(DO.EAT); } else if (!w.moving && !s.doing) L.order(DO.LEAF); at = null; continue; }
    if (s.slot !== NONE) { const p = L.prey(s.slot); if (p.held && p.wrap) { L.order(style === "leaf" ? DO.FETCH : DO.EAT, s.slot); continue; } if (p.held && w.goal !== NONE) continue; }
    const list = []; for (let i = 0; i < L.maxPrey; i++) { const p = L.prey(i); if (p.held) list.push(p); }
    if (list.length) {
      const score = p => FOOD[p.kind] / (1 + Math.hypot(p.x - w.x, p.y - w.y) * 2 + (p.wrap ? 2 : 0)); list.sort((a, b) => score(b) - score(a));
      const p = list[0]; L.order(p.wrap ? DO.EAT : p.kind === 2 || p.kind === 4 ? DO.WRAP : DO.BITE, p.slot); at = null; continue;
    }
    if (style !== "none" && !s.doing && at !== "home") { L.order(home); at = "home"; }
  }
  const s = L.state(); return { eggs: s.eggs, mated: s.mated, supper: s.supper, stolen: L.male().stolen, fate: s.fate, energy: s.energy, low, birds: s.birds, eaten: s.eaten, built: built / 120, total: s.tick / 120, idle, longest, met, slipped: s.slipped, spent: s.spent };
}
// "runs" plays whole lives, day after day, until she dies or the frost comes after day 6.
if (process.argv[7] === "runs") {
  // "human:30" mates when she can, and lays each dusk down to 30 energy.
  for (const plan of process.argv[6].split(",")) for (let i = 0; i < days; i++) {
    const [style, held] = plan.split(":"), keep = held === undefined ? null : +held; let energy = 60, number = 1, mated = false, eggs = 0, met = 0, supper = 0, stolen = 0, r; const kept = [];
    for (; number <= 6; number++) {
      r = day(from + i, style, number, energy, span, mated, keep !== null && number === 6 ? 12 : keep); eggs += r.eggs; if (r.mated && !mated) met = number; mated = r.mated; supper += r.supper; stolen += r.stolen;
      if (r.fate !== 0 && r.fate !== 3) break; kept.push(Math.round(r.energy)); energy = Math.min(80, Math.max(r.eggs ? 25 : 45, r.energy));
    }
    console.log(JSON.stringify({ style: plan, place, day: number, eggs, met, supper, stolen, fate: ["lived", "starved", "bird", "out", "portia", "dauber"][r.fate], kept }));
  }
  process.exit();
}
for (const style of (process.argv[6] ?? "hub,leaf,naive,mixed,freeze,drop,dodge").split(",")) {
  const all = []; for (let i = 0; i < days; i++) all.push(day(from + i, style));
  const avg = k => +(all.reduce((a, r) => a + r[k], 0) / days).toFixed(1), n = f => all.filter(r => r.fate === f).length;
  console.log(JSON.stringify({ place, size: span, style, safe: n(0), starved: n(1), taken: n(2), out: n(3), pounced: n(4), stung: n(5), met: avg("met"), energy: avg("energy"), low: avg("low"), eaten: avg("eaten"), slipped: avg("slipped"), birds: avg("birds"), built: avg("built"), total: avg("total"), idle: avg("idle"), longest: avg("longest"), least: Math.min(...all.map(r => +r.energy.toFixed(0))) }));
}
