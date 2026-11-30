# Showpiece level: hero scenes

Read this only for a **Showpiece** deck, after `polished.md`. A Showpiece deck has everything a Polished one has,
plus **one or two hero scenes**: the big moment of the talk, made at the level of a short film.

## Pick the moment first
- One hero scene for a 10–20 minute talk; two at most. Put it where the argument turns (the "after" reveal, the
  ask), not at the start.
- Write the scene's three beats as captions before any code. If the metaphor isn't clear as three captions, a
  hero scene won't save it.

## Two ways to make it
| | Shader-drawn (live) | Blender-rendered clip |
|---|---|---|
| What | One full-screen shader works out every pixel: fog, beams, glow, a whole city | A short video rendered in Blender, played on a beat |
| Looks | Volumetric light and fog, endless detail | Best possible: real reflections, glass, depth of field |
| Moves with the beats | Yes, driven by `e[b]` like any scene | Plays through; captions sit on top |
| Laptop cost | High: test on the real laptop | Low: just video |
| File size | Tiny (code only) | 2–10 MB per clip (keep under about 15 MB in all) |

## Shader-drawn hero scene
Start from `${CLAUDE_SKILL_DIR}/examples/hero-fog.html` ("data in the fog": fog over a city of data, a beam of
light cuts through, the fog clears). Copy its `fogCityScene()` and change the world, not the plumbing:
- **The plumbing (keep):** a full-screen quad with a `ShaderMaterial`; the update copies the camera into the
  shader each frame (`camera.updateMatrixWorld()`, position minus `group.position`, `projectionMatrixInverse`,
  `matrixWorld`); beat progress goes in as uniforms (`uBeam`, `uClear`, ...) eased from `e[b]`.
- **The world (change):** `map(p)` returns the distance to the nearest surface. Build it from simple distance
  functions (boxes, spheres, cylinders), repeated on a grid with `floor(p.xz / spacing)` and varied with a hash.
- **Colour after the hit:** decide which surface was hit (compare the separate distances), then light it.
- **Fog and beams:** a short march through the air in front of the hit adds fog and light shafts.
- Colours come from `Theme` through uniforms, so dark and light both work. Keep the camera inside the world's
  bounds: moving the look point is safer than moving the camera far.
- **Budget:** under 100 march steps and 24 fog steps. Every extra step costs on every pixel.

## Blender-rendered clip
Not yet tried end to end in this kit: check the first clip carefully. Use the Polished model script, add a camera move, and render to MP4:
- In the model script, add a camera with two or three keyframes (slow push-in or orbit), `scene.frame_end` for
  the length (24 fps; 5–8 seconds), and set the output to FFmpeg MPEG-4 / H.264 at 1920x1080.
- Render with `"<blender.exe>" -b --python <model>.py -a` (Cycles, about 64 samples with denoising). Also render
  `<name>-lite.mp4` at 1280x720 for the backup copy.
- Rendering is slow: minutes per second of video. Run it in the background and tell the user.
- Play it with `Moves.video({ src: '@inline:../clips/<name>.mp4' })`; see SKILL.md for screen-recording rules (not
  needed for your own renders).

## Before the talk (Showpiece only)
1. **Speed test:** open the deck on the actual laptop at full screen, step to each hero beat and watch for
   stutter. The deck steps sharpness and glow down by itself when slow, but shader-drawn scenes may still stutter.
   If they do: lower the march steps, or swap the scene for its rendered clip.
2. **Lite backup copy:** export models with `--lite` (named `<name>-lite.glb`) and lighter clips (`-lite.mp4`),
   then `python build.py <source> presentations/<name>-lite.html --lite` (or `build.ps1 ... -Lite`). Carry both
   files.
3. Record the Shift+R backup video too, on the same laptop.
