# Shelf And Year-End Spec

## Purpose
The shelf turns each year’s jar into a collectible memory artifact. It should reward long-term use and give users a sense of progression across years.

## Core Behaviors
- One jar per year
- Automatic jar rollover on January 1
- Completed jars move to shelf/archive
- Completed jars become fully readable

## Shelf Screen
### Layout
- Warm archive view displaying yearly jars as objects
- Each shelf item should communicate:
  - year
  - jar name if any
  - note count
  - completion feel
  - streak summary if included

### Empty State
- If the user has no completed jars, shelf should still preview that yearly jars will live here.

## Year-End Transition
- When the year changes, the app creates a new current-year jar.
- The previous year jar moves to shelf state.
- The previous year jar becomes fully openable.
- The app may show a gentle transition moment or card on first launch of the new year.

## Completed Jar Experience
- User can open any completed jar from shelf.
- All notes in completed jar are readable.
- Completed jar can support:
  - full chronological browsing
  - memory cards
  - media playback/viewing

## Metadata
- Year
- Total notes
- Current/longest streak snapshot if retained
- Completion status

## Constraints
- No jar decoration in v1
- No multiple jars per year in v1
- No premium shelf behavior in v1

## Future
- Year in review
- Highlight reel
- Export selected year
- Premium multi-jar model

## Analytics
- `shelf_viewed`
- `shelf_jar_opened`
- `year_rollover_seen`

## Keepsakes

- A jar earns an acorn at its first note, a bell at 50, a lantern at 100, and a wax seal when its year ends with at least one note in it.
- The first three hang on the jar's string. The seal is pressed onto the lid.
- A keepsake is never taken away, even when notes are deleted, and it travels in backups.
- Each is presented once, when it is earned. Keepsakes that a finished year did not earn are not shown.

## Sharing

- Sharing is always started by the user, from a note, from the jar on Home, or from a finished year.
- A note can only be shared once it has been opened. A shared jar shows its folded notes and their number, never their words.
- The owner's name is left off the tag unless the user turns it on.
- Pictures are made on the phone and handed to the system share sheet.

## Opening A Finished Jar
- A finished jar stays sealed until the user breaks its wax seal. Its notes do not appear in Memories before that.
- The lid comes off, the jar tips until it is empty, and the notes sort themselves by mood to show how the year felt.
- The user then reads the year, or puts the jar on the shelf.
- The empty jar for next year already stands on the shelf, so that one jar a year needs no explaining.
