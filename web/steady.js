// Keeps the realistic view alive. A phone may take the graphics chip away at any time, to save memory or after a long pause.
// The game waits, and the scene is built again from what was last asked of it.
import { openScene } from "./scene.js";
/** Which copy of the game this is. tools/site.py fills it in. */
const BUILD = "local copy";

// What the graphics did, so a failure can be reported. It stays on this device unless the player copies it, and it outlives a page that the phone shuts down.
const LOG = "weaver-graphics"; let events = [], chip = "never started", size = "none", why = "", doing = "nothing yet";
try { events = JSON.parse(sessionStorage.getItem(LOG)) ?? []; } catch { /* starts empty */ }
export function note(what) { events.push(`${new Date().toISOString().slice(11, 19)} ${what}`); if (events.length > 40) events.splice(1, events.length - 40); try { sessionStorage.setItem(LOG, JSON.stringify(events)); } catch { /* kept in memory only */ } }
/** Can this browser still give graphics to a brand new canvas? */
function probe(kind) {
  const c = document.createElement("canvas"); let said = ""; c.addEventListener("webglcontextcreationerror", e => { said = e.statusMessage; });
  try { const gl = c.getContext(kind); if (!gl) return `no${said ? ` (${said})` : ""}`; const lost = gl.isContextLost(); gl.getExtension("WEBGL_lose_context")?.loseContext(); return lost ? "yes, but already lost" : "yes"; } catch (e) { return `error: ${e.message}`; }
}
/** Has anything gone wrong with the graphics since this tab was opened? */
export const troubled = () => events.some(e => !/ (page opened|started|paused|shown|first)/.test(e));
export function report(problem = "none right now") {
  return [`Orb-weaver graphics report`, `Problem: ${problem}`, `Browser said: ${why || "nothing"}`, `Last creature step: ${doing}`, `Game version: ${BUILD}`, `Page open for: ${Math.round(performance.now() / 1000)} s`,
    `New canvas, WebGL2: ${probe("webgl2")}; WebGL1: ${probe("webgl")}`, `Graphics chip: ${chip}`, `Drawing size: ${(c => c ? `${c.width}x${c.height}` : "none")(document.getElementById("scene"))}, ${size}`, `Screen: ${innerWidth}x${innerHeight} at ${devicePixelRatio}x`,
    `Smoothness, newest last: ${smooth.join("; ") || "not measured"}`, `Device memory: ${navigator.deviceMemory ? `${navigator.deviceMemory} GB` : "not given"}`, `Home screen app: ${matchMedia("(display-mode: standalone)").matches || navigator.standalone === true ? "yes" : "no"}`, `Browser: ${navigator.userAgent}`, `What happened (UTC):`, ...events.map(e => `  ${e}`)].join("\n");
}
note("page opened"); document.addEventListener("visibilitychange", () => note(document.hidden ? "paused: page hidden" : "shown again"));

// How evenly the last few stretches of play ran, and the sharpness this device settled on, kept for a day. After that it tries full sharpness again, in case the phone was only hot or busy.
const smooth = [], SHARP = "weaver-sharp"; const keepSharp = v => { try { localStorage.setItem(SHARP, JSON.stringify({ sharp: +v.toFixed(2), at: Date.now() })); } catch { /* not kept */ } };
const nap = ms => new Promise(r => setTimeout(r, ms));
/** Pixels a phone draws at most. It also stores them in half the space (`lean`). Beyond this a small screen looks no sharper, but takes far more memory. */
const PHONE_PIXELS = 1.1e6;

/** A canvas whose graphics failed never works again, so each new try gets a fresh one. */
function renew(id) { const old = document.getElementById(id), next = old.cloneNode(false); old.replaceWith(next); return next; }

