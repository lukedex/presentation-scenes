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
   Moves.haystack     thousands of grey dots; a scan finds the few red ones (fraud, anomalies, risk)
   Moves.docStack     a pile of pages flies up and becomes one summary page (summarising, reading at scale)
   Moves.conveyor     a slow manual station jams a belt; automate it and the queue clears (automation)
   Moves.race         lanes doing the same job at different speeds (before vs after)
   Moves.funnel       many items pour in, most are filtered out, a few land in a tray (triage, prioritising)
   Moves.maze         a token wanders a maze; the walls drop and a second goes straight there (self-serve)
   Moves.scales       weights drop on each side and the beam tips (trade-offs, cost vs benefit)
   Moves.network      nodes appear and link up (joined-up data, adoption, knowledge)
   Moves.hourglass    sand runs out, then flows back up (time spent, time handed back)
   Moves.tide         water rises across houses on different ground; flooded roofs turn red (exposure)
   Moves.zoomOut      one bright dot, then the camera pulls back to tens of thousands (one → all)
   Moves.roadmap      a winding road; milestones light up as the traveller reaches them (plans, phases)
   Colours default to the deck theme (Theme.accent, Theme.warm, ...). Pass your own to override. */

const Moves = (() => {
  const v = () => new THREE.Vector3();

  function panel(group, { w = 14, h = 7.875, draw, at = [0, h / 2, 0], ry = 0 } = {}) {
    const W = 1792, H = Math.round(W * h / w);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(W, H, draw), side: THREE.DoubleSide }));
    m.position.set(...at); m.rotation.y = ry; group.add(noGlow(m));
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
      g.fillStyle = '#fff'; g.font = `600 44px ${Theme.canvasFont}`; g.fillText(title, 40, 60);
      g.fillStyle = '#bbb'; g.font = `26px ${Theme.canvasFont}`; g.textAlign = 'right'; g.fillText(tag, w - 40, 58); g.textAlign = 'left';
      const kw = (w - 80 - (kpis.length - 1) * 30) / kpis.length;
      kpis.forEach(([l, val], i) => {
        const x = 40 + i * (kw + 30); g.fillStyle = '#fff'; g.fillRect(x, 120, kw, 170);
        g.fillStyle = '#605e5c'; g.font = `28px ${Theme.canvasFont}`; g.fillText(l, x + 24, 170);
        g.fillStyle = '#252423'; g.font = `600 66px ${Theme.canvasFont}`; g.fillText(val, x + 24, 255);
      });
      const top = 320, bh = h - top - 48, ch = bh - 120;
      g.fillStyle = '#fff'; g.fillRect(40, top, 830, bh); g.fillRect(900, top, 852, bh);
      g.fillStyle = '#605e5c'; g.font = `28px ${Theme.canvasFont}`; g.fillText(barTitle, 64, top + 50); g.fillText(lineTitle, 924, top + 50);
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
      m.position.copy(home); group.add(noGlow(m));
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
        g.fillStyle = '#1b1b1b'; g.font = `600 40px ${Theme.canvasFont}`;
        let line = '', y = 92;
        q.split(' ').forEach(wd => { if (g.measureText(line + wd).width > 560) { g.fillText(line, 44, y); line = ''; y += 52; } line += wd + ' '; });
        g.fillText(line, 44, y);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      m.visible = false; group.add(noGlow(m));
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
    const mesh = new THREE.InstancedMesh(softBox(item[0] * .97, item[1] * .97, item[2] * .97),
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
        g.fillStyle = hex; g.font = `700 92px ${Theme.canvasFont}`; g.fillText(label.title || '', 10, 110);
        g.fillStyle = Theme.dark ? '#e6eef5' : Theme.ink; g.font = `40px ${Theme.canvasFont}`; g.fillText(label.sub || '', 10, 180);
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
      const m = new THREE.Mesh(softBox(th, h, h * .5), mat);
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
      const m = new THREE.Mesh(softBox(barW, 1, barW), new THREE.MeshStandardMaterial({ color: i === hi ? heroColour : colour, roughness: .5 }));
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

  // A soft floor: fine grid lines that fade out with distance, and a faint pool of light under the scene.
  function floor(group, { y = -4.5, size = 140, centre = [0, -6], fade = 42 } = {}) {
    const c = new THREE.Vector3(centre[0], 0, centre[1]).add(group.position);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, extensions: { derivatives: true },
      uniforms: { line: { value: new THREE.Color(Theme.grid1) }, glow: { value: new THREE.Color(Theme.accent) },
                  centre: { value: new THREE.Vector2(c.x, c.z) }, fade: { value: fade }, pool: { value: Theme.dark ? .1 : .05 } },
      vertexShader: 'varying vec3 wp; void main() { vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 line, glow; uniform vec2 centre; uniform float fade, pool; varying vec3 wp;
        float grid(vec2 p) { vec2 g = abs(fract(p - .5) - .5) / fwidth(p); return 1. - min(min(g.x, g.y), 1.); }
        void main() {
          float dist = distance(wp.xz, centre), f = 1. - smoothstep(fade * .25, fade, dist);
          float l = (grid(wp.xz) * .35 + grid(wp.xz / 5.) * .55) * f;
          float p = (1. - smoothstep(0., fade * .55, dist)) * pool;
          gl_FragColor = vec4(mix(glow, line, l / max(l + p, .001)), max(l, p));
        }`,
    });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); g.rotation.x = -Math.PI / 2; g.position.y = y; g.renderOrder = -10; group.add(g);   // drawn first, so the grid never shows over see-through cards
    return g;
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
    const screen = noGlow(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)); holder.add(screen);
    let failed = false;
    const fail = () => {
      failed = true;
      mat.map = canvasTex(1280, 720, (g, W, H) => {
        g.fillStyle = '#1d2029'; g.fillRect(0, 0, W, H); g.fillStyle = '#9aa3b8'; g.textAlign = 'center';
        g.font = `600 46px ${Theme.canvasFont}`; g.fillText('Recording goes here', W / 2, H / 2 - 20);
        g.font = `32px ${Theme.canvasFont}`; g.fillText(`Put "${src}" next to the deck file`, W / 2, H / 2 + 40);
      });
      mat.needsUpdate = true;
    };
    el.addEventListener('error', fail);
    const setSrc = s => {
      failed = false; src = asset(s); mat.map = tex; mat.needsUpdate = true; el.src = src;
      if (location.protocol === 'file:' && !/^(data|blob):/.test(src))
        console.warn(`Video "${src}": opened by double-click, the browser may show it black. Pack it with '@inline:' (under ~15 MB) or present from a local server.`);
    };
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
  function chatScreen(group, { question, answer, title = 'Ask your data', working = null, workingLabel = 'QUERY IT RAN', chart = null,
                                w = 12.8, h = 8, at = [0, 0, -6], ry = 0, type = 22, think = 1.6, write = 70 } = {}) {
    const W = 1600, H = Math.round(W * h / w), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
    const holder = new THREE.Group(); holder.position.set(...at); holder.rotation.y = ry; group.add(holder);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w + .4, h + .4), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: .4 }));
    b.position.z = -.02; holder.add(b);
    holder.add(noGlow(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }))));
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
      g.fillStyle = '#fff'; g.font = `600 36px ${Theme.canvasFont}`; g.fillText(title, 84, 56);
      // question bubble (right)
      g.font = `34px ${Theme.canvasFont}`;
      const q = question.slice(0, qn) + (qn < question.length ? '▍' : '');
      const qw = Math.min(W * .62, g.measureText(question).width + 60), qx = W - 50 - qw;
      g.fillStyle = '#dfe9ff'; g.beginPath(); g.roundRect ? g.roundRect(qx, 120, qw, 110, 24) : g.rect(qx, 120, qw, 110); g.fill();
      g.fillStyle = '#1b2232'; wrap(q, qx + 30, 186, qw - 60, 44);
      let y = 290;
      if (dots >= 0) { g.fillStyle = '#7a8394'; g.font = `italic 32px ${Theme.canvasFont}`; g.fillText('Thinking' + '.'.repeat(dots), 60, y + 30); }
      if (an > 0) {
        g.fillStyle = '#1b2232'; g.font = `34px ${Theme.canvasFont}`;
        y = wrap(answer.slice(0, an), 60, y + 30, W - 140, 46);
        if (working && wk > 0) {   // the query it ran, wrapped, in a panel
          g.font = '26px Consolas, monospace';
          const lines = [], words = working.split(' '); let ln = '';
          words.forEach(wd => { if (g.measureText(ln + wd).width > W - 200 && ln) { lines.push(ln.trim()); ln = ''; } ln += wd + ' '; });
          if (ln.trim()) lines.push(ln.trim());
          const ph = 30 + lines.length * 36;
          g.globalAlpha = wk; g.fillStyle = '#eceef2'; g.fillRect(60, y, W - 120, ph);
          g.fillStyle = '#5f6878'; g.font = '600 20px ' + Theme.canvasFont; g.fillText(workingLabel, 80, y - 8);
          g.fillStyle = '#3b4252'; g.font = '26px Consolas, monospace';
          lines.forEach((l, i) => g.fillText(l, 80, y + 40 + i * 36)); g.globalAlpha = 1;
          y += ph + 40;
        }
        if (chart && ck > 0) {
          const top = y + 10, base = H - 60, bw = (W - 200) / chart.values.length;
          g.fillStyle = '#5f6878'; g.font = `26px ${Theme.canvasFont}`;
          chart.values.forEach((v, i) => {
            const hh = (base - top - 40) * v * ck, x = 80 + i * bw;
            g.fillStyle = i === (chart.highlight ?? -1) ? Theme.warm : Theme.bar; g.fillRect(x, base - hh, bw * .62, hh);
            g.fillStyle = '#5f6878'; g.fillText(chart.labels?.[i] ?? '', x, base + 34);
          });
        }
      }
      tex.needsUpdate = true;
    }
    draw(0, -1, 0, 0, 0);
    // update(s): the whole exchange plays from s. update(sAsk, sAnswer): the question types from sAsk and the
    // answer waits for sAnswer (e.g. the next click), so you can pause on the question.
    return { holder, end: tQ + .3 + think + tA + 1.6, update(s, sAnswer) {
      const qn = Math.floor(clamp(s * type, 0, question.length));
      const t2 = sAnswer === undefined ? s - tQ - .3 : sAnswer, dots = t2 > 0 && t2 < think ? Math.floor(t2 * 3) % 4 : -1;
      const t3 = t2 - think, an0 = t3 > 0 ? Math.floor(clamp(t3 * write, 0, answer.length)) : 0;
      const an = an0 >= answer.length ? an0 : an0 - an0 % 4;   // redraw every 4 characters, not every frame
      const wk = clamp((t3 - tA) / .5), ck = ease((t3 - tA - .4) / 1.2);
      const key = [qn, dots, an, Math.round(wk * 10), Math.round(ck * 40)].join('|');
      if (key !== last) { last = key; draw(qn, dots, an, ck, wk); }
    } };
  }

  // Thousands of grey dots; a scan line passes and the few that matter turn red and send up a beam.
  function haystack(group, { count = 5000, needles = 12, w = 44, d = 28, at = [0, -4.5, -8], size = .16, scan = 4,
                             colour = hex(Theme.dim), needleColour = hex(Theme.alert) } = {}) {
    const mesh = new THREE.InstancedMesh(roundedBox(size, size, size, size * .3, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), count);
    group.add(mesh);
    const P = Array.from({ length: count }, () => ({ x: at[0] + (rnd() - .5) * w, z: at[2] + (rnd() - .5) * d }));
    const N = new Set(); while (N.size < Math.min(needles, count)) N.add(Math.floor(rnd() * count));
    const NL = [...N], base = new THREE.Color(colour), red = new THREE.Color(needleColour);
    P.forEach((_, i) => mesh.setColorAt(i, base));
    const beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .07, 1, 8), glowMaterial(needleColour), NL.length);
    group.add(beams);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(d, 3), glowMaterial(hex(Theme.accent), { opacity: .45, side: THREE.DoubleSide }));
    line.rotation.y = Math.PI / 2; group.add(line);
    const foundAt = x => (x - (at[0] - w / 2)) / w * scan;
    return { update(sAppear, sScan = -1) {
      const sx = at[0] - w / 2 + w * clamp(sScan / scan);
      let found = 0;
      P.forEach((p, i) => {
        const a = clamp((sAppear - Math.hypot(p.x - at[0], p.z - at[2]) / (w / 2) * 1.2) / .3), hit = N.has(i) && sScan > foundAt(p.x);
        setInstance(mesh, i, p.x, at[1] + size / 2 + (hit ? .25 : 0), p.z, a * (hit ? 3 : 1));
      });
      NL.forEach((i, j) => {
        const p = P[i], k = clamp((sScan - foundAt(p.x)) / .5), hit = sScan > foundAt(p.x);
        if (hit) found++;
        mesh.setColorAt(i, hit ? red : base);
        setInstance(beams, j, p.x, at[1] + 2.5 * k, p.z, [1, Math.max(5 * k, .001), 1]);
      });
      mesh.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      line.visible = sScan > 0 && sScan < scan + .2; line.position.set(sx, at[1] + 1.5, at[2]);
      return found;
    } };
  }

  // A pile of pages grows, then the pages fly up and become one summary page.
  function docStack(group, { pages = 200, at = [0, -4.5, -4], page = [2.1, .02, 2.97], grow = 3, fly = 2.5,
                             title = 'Summary', lines = ['Three things that matter', 'One risk to watch', 'What we recommend'],
                             colour = 0xfbfbf7 } = {}) {
    const mesh = new THREE.InstancedMesh(softBox(...page), new THREE.MeshStandardMaterial({ color: colour, roughness: .9 }), pages);
    group.add(mesh);
    const top = at[1] + pages * page[1], target = [at[0], top + 3.4, at[2]];
    const sum = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.94), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(840, 1188, (g, W, H) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = Theme.accent; g.fillRect(0, 0, W, 18);
      g.fillStyle = '#1b2232'; g.font = `700 64px ${Theme.canvasFont}`; g.fillText(title, 60, 140);
      g.font = `40px ${Theme.canvasFont}`; let y = 250;
      lines.forEach(l => {
        g.fillStyle = Theme.accent; g.beginPath(); g.arc(76, y - 13, 9, 0, 7); g.fill(); g.fillStyle = '#1b2232';
        let line = '';
        l.split(' ').forEach(wd => { if (g.measureText(line + wd).width > 640 && line) { g.fillText(line.trim(), 104, y); y += 52; line = ''; } line += wd + ' '; });
        g.fillText(line.trim(), 104, y); y += 86;
      });
      g.fillStyle = '#c9ced8'; for (let k = 0; k < 6; k++) g.fillRect(60, H - 380 + k * 52, 720 - (k % 3) * 120, 14);
    }) }));
    sum.position.set(...target); group.add(noGlow(sum));
    return { update(sGrow, sSum = -1, now = performance.now()) {
      let left = 0;
      for (let j = 0; j < pages; j++) {
        const dt = sGrow - j / pages * grow, here = dt > 0, f = clamp(dt / .25), ry = Math.sin(j * 4.1) * .08;
        const y = at[1] + page[1] / 2 + j * page[1] + (1 - f) * 1.5;
        const a = clamp((sSum - (pages - 1 - j) / pages * fly) / .6), e = ease(a);
        if (here && a < 1) left++;
        setInstance(mesh, j, lerp(at[0], target[0], e), lerp(y, target[1], e), lerp(at[2], target[2], e), here && a < 1 ? 1 - .9 * e : 0, 0, ry + e * 3);
      }
      mesh.instanceMatrix.needsUpdate = true;
      const k = ease((sSum - fly + .1) / .9);
      sum.visible = k > 0; sum.scale.setScalar(Math.max(k, .001)); sum.position.y = target[1] + Math.sin(now / 900) * .05;
      return left;
    } };
  }

  // Items run along a belt; a slow manual station makes a queue. Fix it (second time value) and the queue clears.
  function conveyor(group, { items = 60, at = [0, -4.5, -4], length = 36, station = 4, speed = 4, gap = .55, slow = 1.6, fast = .2,
                             size = .8, labels = ['MANUAL CHECK', 'AUTOMATED'], colour = hex(Theme.warm) } = {}) {
    const x0 = at[0] - length / 2, xEnd = at[0] + length / 2, sx = at[0] + station, sp = size * 1.25, y = at[1] + .3;
    const stripes = canvasTex(256, 32, (g, W, H) => { g.fillStyle = '#2a2e38'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a3f4b'; for (let k = 0; k < 4; k++) g.fillRect(k * 64, 0, 24, H); });
    stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.set(length / 4, 1);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(length, .3, size * 1.8), [0, 0, new THREE.MeshStandardMaterial({ map: stripes }), 0, 0, 0]
      .map(m => m || new THREE.MeshStandardMaterial({ color: 0x2a2e38 })));
    belt.position.set(at[0], at[1] + .15, at[2]); group.add(belt);
    const boxes = new THREE.InstancedMesh(softBox(size, size, size), new THREE.MeshStandardMaterial({ color: colour, roughness: .5 }), items);
    group.add(boxes);
    const postMat = new THREE.MeshStandardMaterial({ color: hex(Theme.dim) }), arch = new THREE.Group();
    [[-1, 1.6], [1, 1.6]].forEach(([s, hh]) => { const p = new THREE.Mesh(softBox(.25, 3.2, .25), postMat); p.position.set(0, hh, s * size * 1.3); arch.add(p); });
    const topBar = new THREE.Mesh(softBox(.4, .3, size * 2.9), postMat); topBar.position.set(0, 3.3, 0); arch.add(topBar);
    arch.position.set(sx, at[1], at[2]); group.add(arch);
    const tags = labels.map((txt, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4, .8), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(800, 160, g => {
        g.fillStyle = k ? Theme.accent : '#e05656'; g.fillRect(0, 0, 800, 160); g.fillStyle = '#fff'; g.font = `700 84px ${Theme.canvasFont}`; g.textAlign = 'center'; g.fillText(txt, 400, 112);
      }) }));
      m.position.set(sx, at[1] + 4.1, at[2]); group.add(m); return m;
    });
    return { update(sJam, sFix = -1) {
      const T = sFix > 0 ? sJam - sFix : Infinity, rel = [];
      let prev = -Infinity;
      for (let i = 0; i < items; i++) {
        const arrive = i * gap + (sx - x0) / speed;
        const r = i === 0 ? arrive : Math.max(arrive, prev + (prev + slow < T ? slow : fast));
        rel.push(r); prev = r;
      }
      let waiting = 0, through = 0;
      for (let i = 0; i < items; i++) {
        const started = sJam >= i * gap, free = x0 + speed * (sJam - i * gap);
        let x;
        if (sJam < rel[i]) {
          let rank = 0; for (let j = 0; j < i; j++) if (rel[j] > sJam) rank++;
          const stop = sx - sp * (rank + .5);
          x = Math.min(free, stop); if (started && free >= stop) waiting++;
        } else { x = sx + speed * (sJam - rel[i]); through++; }
        setInstance(boxes, i, x, y + size / 2, at[2], started && x < xEnd ? 1 : 0, 0, Math.sin(i * 3.7) * .2);
      }
      boxes.instanceMatrix.needsUpdate = true;
      stripes.offset.x = -(Math.max(sJam, 0) * speed / 4) % 1;
      const fixed = sFix > 0;
      tags[0].visible = !fixed; tags[1].visible = fixed; postMat.color.set(fixed ? Theme.accent : Theme.dim);
      return { waiting, through };
    } };
  }

  // Two (or more) lanes doing the same job; each runner takes its own time. A time stamp appears at the finish.
  function race(group, { lanes = [{ label: 'Today', time: '3 days', dur: 9 }, { label: 'With AI', time: '20 sec', dur: 1.2 }],
                         length = 20, at = [0, -4.5, -2], gapZ = 3.6 } = {}) {
    const x0 = at[0] - length / 2, cols = [hex(Theme.dim), hex(Theme.accent)];
    const label = (txt, align, col) => new THREE.Mesh(new THREE.PlaneGeometry(5, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false,
      map: canvasTex(1000, 200, g => { g.fillStyle = col; g.font = `700 120px ${Theme.canvasFont}`; g.textAlign = align; g.fillText(txt, align === 'right' ? 990 : 10, 145); }) }));
    const L = lanes.map((ln, i) => {
      const z = at[2] + (i - (lanes.length - 1) / 2) * gapZ, col = ln.colour ?? cols[i % 2];
      const track = new THREE.Mesh(softBox(length, .08, 1.6), new THREE.MeshStandardMaterial({ color: hex(Theme.grid1) }));
      track.position.set(at[0], at[1] + .04, z); group.add(track);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(.15, .1, 1.7), new THREE.MeshBasicMaterial({ color: hex(Theme.ink) }));
      fin.position.set(x0 + length, at[1] + .1, z); group.add(fin);
      const trail = new THREE.Mesh(new THREE.BoxGeometry(1, .1, .5), glowMaterial(col, { opacity: .6 })); group.add(trail);
      const runner = new THREE.Mesh(softBox(.9, .9, .9), new THREE.MeshStandardMaterial({ color: col, roughness: .4 })); group.add(runner);
      const name = label(ln.label, 'right', Theme.ink); name.position.set(x0 - 2.9, at[1] + .7, z); group.add(name);
      const stamp = label(ln.time, 'left', '#' + new THREE.Color(col).getHexString()); stamp.position.set(x0 + length + 3.2, at[1] + .7, z); group.add(stamp);
      return { ...ln, z, trail, runner, stamp };
    });
    return { update(s) {
      return L.map(R => {
        const k = clamp(s / R.dur), x = x0 + (length - .7) * k, done = s >= R.dur;
        R.runner.position.set(x, at[1] + .55, R.z); R.runner.visible = s > 0;
        R.trail.scale.x = Math.max(length * k, .001); R.trail.position.set(x0 + length * k / 2, at[1] + .1, R.z); R.trail.visible = s > 0;
        const p = clamp((s - R.dur) / .3); R.stamp.visible = done; R.stamp.scale.setScalar(Math.max(.001, p < 1 ? 1.3 - .3 * p : 1));
        return done;
      });
    } };
  }

  // Many items pour into a funnel; most are filtered out, the few that matter drop into a tray below.
  function funnel(group, { count = 600, keep = 24, at = [0, -4.5, -4], height = 7, rTop = 5.5, rBottom = .5, dur = 6, life = 1.8,
                           colour = hex(Theme.dim), keepColour = hex(Theme.accent) } = {}) {
    const yNeck = at[1] + 3, yTop = yNeck + height;
    const glass = new THREE.MeshStandardMaterial({ color: hex(Theme.ink), transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, 48, 1, true), glass);
    cone.position.set(at[0], yNeck + height / 2, at[2]); group.add(cone);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, .05, 8, 72), new THREE.MeshBasicMaterial({ color: hex(Theme.dim) }));
    rim.rotation.x = Math.PI / 2; rim.position.set(at[0], yTop, at[2]); group.add(rim);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(rBottom, rBottom, 1.2, 16, 1, true), glass);
    spout.position.set(at[0], yNeck - .6, at[2]); group.add(spout);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .08, 40), glowMaterial(keepColour, { opacity: .35 }));
    tray.position.set(at[0], at[1] + .04, at[2]); group.add(tray);
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), count);
    group.add(mesh);
    const K = new Set(); while (K.size < Math.min(keep, count)) K.add(Math.floor(rnd() * count));
    const base = new THREE.Color(colour), hi = new THREE.Color(keepColour);
    let slot = 0;
    const P = Array.from({ length: count }, (_, i) => ({ th: rnd() * 6.28, t: i / count * dur, kept: K.has(i), slot: K.has(i) ? slot++ : -1 }));
    P.forEach((_, i) => mesh.setColorAt(i, base));
    return { update(s) {
      let out = 0;
      P.forEach((p, i) => {
        const a = (s - p.t) / life;
        let x = at[0], y = yTop, z = at[2], sc = 0;
        if (a > 0 && a < 1) {
          const r = lerp(rTop * .9, rBottom * .6, a), th = p.th + a * 9;
          x = at[0] + Math.cos(th) * r; z = at[2] + Math.sin(th) * r; y = yTop + 1 - a * (height + 1);
          sc = p.kept || a < .8 ? 1 : (1 - a) / .2;
        } else if (a >= 1 && p.kept) {
          const b = clamp((a - 1) * life / .5), col = p.slot % 6, row = Math.floor(p.slot / 6);
          x = lerp(at[0], at[0] + (col - 2.5) * .35, b); z = lerp(at[2], at[2] + (row - 1.5) * .35, b); y = lerp(yNeck - 1.2, at[1] + .2, b);
          sc = 1.3; out++;
        }
        setInstance(mesh, i, x, y, z, sc);
        if (p.kept) mesh.setColorAt(i, a >= 1 ? hi : base);
      });
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      return out;
    } };
  }

  // A token wanders through a maze; then the walls drop and a second token goes straight there.
  function maze(group, { n = 9, cell = 1.6, at = [0, -4.5, -4], walk = 7, direct = 1.2, colour = hex(Theme.dim),
                         walkColour = hex(Theme.warm), directColour = hex(Theme.accent) } = {}) {
    const idx = (x, z) => z * n + x, key = (a, b) => Math.min(a, b) + '-' + Math.max(a, b), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const seen = new Array(n * n).fill(false), open = new Set(), stack = [0]; seen[0] = true;
    while (stack.length) {
      const c = stack[stack.length - 1], cx = c % n, cz = Math.floor(c / n);
      const nb = dirs.map(([dx, dz]) => [cx + dx, cz + dz]).filter(([x, z]) => x >= 0 && z >= 0 && x < n && z < n && !seen[idx(x, z)]);
      if (!nb.length) { stack.pop(); continue; }
      const [x, z] = nb[Math.floor(rnd() * nb.length)], d = idx(x, z); seen[d] = true; open.add(key(c, d)); stack.push(d);
    }
    const prev = new Array(n * n).fill(-1), vis = new Array(n * n).fill(false), q = [0]; vis[0] = true;
    while (q.length) {
      const c = q.shift(); if (c === n * n - 1) break;
      for (const [dx, dz] of dirs) {
        const x = c % n + dx, z = Math.floor(c / n) + dz; if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const d = idx(x, z); if (vis[d] || !open.has(key(c, d))) continue; vis[d] = true; prev[d] = c; q.push(d);
      }
    }
    const path = []; for (let c = n * n - 1; c !== -1; c = prev[c]) path.unshift(c);
    const ox = at[0] - n * cell / 2, oz = at[2] - n * cell / 2, centre = c => [ox + (c % n + .5) * cell, oz + (Math.floor(c / n) + .5) * cell];
    const walls = [];
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const c = idx(x, z);
      if ((x === n - 1 && c !== n * n - 1) || (x < n - 1 && !open.has(key(c, c + 1)))) walls.push([ox + (x + 1) * cell, oz + (z + .5) * cell, Math.PI / 2]);
      if (z === n - 1 || !open.has(key(c, c + n))) walls.push([ox + (x + .5) * cell, oz + (z + 1) * cell, 0]);
      if (x === 0 && c !== 0) walls.push([ox, oz + (z + .5) * cell, Math.PI / 2]);
      if (z === 0) walls.push([ox + (x + .5) * cell, oz, 0]);
    }
    const wallMesh = new THREE.InstancedMesh(softBox(cell + .15, .9, .15), new THREE.MeshStandardMaterial({ color: colour, roughness: .7 }), walls.length);
    group.add(wallMesh);
    const tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(cell * .8, cell * .8), glowMaterial(walkColour, { opacity: .35 }), path.length);
    group.add(tiles);
    const tok = new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), glowMaterial(walkColour)); group.add(tok);
    const tok2 = new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), glowMaterial(directColour)); group.add(tok2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1, .08, .3), glowMaterial(directColour, { opacity: .8 })); group.add(beam);
    const A = centre(path[0]), B = centre(path[path.length - 1]), ang = -Math.atan2(B[1] - A[1], B[0] - A[0]), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    return { path, update(sWalk, sDirect = -1) {
      const k = clamp(sWalk / walk) * (path.length - 1), i0 = Math.floor(k), f = k - i0;
      const a = centre(path[i0]), b = centre(path[Math.min(i0 + 1, path.length - 1)]);
      tok.visible = sWalk > 0; tok.position.set(lerp(a[0], b[0], f), at[1] + .4, lerp(a[1], b[1], f));
      path.forEach((c, j) => { const [x, z] = centre(c); setInstance(tiles, j, x, at[1] + .02, z, sWalk > 0 && j <= k ? 1 : 0, -Math.PI / 2); });
      tiles.instanceMatrix.needsUpdate = true;
      const sink = ease(sDirect / .8);
      walls.forEach(([x, z, r], j) => setInstance(wallMesh, j, x, at[1] + .45 - sink * .9, z, sink >= 1 ? 0 : [1, 1 - sink * .95, 1], 0, r));
      wallMesh.instanceMatrix.needsUpdate = true;
      const kd = ease(clamp((sDirect - .8) / direct));
      tok2.visible = beam.visible = kd > 0;
      tok2.position.set(lerp(A[0], B[0], kd), at[1] + .4, lerp(A[1], B[1], kd));
      beam.scale.x = Math.max(L * kd, .001); beam.rotation.y = ang;
      beam.position.set(lerp(A[0], B[0], kd / 2), at[1] + .1, lerp(A[1], B[1], kd / 2));
      return { steps: sWalk > 0 ? Math.round(k) + 1 : 0, total: path.length };
    } };
  }

  // A balance: weights drop onto each side and the beam tips towards the heavier one.
  function scales(group, { at = [0, -4.5, -4], beam = 9, tilt = .12, max = .35,
                           left = { label: 'Cost', weights: [1, .8, .6] }, right = { label: 'Benefit', weights: [1.2, 1, 1, .8, 1.4] },
                           leftColour = hex(Theme.dim), rightColour = hex(Theme.accent) } = {}) {
    const metal = new THREE.MeshStandardMaterial({ color: hex(Theme.ink), roughness: .35, metalness: .3 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, 5, 16), metal); post.position.set(at[0], at[1] + 2.5, at[2]); group.add(post);
    const foot = new THREE.Mesh(softBox(2.4, .2, 1.4), metal); foot.position.set(at[0], at[1] + .1, at[2]); group.add(foot);
    const pivot = new THREE.Group(); pivot.position.set(at[0], at[1] + 5.1, at[2]); group.add(pivot);
    pivot.add(new THREE.Mesh(softBox(beam, .18, .3), metal));
    const sides = [[-1, left, leftColour], [1, right, rightColour]].map(([sd, cfg, col]) => {
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, .15, 32), metal); group.add(pan);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 2.2, 6), metal); group.add(str);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .5 });
      const W = cfg.weights.map(v => { const m = new THREE.Mesh(softBox(.5 + .35 * v, .25 + .3 * v, .5 + .35 * v), mat); group.add(m); return { m, v, h: .25 + .3 * v }; });
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(640, 160, g => {
        g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.font = `700 96px ${Theme.canvasFont}`; g.textAlign = 'center'; g.fillText(cfg.label, 320, 116);
      }) }));
      tag.position.set(at[0] + sd * beam / 2, at[1] + .6, at[2] + 1.6); group.add(tag);
      return { sd, pan, str, W };
    });
    return { update(sL, sR = -1) {
      const load = (S, s) => S.W.reduce((acc, w, j) => acc + w.v * clamp((s - .3 - j * .5) / .4), 0);
      const L = load(sides[0], sL), R = load(sides[1], sR), th = clamp((L - R) * tilt, -max, max);
      pivot.rotation.z = th;
      [[sides[0], sL], [sides[1], sR]].forEach(([S, s]) => {
        const ex = at[0] + S.sd * beam / 2 * Math.cos(th), ey = at[1] + 5.1 + S.sd * beam / 2 * Math.sin(th), py = ey - 2.3;
        S.pan.position.set(ex, py, at[2]); S.str.position.set(ex, ey - 1.1, at[2]);
        let y = py + .08;
        S.W.forEach((w, j) => {
          const f = clamp((s - .3 - j * .5) / .4);
          w.m.visible = f > 0; w.m.position.set(ex + Math.sin(j * 2.3) * .15, y + w.h / 2 + (1 - f * f) * 4, at[2] + Math.cos(j * 1.7) * .12);
          if (f >= 1) y += w.h;
        });
      });
      return { left: L, right: R };
    } };
  }

  // Nodes appear and link to their nearest neighbours: a network growing (joined-up data, adoption, knowledge).
  function network(group, { nodes = 70, w = 26, d = 14, h = 8, at = [0, -1, -6], dur = 5, links = 2, colour = hex(Theme.accent) } = {}) {
    const N = Array.from({ length: nodes }, (_, i) => ({ p: [at[0] + (rnd() - .5) * w, at[1] + (rnd() - .5) * h, at[2] + (rnd() - .5) * d], t: Math.pow(i / nodes, .85) * dur }));
    const E = [];
    N.forEach((n, i) => {
      if (!i) return;
      N.slice(0, i).map((m, j) => [j, (m.p[0] - n.p[0]) ** 2 + (m.p[1] - n.p[1]) ** 2 + (m.p[2] - n.p[2]) ** 2])
        .sort((a, b) => a[1] - b[1]).slice(0, Math.min(links, i)).forEach(([j]) => E.push([j, i]));
    });
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 20, 16), new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: .45 }), nodes);
    group.add(mesh);
    const pos = new Float32Array(E.length * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: .55 }));
    lines.frustumCulled = false; group.add(lines);
    return { update(s) {
      let shown = 0;
      N.forEach((n, i) => { const a = s - n.t; if (a > 0) shown++; setInstance(mesh, i, ...n.p, a > 0 ? (a < .3 ? 1 + .8 * Math.sin(a / .3 * Math.PI) : 1) : 0); });
      mesh.instanceMatrix.needsUpdate = true;
      E.forEach(([j, i], k) => {
        const A = N[j].p, B = N[i].p, f = clamp((s - N[i].t) / .4);
        pos.set([...A, A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f], k * 6);
      });
      geo.attributes.position.needsUpdate = true;
      return shown;
    } };
  }

  // An hourglass runs out (time spent); the second time value sends the sand back up (time handed back).
  function hourglass(group, { at = [0, -4.5, -4], height = 6, radius = 1.8, dur = 6, back = 1.5, sand = hex(Theme.warm) } = {}) {
    const hb = height / 2 - .2, neck = at[1] + .3 + height / 2;
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: Theme.dark ? .14 : .3, side: THREE.DoubleSide, depthWrite: false, roughness: .1 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, .12, hb, 40, 1, true), glass); top.position.set(at[0], neck + hb / 2, at[2]); group.add(top);
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(.12, radius, hb, 40, 1, true), glass); bot.position.set(at[0], neck - hb / 2, at[2]); group.add(bot);
    const capMat = new THREE.MeshStandardMaterial({ color: hex(Theme.dim), roughness: .6 });
    [neck + hb + .12, neck - hb - .12].forEach(y => { const c = new THREE.Mesh(new THREE.CylinderGeometry(radius + .35, radius + .35, .25, 40), capMat); c.position.set(at[0], y, at[2]); group.add(c); });
    [0, 2.09, 4.19].forEach(a => { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, hb * 2 + .25, 8), capMat); p.position.set(at[0] + Math.cos(a) * (radius + .2), neck, at[2] + Math.sin(a) * (radius + .2)); group.add(p); });
    const sandMat = new THREE.MeshStandardMaterial({ color: sand, roughness: .9 });
    const tg = new THREE.CylinderGeometry(radius * .85, .001, hb * .85, 40); tg.translate(0, hb * .85 / 2, 0);
    const topSand = new THREE.Mesh(tg, sandMat); topSand.position.set(at[0], neck, at[2]); group.add(topSand);
    const bg = new THREE.CylinderGeometry(.001, radius * .85, hb * .55, 40); bg.translate(0, hb * .55 / 2, 0);
    const botSand = new THREE.Mesh(bg, sandMat); botSand.position.set(at[0], neck - hb, at[2]); group.add(botSand);
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, hb, 8), sandMat); stream.position.set(at[0], neck - hb / 2, at[2]); group.add(stream);
    return { update(sRun, sBack = -1) {
      const f = clamp(sRun / dur) * (1 - ease(sBack / back));
      topSand.scale.setScalar(Math.max(Math.cbrt(1 - f), .001)); botSand.scale.setScalar(Math.max(Math.cbrt(f), .001));
      stream.visible = f > .002 && ((sRun > 0 && sRun < dur && !(sBack > 0)) || (sBack > 0 && sBack < back));
      return f;
    } };
  }

  // Water rises across a field of houses on different ground heights; houses under water turn red.
  function tide(group, { count = 40, w = 28, d = 18, at = [0, -4.5, -6], from = .2, to = 1.6, dur = 5, water = 0x3b82c4 } = {}) {
    const H = Array.from({ length: count }, () => ({ x: at[0] + (rnd() - .5) * w, z: at[2] + (rnd() - .5) * d, g: rnd() * 3.4 }));
    const ground = new THREE.InstancedMesh(softBox(1.4, 1, 1.4), new THREE.MeshStandardMaterial({ color: hex(Theme.grid1), roughness: .9 }), count);
    const body = new THREE.InstancedMesh(softBox(1, .8, 1), new THREE.MeshStandardMaterial({ color: hex(Theme.card), roughness: .7 }), count);
    const roof = new THREE.InstancedMesh(new THREE.ConeGeometry(.8, .6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), count);
    [ground, body, roof].forEach(m => group.add(m));
    const ok = new THREE.Color(Theme.dim), bad = new THREE.Color(Theme.alert);
    H.forEach((h, i) => {
      setInstance(ground, i, h.x, at[1] + h.g / 2, h.z, [1, Math.max(h.g, .01), 1]);
      setInstance(body, i, h.x, at[1] + h.g + .4, h.z);
      setInstance(roof, i, h.x, at[1] + h.g + 1.1, h.z, 1, 0, Math.PI / 4); roof.setColorAt(i, ok);
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(w + 8, d + 8), new THREE.MeshStandardMaterial({ color: water, transparent: true, opacity: .55, roughness: .2, depthWrite: false }));
    sea.rotation.x = -Math.PI / 2; group.add(sea);
    const levelAt = s => lerp(from, to, ease(s / dur));
    return { levelAt, update(s, now = performance.now()) {
      const lv = levelAt(Math.max(s, 0));
      sea.position.set(at[0], at[1] + lv + Math.sin(now / 700) * .03, at[2]);
      let under = 0;
      H.forEach((h, i) => {   // flooded: colour AND a bigger roof, so it doesn't rely on colour alone
        const wet = lv > h.g + .4; if (wet) under++; roof.setColorAt(i, wet ? bad : ok);
        setInstance(roof, i, h.x, at[1] + h.g + 1.1, h.z, wet ? 1.45 : 1, 0, Math.PI / 4);
      });
      roof.instanceColor.needsUpdate = true; roof.instanceMatrix.needsUpdate = true;
      return under;
    } };
  }

  // One bright dot, then the camera pulls back to show it is one of tens of thousands. Use cam: t => z.camAt(t - delay).
  function zoomOut(group, { count = 30000, radius = 150, at = [0, 0, 0], dur = 6, start = 3, colour = hex(Theme.dust), hero = hex(Theme.warm) } = {}) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { const r = radius * Math.sqrt(rnd()), a = rnd() * 6.283; pos[i * 3] = at[0] + Math.cos(a) * r; pos[i * 3 + 1] = at[1] + (rnd() - .5) * 1.5; pos[i * 3 + 2] = at[2] + Math.sin(a) * r; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: colour, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: .9 })));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.25, 16, 12), new THREE.MeshBasicMaterial({ color: hero, fog: false })); dot.position.set(...at); group.add(dot);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .03, 8, 48), glowMaterial(hero, { fog: false })); ring.rotation.x = Math.PI / 2; ring.position.set(...at); group.add(ring);
    const dist = s => start * Math.pow(radius * 1.5 / start, ease(s / dur));
    const countAt = s => { const r = Math.min(radius, dist(Math.max(s, 0)) * .7); return Math.max(1, Math.round(count * (r / radius) ** 2)); };
    return {
      camAt(s) { const d = dist(Math.max(s, 0)); return { p: [at[0] + d * .15, at[1] + d * .75, at[2] + d * .65], l: [...at] }; },
      countAt,
      update(s, now = performance.now()) { const d = dist(Math.max(s, 0)); ring.scale.setScalar(Math.max(1, d / start * .25) * (1 + .15 * Math.sin(now / 300))); dot.scale.setScalar(Math.max(1, d / start * .12)); return countAt(s); },
    };
  }

  // A winding road with milestones. update(k): k = milestones reached (fractional while travelling).
  function roadmap(group, { stops = [{ label: 'Pilot', when: 'Q1' }, { label: 'Expand', when: 'Q2' }, { label: 'Embed', when: 'Q3' }, { label: 'Scale', when: 'Q4' }],
                            length = 24, at = [0, -4.5, -4], wiggle = 2.5, colour = hex(Theme.accent) } = {}) {
    const S = 160, pts = [];
    for (let i = 0; i <= S; i++) { const u = i / S; pts.push([at[0] - length / 2 + length * u, at[2] + Math.sin(u * Math.PI * 2) * wiggle]); }
    const ribbon = (wd, y) => {
      const v = [];
      for (let i = 0; i < S; i++) {
        const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], tl = Math.hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / tl * wd / 2, nz = (x2 - x1) / tl * wd / 2;
        v.push(x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 + nx, y, z2 + nz, x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
    };
    group.add(new THREE.Mesh(ribbon(1.8, at[1] + .02), new THREE.MeshStandardMaterial({ color: hex(Theme.grid1), side: THREE.DoubleSide })));
    const lit = new THREE.Mesh(ribbon(.5, at[1] + .05), glowMaterial(colour, { side: THREE.DoubleSide })); group.add(lit);
    const pointAt = u => { const f = clamp(u) * S, i = Math.min(Math.floor(f), S - 1), t = f - i; return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]; };
    const n = stops.length, uOf = i => n > 1 ? .06 + .88 * i / (n - 1) : .5;
    const flags = stops.map((st, i) => {
      const [x, z] = pointAt(uOf(i));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.4, 8), new THREE.MeshStandardMaterial({ color: hex(Theme.dim) }));
      post.position.set(x, at[1] + 1.2, z); group.add(post);
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(700, 300, g => {
        g.fillStyle = Theme.dark ? '#ffffff' : Theme.ink; g.font = `700 110px ${Theme.canvasFont}`; g.fillText(st.label, 10, 120);
        g.fillStyle = '#' + new THREE.Color(colour).getHexString(); g.font = `600 72px ${Theme.canvasFont}`; g.fillText(st.when || '', 10, 230);
      }) });
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.97), mat); tag.position.set(x + 2.2, at[1] + 3.2, z); group.add(tag);
      return { post, tag, mat };
    });
    const trav = new THREE.Mesh(new THREE.SphereGeometry(.38, 18, 14), glowMaterial(colour)); group.add(trav);
    return { pointAt, update(k) {
      const kk = clamp(k, 0, n - 1), i0 = Math.min(Math.floor(kk), n - 2), f = kk - Math.max(i0, 0);
      const u = n > 1 ? lerp(uOf(Math.max(i0, 0)), uOf(Math.max(i0, 0) + 1), ease(f)) : uOf(0), [x, z] = pointAt(u);
      trav.position.set(x, at[1] + .45, z);
      lit.geometry.setDrawRange(0, Math.floor(u * S) * 6);
      flags.forEach((F, i) => {
        const on = kk >= i - 1e-6, pop = clamp((kk - i) / .25 + 1);
        F.mat.opacity = on ? 1 : .3; F.tag.scale.setScalar(on ? 1 + .15 * Math.sin(Math.min(pop, 1) * Math.PI) : .85);
        F.post.material.color.set(on ? Theme.accent : Theme.dim);
      });
      return Math.floor(kk + 1e-6);
    } };
  }

  // A Blender model (.glb, made with blender/bake_export.py) that rises and turns into place.
  // update(s): s < 0 hidden, then it rises over `rise` seconds. part('lamp') finds a piece named part_lamp.
  function model(group, { src, at = [0, -4.5, -6], size = 8, ry = 0, turn = .6, rise = 1.6, glow = false, shadow = true } = {}) {
    const holder = new THREE.Group(); group.add(holder);
    const root = loadModel(src, { size, glow }); holder.add(root);
    if (shadow) {   // soft contact shadow, so it sits on the floor instead of floating
      const tex = canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.1, size * 1.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = .02; holder.add(noGlow(sh));
    }
    const part = name => root.getObjectByName('part_' + name) || root.getObjectByName(name);
    return { root, holder, part, ready: root.ready, update(s) {
      const k = ease(clamp(s / rise));
      holder.visible = s >= 0;
      holder.position.set(at[0], at[1] - (1 - k) * size * .35, at[2]);
      holder.rotation.y = ry - turn * (1 - k);
      holder.scale.setScalar(.85 + .15 * k);
      return k;
    } };
  }

  return { model, panel, dashboard, shatter, throwCards, pile, sparks, sweepLayer, lights, dominoes, barsToTower, floor, video, chatScreen,
           haystack, docStack, conveyor, race, funnel, maze, scales, network, hourglass, tide, zoomOut, roadmap };
})();
