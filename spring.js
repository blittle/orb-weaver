// What becomes of her eggs: leaves fall, snow covers the branches, and in spring the sacs open and the young fly off.
// For show only. Everything follows from the time since it began, so it never touches the game's rules.
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Seconds from the start. */
export const SNOW = 3.2, THAW = 7.6, HATCH = 11, LIFT = 17.5, END = 31;
const SHOWN = 6;

/** Where each egg sac hangs: beside her leaf, on the side away from the web. */
export function sacsAt(eggs, home, side) {
  return eggs.slice(0, SHOWN).map((n, i) => ({ x: home[0] + side * (0.02 + 0.095 * (i % 2)), y: home[1] + 0.13 + 0.095 * (i >> 1) - 0.035 * (i % 2), size: 0.020 + 0.022 * Math.min(1, Math.sqrt(n / 500)), eggs: n }));
}
/** The silk each sac hangs by. */
export const stalks = (sacs, home, side) => sacs.map(s => { const top = [home[0] + side * 0.045, home[1] - 0.05]; return [s.x, s.y, Math.hypot(top[0] - s.x, top[1] - s.y), Math.atan2(top[1] - s.y, top[0] - s.x), s.x * 9, 0.7, 0, 0]; });

/** Few enough to draw, but more eggs always show as more young. */
export const youngOf = eggs => clamp(Math.round(3.2 * Math.sqrt(eggs)), 10, 150);

