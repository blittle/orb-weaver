// The tune for the hatching scene, written and played in code. Its bars fit the picture's timing in spring.js:
// winter is slow and sparse, four bars carry the hatching, and eight more carry the flight.
import { THAW, HATCH, LIFT, END } from "./spring.js";
const hz = midi => 440 * 2 ** ((midi - 69) / 12), BAR = (LIFT - HATCH) / 4, STEP = BAR / 8;

// Eight steps to a bar; 0 is a rest. All in D major.
const HATCHING = [[74, 0, 78, 81, 0, 78, 83, 81], [79, 0, 83, 86, 0, 83, 81, 79], [78, 0, 81, 86, 0, 85, 86, 81], [76, 78, 79, 81, 83, 0, 85, 0]];
const FLIGHT = [[86, 0, 0, 83, 79, 0, 83, 86], [88, 0, 0, 85, 81, 0, 85, 88], [90, 0, 88, 86, 0, 81, 86, 0], [83, 0, 86, 90, 0, 86, 85, 83], [86, 0, 83, 86, 91, 0, 90, 88], [88, 0, 85, 88, 93, 0, 91, 88], [90, 0, 86, 90, 93, 0, 90, 86], [85, 86, 88, 90, 91, 88, 90, 85]];
const D = [38, 62, 66, 69], G = [43, 62, 67, 71], A = [45, 61, 64, 69], B = [47, 62, 66, 71], F = [42, 62, 66, 69];
const CHORDS = [D, G, F, A, G, A, D, B, G, A, D, A];

/** Play it all from now. `count` is how many young there are: a bigger family sparkles more. */
export function playSpring(ctx, { dry, wet, noise }, count = 40) {
  const from = ctx.currentTime + 0.06, out = ctx.createGain(), room = ctx.createGain(), sources = [];
  out.gain.value = 0.35; // gentle, like every other note in the game
  out.connect(dry); out.connect(room).connect(wet); room.gain.value = 0.75;
  // A soft echo in time with the tune.
  const echo = ctx.createDelay(1), back = ctx.createGain(), send = ctx.createGain(); echo.delayTime.value = STEP * 3; back.gain.value = 0.32; send.gain.value = 0.30; send.connect(echo).connect(back).connect(echo); echo.connect(out);

  function tone(type, freq, t, level, attack, decay, into) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, decay / 4); o.connect(g).connect(into); o.start(t); o.stop(t + attack + decay * 1.6); sources.push(o);
  }
  const place = pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); p.connect(send); return p; }, left = place(-0.35), mid = place(0), right = place(0.35), far = [place(-0.7), place(0.7)];
  /** A music box: a clear note with a bright, quick tink on top. */
  const box = (midi, at, level = 0.10, decay = 1.3, into = mid) => { const f = hz(midi), t = from + at; tone("sine", f, t, level, 0.003, decay, into); tone("sine", f * 2.001, t, level * 0.28, 0.002, decay * 0.55, into); tone("sine", f * 5.4, t, level * 0.10, 0.001, 0.12, into); };
  const pizz = (midi, at, level, into = left) => { const f = hz(midi), t = from + at; tone("triangle", f, t, level, 0.004, 0.32, into); tone("sine", f * 2, t, level * 0.3, 0.003, 0.14, into); };
  /** Warm held chords that swell and fade. */
  function pad(notes, at, long, level) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(), t = from + at; f.type = "lowpass"; f.frequency.value = 1300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + Math.min(0.9, long * 0.45)); g.gain.setTargetAtTime(0, t + long * 0.9, 0.30); f.connect(g).connect(out);
    for (const n of notes) for (const off of [0.9975, 1.0025]) { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = hz(n) * off; o.connect(f); o.start(t); o.stop(t + long + 1.6); sources.push(o); }
  }
  function shake(at, level) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = from + at; s.buffer = noise; f.type = "highpass"; f.frequency.value = 6500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.012); g.gain.setTargetAtTime(0, t + 0.012, 0.022); s.connect(f).connect(g).connect(right); s.start(t, (at * 0.37) % 1.5); s.stop(t + 0.2); sources.push(s); }

  // Leaves fall, then snow: a few wide, unhurried notes.
  pad([47, 62, 66], 0, 3.4, 0.016); pad([43, 62, 71], 3.4, 4.2, 0.014);
  [[0.4, 78], [1.2, 74], [2.0, 71], [2.9, 69], [4.2, 86], [5.1, 81], [6.0, 90], [6.8, 86]].forEach(([at, n], i) => box(n, at, i < 4 ? 0.075 : 0.05, 2.2, i % 2 ? left : right));
  // The thaw climbs step by step and gathers speed into the hatching.
  pad([45, 61, 64, 69], THAW, HATCH - THAW, 0.026);
  { const climb = [57, 61, 64, 69, 73, 76, 79, 81, 85, 88, 91, 93]; climb.forEach((n, i) => box(n, THAW + (HATCH - THAW) * (i / climb.length) ** 0.72, 0.045 + 0.004 * i, 0.9, i % 2 ? left : right)); }

  [...HATCHING, ...FLIGHT].forEach((bar, b) => {
    const at = HATCH + b * BAR, chord = CHORDS[b], flying = b >= 4, high = b >= 8;
    pad(chord.slice(1), at, BAR, flying ? 0.024 : 0.017);
    bar.forEach((n, i) => { if (!n) return; const lean = i % 4 === 0 ? 1 : 0.82; box(n, at + i * STEP, 0.105 * lean, 0.95); if (high) box(n + 12, at + i * STEP, 0.026 * lean, 0.6, right); });
    // A light bounce: low, chord, low, chord.
    [0, 4].forEach(i => { pizz(chord[0] + (i ? 7 : 0), at + i * STEP, 0.17, mid); }); [2, 6].forEach(i => chord.slice(1).forEach((n, k) => pizz(n, at + i * STEP + k * 0.008, 0.050)));
    if (flying) [3, 7].forEach(i => pizz(chord[2] + 12, at + i * STEP, 0.032, right));
    if (b >= 1) for (let i = 0; i < 8; i++) shake(at + i * STEP, (i % 2 ? 0.034 : 0.016) * (flying ? 1.25 : 0.8));
  });
  // Sparkles as they let go, always on the beat and in the chord.
  const sparks = Math.round(10 + Math.min(count, 150) * 0.2); for (let i = 0; i < sparks; i++) { const step = Math.floor((i + 0.5) / sparks * 64), chord = CHORDS[4 + (step >> 3)]; box(chord[1 + (i * 2) % 3] + 24 + (i % 4 === 3 ? 12 : 0), LIFT + (step + 0.5) * STEP, 0.020, 0.7, far[i % 2]); }
  // Home: a last run up and a chord left ringing.
  const last = LIFT + 8 * BAR; pad([50, 62, 66, 69, 74], last, 2.4, 0.026); pizz(38, last, 0.18, mid); [74, 78, 81, 86, 90, 93, 98].forEach((n, i) => box(n, last + i * 0.075, 0.085 - 0.006 * i, 2.6, i % 2 ? left : right));

  return { length: END + 4, /** Fade away, when the scene is skipped. */ stop() { const t = ctx.currentTime; out.gain.setValueAtTime(out.gain.value, t); out.gain.setTargetAtTime(0, t, 0.35); for (const s of sources) try { s.stop(t + 2); } catch { /* already over */ } } };
}
