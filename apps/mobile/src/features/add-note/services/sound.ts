/** Plays the app's short sounds. Callers pass preferences.sound_enabled. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  paperFold: require('../../../../assets/sounds/paper-fold.wav'),
  glassContact: require('../../../../assets/sounds/glass-contact.wav'),
  lamp: require('../../../../assets/sounds/lamp.wav'),
  lid: require('../../../../assets/sounds/lid.wav'),
  seal: require('../../../../assets/sounds/seal.wav'),
};

const players: Partial<Record<keyof typeof SOURCES, AudioPlayer>> = {};

export type SoundName = keyof typeof SOURCES;

async function play(name: SoundName): Promise<void> {
  try {
    // Respect the ring/silent switch, and never interrupt the user's own music.
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    const player = (players[name] ??= createAudioPlayer(SOURCES[name]));
    await player.seekTo(0);
    player.play();
  } catch {
    // Sound is decoration. A failure here must not interrupt saving.
  }
}

export async function playSound(name: SoundName, enabled: boolean): Promise<void> {
  if (enabled) await play(name);
}
