/**
 * The app's small sounds. All of them were synthesised for this app, so there is nothing to
 * license. Sound is decoration: it is quiet, it can be turned off in Settings, and a failure
 * here never interrupts anything.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioMode, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  /** The lamp's cord, pulled and let go. */
  cord: require('../../assets/sounds/cord.wav'),
  /** A tag, page or photo sliding by. */
  slide: require('../../assets/sounds/slide.wav'),
  /** Paper giving way before a crease. */
  bend: require('../../assets/sounds/bend.wav'),
  crease1: require('../../assets/sounds/crease-1.wav'),
  crease2: require('../../assets/sounds/crease-2.wav'),
  crease3: require('../../assets/sounds/crease-3.wav'),
  /** The folded page springs open into its shape. */
  unfold: require('../../assets/sounds/unfold.wav'),
  lidOff: require('../../assets/sounds/lid-off.wav'),
  lidOn: require('../../assets/sounds/lid-on.wav'),
  /** A note reaches the bottom of an empty jar. */
  glass: require('../../assets/sounds/glass.wav'),
  /** A note lands on the others. */
  pile: require('../../assets/sounds/pile.wav'),
  /** A fingertip on the jar. */
  tap: require('../../assets/sounds/tap.wav'),
  /** Wax giving way, with the stamp coming down after 0.4 seconds. */
  seal: require('../../assets/sounds/seal.wav'),
  /** The room brightens. */
  home: require('../../assets/sounds/home.wav'),
  /** Buttons and switches. */
  press: require('../../assets/sounds/press.wav'),
  pen1: require('../../assets/sounds/pen-1.wav'),
  pen2: require('../../assets/sounds/pen-2.wav'),
  pen3: require('../../assets/sounds/pen-3.wav'),
  pen4: require('../../assets/sounds/pen-4.wav'),
};

export type SoundName = keyof typeof SOURCES;

/** What the phone's audio is needed for. The small sounds are silent during the other two. */
export type AudioUse = 'sounds' | 'playback' | 'recording';

const MODES: Record<AudioUse, Partial<AudioMode>> = {
  // Respects the silent switch, and never interrupts the user's own music.
  sounds: { allowsRecording: false, playsInSilentMode: false, interruptionMode: 'mixWithOthers' },
  // A recording is something the user asked to hear, so it ignores the silent switch.
  playback: { allowsRecording: false, playsInSilentMode: true, interruptionMode: 'doNotMix' },
  recording: { allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix' },
};

const PEN_STROKES: SoundName[] = ['pen1', 'pen2', 'pen3', 'pen4'];
/** Fast typing sounds like steady writing, not like one stroke for every key. */
const PEN_EVERY_MS = 110;

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let on = false;
let use: AudioUse = 'sounds';
let lastPen = 0;
let lastStroke = 0;

const playerFor = (name: SoundName) => (players[name] ??= createAudioPlayer(SOURCES[name]));

export async function setAudioUse(next: AudioUse): Promise<void> {
  use = next;
  await setAudioModeAsync(MODES[next]);
}

/** Follows the switch in Settings. Turning it on loads every sound, so that none is late. */
export function setSoundOn(next: boolean): void {
  if (next === on) return;
  on = next;
  if (!on) return;
  setAudioUse('sounds').catch(() => {});
  try {
    (Object.keys(SOURCES) as SoundName[]).forEach(playerFor);
  } catch {
    // Tried again when the sound is needed.
  }
}

export function playSound(name: SoundName): void {
  if (!on || use !== 'sounds') return;
  try {
    const player = playerFor(name);
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // The moment goes on without it.
  }
}

/** One stroke of the pen, for typing and for words that write themselves. */
export function playPen(): void {
  const now = Date.now();
  if (now - lastPen < PEN_EVERY_MS) return;
  lastPen = now;
  // Never the same stroke twice in a row.
  lastStroke = (lastStroke + 1 + Math.floor(Math.random() * (PEN_STROKES.length - 1))) % PEN_STROKES.length;
  playSound(PEN_STROKES[lastStroke]);
}
