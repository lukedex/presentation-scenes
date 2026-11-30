# Deck review checklist

Used by the deck-reviewer agent, or by Claude in a fresh pass where agents aren't available.
Review as the audience would see it, then as someone who has to defend it in the room. Be blunt and specific.
Don't edit files. Don't rewrite the deck. Report.

## What you need
- The deck source (`presentations/src/<name>.html`), the built file, and the brand kit if there is one.
- The purpose, audience, the ask, and the planned length, from the person who asked for the review.
- The storyboard: open the built deck with `?storyboard` (served over http), or press Shift+S. If you can't see
  pages, review from the source: captions, notes, text beats and the scene code.
- The automatic check result (`window.deckLint`). Treat it as a starting point, not the whole visual review:
  it catches cut-off tops, hard-to-read captions and empty frames, not weak metaphors or confusing scenes.

## 1. Story (most important)
- Is there one clear point the audience should leave with, and a specific ask (who, what, by when, how big)?
- Does the order follow an arc: hook → problem → cost → turn → proof → ask → close? Flag a missing step.
- One point per scene. Flag scenes that make two points or none.
- Does each 3D metaphor actually fit its message? Would a sceptical exec get it without the notes?
- Is any metaphor used twice? Is there a run of three or more heavy 3D scenes with no text scene between them?
- Length: about 1.5–2 minutes per scene. Flag if the deck is far too long or short for the slot.

## 2. Numbers
- Every number is labelled as illustrative (footer or caption), unless the user said real figures are allowed.
- Do they add up? Recalculate every sum, rate and "X becomes Y" in captions, counters and notes. Show the working
  for anything wrong.
- Are they plausible for the audience, and consistent between scenes (same baseline everywhere)?
- Are big numbers made human (working weeks, people's quarters) where that helps?

## 3. Words
- Captions: one line, a claim not a label, ideally 10 words or fewer. Flag labels ("Queue") and long ones.
- Text beats: `big` 8 words or fewer, `small` 12 or fewer.
- Notes: 2–3 spoken sentences per beat, with the numbers spelt out. Flag empty or rambling notes.
- Tone matches the audience (board vs team). Spelling consistent (UK English unless told otherwise). No jargon
  the audience won't know.

## 4. Privacy and permission (must-fix if anything fails)
- No customer, personal or confidential company data anywhere: captions, notes, chat screens, dashboards, file
  names, recordings.
- No real people named unless the user asked for it.
- Screen recordings: only ones the user said they may show; nothing sensitive visible in any frame.
- Logos and branding: only the user's own organisation's, or with permission. No other company's logo.

## 5. Looks (from the storyboard)
- Captions or counters covering the key object; tall things cut off; text too small to read from the back
  of a room (assume a 1080p projector).
- Brand and theme: colours readable (check the console for "Brand check" warnings), the logo version suits the
  background, the accent is used sparingly (on the one thing that matters per scene).
- Colour isn't the only signal (red/green differences also need shape, label or position).
- Empty or confusing frames: a beat where nothing has visibly changed, or where the eye doesn't know where to look.

## 6. Build and robustness
- Animations are driven by `e[b]` (seconds into the beat), not stored state, so going back and skipping work.
- No live network dependencies: no `http(s)://` scripts, fonts or images (except the user's own optional ones);
  logos and fonts use `'@inline:...'`.
- Video files referenced by `Moves.video` exist next to the built deck.
- No `Math.random()` at runtime (use `rnd()`), no `Date`-based content.
- Console clean when opening the deck and stepping through it.

## Report format
Start with a one-line verdict: ready / ready after fixes / needs rework.
Then three lists, most important first, each item: **where** (scene.beat and title) · **problem** · **fix**
(concrete: new caption text, corrected number, camera change).
- **Must fix:** wrong numbers, privacy or permission problems, broken scenes, missing ask.
- **Should fix:** weak or mismatched metaphors, unclear captions, framing, pacing.
- **Could improve:** polish.
Finish with the single change that would most improve the talk. Keep the whole report under about 400 words.
