# Motion, Haptics, And Sound Spec

## Purpose
These systems are not polish-only. They are part of the product identity and should reinforce warmth, tactility, and ritual.

## Motion Principles
- Motion should clarify state change.
- Motion should feel soft and physical, not bouncy and game-like.
- Major sequences should be staged and readable.
- Motion must degrade gracefully on lower-end devices.
- Reduced-motion mode must remain fully usable.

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
- Preferred sound vocabulary:
  - soft paper fold
  - subtle pencil or writing texture
  - restrained glass contact
- Avoid cartoon sounds or loud reward cues
- Very quiet: no sound peaks above about 6% of full volume, starts with a click, or keeps bright high tones. If someone notices the sounds as sounds, they are too loud
- Vibration carries the moment. Sound only sits under it
- Only one sound is heard at a time. A new one lets the last one fade, and small ones wait for quiet
- Words that write themselves are silent. Only the user's own writing has the pencil
- One small set for the whole app, listed in `apps/mobile/src/services/sound.ts`. Every sound was synthesised for this app, so none needs a license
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
- Buttons, tabs and switches make no sound. Only things do: paper, glass, wax, a lid.
