/**
 * The app's small sounds. Only things have one: paper, glass, wax, a lid. Buttons and tabs are silent.
 * All of them were synthesised for this app, so there is nothing to license. Sound is decoration: it is
 * barely there, vibration carries the moment, it can be turned off in Settings, and a failure here never
 * interrupts anything.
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

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let on = false;
let use: AudioUse = 'sounds';
let lastWriting = 0;
let lastPencil = 0;

/** The one sound that can be heard now, and when it will be over. */
let heard: { player: AudioPlayer; began: number; ends: number } | null = null;
/** Small sounds that wait for silence. The others take over from whatever is sounding. */
const BACKGROUND: SoundName[] = ['slide', 'bend', 'tap', ...PENCIL];
/** Two things that happen at the same moment make one sound. */
const SAME_MOMENT_MS = 110;
const FADE_STEPS = [0.5, 0.2, 0];

/** Lets a sound go without the click of cutting it off. */
function fadeOut(player: AudioPlayer): void {
  const from = player.volume;
  FADE_STEPS.forEach((share, i) =>
    setTimeout(() => {
      // It may have been started again in the meantime.
      if (heard?.player === player) return;
      player.volume = from * share;
      if (share === 0) player.pause();
    }, i * 16),
  );
}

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

/** Only one sound is ever heard at a time. */
export function playSound(name: SoundName, volume = 1): void {
  if (!on || use !== 'sounds') return;
  try {
    const player = playerFor(name);
    const now = Date.now();
    if (heard && now < heard.ends) {
      if (BACKGROUND.includes(name) || now - heard.began < SAME_MOMENT_MS) return;
      if (heard.player !== player) {
        const before = heard.player;
        heard = null;
        fadeOut(before);
      }
    }
    heard = { player, began: now, ends: now + (player.duration || 0.4) * 1000 };
    player.volume = volume;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // The moment goes on without it.
  }
}

/** The sound of the user's own writing. Words that write themselves are silent. */
export function playWriting(): void {
  const now = Date.now();
  if (now - lastWriting < PENCIL_EVERY_MS) return;
  lastWriting = now;
  // Never the same one twice in a row.
  lastPencil = (lastPencil + 1 + Math.floor(Math.random() * (PENCIL.length - 1))) % PENCIL.length;
  playSound(PENCIL[lastPencil]);
}
