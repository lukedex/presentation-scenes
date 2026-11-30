# presentation-scenes

A Claude skill for building a whole talk as a click-through 3D deck, made to replace PowerPoint when you want to
wow the room. Scenes live in one 3D world and the camera flies between them. Each scene makes one point with a
physical metaphor, short animated beats and numbers you can see the size of. Quiet text scenes give pacing. Every
beat has speaker notes. The whole deck is one offline web page (three.js), and it can record itself as a backup
video. It comes with dark and light themes plus brand colours, a library of reusable animations (see
`skills/presentation-scenes/examples/moves-gallery.html`), and screens that play a real recording or a made-up
AI chat.

Three levels of craft: **Quick** (the kit alone, about an hour), **Polished** (adds Blender models with the light
baked in, made by a script with no Blender skills needed) and **Showpiece** (adds a film-like hero scene, such as
`examples/hero-fog.html`). Blender is only needed on the machine that builds the deck.

## Install

**Claude Code**
```
/plugin marketplace add lukedex/presentation-scenes
/plugin install presentation-scenes@presentation-scenes
```
Then use it by asking for a presentation scene, or with `/presentation-scenes:presentation-scenes`.
To update later, run `claude plugin update presentation-scenes@presentation-scenes` (or use the Installed tab in
`/plugin`).

**Claude Code without plugins** (if your organisation turns marketplaces off): download the ZIP (Code → Download
ZIP), then copy `skills/presentation-scenes` into `%USERPROFILE%\.claude\skills\` and `agents/deck-reviewer.md`
into `%USERPROFILE%\.claude\agents\` (on Mac/Linux, `~/.claude/...`). Repeat to update.

**Claude app / claude.ai**
1. On this page, click **Code → Download ZIP**.
2. Unzip it and zip just the `skills/presentation-scenes` folder. The folder itself must sit at the top of the
   zip.
3. Upload that zip in **Settings → Capabilities → Skills**. Code execution must be on.

**Anything else that reads SKILL.md files:** clone the repo and point the tool at `skills/presentation-scenes`.

## Use
Ask for "a presentation deck about …". Claude asks who it's for, what the ask is and how long you have. It
proposes the scene list, builds the deck and checks every scene.

Presenting: click or → for next, ← back, O overview, N notes, F full screen, B black screen. Press Shift+R to
record a backup MP4 of the whole deck playing itself, or Shift+S for a storyboard: every beat as a still with its
caption and notes, plus automatic checks, ready to print. Add `?calm` to the address for gentler camera moves.

No Python on the laptop? `build.ps1` does the same job in PowerShell.

The plugin also includes a **deck-reviewer** agent. Claude runs it after building to check the story, the numbers,
the wording, privacy and the visuals with fresh eyes, then fixes what it finds.

## Licence
Skill: MIT (see `LICENSE`). Includes three.js r128 (MIT, see `skills/presentation-scenes/vendor/`).
