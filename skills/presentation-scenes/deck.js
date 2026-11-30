/* Deck engine for presentation-scenes. Needs three.js r128 loaded first.
   A page defines its scenes and calls Deck.start([...scenes], { title, theme, foot }). See template.html.
   theme: 'dark' (default), 'light', or { base:'light', accent:'#hex', warm:'#hex', ... } (fields in THEMES below).
   Scene code can read Theme.* (e.g. hex(Theme.accent)) and use glowMaterial(colour) for glowing things.
   brand: a brand kit (see brand-template.js): colours, logo (corner + text beats with logo:true), font, footer.
   Keys: →/space/PageDown next · ← back · O overview · N notes · B black · F full screen
         Shift+R record a backup video (plays the whole deck by itself) · Shift+S storyboard with automatic checks
         (also ?storyboard) · Esc close / stop recording · Home start · ?calm for gentler camera moves */

// ---------- Helpers for scene code (global on purpose) ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3) / 2; };
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // repeatable random
function canvasTex(w, h, draw) {   // draw text or charts on a canvas and use it as a texture
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
// Strings starting @inline: are packed by build.py; without a build, use the path as it is (relative to the page).
const asset = s => typeof s === 'string' && s.startsWith('@inline:') ? s.slice(8) : s;
const _dummy = new THREE.Object3D();
function setInstance(mesh, i, x, y, z, scale = 1, rx = 0, ry = 0, rz = 0) {   // place one instance of an InstancedMesh
  mesh.frustumCulled = false;
  _dummy.position.set(x, y, z); _dummy.rotation.set(rx, ry, rz);
  typeof scale === 'number' ? _dummy.scale.setScalar(scale) : _dummy.scale.set(...scale);
  _dummy.updateMatrix(); mesh.setMatrixAt(i, _dummy.matrix);
}

// ---------- Themes: pick one in Deck.start(..., { theme }) ----------
// 'dark' (dark rooms, most wow), 'light' (bright meeting rooms), or { base:'dark'|'light', accent:'#hex', ... } for brand colours.
const THEMES = {
  dark:  { dark: true,  bg:'#0b1020', ink:'#f4f1ea', dim:'#9aa3b8', accent:'#3fe0c5', warm:'#ffc861', bar:'#118dff', card:'#f3ead6', alert:'#ff5c5c',
           grid1:'#2a3557', grid2:'#1a2240', dust:'#6f7fb0', ambient:.55, font:'"Segoe UI", system-ui, sans-serif' },
  light: { dark: false, bg:'#f4f2ed', ink:'#1b2232', dim:'#5f6878', accent:'#0e9a86', warm:'#e07b00', bar:'#2463eb', card:'#e6dfcf', alert:'#d42d2d',
           grid1:'#c3c9d4', grid2:'#dde1e8', dust:'#a7b0c0', ambient:.8, font:'"Segoe UI", system-ui, sans-serif' },
};
let Theme = THEMES.dark;
const hex = c => new THREE.Color(c).getHex();
// Glowing material: adds light on dark themes, plain colour on light ones (adding light to white shows nothing)
const glowMaterial = (colour, extra = {}) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false,
  blending: Theme.dark ? THREE.AdditiveBlending : THREE.NormalBlending, ...extra });

