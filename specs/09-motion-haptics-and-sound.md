# Motion, Haptics, And Sound Spec

## Purpose
These systems are not polish-only. They are part of the product identity and should reinforce warmth, tactility, and ritual.

## Motion Principles
- Motion should clarify state change.
- Motion should feel soft and physical, not bouncy and game-like.
- Major sequences should be staged and readable.
- Motion must degrade gracefully on lower-end devices.
- Reduced-motion mode must remain fully usable.

## One Feel For The Whole App
- Everything uses the same easing and the few durations in `packages/ui/src/tokens/motion.ts`: quick at first, then coming to rest like paper on a table
- Presses give a little under the finger (`Press`). Tabs and months fade across. Things that arrive on a screen settle into place once, one after another (`Settle`), and never while scrolling
- Chosen tabs are colored in and underlined by a pen stroke
- Nothing loops for attention. Home's jar stirs once every fourteen seconds, and only while it is seen

## Loading
- The app takes over the splash screen with the same picture in the same place, and the drawn jar grows into the real one as soon as Home can show it
- The animation never delays anything. Home can be used from the moment it is ready, and nobody waits more than 1.5 seconds for a picture

## Signature Sequences
### Onboarding
- Short cinematic reveals
- Gentle transitions between key promises

### Add Note Open
- Sheet rises like a drawer from the current scene
- Background jar remains visually connected

### Fold And Drop
- Compose
- Fold
- Release
- Drop
- Settle

### Jar Fill Growth
- New note should visibly join the jar cluster
- Fill should feel organic, not mathematically sterile

## Haptics Rules
- Use light feedback for sheet open and close
- Use stronger feedback at fold or commit moments
- Use restrained confirmation on successful save
- Never make haptics mandatory for understanding

## Sound Rules
- Sounds are optional and user-controllable
- The app has three sounds: a note folding (once, as the last crease closes it), a note landing, and the seal of a finished year giving way
- Everything else is silent and is felt as a small vibration. Typing has neither
- The sounds are low, muffled and barely there at a normal phone volume. No ringing, no hiss, no sharp starts, and almost nothing above 2 kHz
- What repeats has three takes, and never plays the same one twice in a row
- They are listed in `apps/mobile/src/services/sound.ts`. Every sound was synthesised for this app, so none needs a license
- Follow the phone's silent switch, and stay silent while a recording is made or played

## Settings Integration
- Separate toggles for sound and haptics
- Both are on by default

## Accessibility
- Reduced motion must shorten or simplify staged transitions
- Sound cues must never be the only confirmation of success
- Haptic cues must always have visual equivalents

## QA Notes
- Test all motion on lower-end devices
- Test with sound off
- Test with haptics off
- Test with reduced motion on
- Test interrupted animation flows such as app backgrounding during save

## Pop-ups
- The app never uses the phone's own alerts. Questions appear on a taped slip of paper.
- When something would be lost for good, the safe choice is the one that stands out.
- The phone's own permission prompts stay as they are.
- Pop-ups, buttons, tabs and switches make no sound.
