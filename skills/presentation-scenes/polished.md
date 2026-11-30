# Polished level: Blender models

Read this only for a **Polished** or **Showpiece** deck. It adds real 3D objects (a lighthouse, a vault, a bridge,
a desk) made in Blender, with the lighting baked in: shadows and bounce light are worked out once in Blender and
saved into the model's texture, so the deck shows film-like light at no running cost.

## When a model earns its place
- The metaphor needs a **recognisable object** that boxes can't suggest: a lighthouse, a safe, a ship, a key.
- One or two models per deck. Kit moves still carry most scenes.
- Not for things the kit already does (bars, cards, piles, networks).

## Is Blender there?
- Windows: `C:\Program Files\Blender Foundation\Blender <version>\blender.exe` (pick the newest folder).
- Mac: `/Applications/Blender.app/Contents/MacOS/Blender`. Linux: `blender` on the PATH.
- Not installed: say so and offer the Quick level, or ask the user to install Blender (free, blender.org).
  Only the machine that builds the deck needs Blender; the built deck carries the model inside.

## Make a model
1. **Write a model script** in `presentations/models/<name>.py`. Copy the style of
   `${CLAUDE_SKILL_DIR}/examples/models/lighthouse.py`:
   - build from primitives (`primitive_cone_add`, `primitive_cylinder_add`, `primitive_ico_sphere_add`,
     `primitive_cube_add`, `primitive_torus_add`), scaled and moved;
   - Principled materials with plain colours; set **Emission** on anything that should glow;
   - smooth shading on round things; a few hand-placed bumps (vertex nudges) make rocks and ground natural;
   - add the light: a sun (warm, low), a world colour (cool, dim), and point lights inside glowing parts.
     Without lights the script adds a default sun.
   - Name pieces the deck must move `part_<name>` (the lamp, a door, a lid). Everything else is joined into one
     body with one texture.
   - Size and units don't matter: the deck scales the model to the size you ask for.
2. **Bake and export** (about 20 seconds for a model like the lighthouse):
   ```
   "<blender.exe>" -b --python "${CLAUDE_SKILL_DIR}/blender/bake_export.py" -- --model presentations/models/<name>.py --out presentations/models/<name>.glb
   ```
   Options: `--size 2048` for a big hero object seen close up (default 1024), `--samples 128` for smoother light,
   `--lite` for the backup copy (half textures, simpler meshes). Expect 200–600 KB per model.
3. **Check the look** by building the deck and opening the beat; there is no separate preview. Dark or blotchy
   patches mean too few samples or overlapping parts; raise `--samples` or move the parts apart.

## Use it in a scene
```js
build(group) {
  const m = Moves.model(group, { src: '@inline:models/<name>.glb', at: [0, -4.5, -6], size: 9, glow: ['lamp'] });
  return ({ e }) => {
    m.update(e[0] - .2);                    // rises and turns into place
    const lamp = m.part('lamp');            // null until loaded: always check
    if (lamp) lamp.rotation.y = ...;        // move parts from e[b], like any other object
  };
}
```
- Paths are relative to the deck source, so the source in `presentations/src/` uses `'@inline:../models/<name>.glb'`.
- `glow`: `false` (default, crisp), `true`, or a list of parts allowed to glow.
- A contact shadow sits under the model (`shadow: false` to remove).
- `lightBeam({ length, radius, colour })` gives a soft searchlight or lighthouse beam that fades along its length.
- Camera: start about 1.5 model-sizes away, a little above the base, looking just below the middle
  (`p:[7,1.5,13] l:[0,-.5,-6]` for `size: 9`).
- **Unbuilt decks can't load models from a double-clicked file** (browsers block it). Build the deck, or serve the
  folder, as in the Check step.

## Licence
Blender itself makes no claim on what you create. Only use downloaded models (for example CC0 models from Poly
Haven) after asking the user, and keep their licence notes beside the model.
