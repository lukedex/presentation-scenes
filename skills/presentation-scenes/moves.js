/* Moves: reusable animations for deck scenes. Load after deck.js.
   Every move is built inside a scene's build(group) and returns an object with update(...).
   Pass update the seconds since the move should start (negative = not started yet), usually e[b] - delay.
   Moves are stateless: the same time always gives the same picture, so going back and skipping just work.

   Moves.panel        a flat screen with a canvas drawing (dashboards, slides, documents)
   Moves.dashboard    a ready-made dull dashboard drawing for Moves.panel / Moves.shatter
   Moves.shatter      a panel breaks into tiles that fall away
   Moves.throwCards   cards with text fly at a target, bounce off and land on the floor
   Moves.pile         items stack into a tower or block (grow), then empty from the top (drain)
   Moves.sparks       glowing points travel from A to B in an arc (answers, data, money moving)
   Moves.sweepLayer   a glowing layer sweeps across the floor, with an optional label
   Moves.lights       lights pop up across an area, faster and faster (adoption, usage, reach)
   Moves.dominoes     each domino 1.5x bigger than the last; compounding growth
   Moves.barsToTower  a bar chart where one bar keeps growing far past the others
   Moves.floor        the grid floor, in the theme's colours
   Moves.video        a screen playing a real recording (file kept next to the deck), in step with the beats
   Moves.chatScreen   a made-up AI chat: question types in, it thinks, answer + chart + query appear
   Colours default to the deck theme (Theme.accent, Theme.warm, ...). Pass your own to override. */

