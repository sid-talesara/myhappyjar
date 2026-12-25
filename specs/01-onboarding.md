# Onboarding Spec

## Purpose
Teach the product through feeling, not explanation. Onboarding should make the app’s ritual clear, establish trust, and move the user into creating their first note immediately.

## Goals
- Explain the app in under 60 seconds.
- Communicate `offline-first` and `privacy-first`.
- Introduce `one jar per year` and `one memory at a time`.
- Preview the fold-and-drop ritual.
- Set expectations about limited access before year end.
- Move the user directly into their first note.

## Entry And Exit
### Entry
- First app launch
- Optional re-entry after full data deletion

### Exit
- User lands on Home with their first note in the jar

## Structure
The user takes part in every step. Nothing is explained on slides.

1. **Lamp.** Pull the cord. "I have a backup" is offered here and nowhere else
2. **Turn.** Turn the jar to find its tag. The jar rocks to show the way, and again after four quiet seconds
3. **Name.** Write on the tag, or leave it blank
4. **First note.** A real one. "Ask me something else" swaps the question
5. **More than words.** A camera and a voice recorder lie next to the note. Both are optional, and permissions are asked only when one is tapped
6. **Fold, lift the lid, drop**
7. **Seal.** Press and hold a brass stamp until the ring is full. Letting go early springs it back. It leaves the mark of a lock
8. **Circle.** Draw a chalk line around the jar, and read the promise

## No Skip
- The introduction can't be skipped. Home comes after it is finished, or after a backup is restored
- Closed halfway, it goes on from what was kept: at the seal once the first note is saved, at the first note once the tag has a name, otherwise from the lamp

## UX Requirements
- Every movement can also be done with a tap by someone using a screen reader
- Motion should remain smooth on mid-range devices, and stays still with reduced motion

## Copy Guidance
- Avoid “productivity” language such as goals, logging, output, or journaling discipline.
- Prefer phrases like:
  - small happy memory
  - keep this moment
  - one at a time
  - your jar for the year
  - private by default

## Accessibility
- All slides need readable static text even if animations fail.
- Screen readers should announce the key promise on each onboarding screen.
- Reduced-motion mode should simplify the animation but preserve content order.

## Analytics
- `onboarding_started`
- `onboarding_step_viewed`
- `onboarding_completed`
- `first_note_started_from_onboarding`

## Future
- Lightweight personalization
- Mood-based onboarding variant
- Seasonal onboarding themes
