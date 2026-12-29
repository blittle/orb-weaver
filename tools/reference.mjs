// Independent JavaScript version of the spring and sqrt checks.
// It supplies the expected values used by spring_tests.blood and web/index.html.
const f = new Float64Array(1), b = new BigUint64Array(f.buffer);
const bits = v => (f[0] = v, b[0]);
const START = 14695981039346656037n;
const hash = (h, v) => BigInt.asUintN(64, (h ^ bits(v)) * 1099511628211n);
const mix = x => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; };

export function trajectory(ticks) {
  let x = 1.6, y = 0.9, vx = 0, vy = 0, h = START;
  const rest = 1, k = 40, c = 2, m = 1, dt = 1 / 120;
  for (let i = 0; i < ticks; i++) {
    const len = Math.sqrt(x * x + y * y);
    if (len > 1e-9) {
      const nx = x / len, ny = y / len;
      const force = -(k * (len - rest)) - c * (vx * nx + vy * ny);
      const kick = force / m * dt;
      vx += kick * nx; vy += kick * ny;
    }
    x += vx * dt; y += vy * dt;
    for (const v of [x, y, vx, vy]) h = hash(h, v);
  }
  return { h, x, y, length: Math.sqrt(x * x + y * y) };
}

export function sqrts(count) {
  let r = 1, h = START;
  for (let i = 0; i < count; i++) {
    r = mix(r); const high = BigInt(r);
    r = mix(r); const mant = (high << 32n | BigInt(r)) & 4503599627370495n;
    r = mix(r); const exp = BigInt(r % 2046 + 1);
    b[0] = exp << 52n | mant;
    h = hash(h, Math.sqrt(f[0]));
  }
  return h;
}

if (import.meta.url === `file://${encodeURI(process.argv[1])}`) {
  console.log("trajectory(2400)", trajectory(2400));
  console.log("sqrt(10000)", sqrts(10000));
}
