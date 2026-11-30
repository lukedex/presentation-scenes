---
name: presentation-scenes
description: Build a whole talk as a click-through 3D deck (one offline web page) - visual metaphors, animated beats, camera flights between scenes. Use for a presentation meant to wow.
---

# Presentation scenes

A deck is one offline web page that replaces PowerPoint for talks meant to wow. The deck is a run of scenes in one
3D world, and the camera flies from one to the next. Each scene makes one point in 1–5 clicks ("beats").
Files in this skill's folder (`${CLAUDE_SKILL_DIR}` in Claude Code):
- `planning.md`: arcs by purpose, metaphor catalogue, numbers, captions, timing. **Read it before planning.**
- `deck.js`: the engine. `moves.js`: reusable animations (list at the top of the file).
- `template.html`: a small example deck to copy. `examples/moves-gallery.html`: one working scene per move.
  Read it to see each move's options and timing.
- `brand-template.js`: brand kit (colours, logo, font, footer). See step 1b.
- `review.md`: the review checklist (step 4b). The plugin also ships a `deck-reviewer` agent that uses it.
- `build.py`: packs a deck into one file, including any `'@inline:path'` logo/font files.
  `vendor/three.min.js`: three.js r128 (MIT).

## Rules
- **Made-up numbers by default.** Show "Illustrative numbers only." (the engine does this; change it with
  `{ foot }`). Use real figures only if the user says their data policy allows it. Never show customer or
  personal data. Round, plausible numbers that add up (check the sums).
- **Short.** No filler in captions, notes or replies. UK English unless the user writes otherwise.
- **Screen recordings** (`Moves.video`): only recordings the user is allowed to show, with no customer or
  personal data on screen. If in doubt, use `Moves.chatScreen` (a made-up AI chat) instead.
- Don't put people's or company names in web searches.
- Save decks in `presentations/` in the current project (sources in `presentations/src/`), unless the user
  names another place.

## 1. Ask (one go)
- What the talk is for and who is in the room.
- The one thing they should believe or do afterwards (the ask).
- Rough length. Plan about 1 scene per 1.5–2 minutes, so a 20-minute talk is 10–12 scenes.
- The room: dark (theme `'dark'`, the most wow) or bright (`'light'`). Ask for brand colours if they want them.
- Whether they have a screen recording of the real tool they can show (see Rules).

## 1b. Branding (if they want it)
Ask once: "Use your organisation's branding? You can give me the colours, logo and font, or point me at your
website and I'll pull them from there." Then build a brand kit: copy `brand-template.js` to
`presentations/brand/brand.js` and put the files beside it.
- **They provide it:** hex colours, a logo (SVG, or a PNG with a transparent background; ideally a light and a
  dark version), a font file if they have one they're allowed to use, and any footer line (e.g. "Internal").
  Brand guidelines PDFs are fine: read the colours and rules from them.
- **From their website:** only the site they name, nothing else and no searches. Open it with the browser or
  fetch tools and read:
  - **Colours:** the `theme-color` meta tag, CSS custom properties, button and link colours, and header
    background. Pick one main colour (accent), one second colour (warm) and, if obvious, a chart colour.
  - **Logo:** the header logo (SVG preferred) or the brand/press/media page. Note the image URL.
  - **Font:** `font-family` in the CSS. If it's a free Google Font, the woff2 can be downloaded. If it's a paid
    or custom font, don't download it: pick the nearest free font and say so.
  Show what you found (colour hex codes, logo URL, font) and **ask before downloading** any file. Logos are
  trademarks: use them only in the user's own organisation's decks, or with permission.
- **Check:** pick `base` dark or light to suit both the logo and the room. Look in the console for "Brand check"
  warnings about low contrast and fix those colours (use a darker or lighter shade of the same hue). Give dark
  backgrounds the logo version made for dark. Use the accent sparingly, on the one thing that matters in each scene.
- Pass it in: `<script src="../brand/brand.js"></script>` after `moves.js`, then `Deck.start([...], { brand: BRAND })`.
  A text beat with `logo: true` shows the logo large above the text (good for the opening and closing).

## 2. Plan the talk, then get a yes
Read `planning.md`. Then write the plan table: each scene's type (text or 3D), metaphor and move, one line per
beat, and minutes. Show it and get a yes before building.
- Pick the arc that matches the purpose. Mix the scene types, about 1 text scene per 1–2 3D scenes, and open
  and close on text.
- One physical metaphor per 3D scene, taken from the catalogue or invented. Make sizes visible: one object
  = one unit, with a counter running.
- Captions are one-line claims. The notes carry the detail (2–3 spoken sentences per beat).