export async function openSteady(id, sizes, options, { waiting = () => {}, back = () => {}, gone = () => {} } = {}) {
  const phone = matchMedia("(pointer: coarse)").matches, last = {}; let scene = null, lost = false, sharp = 1, round = 0; if (phone) try { const kept = JSON.parse(localStorage.getItem(SHARP)); if (kept?.sharp >= 0.5 && kept.sharp < 1 && Date.now() - kept.at < 864e5) sharp = kept.sharp; } catch { /* starts sharp */ }
  const build = canvas => {
    canvas.addEventListener("webglcontextcreationerror", e => { why = e.statusMessage || "no reason given"; });
    const next = openScene(canvas, sizes, { ...options, lean: phone }), most = Math.min(devicePixelRatio || 1, 2);
    Object.defineProperty(next.options, "density", { get: () => sharp * (phone ? Math.min(most, Math.sqrt(PHONE_PIXELS / Math.max(innerWidth * innerHeight, 1))) : most) });
    next.options.mark = note; next.options.step = what => { doing = what; };
    for (const k of ["dress", "grow", "leaf"]) if (last[k]) next[k](...last[k]);
    const gl = canvas.getContext("webgl2"), named = gl.getExtension("WEBGL_debug_renderer_info"); chip = String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    size = `sharpness ${sharp.toFixed(2)}`; note(`started, ${size}`); return next;
  };
  const listen = canvas => {
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!canvas.isConnected || lost) return; lost = true; why = e.statusMessage || why; note(`LOST after ${doing}, drawing ${canvas.width}x${canvas.height}, sharpness ${sharp.toFixed(2)}${e.statusMessage ? `: ${e.statusMessage}` : ""}`); sharp = Math.max(0.5, sharp * 0.8); keepSharp(sharp); waiting(); recover(canvas, ++round); });
    canvas.addEventListener("webglcontextrestored", () => { if (!canvas.isConnected || !lost) return; try { scene = build(canvas); lost = false; round++; note("given back by the browser"); back(); } catch (e) { note(`given back, but failed: ${e.message}`); /* recover() keeps trying */ } });
  };
  const attempt = async (tries, mine) => {
    for (let i = 0; i < tries; i++) {
      if (mine !== round) return true;
      while (document.hidden) await nap(300);
      const canvas = i || lost ? renew(id) : document.getElementById(id);
      try { scene = build(canvas); listen(canvas); return true; } catch (e) { note(`try ${i + 1} failed: ${e.message}${why ? ` (${why})` : ""}`); if (i === tries - 1) { if (!lost) throw e; return false; } waiting(); await nap(500 + 500 * i); }
    }
  };
  // The browser usually gives the graphics back by itself. If it doesn't, ask again.
  const recover = async (canvas, mine) => { await nap(2500); if (mine !== round || !lost) return; const ok = await attempt(6, mine); if (mine !== round) return; if (ok) { lost = false; note("recovered on a new canvas"); back(); return; } gone(/block/i.test(why));
    // A browser may block a page's graphics for a while and then allow them again, so keep asking now and then.
    for (let i = 0; i < 40 && lost && mine === round; i++) { await nap(15000); if (document.hidden || mine !== round) continue; const next = renew(id); try { scene = build(next); listen(next); lost = false; note(`recovered after asking ${i + 7} times`); back(); return; } catch { /* asks again */ } } };
  await attempt(6, round); back();
  // Watch the time between frames. If a phone can't keep up, draw fewer pixels. If that doesn't help, the pixels weren't to blame, so go back.
  let gaps = [], before = 0, was = 1, settled = !phone;
  const pace = gap => {
    if (!phone || lost || document.hidden || gap > 1500) { gaps = []; return; }
    gaps.push(gap); if (gaps.length < 100) return;
    gaps.sort((a, b) => a - b); const typical = gaps[60], beat = Math.max(gaps[20], 8), late = gaps.filter(g => g > beat * 1.5).length / 100, cost = Math.max(typical, 16.7) * (1 + 2 * late); smooth.push(`${typical.toFixed(0)} ms, ${(late * 100).toFixed(0)}% late, worst ${gaps[99].toFixed(0)}`); if (smooth.length > 12) smooth.shift(); gaps = []; if (settled) return;
    if (before) { if (cost > before * 0.92) { sharp = was; keepSharp(sharp); settled = true; return; } before = 0; }
    if ((typical > 19.5 || late > 0.04) && sharp > 0.6) { was = sharp; before = cost; sharp = Math.max(0.6, sharp * 0.85); keepSharp(sharp); note(`slow frames, ${typical.toFixed(0)} ms and ${(late * 100).toFixed(0)}% late: sharpness now ${sharp.toFixed(2)}`); }
  };
  const keep = k => (...a) => { last[k] = a; if (k === "grow") delete last.leaf; if (!lost) scene[k](...a); };
  return { dress: keep("dress"), grow: keep("grow"), leaf: keep("leaf"), look: (...a) => { if (!lost) scene.look(...a); }, draw: a => { if (!lost) scene.draw(a); }, pace, lost: () => lost, prepared: () => scene.prepared(), sharpness: () => sharp, bench: (...a) => scene.bench(...a), get options() { return scene.options; } };
}