/** `frozen` or `dried` is the sky's tint when a freeze or a drought killed her. The bush starts as that left it: icy, or withered. */
export function openSpring({ eggs, home, side, leaves, branches, half, wide, seed = 1, frozen = null, dried = null }) {
  let r = seed * 4271 % 2147483647 || 5; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
  // Withered leaves hang curled and brown, as they do on her last afternoon.
  const worn = dried ? leaves.map((l, i) => [l[0], l[1], l[2] + 0.35 * Math.sin(i * 2.4), l[3] * 0.78, clamp(l[4] + 0.95, 0, 1), ...l.slice(5)]) : leaves;
  const sacs = sacsAt(eggs, home, side), total = eggs.reduce((a, b) => a + b, 0), count = youngOf(total);
  const fall = leaves.map(() => ({ from: frozen ? 1.6 + rnd() * 3.6 : 0.2 + rnd() * 2.4, turn: (rnd() - 0.5) * 5, sway: rnd() * 6, grow: THAW + 0.4 + rnd() * 2, tone: 0.08 + rnd() * 0.3 }));
  // They leave from high places nearby. Each lookout is the top side of a branch.
  const spots = branches.flatMap(b => [[b[0], b[1] - b[4]], [b[2], b[3] - b[5]]]).filter(([x, y]) => { const d = Math.hypot(x - home[0], y - home[1]); return d > 0.22 && d < 0.95 && y < home[1] + 0.25 && Math.abs(y) < half - 0.1 && Math.abs(x) < wide - 0.05; }).sort(() => rnd() - 0.5), looks = [];
  for (const p of spots) if (looks.length < 7 && looks.every(l => Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.14)) looks.push(p);
  if (!looks.length) looks.push([home[0], home[1] - 0.2]);
  const young = Array.from({ length: count }, (_, i) => {
    let pick = rnd() * sacs.reduce((a, s) => a + s.eggs, 0), k = 0; while (k < sacs.length - 1 && (pick -= sacs[k].eggs) > 0) k++;
    const a = rnd() * 6.283, d = 0.035 + 0.075 * Math.sqrt(rnd()), out = HATCH + 0.5 + 2.6 * i / count + rnd() * 0.5, look = looks[i % looks.length];
    return { sac: sacs[k], out, near: [sacs[k].x + Math.cos(a) * d, sacs[k].y + Math.sin(a) * d], go: HATCH + 3.6 + rnd() * 2.6, look, spread: (rnd() - 0.5) * 0.07, off: LIFT + 8 * i / count + rnd() * 1.2, size: 0.0115 + rnd() * 0.003, beat: rnd() * 6.283, speed: 0.8 + rnd() * 0.5, up: 0.7 + rnd() * 0.7, wild: rnd() };
  });
  return { total, count,
    at(t) {
      const melt = 1 - smooth(THAW - 0.4, THAW + 1.4, t), cold = mix(frozen ? 0.65 : 0, 1, smooth(2.6, SNOW + 1.4, t)) * (1 - smooth(THAW - 0.6, THAW + 1.8, t)), flakes = smooth(frozen ? 0.6 : SNOW, SNOW + 2.4, t) * melt, snow = frozen ? mix(0.34, 1, smooth(0.6, SNOW + 2.4, t)) * melt : flakes, dawn = smooth(THAW, HATCH, t);
      const tint = (frozen ?? dried ?? [1.02, 0.72, 0.48]).map((v, i) => mix(mix(v, [0.80, 0.90, 1.08][i], smooth(frozen ? 0 : dried ? 1.2 : 2.2, SNOW + 1.4, t)), [1.14, 1.10, 0.94][i], dawn)), light = [mix(0.4, -0.25, smooth(1, HATCH, t)), mix(0.15, 0.40, dawn)];
      const green = leaves.map((fresh, i) => { const f = fall[i], l = t < THAW ? worn[i] : fresh;
        if (t < THAW) { const d = Math.max(0, t - f.from), gone = 1 - smooth(1.9, 2.5, d); return [l[0] + 0.10 * d * Math.sin(f.sway + d * 3.2) - side * (frozen ? 0.03 : 0.12) * d, l[1] + 0.10 * d + 0.32 * d * d, l[2] + f.turn * d * 0.6, l[3] * gone, frozen || dried ? l[4] : clamp(l[4] + 0.35 + t * 0.4, 0, 1), l[5], d > 0 ? 0 : l[6], l[7]]; }
        return [l[0], l[1], l[2], l[3] * smooth(f.grow, f.grow + 2.2, t), f.tone, l[5], l[6], l[7]]; });
      const babies = [], threads = stalks(sacs, home, side);
      // Every spider trails silk, so their paths to the lookouts become shared threads.
      looks.forEach((p, i) => { const s = sacs[i % sacs.length], run = smooth(HATCH + 3.4, HATCH + 5.4, t), x = mix(s.x, p[0], run), y = mix(s.y, p[1], run); if (run > 0.01) threads.push([s.x, s.y, Math.hypot(x - s.x, y - s.y), Math.atan2(y - s.y, x - s.x), i, 0.42 * (1 - smooth(END - 4, END, t)), 0, 0]); });
      for (const b of young) { if (t < b.out) continue;
        const c = smooth(b.out, b.out + 1.6, t), creep = 0.006 * Math.sin(t * 1.3 * b.speed + b.beat); let x = mix(b.sac.x, b.near[0], c) + creep, y = mix(b.sac.y, b.near[1], c) + 0.006 * Math.cos(t * 1.1 + b.beat), a = c < 1 ? Math.atan2(b.near[1] - b.sac.y, b.near[0] - b.sac.x) : b.beat + 0.5 * Math.sin(t * 0.7 + b.beat), step = c < 1 ? 1 : 0.25;
        const k = clamp((t - b.go) / (2.4 / b.speed), 0, 1); if (k > 0) { const lx = b.look[0] + b.spread, ly = b.look[1]; a = Math.atan2(ly - y, lx - x); x = mix(x, lx, k); y = mix(y, ly, k); step = k < 1 ? 1 : 0; if (k === 1) a = -Math.PI / 2 + side * 0.5; }
        // On tiptoe with its tail up, it lets out silk until the wind takes it.
        const wait = b.off - t, f = Math.max(0, t - b.off); if (wait < 1.5 && k === 1) { const long = (0.10 + 0.30 * b.up) * smooth(1.5, 0, wait) + 0.12 * Math.min(f, 2);
          x += -side * (0.10 * f * f * b.speed + 0.05 * f) + 0.05 * Math.sin(f * 1.7 + b.beat) * Math.min(f, 1); y -= 0.085 * f * f * b.up + 0.10 * f + 0.02 * Math.sin(f * 2.6 + b.beat) * Math.min(f, 1);
          threads.push([x, y, long, -Math.PI / 2 - side * (0.55 + 0.25 * Math.sin(t * 0.9 + b.beat)) , b.beat, 0.85, 1, 0]); step = f > 0 ? 0.35 : 0; if (f > 0) a = Math.PI / 2 - side * 0.4 + 0.3 * Math.sin(t * 1.4 + b.beat); }
        babies.push([x, y, a, b.size * smooth(b.out, b.out + 0.5, t), b.beat, step, b.wild, 0]); }
      // Move in for the hatching, and back out to watch them go.
      const near = smooth(THAW + 0.6, HATCH + 0.6, t) * (1 - smooth(LIFT - 0.5, LIFT + 4, t)), h = mix(half, half * 0.46, near), k = h / half, cx = clamp(home[0] - side * 0.05, -wide * (1 - k), wide * (1 - k)), cy = clamp(home[1] - 0.05, -half * (1 - k), half * (1 - k));
      return { sky: { tint, light, wet: 0, haze: [0, 0, 0] }, chill: 0.85 * cold, snow, frost: frozen ? 0.64 * melt : 0, dry: dried ? 0.75 * (1 - smooth(1.6, SNOW + 1.8, t)) : 0, leaves: green, babies, threads, half: h, center: [cx * near, cy * near], sacs: sacs.map(s => ({ ...s, size: s.size * (1 - 0.18 * smooth(HATCH, HATCH + 3, t)) })),
        flakes, caption: t < 0.4 ? "" : t < SNOW + 0.6 ? frozen ? "The cold stays. Her eggs are safe in their silk." : dried ? "The cold comes at last. Her eggs are safe in their silk." : "Winter comes. Her eggs are safe in their silk." : t < THAW ? "They wait out the winter." : t < HATCH ? "Spring." : t < LIFT - 1 ? "The sac opens, and her young climb out." : t < END - 3 ? "Each lets out a thread, and the wind takes it." : "", hatched: t >= HATCH, flown: young.filter(b => t > b.off).length, over: t >= END };
    } };
}
