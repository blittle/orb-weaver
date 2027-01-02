// Most sounds here are made in code. The insects' wings, the birdsong, and the alarm call are recordings: see tools/sounds/SOURCES.md.
// Sound only listens to the match. It never changes it.
import { playSpring } from "./music.js";
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const NOTES = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]; // a minor pentatonic scale, so plucks always agree
const EDGE = 0.9; // how far to one side a sound can sit. A little short of the end is easier on headphones.
const note = i => 146.83 * 2 ** (NOTES[clamp(Math.round(i), 0, NOTES.length - 1)] / 12);

/** Recorded wings, by kind: the file, and a gain that makes it as loud as the wings made in code. */
export const RECORDED = { 0: ["gnat", 0.194], 2: ["beetle", 0.113], 3: ["dauber", 0.331], 4: ["wasp", 0.113], 1: ["moth", 0.18], 5: ["butterfly", 0.2] };
/** Recorded calls: phrases of a hermit thrush, and an American robin's sharp call. Each has a gain, like the wings. */
export const CALLS = { song0: 0.022, song1: 0.022, song2: 0.022, song3: 0.022, alarm: 0.026 };
/** Fetch the recordings. Any that fail are left out, and a sound made in code plays instead. */
export async function loadRecordings(ctx, into = {}) {
  const files = [...Object.entries(RECORDED).map(([kind, [name]]) => [kind, `wings/${name}`]), ...Object.keys(CALLS).map(name => [name, `birds/${name}`])];
  await Promise.all(files.map(async ([key, file]) => { try { const r = await fetch(new URL(`./audio/${file}.wav`, import.meta.url)); if (r.ok) into[key] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* the one made in code will do */ } }));
  return into;
}

