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
  /** A few words written with a soft pencil. */
  pencil1: require('../../assets/sounds/pencil-1.wav'),
  pencil2: require('../../assets/sounds/pencil-2.wav'),
  pencil3: require('../../assets/sounds/pencil-3.wav'),
  pencil4: require('../../assets/sounds/pencil-4.wav'),
  pencil5: require('../../assets/sounds/pencil-5.wav'),
  pencil6: require('../../assets/sounds/pencil-6.wav'),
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

const PENCIL: SoundName[] = ['pencil1', 'pencil2', 'pencil3', 'pencil4', 'pencil5', 'pencil6'];
/**
 * Each sound is several joined strokes, and the next begins as it fades. Typing then sounds like
 * a hand moving over paper. One sound for every key sounds like scratching.
 */
const PENCIL_EVERY_MS = 400;
/** Words that write themselves are quieter than the user's own. */
const ITS_OWN_HAND = 0.45;

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let on = false;
let use: AudioUse = 'sounds';
let lastWriting = 0;
let lastPencil = 0;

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

export function playSound(name: SoundName, volume = 1): void {
  if (!on || use !== 'sounds') return;
  try {
    const player = playerFor(name);
    player.volume = volume;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // The moment goes on without it.
  }
}

/** The sound of writing, for typing and for words that write themselves. */
export function playWriting(by: 'user' | 'jar' = 'user'): void {
  const now = Date.now();
  if (now - lastWriting < PENCIL_EVERY_MS) return;
  lastWriting = now;
  // Never the same one twice in a row.
  lastPencil = (lastPencil + 1 + Math.floor(Math.random() * (PENCIL.length - 1))) % PENCIL.length;
  playSound(PENCIL[lastPencil], by === 'user' ? 1 : ITS_OWN_HAND);
}