## 3. Build
1. Copy `template.html` to `presentations/src/<name>.html`. Keep its three `<script src>` lines.
   **Use moves first.** `Moves.pile`, `Moves.throwCards` and the rest (see `moves.js` and the gallery) cover the
   common metaphors. Each returns `update(s)`, where `s` = seconds since it should start, usually `e[b] - delay`.
   Write new 3D code only for what no move covers.
2. Write the deck as a list passed to `Deck.start([...], { title })`:
   - **Text scene:** `{ title, beats:[{ big, small, note, count? }] }`. `big` is large centre text and can hold
     `<em>` for accent colour. `count:{ to, from?, dur?, delay?, fmt? }` counts up into `{n}` in `big`.
   - **3D scene:** `{ title, beats:[{ caption, note, cam, hold? }], build(group) { ...; return update } }`.
     Add every object to `group` (the scene's own origin). `cam` is `{ p:[x,y,z], l:[x,y,z] }` relative to
     the scene, or `t => pose` for a slow drift.
   - `update({ t, now, e, beat, current, setCounter })`: `e[b]` = seconds into beat b of this scene (-1 before,
     live during, 1000 after). Drive every animation from `e`, never from stored state. Then going back and
     skipping just work, and the scene looks finished as the camera leaves.
   - Helpers: `setInstance(mesh, i, x, y, z, scale, rx, ry, rz)` for InstancedMesh (use it for anything
     numerous), `canvasTex(w, h, draw)` for text or charts on objects, `ease`, `lerp`, `clamp`, `rnd`.
   - `hold` = seconds that beat stays up in the recorded backup video (default 8 for 3D, 5 for text).
   - **Theme:** `Deck.start(..., { theme: 'dark' | 'light' | { base:'light', accent:'#hex', warm:'#hex', bar:'#hex', font:'...' } })`.
     Moves pick up theme colours by default. In your own 3D code, use `hex(Theme.accent)` etc. and
     `glowMaterial(colour)` for glowing things, so the deck works in both themes.
   - **Showing the real tool:** `Moves.video({ src:'demo.mp4' })` plays a recording on a screen in the scene, in
     step with the beat. Keep the video file next to the deck and move them together; it is not packed in.
     `Moves.chatScreen({ question, answer, working, chart })` fakes an AI chat answering, with no real data.
3. Pack it into one offline file (about 600 KB):
   `python "${CLAUDE_SKILL_DIR}/build.py" presentations/src/<name>.html presentations/<name>.html`
   (Outside Claude Code, use this skill folder's path.) **No Python?** Copy `deck.js`, `moves.js` and
   `vendor/three.min.js` next to the source page and open that.

## 4. Check every scene
- Serve the folder (`python -m http.server 8000 --directory presentations`) and open the page in a browser
  tool. Some previewers refuse files over 512 KB opened directly.
- Use a 1280x720 viewport. For each beat, run `Deck.go(n)`, wait until the motion ends (flights take 3.4 s),
  then take a screenshot. Check that captions don't cover the key object, the top of tall things isn't cut
  off, counters are readable and the console has no errors.
- Fix framing with `cam`. Moving the look point left pushes the scene right, away from the bottom-left caption.
- No browser tool? Ask the user to click through it.

## 4b. Independent review
After your own checks, get a second pair of eyes before calling it finished.
- **Storyboard:** open the built deck with `?storyboard` (or press S). Every beat appears as a still with its
  caption and notes on one page. Screenshot it and show the user; it's also a printable handout.
- **Reviewer:** launch the `deck-reviewer` agent (from this plugin it may be listed as
  `presentation-scenes:deck-reviewer`). Give it:
  - the source path and the storyboard URL;
  - the purpose, audience, the ask and the length;
  - the path to `${CLAUDE_SKILL_DIR}/review.md`.

  Don't give it your own opinion of the deck.
- Fix every **must fix** item yourself and rebuild. Show the user the **should fix** list with your
  recommendation, and let them choose.
- No agents available (e.g. claude.ai)? Do a separate review pass yourself against `review.md`, after a break
  from building: re-read the source from the top as if you'd never seen it.

## 5. Hand over
- Keys: click/→/PageDown next, ← back, O overview (jump to any scene), N notes on screen, F full screen,
  B black screen, R record backup, S storyboard (printable), Esc stop recording or close.
- **Backup video:** press R in full screen. The deck plays itself and saves an MP4 (WebM on older browsers).
  Keep the window visible while it records; it takes about the length of the deck. Accent colours in text come
  out white in the video.
- Before the talk: open it on the actual laptop and projector once. Keep the backup video on the same laptop.
