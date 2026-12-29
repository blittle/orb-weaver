// Stand-ins for creatures, for phones. Insects, spiders, and birds are traced in 3D for every pixel, which is far too much
// for a small graphics chip to do for all of them in every frame. Here each creature is painted into its own small picture.
// The pictures move with the creatures in every frame, but only a couple are painted again each time.
const BAKES = 2, FORGET = 40, WARM_EVERY = 5;

/** `make(name)` gives the sources for one kind of creature. `later` compiles without waiting. */
export function openStand(gl, { sprite, make, later, use, target, bind, mark, step }) {
  const kinds = new Map(), cells = new Map(), pool = new Map(), quad = gl.createVertexArray(); let frame = 0, waiting = [], tiny = null;
  const kind = name => { let k = kinds.get(name); if (!k) kinds.set(name, k = later(...make(name))); return k; };
  const take = size => pool.get(size)?.pop() ?? target(size, size, gl.RGBA16F);
  const give = c => { if (!pool.has(c.size)) pool.set(c.size, []); pool.get(c.size).push(c.to); };

  function paint(c, to, size, time) {
    const q = kind(c.name).get(); gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, size, size); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    use(q, time); gl.uniform1f(q.u.uBake, size); c.set(q);
  }

  return {
    /** Get programs ready one at a time, long before they are needed. A first use can hold up a phone for seconds. */
    prepare(list) { waiting = list; for (const [name] of list) kind(name); },
    get ready() { return !waiting.length; },
    /** Paint what needs it. Each entry: { key, name, size, urge, set(q), at, along, down, reach }. */
    update(list, time) {
      frame++;
      for (const c of list) { let cell = cells.get(c.key); if (cell && (cell.name !== c.name || cell.size !== c.size)) { give(cell); cell = null; } if (!cell) cells.set(c.key, cell = { name: c.name, size: c.size, to: take(c.size), at: -1 }); cell.seen = frame; }
      const due = list.map(c => ({ c, cell: cells.get(c.key) })).map(d => ({ ...d, want: d.cell.at < 0 ? Infinity : (frame - d.cell.at) * d.c.urge })).filter(d => d.want >= 2).sort((a, b) => b.want - a.want);
      due.forEach(({ c, cell, want }, i) => { if (i >= BAKES && want !== Infinity) return; mark(c.name); step(`painting ${c.name}`); paint(c, cell.to, c.size, time); cell.at = frame; });
      for (const [key, cell] of cells) if (frame - cell.seen > FORGET) { give(cell); cells.delete(key); }
      if (waiting.length && frame % WARM_EVERY === 0 && kind(waiting[0][0]).ready()) { const [name, set] = waiting.shift(); step(`preparing ${name}`); tiny ??= target(32, 32, gl.RGBA16F); paint({ name, set }, tiny, 32, time); }
    },
    draw(c) {
      const cell = cells.get(c.key); use(sprite, 0); bind(0, cell.to.t, sprite.u.uTex); gl.uniform2fv(sprite.u.uAt, c.at); gl.uniform4f(sprite.u.uAxes, c.along[0] * c.reach, c.along[1] * c.reach, c.down[0] * c.reach, c.down[1] * c.reach);
      gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