const Moves = (() => {
  const v = () => new THREE.Vector3();

  function panel(group, { w = 14, h = 7.875, draw, at = [0, h / 2, 0], ry = 0 } = {}) {
    const W = 1792, H = Math.round(W * h / w);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(W, H, draw), side: THREE.DoubleSide }));
    m.position.set(...at); m.rotation.y = ry; group.add(m);
    return m;
  }

  // A plain business dashboard. All values are strings/numbers you pass in; defaults are made up.
  function dashboard({ title = 'Monthly report', kpis = [['Revenue', '£4.2m'], ['Cases', '1,284'], ['Margin', '61.3%'], ['Retention', '82.0%']],
                       bars = [.55, .8, .42, .67, .9, .5, .73, .36], line = [.4, .45, .43, .52, .5, .58, .62, .6, .68, .7, .74, .78],
                       barTitle = 'By region', lineTitle = 'Trend', tag = 'Illustrative' } = {}) {
    return (g, W, H) => {
      const s = W / 1792; g.save(); g.scale(s, s); const w = 1792, h = H / s;
      g.fillStyle = '#f3f2f1'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#252423'; g.fillRect(0, 0, w, 90);
      g.fillStyle = '#fff'; g.font = '600 44px Segoe UI, Arial'; g.fillText(title, 40, 60);
      g.fillStyle = '#bbb'; g.font = '26px Segoe UI, Arial'; g.textAlign = 'right'; g.fillText(tag, w - 40, 58); g.textAlign = 'left';
      const kw = (w - 80 - (kpis.length - 1) * 30) / kpis.length;
      kpis.forEach(([l, val], i) => {
        const x = 40 + i * (kw + 30); g.fillStyle = '#fff'; g.fillRect(x, 120, kw, 170);
        g.fillStyle = '#605e5c'; g.font = '28px Segoe UI, Arial'; g.fillText(l, x + 24, 170);
        g.fillStyle = '#252423'; g.font = '600 66px Segoe UI, Arial'; g.fillText(val, x + 24, 255);
      });
      const top = 320, bh = h - top - 48, ch = bh - 120;
      g.fillStyle = '#fff'; g.fillRect(40, top, 830, bh); g.fillRect(900, top, 852, bh);
      g.fillStyle = '#605e5c'; g.font = '28px Segoe UI, Arial'; g.fillText(barTitle, 64, top + 50); g.fillText(lineTitle, 924, top + 50);
      const base = top + bh - 40, bw = 740 / bars.length;
      bars.forEach((b, i) => { g.fillStyle = '#118dff'; g.fillRect(80 + i * bw, base - b * ch, bw * .66, b * ch); });
      g.strokeStyle = '#118dff'; g.lineWidth = 6; g.beginPath();
      line.forEach((p, i) => { const x = 950 + i * (760 / (line.length - 1)), y = base - p * ch; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke(); g.restore();
    };
  }

  function shatter(group, { w = 16, h = 9, cols = 16, rows = 9, draw, at = [0, 0, 0] } = {}) {
    const tex = canvasTex(1920, Math.round(1920 * h / w), draw), tw = w / cols, th = h / rows, tiles = [];
    for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
      const geo = new THREE.PlaneGeometry(tw, th), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (ix + uv.getX(k)) / cols, (iy + uv.getY(k)) / rows);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      const home = new THREE.Vector3(at[0] + (ix + .5) * tw - w / 2, at[1] + (iy + .5) * th - h / 2, at[2]);
      m.position.copy(home); group.add(m);
      const d = Math.hypot(home.x - at[0], home.y - at[1]);
      tiles.push({ m, home, delay: .1 + d * .05 + rnd() * .25,
        vel: [(rnd() - .5) * 3 + (home.x - at[0]) * .3, rnd() * 2, 2 + rnd() * 5], spin: [(rnd() - .5) * 8, (rnd() - .5) * 8, (rnd() - .5) * 4] });
    }
    return { update(s) {
      tiles.forEach(T => {
        const t = Math.max(0, s - T.delay); T.m.visible = s < 4;
        T.m.position.set(T.home.x + T.vel[0] * t, T.home.y + T.vel[1] * t - 4.9 * t * t, T.home.z + T.vel[2] * t);
        T.m.rotation.set(T.spin[0] * t, T.spin[1] * t, T.spin[2] * t);
      });
    } };
  }

  function throwCards(group, { texts, targetZ = -7.7, floor = -4.5, spreadX = 5, yRange = [-2, 2.5], fromZ = 11, gap = .8, fly = 1.5,
                               size = [2, .75], colour = '#fffdf6', stripe = Theme.warm } = {}) {
    const cards = texts.map((q, i) => {
      const tex = canvasTex(640, 240, (g, w, h) => {
        g.fillStyle = colour; g.fillRect(0, 0, w, h); g.fillStyle = stripe; g.fillRect(0, 0, 14, h);
        g.fillStyle = '#1b1b1b'; g.font = '600 40px Segoe UI, Arial';
        let line = '', y = 92;
        q.split(' ').forEach(wd => { if (g.measureText(line + wd).width > 560) { g.fillText(line, 44, y); line = ''; y += 52; } line += wd + ' '; });
        g.fillText(line, 44, y);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      m.visible = false; group.add(m);
      const n = Math.max(1, texts.length - 1);
      const S = new THREE.Vector3(-6 + rnd() * 12, -1 + rnd() * 4, fromZ);
      const H = new THREE.Vector3(-spreadX + (i / n) * 2 * spreadX + (rnd() - .5), lerp(yRange[0], yRange[1], rnd()), targetZ);
      const tLand = (1.5 + Math.sqrt(2.25 + 19.6 * (H.y - floor - .05))) / 9.8;
      return { m, S, H, vx: (rnd() - .5) * 1.5, tLand, start: i * gap, spin: (rnd() - .5) * 1.2 };
    });
    return { cards, update(s) {
      cards.forEach(c => {
        const a = s - c.start, m = c.m;
        m.visible = a > 0; if (!m.visible) return;
        if (a < fly) { m.position.lerpVectors(c.S, c.H, Math.pow(a / fly, 1.6)); m.rotation.set(0, 0, 0); return; }
        const tb = Math.min(a - fly, c.tLand), land = clamp((a - fly) / c.tLand);
        m.position.set(c.H.x + c.vx * tb, c.H.y + 1.5 * tb - 4.9 * tb * tb, c.H.z + 2.5 * tb);
        m.rotation.set(-Math.PI / 2 * land, 0, c.spin * land);
      });
    } };
  }

  function pile(group, { count, at = [0, 0, 0], item = [2, .045, .75], colour = hex(Theme.card), cols = 1, rows = 1, grow = 6, steps = 0,
                         drop = 3, drain = 4, jitter = null } = {}) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(item[0] * .97, item[1] * .97, item[2] * .97),
      new THREE.MeshStandardMaterial({ color: colour, roughness: .7 }), count);
    group.add(mesh);
    const per = cols * rows, messy = jitter ?? (per === 1);
    const slot = j => {
      const layer = Math.floor(j / per), k = j % per, cx = k % cols, cz = Math.floor(k / cols);
      return { x: at[0] + (cx - (cols - 1) / 2) * item[0] + (messy ? Math.sin(j * 12.99) * .12 : 0),
               y: at[1] + item[1] / 2 + layer * item[1],
               z: at[2] + (cz - (rows - 1) / 2) * item[2] + (messy ? Math.sin(j * 78.23) * .1 : 0),
               ry: messy ? Math.sin(j * 4.1) * .12 : 0 };
    };
    // steps > 0: grows in that many bursts (e.g. weeks); otherwise steadily
    const appear = j => {
      if (!steps) return j / count * grow;
      const sz = count / steps, st = Math.floor(j / sz);
      return st * grow / steps + (j % sz) / sz * grow / steps * .9;
    };
    const drainAt = j => (count - 1 - j) / count * drain;
    return { mesh, slot, update(sGrow, sDrain = -1) {
      let shown = 0, left = 0;
      for (let j = 0; j < count; j++) {
        const s = slot(j), dt = sGrow - appear(j), here = dt > 0, gone = sDrain > drainAt(j);
        if (here) shown++;
        if (here && !gone) left++;
        const f = clamp(dt / .3);
        setInstance(mesh, j, s.x, s.y + (1 - f * f) * drop, s.z, here && !gone ? 1 : 0, 0, s.ry);
      }
      mesh.instanceMatrix.needsUpdate = true;
      return { shown, left };
    } };
  }

  function sparks(group, { count = 300, from = [0, 0, 0], fromSpread = 3, to = [0, 3, 10], toSpread = 6, colour = hex(Theme.accent),
                           dur = 4, life = 1.6, arc = 2, size = .12 } = {}) {
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 10, 8),
      glowMaterial(colour), count);
    group.add(mesh);
    const P = Array.from({ length: count }, () => ({
      a: [from[0] + (rnd() - .5) * fromSpread, from[1], from[2] + (rnd() - .5) * fromSpread],
      b: [to[0] + (rnd() - .5) * toSpread, to[1] + rnd() * toSpread * .4, to[2] + (rnd() - .5) * toSpread * .5] }));
    return { update(s) {
      let done = 0;
      P.forEach((p, k) => {
        const a = s - k / count * dur, live = a > 0 && a < life, f = ease(a / life);
        if (a > 0) done++;
        setInstance(mesh, k, lerp(p.a[0], p.b[0], f), lerp(p.a[1], p.b[1], f) + Math.sin(f * Math.PI) * arc, lerp(p.a[2], p.b[2], f), live ? 1.4 - f : 0);
      });
      mesh.instanceMatrix.needsUpdate = true;
      return done;
    } };
  }

  function sweepLayer(group, { w = 70, d = 46, y = -4.5, z = -8, colour = hex(Theme.accent), dur = 1.4, label = null, labelAt = [-12, y + 1.4, -6] } = {}) {
    const mat = glowMaterial(colour, { opacity: Theme.dark ? .18 : .22, side: THREE.DoubleSide });
    const layer = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); layer.rotation.x = -Math.PI / 2; group.add(layer);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(.25, d), glowMaterial(Theme.dark ? 0xffffff : colour));
    edge.rotation.x = -Math.PI / 2; group.add(edge);
    let tag = null;
    if (label) {
      const hex = '#' + new THREE.Color(colour).getHexString();
      tag = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(1200, 200, g => {
        g.fillStyle = hex; g.font = '700 92px Segoe UI, Arial'; g.fillText(label.title || '', 10, 110);
        g.fillStyle = Theme.dark ? '#e6eef5' : Theme.ink; g.font = '40px Segoe UI, Arial'; g.fillText(label.sub || '', 10, 180);
      }) }));
      tag.rotation.set(-.35, .35, 0); tag.scale.setScalar(1.4); tag.position.set(...labelAt); group.add(tag);
    }
    return { update(s) {
      const k = ease(s / dur), on = s > 0;
      layer.visible = edge.visible = on; if (tag) tag.visible = on;
      layer.scale.x = Math.max(k, .001); layer.position.set(-w / 2 + w * k / 2, y + .01, z);
      edge.position.set(-w / 2 + w * k, y + .03, z); edge.material.opacity = 1 - k * .85;
      if (tag) tag.material.opacity = clamp((s - 1) / 1);
    } };
  }

  function lights(group, { count = 1300, w = 64, d = 42, at = [0, -4.5, -8], colour = hex(Theme.warm), dur = 5, size = .22 } = {}) {
    const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(size, 14),
      glowMaterial(colour), count);
    group.add(mesh);
    const L = Array.from({ length: count }, (_, i) => ({ x: at[0] + (rnd() - .5) * w, z: at[2] + (rnd() - .5) * d, t: Math.pow(i / count, .7) * dur, p: rnd() * 6.28 }));
    return { update(s, now = performance.now()) {
      let lit = 0;
      L.forEach((G, i) => {
        const a = s - G.t; if (a > 0) lit++;
        const pop = a > 0 ? (a < .4 ? 2.2 * Math.sin(a / .4 * Math.PI / 2) : 1 + .15 * Math.sin(now / 600 + G.p)) : 0;
        setInstance(mesh, i, G.x, at[1] + .06, G.z, pop, -Math.PI / 2);
      });
      mesh.instanceMatrix.needsUpdate = true; mesh.visible = s > 0;
      return lit;
    } };
  }

  function dominoes(group, { count = 12, ratio = 1.5, first = .4, at = [0, -4.5, 0], colour = Theme.dark ? 0xf4f1ea : hex(Theme.card) } = {}) {
    const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: .5 });
    const D = []; let x = at[0], t0 = 0;
    for (let i = 0; i < count; i++) {
      const h = first * Math.pow(ratio, i), th = h * .16, pivot = new THREE.Group();
      const m = new THREE.Mesh(new THREE.BoxGeometry(th, h, h * .5), mat);
      m.position.set(-th / 2, h / 2, 0); pivot.add(m); pivot.position.set(x + th, at[1], at[2]); group.add(pivot);
      const fall = .35 + .12 * Math.sqrt(h / first);
      D.push({ h, x, pivot, start: t0, fall });
      x += h * .62; t0 += fall * .55;
    }
    const lean = Math.asin(.62);
    const frac = (i, s) => i < count ? Math.pow(clamp((s - D[i].start) / D[i].fall), 2) : 0;
    const reached = s => { let i = 0; while (i < count - 1 && s >= D[i + 1].start) i++; return i; };
    return { list: D, end: t0, reached,
      update(s) {
        D.forEach((Dm, i) => {
          const last = i === count - 1, a = frac(i, s);
          Dm.pivot.rotation.z = -(last ? a * Math.PI / 2 : a * lean + frac(i + 1, s) * (Math.PI / 2 - lean - .04));
        });
        return reached(s);
      },
      // Camera that follows the falling front: use as cam: t => doms.camAt(t - delay)
      camAt(s) {
        const i = reached(Math.max(0, s)), f = i < count - 1 ? clamp((s - D[i].start) / (D[i + 1].start - D[i].start)) : 1;
        const n = D[Math.min(i + 1, count - 1)], c = D[i], h = lerp(c.h, n.h, f), xx = lerp(c.x, n.x, f);
        return { p: [xx - h * 1.3, at[1] + h * .8, at[2] + h * 2.8 + 6], l: [xx + h * .5, at[1] + h * .45, at[2]] };
      } };
  }

  function barsToTower(group, { values = [.4, .55, .5, .7, .65, .8], max = 4, hero = null, heroTo = 40, at = [0, -4.5, 0],
                                barW = 1, gap = .5, colour = hex(Theme.bar), heroColour = hex(Theme.warm), grow = 1.2, rise = 3.5 } = {}) {
    const hi = hero ?? values.length - 1, bars = [];
    const width = values.length * barW + (values.length - 1) * gap;
    values.forEach((val, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(barW, 1, barW), new THREE.MeshStandardMaterial({ color: i === hi ? heroColour : colour, roughness: .5 }));
      m.position.set(at[0] - width / 2 + barW / 2 + i * (barW + gap), at[1], at[2]); group.add(m); bars.push({ m, val });
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(width + 2, .04, barW + 1), new THREE.MeshBasicMaterial({ color: hex(Theme.dim) }));
    base.position.set(at[0], at[1], at[2]); group.add(base);
    return { update(sGrow, sHero = -1) {
      let top = 0;
      bars.forEach((B, i) => {
        let h = B.val * max * ease(sGrow / grow - i * .06);
        if (i === hi && sHero > 0) h = lerp(B.val * max, heroTo, Math.pow(clamp(sHero / rise), 2.2));
        h = Math.max(h, .001); B.m.scale.y = h; B.m.position.y = at[1] + h / 2;
        if (i === hi) top = h;
      });
      return top;
    } };
  }

  function floor(group, { y = -4.5, size = 120 } = {}) {
    const g = new THREE.GridHelper(size, size, hex(Theme.grid1), hex(Theme.grid2)); g.position.y = y; group.add(g); return g;
  }

  // A screen playing a real recording (MP4/WebM kept next to the deck file). Plays from the start when its beat
  // begins, keeps in step when you skip or go back, and holds the last frame at the end.
  // If the file is missing it shows a placeholder instead of breaking the deck.
  function video(group, { src, w = 12.8, h = 7.2, at = [0, 0, -6], ry = 0, rx = 0, sound = false, start = 0, bezel = true } = {}) {
    const el = document.createElement('video');
    el.muted = !sound; el.playsInline = true; el.preload = 'auto';
    const tex = new THREE.VideoTexture(el), mat = new THREE.MeshBasicMaterial({ map: tex });
    const holder = new THREE.Group(); holder.position.set(...at); holder.rotation.set(rx, ry, 0); group.add(holder);
    if (bezel) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w + .5, h + .5), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: .4 }));
      b.position.z = -.02; holder.add(b);
    }
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); holder.add(screen);
    let failed = false;
    const fail = () => {
      failed = true;
      mat.map = canvasTex(1280, 720, (g, W, H) => {
        g.fillStyle = '#1d2029'; g.fillRect(0, 0, W, H); g.fillStyle = '#9aa3b8'; g.textAlign = 'center';
        g.font = '600 46px Segoe UI, Arial'; g.fillText('Recording goes here', W / 2, H / 2 - 20);
        g.font = '32px Segoe UI, Arial'; g.fillText(`Put "${src}" next to the deck file`, W / 2, H / 2 + 40);
      });
      mat.needsUpdate = true;
    };
    el.addEventListener('error', fail);
    const setSrc = s => { failed = false; src = s; mat.map = tex; mat.needsUpdate = true; el.src = s; };
    setSrc(src);
    return { el, holder, setSrc, update(s) {
      if (failed || !el.duration) return;
      if (s < 0) { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - start) > .05) el.currentTime = start; return; }
      const want = start + s, end = el.duration - .05;
      if (want >= end) { if (!el.paused) el.pause(); if (el.currentTime < end - .2) el.currentTime = end; return; }
      if (Math.abs(el.currentTime - want) > .6) el.currentTime = want;
      if (el.paused) el.play().catch(() => { el.muted = true; el.play().catch(() => {}); });
    } };
  }

  // A made-up AI chat screen: a question types in, it thinks, the answer writes itself, then a chart (and the
  // query it ran) appear. For showing an AI tool without real data or a real recording. All content is yours.
  function chatScreen(group, { question, answer, title = 'Ask your data', working = null, chart = null,
                                w = 12.8, h = 8, at = [0, 0, -6], ry = 0, type = 22, think = 1.6, write = 70 } = {}) {
    const W = 1600, H = Math.round(W * h / w), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
    const holder = new THREE.Group(); holder.position.set(...at); holder.rotation.y = ry; group.add(holder);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w + .4, h + .4), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: .4 }));
    b.position.z = -.02; holder.add(b);
    holder.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })));
    const wrap = (text, x, y, maxW, lh) => {
      let line = '';
      text.split(' ').forEach(wd => { if (g.measureText(line + wd).width > maxW && line) { g.fillText(line.trim(), x, y); y += lh; line = ''; } line += wd + ' '; });
      if (line.trim()) g.fillText(line.trim(), x, y);
      return y + lh;
    };
    const tQ = question.length / type, tA = answer.length / write;
    let last = '';
    function draw(qn, dots, an, ck, wk) {
      g.fillStyle = '#f7f7f8'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#1f2430'; g.fillRect(0, 0, W, 86);
      g.fillStyle = Theme.accent; g.beginPath(); g.arc(52, 43, 14, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '600 36px Segoe UI, Arial'; g.fillText(title, 84, 56);
      // question bubble (right)
      g.font = '34px Segoe UI, Arial';
      const q = question.slice(0, qn) + (qn < question.length ? '▍' : '');
      const qw = Math.min(W * .62, g.measureText(question).width + 60), qx = W - 50 - qw;
      g.fillStyle = '#dfe9ff'; g.beginPath(); g.roundRect ? g.roundRect(qx, 120, qw, 110, 24) : g.rect(qx, 120, qw, 110); g.fill();
      g.fillStyle = '#1b2232'; wrap(q, qx + 30, 186, qw - 60, 44);
      let y = 290;
      if (dots >= 0) { g.fillStyle = '#7a8394'; g.font = 'italic 32px Segoe UI, Arial'; g.fillText('Thinking' + '.'.repeat(dots), 60, y + 30); }
      if (an > 0) {
        g.fillStyle = '#1b2232'; g.font = '34px Segoe UI, Arial';
        y = wrap(answer.slice(0, an), 60, y + 30, W - 140, 46);
        if (working && wk > 0) {
          g.globalAlpha = wk; g.fillStyle = '#eceef2'; g.fillRect(60, y, W - 120, 64);
          g.fillStyle = '#5f6878'; g.font = '24px Consolas, monospace'; g.fillText(working.slice(0, 110), 80, y + 41); g.globalAlpha = 1;
          y += 90;
        }
        if (chart && ck > 0) {
          const top = y + 10, base = H - 60, bw = (W - 200) / chart.values.length;
          g.fillStyle = '#5f6878'; g.font = '26px Segoe UI, Arial';
          chart.values.forEach((v, i) => {
            const hh = (base - top - 40) * v * ck, x = 80 + i * bw;
            g.fillStyle = i === (chart.highlight ?? -1) ? Theme.warm : '#2463eb'; g.fillRect(x, base - hh, bw * .62, hh);
            g.fillStyle = '#5f6878'; g.fillText(chart.labels?.[i] ?? '', x, base + 34);
          });
        }
      }
      tex.needsUpdate = true;
    }
    draw(0, -1, 0, 0, 0);
    return { holder, end: tQ + .3 + think + tA + 1.6, update(s) {
      const qn = Math.floor(clamp(s * type, 0, question.length));
      const t2 = s - tQ - .3, dots = t2 > 0 && t2 < think ? Math.floor(t2 * 3) % 4 : -1;
      const t3 = t2 - think, an = t3 > 0 ? Math.floor(clamp(t3 * write, 0, answer.length)) : 0;
      const wk = clamp((t3 - tA) / .5), ck = ease((t3 - tA - .4) / 1.2);
      const key = [qn, dots, an, Math.round(wk * 10), Math.round(ck * 40)].join('|');
      if (key !== last) { last = key; draw(qn, dots, an, ck, wk); }
    } };
  }

  return { panel, dashboard, shatter, throwCards, pile, sparks, sweepLayer, lights, dominoes, barsToTower, floor, video, chatScreen };
})();