const Deck = (() => {
  const SPACING = 160;           // distance between scenes; the camera flies between them
  // Calm mode (?calm, or the viewer's "reduce motion" setting): shorter, flatter camera moves.
  const CALM = new URLSearchParams(location.search).has('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOVE = CALM ? 1.2 : 2.4, FLY = CALM ? 1.6 : 3.4, LIFT = CALM ? 0 : 14;   // seconds / height for camera moves
  let maxRatio = 2, sbMode = false; const perf = { n: 0, acc: 0, last: 0 };
  const errors = []; addEventListener('error', ev => errors.push(String(ev.message || ev)));
  let renderer, world, camera, scenes, flat, cur = 0, beatStart = 0, camFrom = null, curCam = null, fromScene = 0;
  let rec = null, fadeToken = 0, logoSrc = null;
  const luminance = c => { const v = new THREE.Color(c); return [v.r, v.g, v.b].map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0); };
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const $ = id => document.getElementById(id);

  const CSS = `
  html,body { margin:0; height:100%; background:var(--bg); overflow:hidden; font-family:var(--font); color:var(--ink); }
  canvas { display:block; }
  #caption { position:fixed; left:5vw; bottom:9vh; max-width:62vw; font-size:clamp(20px,2.7vw,40px); font-weight:600; line-height:1.15; opacity:0; transition:opacity .8s; text-shadow:var(--shadow); }
  #counter { position:fixed; right:5vw; top:7vh; text-align:right; opacity:0; transition:opacity .6s; text-shadow:var(--shadow); }
  #counter .lab { font-size:clamp(12px,1.2vw,17px); color:var(--dim); text-transform:uppercase; letter-spacing:.12em; text-align:right; }
  #counter .num { font-size:clamp(30px,4.6vw,68px); font-weight:700; font-variant-numeric:tabular-nums; text-align:right; }
  #stage { position:fixed; left:8vw; right:8vw; top:50%; transform:translateY(-50%); text-align:center; opacity:0; transition:opacity .45s; pointer-events:none; }
  #stage .big { font-size:clamp(34px,6vw,96px); font-weight:700; line-height:1.05; letter-spacing:-.02em; text-align:center; font-variant-numeric:tabular-nums; }
  #stage .small { margin-top:2.2vh; font-size:clamp(16px,1.9vw,28px); color:var(--dim); text-align:center; }
  #stage em, #caption em, #counter em { font-style:normal; color:var(--accent); }
  #foot { position:fixed; left:5vw; bottom:3.5vh; font-size:13px; color:var(--dim); }
  #progress { position:fixed; right:5vw; bottom:3.5vh; display:flex; gap:8px; }
  #progress span { width:8px; height:8px; border-radius:50%; background:var(--ink); opacity:.2; }
  #progress span.on { opacity:1; }
  #progress span.on { background:var(--ink); }
  #notes { position:fixed; left:0; right:0; bottom:0; background:#000000e6; color:#fff; padding:18px 5vw 22px; font-size:18px; line-height:1.45; display:none; z-index:5; }
  #hint { position:fixed; top:14px; left:50%; transform:translateX(-50%); font-size:12px; color:#555; background:#ffffffcc; padding:4px 10px; border-radius:12px; transition:opacity 1s; white-space:nowrap; z-index:6; }
  #black { position:fixed; inset:0; background:#000; display:none; z-index:9; }
  #rec { position:fixed; top:14px; right:14px; background:#c0392b; color:#fff; font-size:12px; padding:4px 10px; border-radius:12px; display:none; z-index:10; }
  #overview { position:fixed; inset:0; background:var(--bg); display:none; z-index:8; padding:6vh 6vw; box-sizing:border-box; overflow:auto; }
  #overview h2 { margin:0 0 3vh; font-weight:600; color:var(--dim); font-size:16px; text-transform:uppercase; letter-spacing:.12em; }
  #overview .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:16px; }
  #overview button { text-align:left; background:transparent; border:1px solid var(--dim); color:var(--ink); padding:18px; border-radius:10px; font:inherit; cursor:pointer; }
  #overview button:hover, #overview button.on { border-color:var(--accent); }
  #overview b { display:block; font-size:13px; color:var(--dim); font-weight:500; margin-bottom:6px; }
  #logo { position:fixed; display:none; z-index:4; opacity:.95; pointer-events:none; }
  #logo.top-left { top:4vh; left:5vw; } #logo.top-right { top:4vh; right:5vw; } #logo.bottom-right { bottom:3vh; right:5vw; }
  #logo.bottom-left { bottom:3vh; left:5vw; } #logo.none { display:none !important; }
  #caption.plate { background:color-mix(in srgb, var(--bg) 85%, transparent); padding:.3em .55em; border-radius:10px; margin-left:-.55em; }
  #stage .slogo { display:none; height:clamp(48px,10vh,130px); margin:0 auto 3.5vh; }`;

  const COLOUR_KEYS = ['accent', 'warm', 'bar', 'ink', 'bg', 'dim', 'card', 'grid1', 'grid2', 'dust', 'alert'];
  function applyTheme(t, brand) {
    const tObj = typeof t === 'object' && t ? t : {};
    const baseName = brand?.base || tObj.base || (typeof t === 'string' ? t : 'dark');
    const base = THEMES[baseName] || THEMES.dark;
    const brandColours = brand ? Object.fromEntries(COLOUR_KEYS.filter(k => brand[k]).map(k => [k, brand[k]])) : {};
    Theme = { ...base, ...tObj, ...brandColours };
    if (brand?.font?.family) Theme.font = `"${brand.font.family}", ${base.font}`;
    Theme.canvasFont = Theme.font;   // font for text drawn onto 3D objects
    Theme.shadow = Theme.dark ? '0 2px 20px rgba(0,0,0,.6)' : '0 1px 14px rgba(255,255,255,.95)';
    const r = document.documentElement.style;
    ['bg', 'ink', 'dim', 'accent', 'warm', 'font', 'shadow'].forEach(k => r.setProperty('--' + k, Theme[k]));
  }

  function injectUI() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.body.insertAdjacentHTML('beforeend', `
      <div id="caption"></div>
      <div id="counter"><div class="lab"></div><div class="num"></div></div>
      <div id="stage"><img class="slogo" alt=""><div class="big"></div><div class="small"></div></div>
      <img id="logo" alt="">
      <div id="foot"></div><div id="progress"></div><div id="notes"></div>
      <div id="hint">Click or → next · ← back · O overview · N notes · F full screen · B black · Shift+R record backup · Shift+S storyboard</div>
      <div id="black"></div><div id="rec">● Recording, keep this window visible · Esc to stop</div>
      <div id="overview"><h2>Scenes</h2><div class="grid"></div></div>`);
  }

  // ---------- Scene setup ----------
  function textField(group) {   // drifting dust behind text scenes
    const n = 1800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i*3] = (rnd() - .5) * 90; pos[i*3+1] = (rnd() - .5) * 44; pos[i*3+2] = -45 + rnd() * 60; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color:hex(Theme.dust), size:2.2, sizeAttenuation:false, transparent:true, opacity:.8 }));
    group.add(pts);
    return ({ now }) => { pts.rotation.y = now * .00002; pts.position.y = Math.sin(now * .0002) * .4; };
  }
  const defaultCam = t => { const d = Math.min(t, 12); return { p:[0, 0, 16 - d*.25], l:[0, 0, 0] }; };

  function setup(defs, opts) {
    renderer = new THREE.WebGLRenderer({ antialias:true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, maxRatio));
    document.body.prepend(renderer.domElement);
    world = new THREE.Scene();
    world.background = new THREE.Color(Theme.bg);
    world.fog = new THREE.Fog(world.background, 45, 120);
    camera = new THREE.PerspectiveCamera(40, 16/9, 0.1, 400);
    world.add(new THREE.AmbientLight(0xffffff, Theme.ambient));
    const sun = new THREE.DirectionalLight(0xffffff, .8); sun.position.set(6, 12, 10); world.add(sun);
    scenes = defs.map((d, i) => {
      const group = new THREE.Group(); const at = d.at || [i * SPACING, 0, 0];
      group.position.set(...at); world.add(group);
      const S = { ...d, at, group, kind: d.kind || (d.build ? '3d' : 'text') };
      S.update = S.kind === 'text' ? textField(group) : d.build(group);
      return S;
    });
    {   // faint dust along the whole route, so flights between scenes feel like travel
      const len = (scenes.length - 1) * SPACING + 200, n = Math.min(12000, 40 * len), pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i*3] = -100 + rnd() * len; pos[i*3+1] = -30 + rnd() * 80; pos[i*3+2] = -80 + rnd() * 130; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      world.add(new THREE.Points(g, new THREE.PointsMaterial({ color:hex(Theme.dust), size:1.6, sizeAttenuation:false, transparent:true, opacity:.5 })));
    }
    flat = []; scenes.forEach((S, si) => S.beats.forEach((B, bi) => flat.push({ si, bi })));
    const b = opts.brand;
    // The made-up-numbers label always stays unless the deck says real numbers are allowed (opts.realNumbers).
    const foot = opts.foot ?? b?.footer ?? '';
    $('foot').textContent = opts.realNumbers || /illustrative/i.test(foot) ? foot : [foot, 'Illustrative numbers only.'].filter(Boolean).join(' · ');
    logoSrc = b ? asset(Theme.dark ? (b.logoDark || b.logo) : b.logo) : null;
    if (logoSrc) {
      const L = $('logo'), S2 = $('stage').querySelector('.slogo');
      L.onerror = () => { console.warn(`Logo not found: ${logoSrc}. Check the path in the brand kit.`); L.style.display = 'none'; logoSrc = null; };
      L.src = logoSrc; L.className = b.logoPosition || 'top-left'; L.style.height = (b.logoHeight || 34) + 'px';
      L.style.display = 'block'; S2.src = logoSrc;
    }
    // Readability check for brand colours (WCAG contrast). Shows in the browser console.
    [['ink', 4.5, 'text'], ['dim', 3, 'small text'], ['accent', 3, 'highlights']].forEach(([k, min, what]) => {
      const c = contrast(Theme[k], Theme.bg);
      if (c < min) console.warn(`Brand check: ${what} colour ${Theme[k]} on background ${Theme.bg} has contrast ${c.toFixed(1)} (needs ${min}+). Pick a darker/lighter shade.`);
    });
    scenes.forEach(() => $('progress').appendChild(document.createElement('span')));
    const grid = $('overview').querySelector('.grid');
    scenes.forEach((S, si) => {
      const b = document.createElement('button');
      b.innerHTML = `<b>${si + 1}</b>${S.title || 'Scene ' + (si + 1)}`;
      b.onclick = () => { toggle('overview', false); go(flat.findIndex(f => f.si === si), { instant:true }); };
      grid.appendChild(b);
    });
    if (opts.title) document.title = opts.title;
  }

  // ---------- Moving between beats ----------
  const beatAt = i => { const { si, bi } = flat[i]; return { S: scenes[si], B: scenes[si].beats[bi], si, bi }; };
  function go(i, o = {}) {
    i = clamp(i, 0, flat.length - 1);
    if (i === cur && !o.instant && curCam) return;
    const prev = flat[cur].si;
    camFrom = (o.instant || !curCam) ? null : curCam; fromScene = prev;
    cur = i;
    const { S, B, si, bi } = beatAt(i);
    // instant (going back, jumping): show the beat finished. fresh: play it from the start (opening, Home, recording).
    beatStart = performance.now() - (o.instant && !o.fresh ? 1e5 : 0);
    // Overlays
    const tok = ++fadeToken, crossing = camFrom && prev !== si, isText = S.kind === 'text';
    const wait = o.instant ? 0 : crossing ? 1700 : isText ? 450 : 900;
    $('caption').style.opacity = 0; $('stage').style.opacity = 0;
    setTimeout(() => {
      if (tok !== fadeToken) return;
      const text = S.kind === 'text';
      $('caption').innerHTML = text ? '' : (B.caption || ''); $('caption').style.opacity = !text && B.caption ? 1 : 0;
      $('caption').classList.toggle('plate', !!B.plate);
      if (text) { setStage(B, 0); $('stage').style.opacity = 1; }
    }, wait);
    [...$('progress').children].forEach((d, k) => d.classList.toggle('on', k === si));
    [...$('overview').querySelectorAll('button')].forEach((b, k) => b.classList.toggle('on', k === si));
    $('notes').innerHTML = `<b style="color:var(--accent)">${S.title || ''} · ${bi + 1}/${S.beats.length}.</b> ${B.note || ''}`;
  }
  function setStage(B, t) {
    let big = B.big || '';
    if (B.count) {
      const c = B.count, n = lerp(c.from || 0, c.to, ease(clamp((t - (c.delay ?? 1.8)) / (c.dur || 2.5))));
      big = big.replace('{n}', c.fmt ? c.fmt(n) : Math.round(n).toLocaleString('en-GB'));
    }
    $('stage').querySelector('.big').innerHTML = big;
    $('stage').querySelector('.small').innerHTML = B.small || '';
    $('stage').querySelector('.slogo').style.display = B.logo && logoSrc ? 'block' : 'none';
  }
  function setCounter(lab, num) {
    const el = $('counter');
    if (lab == null) { el.style.opacity = 0; return; }
    el.style.opacity = 1; el.children[0].textContent = lab; el.children[1].innerHTML = num;
  }
  const noop = () => {};
  function pose(S, cam, t) {
    const c = typeof cam === 'function' ? cam(t) : (cam || defaultCam(t));
    return { p: c.p.map((v, k) => v + S.at[k]), l: c.l.map((v, k) => v + S.at[k]) };
  }

  // ---------- Frame ----------
  let looping = true;
  function frame(now) {
    if (!looping) return;   // a frame queued before the storyboard took over the page
    step(now);
    // Weak laptop? If frames average over 22 ms after start-up, render at 1x sharpness instead of 2x.
    if (perf.n < 150 && maxRatio > 1) {
      if (perf.last && perf.n > 30) perf.acc += now - perf.last;
      perf.last = now; perf.n++;
      if (perf.n === 150 && perf.acc / 119 > 22) { maxRatio = 1; resize(); console.info('Deck: slow frames, switched to 1x sharpness.'); }
    }
    if (looping) requestAnimationFrame(frame);
  }
  function step(now) {
    const t = (now - beatStart) / 1000;
    const { S, B, si, bi } = beatAt(cur);
    const target = pose(S, B.cam || (S.kind === 'text' ? defaultCam : null), t);
    const crossing = camFrom && fromScene !== si, k = camFrom ? ease(t / (crossing ? FLY : MOVE)) : 1, A = camFrom || target;
    curCam = { p:[0,1,2].map(j => lerp(A.p[j], target.p[j], k)), l:[0,1,2].map(j => lerp(A.l[j], target.l[j], k)) };
    const lift = crossing ? Math.sin(k * Math.PI) * LIFT : 0;
    camera.position.set(curCam.p[0], curCam.p[1] + lift, curCam.p[2]); camera.lookAt(...curCam.l);
    setCounter(null);
    scenes.forEach((X, sj) => {
      const near = Math.abs(sj - si) <= 1; X.group.visible = near;
      if (!near) return;
      const e = X.beats.map((_, b) => sj < si || (sj === si && b < bi) ? 1e3 : (sj === si && b === bi) ? t : -1);
      X.update({ t, now, e, beat: sj === si ? bi : sj < si ? X.beats.length : -1, current: sj === si, setCounter: sj === si ? setCounter : noop });
    });
    if (S.kind === 'text' && B.count) setStage(B, t);
    renderer.render(world, camera);
    if (rec) composite(rec.c, rec.ctx);
  }
  function resize() {   // also re-reads screen sharpness, e.g. when the window moves from laptop to projector
    renderer.setPixelRatio(Math.min(devicePixelRatio, maxRatio));
    renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }

  // ---------- Backup video (R): plays the whole deck by itself and saves a video ----------
  function startRecording() {
    if (rec) return;
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
      .find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
    if (!mime) { alert('This browser cannot record video. Try Chrome or Edge.'); return; }
    const c = document.createElement('canvas'), sc = Math.min(1, 1920 / renderer.domElement.width);   // max 1080p
    c.width = Math.round(renderer.domElement.width * sc); c.height = Math.round(renderer.domElement.height * sc);
    const r = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 12e6 }), chunks = [];
    r.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
    r.onstop = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type: mime }));
      a.download = `${document.title || 'deck'} backup.${mime.includes('mp4') ? 'mp4' : 'webm'}`; a.click();
      $('rec').style.display = 'none'; clearTimeout(rec.timer); rec = null;
    };
    rec = { c, ctx: c.getContext('2d'), r, timer: null };
    $('rec').style.display = 'block'; $('hint').style.opacity = 0; toggle('notes', false); toggle('overview', false);
    go(0, { instant:true, fresh:true }); r.start(1000); scheduleNext();
  }
  function scheduleNext() {
    const { S, B, si, bi } = beatAt(cur);
    const hold = ((B.hold ?? (S.kind === 'text' ? 5 : 8)) + (bi === 0 && si > 0 ? 2 : 0)) * 1000;   // +2 s for the flight in
    rec.timer = setTimeout(() => {
      if (!rec) return;
      if (cur >= flat.length - 1) { rec.r.stop(); return; }
      go(cur + 1); scheduleNext();
    }, hold);
  }
  function composite(c, ctx) {   // draw the 3D frame plus the HTML text and logo onto a 2D canvas
    const k = c.width / innerWidth;
    ctx.globalAlpha = 1; ctx.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    [[$('logo'), 1], [$('stage').querySelector('.slogo'), parseFloat(getComputedStyle($('stage')).opacity)]].forEach(([img, op]) => {
      if (!logoSrc || !img.complete || getComputedStyle(img).display === 'none' || op < .02) return;
      const r = img.getBoundingClientRect();
      try { ctx.globalAlpha = op * .95; ctx.drawImage(img, r.left * k, r.top * k, r.width * k, r.height * k); } catch (err) {}
    });
    const items = [['caption', 'caption'], ['counter', 'counter', '.lab'], ['counter', 'counter', '.num'],
                   ['stage', 'stage', '.big'], ['stage', 'stage', '.small'], ['foot', 'foot']];
    for (const [id, opId, sel] of items) {
      const el = sel ? $(id).querySelector(sel) : $(id), op = parseFloat(getComputedStyle($(opId)).opacity);
      if (op < .02 || !el.innerText.trim()) continue;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(), fs = parseFloat(cs.fontSize);
      const lh = parseFloat(cs.lineHeight) || fs * 1.2, al = cs.textAlign;
      if (el.classList.contains('plate')) {   // caption backing plate
        ctx.globalAlpha = op * .85; ctx.fillStyle = Theme.bg; ctx.fillRect(r.left * k, r.top * k, r.width * k, r.height * k);
      }
      const pad = el.classList.contains('plate') ? parseFloat(cs.paddingLeft) : 0, padT = el.classList.contains('plate') ? parseFloat(cs.paddingTop) : 0;
      ctx.globalAlpha = op; ctx.fillStyle = cs.color; ctx.textBaseline = 'top';
      ctx.font = `${cs.fontWeight} ${fs * k}px ${cs.fontFamily}`;
      ctx.textAlign = al === 'right' || al === 'end' ? 'right' : al === 'center' ? 'center' : 'left';
      const x = ctx.textAlign === 'right' ? r.right : ctx.textAlign === 'center' ? (r.left + r.right) / 2 : r.left;
      ctx.shadowColor = Theme.dark ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.9)'; ctx.shadowBlur = 14 * k;
      el.innerText.split('\n').forEach((ln, j) => ctx.fillText(ln, (x + pad) * k, (r.top + padT + j * lh + (lh - fs) / 2) * k));
      ctx.shadowBlur = 0;
    }
  }

  // ---------- Storyboard (?storyboard or Shift+S) with automatic checks ----------
  // Every beat as a still with caption and notes on one page, plus pixel checks per beat. Results also go to
  // window.deckLint = { flagged:[{ beat, issues }], errors:[...], beats } so Claude can read them in one call.
  const lum255 = (r, g, b) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; })
    .reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
  async function settle(i) {   // show beat i finished and render it once
    const { S, B } = beatAt(i);
    cur = i; camFrom = null; fadeToken++; beatStart = performance.now() - 1e5;
    const text = S.kind === 'text';
    $('caption').innerHTML = text ? '' : (B.caption || ''); $('caption').style.opacity = !text && B.caption ? 1 : 0;
    $('caption').classList.toggle('plate', !!B.plate);
    if (text) setStage(B, 1e5); $('stage').style.opacity = text ? 1 : 0;
    await new Promise(r => setTimeout(r, 0));   // a timer, not a frame: still runs in a background tab
    step(performance.now());
  }
  function check(S) {   // pixel checks on the frame just rendered; plain-English problems
    const out = [], c = document.createElement('canvas'); c.width = 192; c.height = Math.round(192 * innerHeight / innerWidth);
    const x = c.getContext('2d'); x.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, bg = new THREE.Color(Theme.bg), k = c.width / innerWidth;
    let any = 0, top = 0;   // any: differs at all from the background (pale objects on a light theme count); top: clearly differs
    for (let p = 0; p < d.length; p += 4) {
      const diff = Math.abs(d[p] - bg.r * 255) + Math.abs(d[p + 1] - bg.g * 255) + Math.abs(d[p + 2] - bg.b * 255);
      if (diff > 20) any++;
      if (diff > 60 && p / 4 < c.width * 2) top++;
    }
    if (S.kind !== 'text' && any / (d.length / 4) < .01) out.push('looks almost empty');
    if (top / (c.width * 2) > .08) out.push('something touches the top edge (cut off?)');
    const Li = luminance(Theme.ink);
    [['caption', 'caption'], ['counter', 'counter']].forEach(([id, name]) => {
      const el = $(id); if (parseFloat(el.style.opacity) < .5 || !el.innerText.trim() || el.classList.contains('plate')) return;
      const r = el.getBoundingClientRect(), x0 = Math.max(0, Math.floor(r.left * k)), y0 = Math.max(0, Math.floor(r.top * k));
      const w = Math.max(1, Math.min(c.width - x0, Math.ceil(r.width * k))), h = Math.max(1, Math.min(c.height - y0, Math.ceil(r.height * k)));
      const a = x.getImageData(x0, y0, w, h).data; let bad = 0;
      for (let p = 0; p < a.length; p += 4) { const L = lum255(a[p], a[p + 1], a[p + 2]); if ((Math.max(L, Li) + .05) / (Math.min(L, Li) + .05) < 2) bad++; }
      if (bad / (a.length / 4) > .25) out.push(`${name} sits over a busy or similar-coloured part of the scene; hard to read`);
    });
    return out;
  }
  async function storyboard() {
    looping = false; sbMode = true; if (rec) rec.r.stop();
    const st = document.createElement('style');
    st.textContent = '#caption,#stage,#counter{transition:none !important}'; document.head.appendChild(st);
    ['overview', 'notes', 'black'].forEach(id => toggle(id, false)); $('hint').style.display = 'none';
    const W = 640, H = Math.round(W * innerHeight / innerWidth), shots = [], flagged = [];
    const plain = h => (h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < flat.length; i++) {
      await settle(i);
      const { S, B, si, bi } = beatAt(i), issues = check(S), label = `${si + 1}.${bi + 1} ${S.title || ''}`;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      composite(c, c.getContext('2d'));
      let img = '';
      try { img = c.toDataURL('image/jpeg', .85); } catch (err) { issues.push('frame could not be captured (a logo or video from a local file?): open the deck through a local server'); }
      const said = S.kind === 'text' ? plain([B.big && B.count ? B.big.replace('{n}', (B.count.fmt ? B.count.fmt(B.count.to) : B.count.to.toLocaleString('en-GB'))) : B.big, B.small].filter(Boolean).join(' / ')) : plain(B.caption);
      if (issues.length) flagged.push({ beat: label, issues });
      shots.push({ img, label, said, note: B.note || '', issues });
    }
    window.deckLint = { flagged, errors: errors.slice(), beats: flat.length };
    const esc = s => String(s).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
    document.body.innerHTML = `<div id="sb"><header><h1>${esc(document.title)} · storyboard</h1>
      <p>${scenes.length} scenes · ${flat.length} beats · automatic check: <b class="${flagged.length ? 'warn' : 'ok'}">${flagged.length} beat(s) flagged</b>${errors.length ? ` · <b class="warn">${errors.length} console error(s)</b>` : ''}
      · <a href="${location.href.split('?')[0]}">back to the deck</a> · print with Ctrl+P</p>
      <label><input type="checkbox" id="sbn" checked> Show speaker notes (untick before printing a handout for the audience)</label></header>
      <main>${shots.map(s => `<figure>${s.img ? `<img src="${s.img}" alt="">` : '<div class="noimg">No image</div>'}<figcaption><b>${esc(s.label)}</b>${s.said ? `<span class="said">${esc(s.said)}</span>` : ''}${s.issues.map(t => `<span class="iss">⚠ ${esc(t)}</span>`).join('')}<span class="note">${s.note}</span></figcaption></figure>`).join('')}</main></div>`;
    $('sbn').onchange = ev => document.body.classList.toggle('nonotes', !ev.target.checked);
    const css = document.createElement('style');
    css.textContent = `html,body{overflow:auto !important;height:auto !important}#sb{padding:24px 4vw;color:var(--ink);font-family:var(--font)}
      #sb h1{font-size:22px;margin:0 0 4px}#sb header p{color:var(--dim);margin:0 0 8px}#sb header label{color:var(--dim);font-size:14px}#sb a{color:var(--accent)}
      #sb main{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:20px;margin-top:18px}
      #sb figure{margin:0;break-inside:avoid}#sb img,#sb .noimg{width:100%;border-radius:6px;display:block;border:1px solid var(--dim)}
      #sb .noimg{aspect-ratio:16/9;display:grid;place-items:center;color:var(--dim)}
      #sb figcaption{font-size:14px;line-height:1.4;margin-top:6px}#sb figcaption b{display:block;color:var(--dim);font-weight:600}
      #sb .said{display:block;font-weight:600;margin:2px 0}#sb .note{display:block;color:var(--dim)}
      #sb .iss,#sb .warn{color:#e5484d;display:block}#sb header .warn,#sb .ok{display:inline}#sb .ok{color:var(--accent)}
      body.nonotes #sb .note{display:none}
      @media print{#sb main{grid-template-columns:1fr 1fr}#sb a,#sb header label,#sb .iss{display:none}}`;
    document.head.appendChild(css);
    window.storyboardDone = true;
  }

  // ---------- Keys ----------
  function toggle(id, on) { const el = $(id); el.style.display = (on ?? el.style.display !== 'block') ? 'block' : 'none'; }
  function keys(ev) {
    const key = ev.key.toLowerCase();
    if (sbMode || (rec && key !== 'escape')) return;
    if (['arrowright', ' ', 'pagedown', 'enter', 'arrowdown'].includes(key)) { ev.preventDefault(); go(cur + 1); }
    else if (['arrowleft', 'pageup', 'backspace', 'arrowup'].includes(key)) { ev.preventDefault(); go(cur - 1, { instant:true }); }
    else if (key === 'home') go(0, { instant:true, fresh:true });
    else if (key === 'end') go(flat.length - 1, { instant:true });
    else if (key === 'n') toggle('notes');
    else if (key === 'b' || key === '.') toggle('black');
    else if (key === 'o') toggle('overview');
    else if (key === 'r' && ev.shiftKey) startRecording();   // Shift so a stray key can't start it mid-talk
    else if (key === 's' && ev.shiftKey) storyboard();
    else if (key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    else if (key === 'escape') { if (rec) rec.r.stop(); toggle('overview', false); }
  }

  function start(defs, opts = {}) {
    const f = opts.brand?.font;   // brand font file: load it before anything draws text
    const ready = f?.src ? new FontFace(f.family, `url(${asset(f.src)})`).load().then(face => document.fonts.add(face))
      .catch(err => console.warn('Brand font did not load, using the default font.', err)) : Promise.resolve();
    ready.then(() => run(defs, opts));
  }
  function run(defs, opts) {
    applyTheme(opts.theme, opts.brand); injectUI(); setup(defs, opts);
    addEventListener('resize', resize); resize();
    addEventListener('keydown', keys);
    renderer.domElement.addEventListener('click', () => go(cur + 1));
    setTimeout(() => { const h = $('hint'); if (h) h.style.opacity = 0; }, 6000);
    cur = 0; go(0, { instant:true, fresh:true });
    requestAnimationFrame(frame);
    if (new URLSearchParams(location.search).has('storyboard')) setTimeout(storyboard, 300);
  }
  return { start, go, contrast, storyboard, get index() { return cur; }, get beats() { return flat.length; } };
})();
