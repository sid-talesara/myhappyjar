# Memories And Restricted Access Spec

## Purpose
This feature provides controlled reconnection with past memories before year end. It should feel like emotional support and rediscovery, not unrestricted archive browsing.

## Two Modes
### 1. Resurfaced Memories
- Default memories experience
- App-curated
- Inspired by Google Photos memories behavior

### 2. Chronological Archive
- Secondary mode
- Structured browsing of accessible memories
- Not the default entry point

## Restricted Access Rule
- Users cannot browse the full current-year jar freely before year end.
- Users can open a little of it whenever they need to. The jar asks what for, once, and an answer is never required.
- Access is limited to 20% of total notes in that jar.
- The 20% limit is cumulative for the jar, not per session.

## Access Request Flow
### Step 1: Entry
- User pulls the lid off the jar on Home

### Step 2: The Question
- The open jar asks "What do you need right now?" in its own handwriting
- Four drawn answers: some comfort, a hard day, to celebrate, some perspective. One tap is enough. "Just open it" skips
- The answer chooses what rolls out first: loved and cozy notes for comfort, calm and hopeful for a hard day, joyful and hopeful to celebrate, and older ones for perspective. Other notes fill in when there are too few
- The answer also sets the line that greets the notes, and is kept on the phone with each note that is opened
- The lid can be pulled from the first day. When there is nothing to share yet, the jar says so kindly in the same scene, says when there will be, and offers to write today's note

### Step 3: The Jar Tips
- The jar tips over and up to three folded notes roll out

### Step 4: Unfolding
- User picks one note and pulls it open by hand; a tap does the same
- Only notes that are unfolded count toward the 20%; the others go back in
- The system chooses which notes roll out, and the user chooses among them

## Memory Selection Principles
- Favor emotionally positive or grounding notes
- Favor date distance so memories feel rediscovered
- Avoid showing the same exact items too repetitively
- Keep the behavior feeling serendipitous, not manually searchable
- “Like Google Memories” means resurfaced, curated, and somewhat surprising

## 20% Limit Behavior
- The product should track how many notes from the current jar have been revealed.
- Once the limit is reached, the product should stop surfacing new current-year restricted memories.
- The app can still explain that the full jar opens at year end.

## Feed Layout
- Large memory cards
- Date and contextual metadata visible
- Media preview if present
- Calm, swipeable or scrollable format
- Chronological archive should be available through a secondary toggle or tab

## Archive Mode
- Shows accessible history in date order
- For current-year jar, archive is still constrained by restricted-access rules
- For completed jars, archive can be fully open

## Copy And Tone
- Avoid “you are only allowed”
- Prefer:
  - here are a few moments from your jar
  - something to hold onto today
  - a small part of your year, for now

## Edge Cases
- Very small jar where 20% yields few notes
- User has already seen many surfaced notes
- User tries to bypass flow to browse everything
- Memory contains media unavailable locally

## Analytics
- `memories_opened`
- `memories_card_viewed`
- `memories_archive_opened`
- `restricted_limit_reached`

## The Memory Of The Day
- One old note a day slips out and lies beside the jar on Home. It is unfolded by hand like any other.
- It comes from an opened jar of an earlier year, and from this same day if there is a note for it.
- In a first year a new one slips out on Sundays, within the 20% limit.
- There is no feed. Everything opened can still be found by date.
