/**
 * The app has three sounds: a note folding, a note landing, and the seal of a finished year giving
 * way. Everything else is silent, and is felt as a small vibration instead. All of them are low, soft
 * and very quiet, and were synthesised for this app, so there is nothing to license. They can be
 * turned off in Settings, and a failure here never interrupts anything.
 */
import { requireOptionalNativeModule } from 'expo';
import { createAudioPlayer, setAudioModeAsync, type AudioMode, type AudioPlayer } from 'expo-audio';

/** Android only: iPhones respect the silent switch by themselves. */
const ringer = requireOptionalNativeModule<{ isSilent(): boolean }>('Ringer');

/** What repeats has several takes, so that no two in a row are the same. */
const SOURCES = {
  fold: [
    require('../../assets/sounds/fold-1.wav'),
    require('../../assets/sounds/fold-2.wav'),
    require('../../assets/sounds/fold-3.wav'),
  ],
  land: [
    require('../../assets/sounds/land-1.wav'),
    require('../../assets/sounds/land-2.wav'),
    require('../../assets/sounds/land-3.wav'),
  ],
  seal: [require('../../assets/sounds/seal.wav')],
};

export type SoundName = keyof typeof SOURCES;

/** What the phone's audio is needed for. The app's own sounds are silent during the other two. */
export type AudioUse = 'sounds' | 'playback' | 'recording';

const MODES: Record<AudioUse, Partial<AudioMode>> = {
  // Respects the silent switch, and never interrupts the user's own music.
  sounds: { allowsRecording: false, playsInSilentMode: false, interruptionMode: 'mixWithOthers' },
  // A recording is something the user asked to hear, so it ignores the silent switch.
  playback: { allowsRecording: false, playsInSilentMode: true, interruptionMode: 'doNotMix' },
  recording: { allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix' },
};

const players: Partial<Record<SoundName, AudioPlayer[]>> = {};
const lastTake: Partial<Record<SoundName, number>> = {};
let on = false;
let use: AudioUse = 'sounds';

const playersFor = (name: SoundName) => (players[name] ??= SOURCES[name].map((source) => createAudioPlayer(source)));

/** Any take but the last one. */
function nextTake(name: SoundName, takes: number): number {
  const last = lastTake[name];
  const take =
    last === undefined || takes === 1
      ? Math.floor(Math.random() * takes)
      : (last + 1 + Math.floor(Math.random() * (takes - 1))) % takes;
  lastTake[name] = take;
  return take;
}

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
    (Object.keys(SOURCES) as SoundName[]).forEach(playersFor);
  } catch {
    // Tried again when the sound is needed.
  }
}

export function playSound(name: SoundName): void {
  if (!on || use !== 'sounds') return;
  try {
    if (ringer?.isSilent()) return;
    const takes = playersFor(name);
    const player = takes[nextTake(name, takes.length)];
    // Never quite as loud as the last time either.
    player.volume = 0.8 + Math.random() * 0.2;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // The moment goes on without it.
  }
}
