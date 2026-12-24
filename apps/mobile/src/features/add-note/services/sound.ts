/** Plays the ritual's two short sounds. Callers pass preferences.sound_enabled. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOURCES = {
  paperFold: require('../../../../assets/sounds/paper-fold.wav'),
  glassContact: require('../../../../assets/sounds/glass-contact.wav'),
};

const players: Partial<Record<keyof typeof SOURCES, AudioPlayer>> = {};

async function play(name: keyof typeof SOURCES): Promise<void> {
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

export async function playPaperFoldSound(enabled: boolean): Promise<void> {
  if (enabled) await play('paperFold');
}

export async function playGlassContactSound(enabled: boolean): Promise<void> {
  if (enabled) await play('glassContact');
}