/** Build the instruments on any audio context, live or offline. `real` holds recordings, and may fill up later. */
export function makeSounds(ctx, real = {}) {
  const rate = ctx.sampleRate, master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), dry = ctx.createGain(), wet = ctx.createGain();
  limit.threshold.value = -14; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.18;
  const buffer = (seconds, fill, channels = 1) => { const b = ctx.createBuffer(channels, Math.ceil(seconds * rate), rate); for (let c = 0; c < channels; c++) fill(b.getChannelData(c)); return b; };
  const noise = buffer(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  // A short, soft echo, like open woods.
  const room = ctx.createConvolver(); room.buffer = buffer(1.1, d => { let low = 0; for (let i = 0; i < d.length; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / d.length) ** 3.5; } }, 2);
  dry.connect(limit); wet.connect(room).connect(limit); // A soft ceiling, so a pile-up of sounds never crackles.
  const half = ctx.createGain(), soft = ctx.createWaveShaper(); half.gain.value = 0.5; soft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2));
  limit.connect(half).connect(soft).connect(master).connect(ctx.destination); wet.gain.value = 0.9; dry.gain.value = 2.6;

  // Plucked silk: a string model rendered once, then replayed at other pitches.
  const BASE = 220, pluckBuffer = buffer(1.6, d => {
    const n = Math.round(rate / BASE), line = new Float32Array(n); let low = 0;
    for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.55; line[i] = low; }
    let top = 0; for (let i = 0; i < d.length; i++) { const k = i % n; d[i] = line[k]; line[k] = (line[k] + line[(k + 1) % n]) * 0.4985; top = Math.max(top, Math.abs(d[i])); }
    for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, i / 40) * Math.min(1, (d.length - i) / 2000) / top;
  });

  /** An output at a place between the speakers, silent until its envelope runs. */
  function voice(pan, echo = 0.5) {
    const g = ctx.createGain(), p = ctx.createStereoPanner(), e = ctx.createGain(); g.gain.value = 0; p.pan.value = clamp(pan, -EDGE, EDGE); e.gain.value = echo;
    g.connect(p); p.connect(dry); p.connect(e).connect(wet); g.place = p.pan; return g;
  }
  const envelope = (param, t, peak, attack, decay) => { param.setValueAtTime(0.0001, t); param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack); param.exponentialRampToValueAtTime(Math.max(peak * 0.04, 0.0001), t + attack + decay * 0.9); param.linearRampToValueAtTime(0, t + attack + decay); };
  const when = delay => ctx.currentTime + delay;

  function pluck(freq, { pan = 0, level = 0.3, decay = 0.9, delay = 0 } = {}) {
    const t = when(delay), s = ctx.createBufferSource(), v = voice(pan); s.buffer = pluckBuffer; s.playbackRate.value = freq / BASE;
    envelope(v.gain, t, level, 0.003, decay); s.connect(v); s.start(t); s.stop(t + decay + 0.05);
  }
  /** The musical notes sit under the sounds of the web itself, at this share of a pluck's level. */
  const NOTES = 0.1, tone = (freq, how = {}) => pluck(freq, { ...how, level: (how.level ?? 0.3) * NOTES });
  function hiss(type, from, to, { pan = 0, level = 0.2, attack = 0.004, decay = 0.1, q = 0.8, delay = 0 } = {}) {
    const t = when(delay), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = voice(pan); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    envelope(v.gain, t, level, attack, decay); s.connect(f).connect(v); s.start(t, Math.random()); s.stop(t + attack + decay + 0.05);
  }
  function thump(from, to, { pan = 0, level = 0.5, decay = 0.25, delay = 0 } = {}) {
    const t = when(delay), o = ctx.createOscillator(), v = voice(pan, 0.25); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + decay);
    envelope(v.gain, t, level, 0.004, decay); o.connect(v); o.start(t); o.stop(t + decay + 0.05);
  }

  /** Keep a lasting sound beside whatever is making it. */
  const follow = (v, pan) => { if (pan !== undefined) v.place.setTargetAtTime(clamp(pan, -EDGE, EDGE), ctx.currentTime, 0.04); };
  /** Wingbeats for one bug: a whine, a papery flutter, or a heavy drone. */
  function wings(kind, pan) {
    if (real[kind]) {
      const v = voice(pan, 0.3), s = ctx.createBufferSource(), own = 0.96 + Math.random() * 0.08, full = RECORDED[kind][1]; let ended = false, next = 0;
      s.buffer = real[kind]; s.loop = true; s.playbackRate.value = own * 0.9; s.connect(v); s.start(ctx.currentTime, Math.random() * s.buffer.duration);
      return {
        set(power, pan) { if (!ended && ctx.currentTime > next) { next = ctx.currentTime + 0.03; follow(v, pan); v.gain.setTargetAtTime(full * power, ctx.currentTime, 0.05); s.playbackRate.setTargetAtTime(own * (0.8 + 0.2 * power), ctx.currentTime, 0.08); } },
        end() { if (ended) return; ended = true; v.gain.setTargetAtTime(0, ctx.currentTime, 0.06); s.stop(ctx.currentTime + 0.5); },
      };
    }
    kind = [0, 1, 2, 3, 2, 1][kind]; // made in code, a wasp sounds like a beetle and a butterfly like a moth
    const t = ctx.currentTime, v = voice(pan, 0.3), f = ctx.createBiquadFilter(), beat = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), parts = [lfo];
    const pitch = [430, 0, 118, 205][kind] * (0.95 + Math.random() * 0.1);
    f.type = kind === 1 ? "bandpass" : "lowpass"; f.frequency.value = [1500, 2100, 700, 1150][kind]; f.Q.value = kind === 1 ? 0.5 : 1;
    // Deep, regular pulses sound like a helicopter. Keep the beat shallow, and let it wander.
    lfo.frequency.value = [9, 11, 24, 17][kind] * (0.9 + Math.random() * 0.2); depth.gain.value = [0.1, 0.14, 0.1, 0.06][kind]; beat.gain.value = 0.5; lfo.connect(depth).connect(beat.gain);
    const drift = ctx.createOscillator(), sway = ctx.createGain(); drift.frequency.value = 1.3 + Math.random(); sway.gain.value = 2.5; drift.connect(sway).connect(lfo.frequency); parts.push(drift);
    if (kind === 1) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(f); parts.push(s); }
    else for (const off of [0.994, 1.007]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = pitch * off; o.connect(f); parts.push(o); }
    f.connect(beat).connect(v); parts.forEach(p => p.start(t));
    const pans = v; let ended = false;
    return {
      /** `power` runs from 0 (still) to 1 (full flight), and `pan` from -1 (left) to 1 (right). */
      set(power, pan) { if (!ended) { follow(pans, pan); pans.gain.setTargetAtTime([0.03, 0.045, 0.045, 0.085][kind] * power, ctx.currentTime, 0.05); if (kind !== 1) parts.slice(2).forEach((o, i) => o.frequency.setTargetAtTime(pitch * (0.8 + 0.25 * power) * [0.994, 1.007][i], ctx.currentTime, 0.08)); } },
      end() { if (ended) return; ended = true; pans.gain.setTargetAtTime(0, ctx.currentTime, 0.06); parts.forEach(p => p.stop(ctx.currentTime + 0.5)); },
    };
  }

  /** Quiet woods: moving air and a far-off bird now and then. */
  let breeze = null;
  function woods() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), d = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = "lowpass"; f.frequency.value = 420; g.gain.value = 0.022; lfo.frequency.value = 0.09; d.gain.value = 0.009;
    lfo.connect(d).connect(g.gain); s.connect(f).connect(g).connect(dry); s.start(); lfo.start(); breeze = { f, g };
  }
  /** Play a recorded call once. Returns its volume, so it can be cut short. */
  function call(name, pan, gain, echo) {
    const v = voice(pan, echo), s = ctx.createBufferSource(); s.buffer = real[name]; s.playbackRate.value = 0.97 + Math.random() * 0.06; v.gain.value = CALLS[name] * gain; s.connect(v); s.start(); return v;
  }
  let singing = null, sang = -1;
  function bird() {
    const songs = [0, 1, 2, 3].filter(i => real[`song${i}`] && i !== sang);
    if (songs.length) { sang = songs[Math.floor(Math.random() * songs.length)]; singing = call(`song${sang}`, Math.random() * 1.4 - 0.7, 0.55 + Math.random() * 0.45, 1.2); return; }
    const pan = Math.random() * 1.4 - 0.7, base = 2300 + Math.random() * 1300, count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const t = when(i * 0.17), o = ctx.createOscillator(), v = voice(pan, 1.6); o.frequency.setValueAtTime(base * (1 + 0.06 * i), t); o.frequency.exponentialRampToValueAtTime(base * (i % 2 ? 0.86 : 1.2), t + 0.1);
      envelope(v.gain, t, 0.022, 0.02, 0.09); o.connect(v); o.start(t); o.stop(t + 0.2);
    }
  }

  return {
    master, wings, woods, bird,
    /** The bird breaks off, mid-phrase if need be. */
    hush() { if (singing) { singing.gain.setTargetAtTime(0, ctx.currentTime, 0.04); singing = null; } },
    /** Moving air, from 0 (still) to 1 (a strong breeze). `level` turns the whole of it down where she is sheltered. */
    breeze(strength, level = 1) { if (breeze && ctx.currentTime > (breeze.next ?? 0)) { breeze.next = ctx.currentTime + 0.2; // slow to change, so there's no need to ask every frame
      breeze.g.gain.setTargetAtTime((0.014 + 0.036 * strength) * level, ctx.currentTime, 0.8); breeze.f.frequency.setTargetAtTime(320 + 420 * strength, ctx.currentTime, 0.8); } },
    /** The slingshot tightening. Pitch climbs with power. */
    stretch: (power, pan) => tone(note(power * 10), { pan, level: 0.22 + 0.14 * power, decay: 0.3 }),
    load: pan => { tone(note(5), { pan, level: 0.36, decay: 0.5 }); hiss("bandpass", 1800, 900, { pan, level: 0.07, decay: 0.05 }); },
    unload: pan => tone(note(2), { pan, level: 0.28, decay: 0.4 }),
    refuse: () => thump(150, 95, { level: 0.3, decay: 0.16 }),
    fling: (kind, pan) => { tone([165, 123, 82][kind], { pan, level: 0.6, decay: 0.7 }); hiss("bandpass", 500, [3200, 2200, 1300][kind], { pan, level: 0.22, attack: 0.03, decay: 0.16 }); },
    /** A bug hitting silk. The web twangs, and heavy bugs thud. */
    hit: (kind, pan, force) => { tone([330, 196, 98][kind], { pan, level: [0.4, 0.6, 0.9][kind] * force, decay: 0.8 }); thump([210, 150, 105][kind], [120, 70, 42][kind], { pan, level: [0.05, 0.12, 0.25][kind] * force, decay: [0.07, 0.14, 0.3][kind] }); },
    /** One or more threads breaking at the same moment. */
    snap: (count, pan) => {
      const big = Math.min(1, count / 8);
      for (let i = 0; i < Math.min(count, 4); i++) { const delay = i * 0.018 + Math.random() * 0.012; hiss("highpass", 3800, 1700, { pan, level: 0.34 + 0.16 * big, attack: 0.001, decay: 0.05, delay }); tone(note(6 + Math.random() * 4), { pan, level: 0.22, decay: 0.22, delay }); }
    },
    mend: pan => [2, 4, 5].forEach((n, i) => tone(note(n), { pan, level: 0.2, decay: 0.45, delay: i * 0.075 })),
    spiral: pan => [4, 5, 6, 7].forEach((n, i) => tone(note(n), { pan, level: 0.17, decay: 0.35, delay: i * 0.06 })),
    strengthen: pan => [0, 0, 3].forEach((n, i) => tone(note(n), { pan, level: 0.3, decay: 0.7, delay: i * 0.09 })),
    /** Silk winding round a bug, then the knot. */
    wind: (part, pan) => { hiss("bandpass", 2600, 1500, { pan, level: 0.10, attack: 0.01, decay: 0.05, q: 2 }); tone(note(4 + part * 4), { pan, level: 0.14, decay: 0.16 }); },
    wrapped: (kind, pan) => [[7, 9], [5, 7, 9], [3, 5, 7, 10]][kind].forEach((n, i) => tone(note(n), { pan, level: 0.3, decay: 0.6, delay: i * 0.07 })),
    /** A tremor felt through the signal thread, never the insect itself: light and quick, or slow and heavy. */
    feel: (kind, pan) => { const f = [262, 175, 62, 110, 62][kind]; kind === 2 || kind === 4 ? thump(f, f * 0.62, { pan, level: 0.10, decay: 0.34 }) : pluck(f, { pan, level: [0.03, 0.045, 0, 0.05][kind], decay: 0.22 }); },
    nip: pan => { hiss("bandpass", 2400, 900, { pan, level: 0.20, attack: 0.002, decay: 0.045, q: 1.5 }); thump(190, 110, { pan, level: 0.16, decay: 0.07 }); },
    munch: pan => hiss("bandpass", 900 + Math.random() * 700, 500, { pan, level: 0.07, attack: 0.008, decay: 0.06, q: 1.2 }),
    sting: pan => { hiss("highpass", 5200, 1800, { pan, level: 0.4, attack: 0.001, decay: 0.16 }); thump(240, 60, { pan, level: 0.6, decay: 0.3 }); },
    /** Portia gathers herself: a dry rustle and a rising thrum. */
    crouch: pan => { hiss("bandpass", 900, 3400, { pan, level: 0.34, attack: 0.25, decay: 0.35, q: 1.4 }); for (let i = 0; i < 6; i++) pluck(150 + i * 22, { pan, level: 0.03 + i * 0.008, decay: 0.10, delay: i * 0.085 }); },
    /** A courting male: a soft, quick shiver that swells and dies away. */
    court: (pan, near = 1) => { for (let i = 0; i < 16; i++) pluck(205 + 9 * (i % 2), { pan, level: 0.04 * near * Math.sin((i + 1) / 17 * Math.PI), decay: 0.09, delay: i * 0.085 }); },
    drop: pan => { hiss("bandpass", 1400, 420, { pan, level: 0.16, attack: 0.05, decay: 0.3 }); tone(note(1), { pan, level: 0.3, decay: 0.9, delay: 0.42 }); },
    lay: pan => tone(note(5 + Math.random() * 5), { pan, level: 0.045, decay: 0.14 }),
    /** Frost creaking and ticking as it grows. */
    ice: (pan, near) => { hiss("highpass", 5200, 7800, { pan, level: 0.035 + 0.05 * near, attack: 0.002, decay: 0.05 + 0.10 * near }); pluck(1500 + Math.random() * 1700, { pan, level: 0.01 + 0.012 * near, decay: 0.10 }); },
    /** Dry feet on bark. */
    scrape: (pan, near) => hiss("bandpass", 1700, 900, { pan, level: 0.10 * near, attack: 0.03, decay: 0.12, q: 1.2 }),
    shiver: pan => tone(note(2), { pan, level: 0.10, decay: 0.16 }),
    /** Feathers overhead, and the sharp ticking other birds make when they are worried. */
    wingsBy: (pan, near = 1) => { for (let i = 0; i < 7; i++) hiss("lowpass", 900, 260, { pan: pan * (1 - i / 3.5), level: 0.30 * near * Math.sin((i + 1) / 8 * Math.PI), attack: 0.03, decay: 0.09, delay: i * 0.115 }); },
    alarm: pan => { if (real.alarm) { call("alarm", pan, 1, 0.8); return; } for (let i = 0; i < 4; i++) hiss("bandpass", 3600, 2900, { pan, level: 0.13, attack: 0.002, decay: 0.03, q: 6, delay: i * 0.10 }); },
    collapse: pan => { thump(120, 34, { pan, level: 0.75, decay: 1.1 }); hiss("lowpass", 1600, 160, { pan, level: 0.28, attack: 0.02, decay: 0.9 }); for (let i = 0; i < 7; i++) tone(note(9 - i * 1.3), { pan, level: 0.2, decay: 0.5, delay: i * 0.07 }); },
    win: () => [0, 3, 5, 7, 10].forEach((n, i) => tone(note(n), { level: 0.32, decay: 1.4, delay: 0.7 + i * 0.13 })),
    /** The hatching scene's tune. */
    spring: count => playSpring(ctx, { dry, wet, noise }, count),
    lose: () => [5, 4, 2, 0].forEach((n, i) => tone(note(n) / 2, { level: 0.36, decay: 1.4, delay: 0.7 + i * 0.22 })),
  };
}

