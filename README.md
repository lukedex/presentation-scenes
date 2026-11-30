# presentation-scenes

A Claude skill for building click-through 3D presentation scenes: one physical metaphor per point, short animated
beats, numbers you can see the size of, and a caption and speaker notes for each beat. Each scene is a single
offline web page built with three.js. Use one or two inside a normal deck.

## Install

**Claude Code**
```
/plugin marketplace add lukedex/presentation-scenes
/plugin install presentation-scenes@presentation-scenes
```
Then use it by asking for a presentation scene, or with `/presentation-scenes:presentation-scenes`.
To update later, run `claude plugin update presentation-scenes@presentation-scenes`.

**Claude app / claude.ai**
1. On this page, click **Code → Download ZIP**.
2. Unzip it and zip just the `skills/presentation-scenes` folder. The folder itself must sit at the top of the
   zip.
3. Upload that zip in **Settings → Capabilities → Skills**. Code execution must be on.

**Anything else that reads SKILL.md files:** clone the repo and point the tool at `skills/presentation-scenes`.

## Use
Ask for "a presentation scene about …". Claude asks what the talk is for and what the point is, proposes the
beats, builds the page and checks it.

Presenting: click or → for next, ← back, N speaker notes, F full screen, B black screen. To put it in PowerPoint,
record the screen and insert the video.

## Licence
Skill: MIT (see `LICENSE`). Includes three.js r128 (MIT, see `skills/presentation-scenes/vendor/`).
