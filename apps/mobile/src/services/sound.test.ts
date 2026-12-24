type Player = { duration: number; volume: number; play: jest.Mock; pause: jest.Mock; seekTo: jest.Mock };
const players: Player[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  createAudioPlayer: jest.fn(() => {
    const player = {
      duration: 0.4,
      volume: 1,
      play: jest.fn(),
      pause: jest.fn(),
      seekTo: jest.fn(() => Promise.resolve()),
    };
    players.push(player);
    return player;
  }),
}));

import { playSound, setSoundOn } from './sound';

const played = () => players.reduce((sum, { play }) => sum + play.mock.calls.length, 0);

describe('sounds', () => {
  let minute = 0;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(++minute * 60_000);
    setSoundOn(true);
    players.forEach(({ play, pause }) => [play, pause].forEach((mock) => mock.mockClear()));
  });
  afterEach(() => jest.useRealTimers());

  it('makes one sound of two things that happen together', () => {
    playSound('crease3');
    jest.advanceTimersByTime(60);
    playSound('lidOff');
    expect(played()).toBe(1);
  });

  it('lets the last sound go when the next one begins', () => {
    playSound('crease1');
    jest.advanceTimersByTime(200);
    playSound('lidOff');
    jest.advanceTimersByTime(100);
    expect(played()).toBe(2);
    expect(players.filter(({ pause }) => pause.mock.calls.length > 0)).toHaveLength(1);
  });

  it('keeps the small sounds for when it is quiet', () => {
    playSound('pile');
    jest.advanceTimersByTime(200);
    playSound('slide');
    expect(played()).toBe(1);
    jest.advanceTimersByTime(300);
    playSound('slide');
    expect(played()).toBe(2);
  });

  it('is silent when it is turned off', () => {
    setSoundOn(false);
    playSound('glass');
    expect(played()).toBe(0);
  });
});
