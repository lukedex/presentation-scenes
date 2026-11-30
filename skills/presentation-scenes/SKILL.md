---
name: presentation-scenes
description: Build a click-through 3D presentation scene (one offline web page) with one visual metaphor per point and notes per beat. Use for an animated or 3D slide for a talk.
---

# Presentation scenes

One scene = one point, made physical, in 3–5 clicks. It sits inside a normal deck; it does not replace one.
Everything here is in this skill's folder (`${CLAUDE_SKILL_DIR}` in Claude Code): `template.html` (engine + worked example), `build.py` (packs three.js
in), `vendor/three.min.js` (three.js r128, MIT).

## Rules
- **Made-up numbers by default.** Use illustrative figures and show "Illustrative numbers only." on the page.
  Use real figures only if the user says their data policy allows it. Never paste customer or personal data.
  Round, plausible, and the sums must add up (check them).
- **Short.** No filler in captions, notes or replies. UK English unless the user writes otherwise.
- Don't put people's or company names in web searches.
- Save scenes in a `presentations/` folder in the current project, unless the user names another place.

## 1. Ask first (two questions, one go)
- **What it's for:** winning people over, a board update, training, or something else.
- **The point:** the one thing the audience should believe afterwards, and who they are.
Skip anything the user has already said.

## 2. Find the metaphor
Before building, write a 3–5 line beat plan: for each beat, one caption line, one thing that moves and, if useful,
one counter. Show it and get a yes.
- **One physical thing per point.** Turn the abstract into an object: requests as cards, a backlog as a tower,
  capacity as a layer, adoption as lights on a floor, risk as something tipping.
- **Make the size visible.** One block = one hour, one card = one question. Let the pile grow while a counter
  runs. The audience should feel the number before they read it.
- **Tension, then release.** Problem (it bounces off), cost (it piles up), turn (the new thing arrives), payoff
  (scale). The last beat pulls the camera back.
- **Captions are one line, a claim not a label.** "Every new question joins a queue", not "Queue".
- **Notes carry the detail.** 2–3 spoken sentences per beat, with the numbers spelt out.
- Optional opener: a dull default slide that shatters into the scene. Use it only if the user wants it.

## 3. Build
1. Copy `template.html` to `presentations/src/<name>.html`.
2. Leave the ENGINE block alone. Replace the SCENE block: `BEATS` (caption, note, `cam` pose per beat) and
   `buildScene()`, which adds objects and returns `update({ t, now, beat, e })`.
   - `e[b]` = seconds into beat b: -1 before it, live during it, 1000 after it. Drive every animation from `e`,
     never from stored state. Going back (←) and skipping then just work.
   - Use `InstancedMesh` + `setInstance()` for anything numerous (hundreds of cards or blocks).
   - Text on objects: `canvasTex(w, h, draw)`. Captions and counters stay in HTML.
   - `cam` is `{p:[x,y,z], l:[x,y,z]}`, or a function of seconds for a slow drift on the opening beat.
   - 4–8 s of motion per beat, then rest. Camera moves take 2.4 s.
3. Make it work offline as one file (about 600 KB):
   `python "${CLAUDE_SKILL_DIR}/build.py" presentations/src/<name>.html presentations/<name>.html`
   (Outside Claude Code, use the path of this skill's folder instead of `${CLAUDE_SKILL_DIR}`.)
   **No Python?** Copy `vendor/three.min.js` next to the page instead. The page loads it from there as it is.

## 4. Check it
- Serve the folder (`python -m http.server 8000 --directory presentations`) and open the page in whatever
  browser tool you have. Some previewers refuse files over 512 KB opened directly, so use the server.
- Use a 1280x720 viewport. For each beat, call `go(n)` in the page's console, wait until the motion ends, then
  take a screenshot. Check that captions don't cover the key object, the top of tall things isn't cut off,
  counters are readable and the console has no errors.
- Fix the framing with `cam` poses. Moving the look point left pushes the scene right, away from the
  bottom-left caption.
- No browser tool? Ask the user to open the file and click through it.

## 5. Hand over
Give the file path and the keys: click/→ next, ← back, N notes, F full screen, B black screen. Suggest two ways
to use it in a talk: Alt+Tab to the browser mid-deck, or record it (Win+Alt+R on Windows) and put the video in
PowerPoint. The video is safer on locked-down laptops.