/** The page's sound: starts on a click, follows the match, and can be turned down or off. */
export function openSound() {
  let ctx = null, s = null, level = 0.7, nextBird = 0, lastPull = -1, broken = null, span = 4; const flying = new Map(), panOf = x => clamp(x / span, -1, 1) * EDGE; // the picture's edges are the sound's edges
  try { const kept = localStorage.getItem("orbweaver-volume"); if (kept !== null && kept >= 0 && kept <= 1) level = Number(kept); } catch { /* use the default */ }
  const quiet = () => { for (const f of flying.values()) f.wings?.end(); flying.clear(); };
  const play = (name, ...args) => { if (s && level > 0 && ctx.state === "running") s[name](...args); };
  const wake = () => { if (ctx && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => { /* the next tap tries again */ }); };
  document.addEventListener("visibilitychange", () => { if (ctx) document.hidden ? ctx.suspend() : wake(); });
  // A phone stops the sound for a call or a locked screen, and may only allow it back during a tap.
  for (const k of ["pointerup", "touchend", "click", "keydown"]) addEventListener(k, wake, { capture: true, passive: true });
  return {
    play, quiet, panOf,
    /** Unlike a short sound, this waits for a sound system that is still waking up. */
    spring: count => s && level > 0 ? s.spring(count) : null,
    get level() { return level; },
    set level(v) { level = clamp(v, 0, 1); if (s) s.master.gain.setTargetAtTime(level, ctx.currentTime, 0.03); try { localStorage.setItem("orbweaver-volume", level); } catch { /* not kept */ } },
    /** Browsers allow sound only after a click or key press. */
    start() {
      if (ctx) { wake(); return; }
      if (!window.AudioContext) return;
      // An iPhone's silent switch mutes web pages unless they say they are playing media.
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older phones */ }
      ctx = new AudioContext(); const real = {}; s = makeSounds(ctx, real); loadRecordings(ctx, real); s.master.gain.value = level; s.woods(); wake(); nextBird = ctx.currentTime + 3;
    },
    /** Listen to one frame of a day in the web. `inside` is 1 when she only feels the web from her leaf. */
    attend(web, life, { live, birds, inside, spider, wide }) {
      span = wide; if (!s) return;
      if (!birds) s.hush();
      if (ctx.currentTime > nextBird) { if (birds) play("bird"); nextBird = ctx.currentTime + (birds ? 5 + Math.random() * 10 : 1.5); }
      if (!broken || broken.length !== web.threadCount) { broken = new Uint8Array(web.threadCount); for (let i = 0; i < web.threadCount; i++) broken[i] = web.broken(i) ? 1 : 0; }
      let count = 0, sum = 0;
      for (let i = 0; i < web.threadCount; i++) { const now = web.broken(i) ? 1 : 0; if (live && now && !broken[i] && life.torn(i)) { count++; sum += web.x(web.a(i)); } broken[i] = now; }
      if (count) play("snap", inside > 0.5 ? 1 : count, panOf(sum / count));
      if (!live) return quiet();
      const crowd = Math.min(1, Math.sqrt(2 / Math.max(flying.size, 1))) * (1 - 0.85 * inside), like = [0, 1, 2, 1, 2];
      // The mud dauber's hum is the only warning of her. It swells as she nears, and climbs once she has found the spider.
      const m = life.dauber(); let hum = flying.get("dauber");
      if (m.state === 0) { if (hum) { hum.wings.end(); flying.delete("dauber"); } }
      else { if (!hum) flying.set("dauber", hum = { wings: s.wings(3, panOf(m.x)) }); const gap = Math.hypot(m.x - spider.x, m.y - spider.y); hum.wings.set((0.12 + 0.88 * clamp(1.25 - gap / 3.6, 0, 1)) * (1 - 0.45 * inside) * (m.state === 3 ? 1.5 : 1), panOf(m.x)); }
      for (let i = 0; i < life.maxPrey; i++) {
        const b = life.prey(i); let f = flying.get(i); if (!b.out) { if (f) { f.wings.end(); flying.delete(i); } continue; }
        const pan = panOf(b.x), speed = Math.hypot(b.vx, b.vy); if (!f) flying.set(i, f = { wings: s.wings([0, 1, 2, 5, 4][b.kind], pan), held: false, seed: i * 1.7 });
        if (b.held && !f.held) play("hit", like[b.kind], pan, clamp((f.speed ?? 2) / 4, 0.35, 1)); f.held = b.held; f.speed = speed;
        const near = clamp(1.25 - Math.abs(b.x) / 3.2, 0, 1); f.wings.set(crowd * near * (b.wrap ? 0 : b.held ? 0.4 * Math.max(0, Math.sin(ctx.currentTime * 4 + f.seed) - 0.35) : 0.4), pan);
      }
    },
    pull(power, pan) { const step = power === null ? -1 : Math.floor(power / 10); if (step >= 0 && step !== lastPull) play("stretch", power / 100, pan); lastPull = step; },
    /** Listen to one frame of the match. `live` is true during a match. */
    follow(web, duel, live, wide = 4) {
      span = wide; if (!s) return;
      if (ctx.currentTime > nextBird) { play("bird"); nextBird = ctx.currentTime + 7 + Math.random() * 14; }
      if (!broken || broken.length !== web.threadCount) broken = new Uint8Array(web.threadCount);
      let count = 0, sum = 0;
      for (let i = 0; i < web.threadCount; i++) { const now = web.broken(i) ? 1 : 0; if (live && now && !broken[i]) { count++; sum += web.x(web.a(i)); } broken[i] = now; }
      if (count) play("snap", count, panOf(sum / count));
      if (!live) return quiet();
      // However many bugs are flying, their wings together stay about as loud as two.
      const crowd = Math.min(1, Math.sqrt(2 / Math.max(flying.size, 1)));
      for (let i = 0; i < duel.maxPrey; i++) {
        const b = duel.prey(i), out = b.state !== 1 && b.state !== 2; let f = flying.get(i);
        if (out) { if (f) { f.wings.end(); flying.delete(i); } continue; }
        const speed = Math.hypot(b.vx, b.vy), pan = panOf(b.x), held = b.stuck || b.state === 2;
        if (!f) { flying.set(i, f = { wings: s.wings(b.kind === 3 ? 5 : b.kind, pan), held: false, seed: i * 1.7, wrap: 0 }); if (!b.stray) play("fling", b.kind, pan); }
        if (held && !f.held) play("hit", b.kind === 3 ? 1 : b.kind, pan, clamp(f.speed / 8, 0.35, 1));
        f.held = held; f.speed = speed;
        const part = Math.floor(b.wrap * 6);
        if (part > f.wrap) part === 6 ? play("wrapped", b.kind === 3 ? 2 : b.kind, pan) : play("wind", part / 6, pan);
        f.wrap = part;
        // Caught bugs buzz in short bursts until they are wrapped.
        f.wings.set(crowd * (b.stray ? 0.45 : 1) * (b.wrap >= 1 ? 0 : held ? 0.4 * Math.max(0, Math.sin(ctx.currentTime * 4 + f.seed) - 0.35) : 0.35 + 0.65 * clamp(speed / 8, 0, 1)), pan);
      }
    },
  };
}
