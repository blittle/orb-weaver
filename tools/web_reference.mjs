// Independent JavaScript version of the web physics and the small hand-built web.
// It supplies the expected hash used by web_tests.blood and web/index.html.
const f = new Float64Array(1), b = new BigUint64Array(f.buffer);
const hash = (h, v) => (f[0] = v, BigInt.asUintN(64, (h ^ b[0]) * 1099511628211n));
const SILK = [[120, .15, .35, .95], [60, .1, .3, .95], [8, .05, 1.5, 1]];

export function build(ks = 1, ls = 1) {
  const d = Math.sqrt(.5), dirs = [[1,0],[d,d],[0,1],[-d,d],[-1,0],[-d,-d],[0,-1],[d,-d]];
  const N = [], T = [];
  const node = (x, y, pin = false) => N.push({ x, y, vx: 0, vy: 0, m: .02, load: 0, pin });
  const join = (p, q, kind) => {
    const [k, c, lim, slack] = SILK[kind], dx = N[q].x - N[p].x, dy = N[q].y - N[p].y;
    T.push({ p, q, kind, rest: Math.sqrt(dx*dx + dy*dy) * slack, k: k * ks, c, lim: lim * ls, strain: 0, t: 0, broken: 0 });
  };
  for (const i of [1,3,5,7]) node(dirs[i][0] * 1.5, dirs[i][1] * 1.5, true);
  for (const r of [1, .68, .36]) for (const [x, y] of dirs) node(x * r, y * r);
  node(0, 0);
  for (let i = 0; i < 4; i++) join(i, 5 + 2 * i, 0);
  for (let i = 0; i < 8; i++) join(4 + i, 4 + (i + 1) % 8, 0);
  for (const [from, to] of [[4, 12], [12, 20]]) for (let i = 0; i < 8; i++) join(from + i, to + i, 1);
  for (let i = 0; i < 8; i++) join(20 + i, 28, 1);
  for (const r of [12, 20]) for (let i = 0; i < 8; i++) join(r + i, r + (i + 1) % 8, 2);
  return { N, T };
}

export function tick({ N, T }, substeps = 16) {
  const dt = 1 / 120 / substeps;
  for (let s = 0; s < substeps; s++) {
    for (const n of N) { const m = n.m + n.load; n.fx = -(.6 * m * n.vx); n.fy = 10 * m - .6 * m * n.vy; }
    for (const t of T) {
      if (t.broken) continue;
      const p = N[t.p], q = N[t.q], dx = q.x - p.x, dy = q.y - p.y, len = Math.sqrt(dx*dx + dy*dy);
      t.strain = (len - t.rest) / t.rest; t.t = 0;
      if (t.strain > t.lim) { t.broken = 1; t.strain = 0; continue; }
      if (t.strain <= 0) continue;
      const nx = dx / len, ny = dy / len;
      const pull = t.k * t.strain + t.c * ((q.vx - p.vx) * nx + (q.vy - p.vy) * ny);
      if (pull <= 0) continue;
      t.t = pull; p.fx += pull * nx; p.fy += pull * ny; q.fx -= pull * nx; q.fy -= pull * ny;
    }
    for (const n of N) {
      if (n.pin) continue;
      const k = dt / (n.m + n.load);
      n.vx += n.fx * k; n.vy += n.fy * k; n.x += n.vx * dt; n.y += n.vy * dt;
    }
  }
}

// Each stage hangs a load on the hub and runs for `ticks`.
export function scenario(stages) {
  const w = build(); let h = 14695981039346656037n; const log = [];
  for (const [load, ticks] of stages) {
    w.N[28].load = load;
    for (let i = 0; i < ticks; i++) {
      tick(w);
      for (const n of w.N) for (const v of [n.x, n.y, n.vx, n.vy]) h = hash(h, v);
      for (const t of w.T) for (const v of [t.t, t.broken]) h = hash(h, v);
    }
    const max = k => Math.max(...w.T.filter(t => t.kind === k && !t.broken).map(t => t.strain / t.lim)).toFixed(2);
    log.push({ load, hubY: +w.N[28].y.toFixed(3), speed: Math.max(...w.N.map(n => Math.hypot(n.vx, n.vy))).toExponential(1),
      broken: w.T.filter(t => t.broken).length, frame: max(0), radial: max(1), spiral: max(2) });
  }
  return { h, log };
}
export const CHECK = [[0, 600], [1, 600], [8, 600], [0, 600]];
if (import.meta.url === `file://${encodeURI(process.argv[1])}`) {
  const { h, log } = scenario(CHECK); console.log("hash", h); console.table(log);
  console.log("settled under each load alone:");
  console.table([0, .25, .5, 1, 1.5, 2, 3, 4, 6, 8].map(l => scenario([[0, 600], [l, 1800]]).log[1]));
}
