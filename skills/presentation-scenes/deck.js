/* Deck engine for presentation-scenes. Needs three.js r128 loaded first.
   A page defines its scenes and calls Deck.start([...scenes], { title, theme, foot }). See template.html.
   theme: 'dark' (default), 'light', or { base:'light', accent:'#hex', warm:'#hex', ... } (fields in THEMES below).
   Scene code can read Theme.* (e.g. hex(Theme.accent)) and use glowMaterial(colour) for glowing things.
   brand: a brand kit (see brand-template.js): colours, logo (corner + text beats with logo:true), font, footer.
   look: 'cinematic' (default: glow, vignette, flowing dust, gentle camera drift) or 'plain' (also ?plain).
   Helpers for softer shapes: roundedBox(w, h, d, r) / softBox(w, h, d); flowPoints(positions, opts) for drifting dust.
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
// Rounded box: softer than a plain box, with smooth shading on the rounded edges. r = corner radius.
function roundedBox(w, h, d, r = Math.min(w, h, d) * .22, seg = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2) * .999;
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, n = g.attributes.normal;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), v = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.copy(v).clamp(o.copy(inner).negate(), inner);
    const off = v.clone().sub(c);
    if (off.lengthSq() > 1e-12) { off.normalize(); v.copy(c).addScaledVector(off, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, off.x, off.y, off.z); }
  }
  return g;
}
const softBox = (w, h, d) => roundedBox(w, h, d);
// Things that must stay crisp (screens, cards, slides with text) are left out of the glow pass.
const _noGlow = new Set();
const noGlow = mesh => { _noGlow.add(mesh); return mesh; };
// Points that drift slowly in a flowing pattern (shader-animated, so free on the CPU). Soft round dots, faded by distance.
const _flowMats = [];
function flowPoints(positions, { colour = 0xffffff, size = 2.2, opacity = .7, drift = 1.2, near = 30, far = 110 } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, colour: { value: new THREE.Color(colour) }, size: { value: size }, opacity: { value: opacity },
                drift: { value: drift }, near: { value: near }, far: { value: far } },
    vertexShader: `uniform float time, size, drift, near, far; varying float vA;
      void main() {
        vec3 p = position;
        p += vec3(sin(time * .21 + p.y * .17 + p.z * .11), sin(time * .17 + p.x * .13) * .6, cos(time * .19 + p.x * .09 + p.y * .07)) * drift;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv; gl_PointSize = size;
        vA = 1. - clamp((-mv.z - near) / (far - near), 0., 1.);
      }`,
    fragmentShader: `uniform vec3 colour; uniform float opacity; varying float vA;
      void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(colour, smoothstep(.5, .1, d) * opacity * vA); }`,
  });
  _flowMats.push(m);
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}
// A soft beam of light (searchlight, lighthouse, torch): fades along its length and at its edges.
// Starts at its own origin and points along +x; set .material.uniforms.opacity.value to fade it.
function lightBeam({ length = 26, radius = 2.4, colour = 0xfff1d6, opacity = .35 } = {}) {
  const g = new THREE.ConeGeometry(radius, length, 48, 1, true).translate(0, -length / 2, 0).rotateZ(Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: Theme.dark ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { colour: { value: new THREE.Color(colour) }, opacity: { value: opacity } },
    vertexShader: `varying float vAlong; varying vec3 vN, vV;
      void main() { vAlong = 1. - uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 colour; uniform float opacity; varying float vAlong; varying vec3 vN, vV;
      void main() { float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        gl_FragColor = vec4(colour, opacity * edge * pow(1. - vAlong, 1.4) * smoothstep(0., .04, vAlong)); }`,
  });
  return new THREE.Mesh(g, m);
}

// ---------- 3D models (.glb from Blender, see blender/bake_export.py) ----------
// loadModel(src, { size }) (src usually an @inline: path to models/<name>.glb) returns a Group at once; the model appears in it when loaded.
// It is scaled so its largest side is `size`, centred, with its base at y = 0. Baked materials show their texture
// as is (the light is already in it); others get normal lighting. The storyboard waits for every model.
const _loading = [], _assetErrors = [];
function loadModel(src, { size = 8, glow = false } = {}) {
  const root = new THREE.Group();
  const p = fetch(asset(src)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(buf => _parseGLB(buf)).then(inner => {
      if (size) {   // size 0 keeps the model exactly as made (1 Blender unit = 1 deck unit), for pieces that must line up
        const box = new THREE.Box3().setFromObject(inner), d = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const k = size / Math.max(d.x, d.y, d.z, 1e-6);
        inner.scale.setScalar(k); inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
      }
      // glow: false (crisp), true (all of it can glow) or a list of part names that glow, e.g. ['lamp']
      const glows = o => glow === true || (Array.isArray(glow) && glow.some(n => o.name === n || o.name === 'part_' + n));
      inner.traverse(o => { if (o.isMesh && !glows(o)) noGlow(o); });
      root.add(inner);
    })
    .catch(err => { const m = `Model did not load: ${String(src).slice(0, 80)} (${err.message || err}). ` +
      'Unbuilt decks need a local server for models; built decks pack them in.'; console.error(m); _assetErrors.push(m); });
  _loading.push(p); root.ready = p; return root;
}
async function _parseGLB(buf) {   // a small glTF 2.0 binary reader: meshes, node tree, colours and textures
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a .glb file');
  let off = 12, json, bin;
  while (off < buf.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
    else if (type === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
    off += 8 + len;
  }
  const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const ARR = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const attr = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = N[a.type], A = ARR[a.componentType], el = A.BYTES_PER_ELEMENT;
    const start = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * el;
    let arr;
    if (stride === n * el) arr = new A(bin.slice(start, start + a.count * n * el));
    else { const src = new A(bin.slice(start, start + (a.count - 1) * stride + n * el)), step = stride / el; arr = new A(a.count * n);
           for (let i2 = 0; i2 < a.count; i2++) for (let k = 0; k < n; k++) arr[i2 * n + k] = src[i2 * step + k]; }
    return new THREE.BufferAttribute(arr, n, !!a.normalized);
  };
  const textures = await Promise.all((json.textures || []).map(t => new Promise(res => {
    const im = json.images[t.source], v = json.bufferViews[im.bufferView];
    const url = URL.createObjectURL(new Blob([bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)], { type: im.mimeType }));
    const img = new Image();
    img.onload = () => { const tx = new THREE.Texture(img); tx.flipY = false; tx.anisotropy = 8; tx.needsUpdate = true; URL.revokeObjectURL(url); res(tx); };
    img.onerror = () => res(null); img.src = url;
  })));
  const mats = (json.materials || []).map(m => {
    const pbr = m.pbrMetallicRoughness || {}, f = pbr.baseColorFactor || [1, 1, 1, 1];
    const map = pbr.baseColorTexture ? textures[pbr.baseColorTexture.index] : null;
    const colour = new THREE.Color(f[0], f[1], f[2]).convertLinearToSRGB();
    const common = { color: colour, map, transparent: f[3] < 1 || m.alphaMode === 'BLEND', opacity: f[3], side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide };
    if (m.extras?.baked || /baked/i.test(m.name || '')) return new THREE.MeshBasicMaterial(common);
    const em = m.emissiveFactor ? new THREE.Color(...m.emissiveFactor).convertLinearToSRGB() : new THREE.Color(0);
    return new THREE.MeshStandardMaterial({ ...common, roughness: pbr.roughnessFactor ?? 1, metalness: pbr.metallicFactor ?? 1, emissive: em });
  });
  const fallback = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: .7 });
  const node = i => {
    const n = json.nodes[i], o = new THREE.Group(); o.name = n.name || '';
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    if (n.mesh !== undefined) json.meshes[n.mesh].primitives.forEach(pr => {
      if (pr.mode !== undefined && pr.mode !== 4) return;   // triangles only
      const g = new THREE.BufferGeometry();
      if (pr.attributes.POSITION !== undefined) g.setAttribute('position', attr(pr.attributes.POSITION));
      if (pr.attributes.NORMAL !== undefined) g.setAttribute('normal', attr(pr.attributes.NORMAL)); else g.computeVertexNormals();
      if (pr.attributes.TEXCOORD_0 !== undefined) g.setAttribute('uv', attr(pr.attributes.TEXCOORD_0));
      let mat = pr.material !== undefined ? mats[pr.material] : fallback;
      if (pr.attributes.COLOR_0 !== undefined) { g.setAttribute('color', attr(pr.attributes.COLOR_0)); mat = mat.clone(); mat.vertexColors = true; }
      if (pr.indices !== undefined) g.setIndex(attr(pr.indices));
      const mesh = new THREE.Mesh(g, mat); mesh.name = o.name; o.add(mesh);
    });
    (n.children || []).forEach(c => o.add(node(c)));
    return o;
  };
  const out = new THREE.Group();
  (json.scenes[json.scene || 0].nodes || []).forEach(i => out.add(node(i)));
  return out;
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
  let rec = null, fadeToken = 0, logoSrc = null, post = null, lights = [];
  // Vignette strength (edges darken like a film frame). Kept tiny on light themes.
  const vignette = () => Theme.dark ? .55 : .06;

  // ---------- Look: glow (bloom) + vignette, as a small post-processing pass ----------
  function makePost() {
    const gl2 = renderer.capabilities.isWebGL2;
    const rt = (w, h, ms) => {
      const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
      if (ms && gl2 && THREE.WebGLMultisampleRenderTarget) { const t = new THREE.WebGLMultisampleRenderTarget(w, h, o); t.samples = 4; return t; }
      return new THREE.WebGLRenderTarget(w, h, o);
    };
    const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
    const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false });
    const bright = mat(`uniform sampler2D tex; uniform float th; varying vec2 vUv;
      void main() { vec3 c = texture2D(tex, vUv).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(c * smoothstep(th, th + .3, l), 1.); }`,
      { tex: { value: null }, th: { value: Theme.dark ? .58 : .9 } });
    const blur = mat(`uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main() { vec3 s = texture2D(tex, vUv).rgb * .227;
        s += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * .316;
        s += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * .070; gl_FragColor = vec4(s, 1.); }`,
      { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    const final = mat(`uniform sampler2D scene, b1, b2; uniform float strength, vig, glow; uniform vec3 tint; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(scene, vUv).rgb + (texture2D(b1, vUv).rgb * .7 + texture2D(b2, vUv).rgb * .9) * strength;
        float d = distance(vUv, vec2(.5));
        c += tint * (1. - smoothstep(0., .8, d)) * glow;
        c *= 1. - vig * d * d * 1.6;
        gl_FragColor = vec4(c, 1.);
      }`,
      { scene: { value: null }, b1: { value: null }, b2: { value: null }, strength: { value: Theme.dark ? .65 : .2 },
        vig: { value: vignette() }, glow: { value: Theme.dark ? .05 : 0 }, tint: { value: new THREE.Color(Theme.accent) } });
    let main = rt(4, 4, true), g0 = rt(2, 2), a1 = rt(2, 2), b1 = rt(2, 2), a2 = rt(1, 1), b2 = rt(1, 1);
    const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
    const blurPass = (src, dst, w, h, dx, dy) => { blur.uniforms.tex.value = src.texture; blur.uniforms.dir.value.set(dx / w, dy / h); pass(blur, dst); };
    return {
      size(w, h) {
        const pr = renderer.getPixelRatio(), W = Math.max(1, Math.round(w * pr)), H = Math.max(1, Math.round(h * pr));
        main.setSize(W, H); g0.setSize(W >> 1, H >> 1); a1.setSize(W >> 1, H >> 1); b1.setSize(W >> 1, H >> 1); a2.setSize(W >> 2, H >> 2); b2.setSize(W >> 2, H >> 2);
      },
      render() {
        renderer.setRenderTarget(main); renderer.render(world, camera);
        const w1 = a1.width, h1 = a1.height, w2 = a2.width, h2 = a2.height;
        let src = main;
        if (_noGlow.size) {   // second, half-size render with crisp things painted black, so they block glow but don't make it
          const swapped = [];
          _noGlow.forEach(m => { if (m.visible) { swapped.push([m, m.material]); m.material = black; } });
          renderer.setRenderTarget(g0); renderer.render(world, camera);
          swapped.forEach(([m, mat]) => m.material = mat);
          src = g0;
        }
        bright.uniforms.tex.value = src.texture; pass(bright, a1);
        blurPass(a1, b1, w1, h1, 1, 0); blurPass(b1, a1, w1, h1, 0, 1);           // half-size glow
        blurPass(a1, b2, w2, h2, 1, 0); blurPass(b2, a2, w2, h2, 0, 1);           // quarter-size, wider glow
        blurPass(a2, b2, w2, h2, 2, 0); blurPass(b2, a2, w2, h2, 0, 2);
        final.uniforms.scene.value = main.texture; final.uniforms.b1.value = a1.texture; final.uniforms.b2.value = a2.texture;
        pass(final, null);
      },
      dispose() { [main, g0, a1, b1, a2, b2].forEach(t => t.dispose()); },
    };
  }
  const luminance = c => { const v = new THREE.Color(c); return [v.r, v.g, v.b].map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0); };
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const $ = id => document.getElementById(id);

  const CSS = `
  html,body { margin:0; height:100%; background:var(--bg); overflow:hidden; font-family:var(--font); color:var(--ink); }
  canvas { display:block; }
  /* The slide keeps a fixed 16:9 shape on any screen; spare space shows the background (letterbox).
     transform makes the fixed-position text inside it sit relative to the frame, not the window. */
  #frame { position:fixed; left:50%; top:50%; width:min(100vw, 177.78vh); height:min(56.25vw, 100vh);
    transform:translate(-50%,-50%); container-type:size; overflow:hidden; }
  #frame.fill { width:100vw; height:100vh; }
  #caption { position:fixed; left:5cqw; bottom:9cqh; max-width:62cqw; font-size:clamp(20px,2.7cqw,40px); font-weight:600; line-height:1.15; opacity:0; transition:opacity .8s; text-shadow:var(--shadow); }
  #counter { position:fixed; right:5cqw; top:7cqh; text-align:right; opacity:0; transition:opacity .6s; text-shadow:var(--shadow); }
  #counter .lab { font-size:clamp(12px,1.2cqw,17px); color:var(--dim); text-transform:uppercase; letter-spacing:.12em; text-align:right; }
  #counter .num { font-size:clamp(30px,4.6cqw,68px); font-weight:700; font-variant-numeric:tabular-nums; text-align:right; }
  #stage { position:fixed; left:8cqw; right:8cqw; top:50%; transform:translateY(-50%); text-align:center; opacity:0; transition:opacity .45s; pointer-events:none; }
  #stage .big { font-size:clamp(34px,6cqw,96px); font-weight:700; line-height:1.05; letter-spacing:-.02em; text-align:center; font-variant-numeric:tabular-nums; }
  #stage .small { margin-top:2.2cqh; font-size:clamp(16px,1.9cqw,28px); color:var(--dim); text-align:center; }
  #stage em, #caption em, #counter em { font-style:normal; color:var(--accent); }
  #foot { position:fixed; left:5cqw; bottom:3.5cqh; font-size:13px; color:var(--dim); }
  #progress { position:fixed; right:5cqw; bottom:3.5cqh; display:flex; gap:8px; }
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
  #logo.top-left { top:4cqh; left:5cqw; } #logo.top-right { top:4cqh; right:5cqw; } #logo.bottom-right { bottom:3cqh; right:5cqw; }
  #logo.bottom-left { bottom:3cqh; left:5cqw; } #logo.none { display:none !important; }
  #caption.plate { background:color-mix(in srgb, var(--bg) 85%, transparent); padding:.3em .55em; border-radius:10px; margin-left:-.55em; }
  #stage .slogo { display:none; height:clamp(48px,10cqh,130px); margin:0 auto 3.5cqh; }`;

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
      <div id="frame">
      <div id="caption"></div>
      <div id="counter"><div class="lab"></div><div class="num"></div></div>
      <div id="stage"><img class="slogo" alt=""><div class="big"></div><div class="small"></div></div>
      <img id="logo" alt="">
      <div id="foot"></div><div id="progress"></div>
      </div><div id="notes"></div>
      <div id="hint">Click or → next · ← back · O overview · N notes · F full screen · B black · Shift+R record backup · Shift+S storyboard</div>
      <div id="black"></div><div id="rec">● Recording, keep this window visible · Esc to stop</div>
      <div id="overview"><h2>Scenes</h2><div class="grid"></div></div>`);
  }

  // ---------- Scene setup ----------
  function textField(group) {   // flowing dust behind text scenes
    const n = 2200, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i*3] = (rnd() - .5) * 90; pos[i*3+1] = (rnd() - .5) * 44; pos[i*3+2] = -45 + rnd() * 52; }
    const pts = flowPoints(pos, { colour: hex(Theme.dust), size: 2.6 * renderer.getPixelRatio(), opacity: .85, drift: 1.6 });
    group.add(pts);
    return ({ now }) => { pts.rotation.y = Math.sin(now * .00005) * .08; };
  }
  const defaultCam = t => { const d = Math.min(t, 12); return { p:[0, 0, 16 - d*.25], l:[0, 0, 0] }; };

  function setup(defs, opts) {
    renderer = new THREE.WebGLRenderer({ antialias:true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, maxRatio));
    $('frame').prepend(renderer.domElement);
    if (opts.aspect === 'fill') $('frame').classList.add('fill');   // old behaviour: fill the window, crop to fit
    world = new THREE.Scene();
    world.background = new THREE.Color(Theme.bg);
    world.fog = new THREE.Fog(world.background, 45, 120);
    camera = new THREE.PerspectiveCamera(40, 16/9, 0.1, 400);
    // Three-point light: soft sky/ground fill tinted by the theme, a warm key, a cool rim from behind.
    world.add(new THREE.AmbientLight(0xffffff, Theme.ambient * .45));
    world.add(new THREE.HemisphereLight(new THREE.Color(Theme.accent).lerp(new THREE.Color(0xffffff), .7), new THREE.Color(Theme.bg), Theme.dark ? .55 : .5));
    const key = new THREE.DirectionalLight(0xfff1e0, Theme.dark ? .95 : .8); key.position.set(8, 14, 12); world.add(key); world.add(key.target);
    const rim = new THREE.DirectionalLight(new THREE.Color(Theme.accent).lerp(new THREE.Color(0xffffff), .5), Theme.dark ? .7 : .35);
    rim.position.set(-10, 8, -14); world.add(rim); world.add(rim.target);
    lights = [key, rim];
    if (opts.look !== 'plain' && !new URLSearchParams(location.search).has('plain')) post = makePost();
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
      world.add(flowPoints(pos, { colour: hex(Theme.dust), size: 1.9 * renderer.getPixelRatio(), opacity: .55, drift: 2.2, far: 140 }));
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
    // Weak laptop? If frames average over 22 ms after start-up, step down: first 1x sharpness, then no glow pass.
    if (perf.n < 150 && (maxRatio > 1 || post)) {
      if (perf.last && perf.n > 30) perf.acc += now - perf.last;
      perf.last = now; perf.n++;
      if (perf.n === 150 && perf.acc / 119 > 22) {
        if (maxRatio > 1 && devicePixelRatio > 1) { maxRatio = 1; console.info('Deck: slow frames, switched to 1x sharpness.'); }
        else if (post) { post.dispose(); post = null; console.info('Deck: slow frames, switched off the glow effect.'); }
        resize(); perf.n = 0; perf.acc = 0; perf.last = 0;
      }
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
    // A slow, gentle drift so the frame never sits dead still (off in calm mode and in the storyboard).
    const sw = CALM || sbMode ? 0 : 1, d = Math.hypot(curCam.p[0] - curCam.l[0], curCam.p[1] - curCam.l[1], curCam.p[2] - curCam.l[2]) * .012 * sw;
    camera.position.set(curCam.p[0] + Math.sin(now * .00031) * d, curCam.p[1] + lift + Math.sin(now * .00023 + 1) * d * .6, curCam.p[2] + Math.sin(now * .00019 + 2) * d * .4);
    camera.lookAt(...curCam.l);
    _flowMats.forEach(m => m.uniforms.time.value = sbMode ? 0 : now / 1000 * (CALM ? .4 : 1));
    setCounter(null);
    scenes.forEach((X, sj) => {
      const near = Math.abs(sj - si) <= 1; X.group.visible = near;
      if (!near) return;
      const e = X.beats.map((_, b) => sj < si || (sj === si && b < bi) ? 1e3 : (sj === si && b === bi) ? t : -1);
      X.update({ t, now, e, beat: sj === si ? bi : sj < si ? X.beats.length : -1, current: sj === si, setCounter: sj === si ? setCounter : noop, camera });
    });
    if (S.kind === 'text' && B.count) setStage(B, t);
    if (post) post.render(); else renderer.render(world, camera);
    if (rec) composite(rec.c, rec.ctx);
  }
  const frameRect = () => $('frame').getBoundingClientRect();
  const inFrame = el => { const b = el.getBoundingClientRect(), F = frameRect();   // an element's box, relative to the frame
    return { left: b.left - F.left, top: b.top - F.top, right: b.right - F.left, width: b.width, height: b.height }; };
  function resize() {   // also re-reads screen sharpness, e.g. when the window moves from laptop to projector
    renderer.setPixelRatio(Math.min(devicePixelRatio, maxRatio));
    const F = frameRect(), W = Math.round(F.width), H = Math.round(F.height);
    renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
    if (post) post.size(W, H);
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
    const k = c.width / frameRect().width;
    ctx.globalAlpha = 1; ctx.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    [[$('logo'), 1], [$('stage').querySelector('.slogo'), parseFloat(getComputedStyle($('stage')).opacity)]].forEach(([img, op]) => {
      if (!logoSrc || !img.complete || getComputedStyle(img).display === 'none' || op < .02) return;
      const r = inFrame(img);
      try { ctx.globalAlpha = op * .95; ctx.drawImage(img, r.left * k, r.top * k, r.width * k, r.height * k); } catch (err) {}
    });
    const items = [['caption', 'caption'], ['counter', 'counter', '.lab'], ['counter', 'counter', '.num'],
                   ['stage', 'stage', '.big'], ['stage', 'stage', '.small'], ['foot', 'foot']];
    for (const [id, opId, sel] of items) {
      const el = sel ? $(id).querySelector(sel) : $(id), op = parseFloat(getComputedStyle($(opId)).opacity);
      if (op < .02 || !el.innerText.trim()) continue;
      const cs = getComputedStyle(el), r = inFrame(el), fs = parseFloat(cs.fontSize);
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
    const out = [], c = document.createElement('canvas'); c.width = 192; c.height = Math.round(192 * frameRect().height / frameRect().width);
    const x = c.getContext('2d'); x.drawImage(renderer.domElement, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, bg = new THREE.Color(Theme.bg), k = c.width / frameRect().width;
    let any = 0, top = 0;   // any: differs at all from the background (pale objects on a light theme count); top: clearly differs
    const vg = post ? vignette() : 0, gl = post && Theme.dark ? .05 : 0, tc = new THREE.Color(Theme.accent);
    for (let p = 0; p < d.length; p += 4) {
      const px = (p / 4) % c.width, py = Math.floor(p / 4 / c.width), dd = Math.hypot((px + .5) / c.width - .5, (py + .5) / c.height - .5);
      const shade = 1 - vg * dd * dd * 1.6, add = gl * (1 - clamp(dd / .8));   // expected background after vignette + centre tint
      const diff = Math.abs(d[p] - (bg.r + tc.r * add) * shade * 255) + Math.abs(d[p + 1] - (bg.g + tc.g * add) * shade * 255) + Math.abs(d[p + 2] - (bg.b + tc.b * add) * shade * 255);
      if (diff > 20) any++;
      if (diff > 60 && p / 4 < c.width * 2) top++;
    }
    if (S.kind !== 'text' && any / (d.length / 4) < .01) out.push('looks almost empty');
    if (top / (c.width * 2) > .08) out.push('something touches the top edge (cut off?)');
    const Li = luminance(Theme.ink);
    [['caption', 'caption'], ['counter', 'counter']].forEach(([id, name]) => {
      const el = $(id); if (parseFloat(el.style.opacity) < .5 || !el.innerText.trim() || el.classList.contains('plate')) return;
      const r = inFrame(el), x0 = Math.max(0, Math.floor(r.left * k)), y0 = Math.max(0, Math.floor(r.top * k));
      const w = Math.max(1, Math.min(c.width - x0, Math.ceil(r.width * k))), h = Math.max(1, Math.min(c.height - y0, Math.ceil(r.height * k)));
      const a = x.getImageData(x0, y0, w, h).data; let bad = 0;
      for (let p = 0; p < a.length; p += 4) { const L = lum255(a[p], a[p + 1], a[p + 2]); if ((Math.max(L, Li) + .05) / (Math.min(L, Li) + .05) < 2) bad++; }
      if (bad / (a.length / 4) > .25) out.push(`${name} sits over a busy or similar-coloured part of the scene; hard to read`);
    });
    return out;
  }
  async function storyboard() {
    looping = false; sbMode = true; if (rec) rec.r.stop();
    await Promise.allSettled(_loading);   // models first, or their beats would look empty
    const st = document.createElement('style');
    st.textContent = '#caption,#stage,#counter{transition:none !important}'; document.head.appendChild(st);
    ['overview', 'notes', 'black'].forEach(id => toggle(id, false)); $('hint').style.display = 'none';
    const W = 640, H = Math.round(W * frameRect().height / frameRect().width), shots = [], flagged = [];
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
    errors.push(..._assetErrors.filter(m => !errors.includes(m)));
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
    // f.weight: a range like '200 700' for a variable font, so bold text uses the real bold instead of a fake one
    const ready = f?.src ? new FontFace(f.family, `url(${asset(f.src)})`, f.weight ? { weight: f.weight } : {}).load().then(face => document.fonts.add(face))
      .catch(err => console.warn('Brand font did not load, using the default font.', err)) : Promise.resolve();
    ready.then(() => run(defs, opts));
  }
  function run(defs, opts) {
    applyTheme(opts.theme, opts.brand); injectUI(); setup(defs, opts);
    addEventListener('resize', resize); resize();
    addEventListener('keydown', keys);
    $('frame').addEventListener('click', ev => { if (ev.target === renderer.domElement || ev.target === $('frame')) go(cur + 1); });
    setTimeout(() => { const h = $('hint'); if (h) h.style.opacity = 0; }, 6000);
    cur = 0; go(0, { instant:true, fresh:true });
    requestAnimationFrame(frame);
    if (new URLSearchParams(location.search).has('storyboard')) setTimeout(storyboard, 300);
  }
  return { start, go, contrast, storyboard, get index() { return cur; }, get beats() { return flat.length; } };
})();
