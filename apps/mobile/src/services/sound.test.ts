let mockSilent = false;
jest.mock('expo', () => ({ requireOptionalNativeModule: () => ({ isSilent: () => mockSilent }) }));

type Player = { volume: number; play: jest.Mock; seekTo: jest.Mock };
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

const played = () => players.map(({ play }) => play.mock.calls.length);
const total = () => played().reduce((sum, calls) => sum + calls, 0);

describe('sounds', () => {
  beforeEach(() => {
    setSoundOn(true);
    players.forEach(({ play }) => play.mockClear());
  });

  it('never plays the same take twice in a row', () => {
    let before = played();
    let last = -1;
    for (let i = 0; i < 30; i++) {
      playSound('land');
      const now = played();
      const take = now.findIndex((calls, player) => calls > before[player]);
      expect(take).not.toBe(last);
      last = take;
      before = now;
    }
    expect(total()).toBe(30);
  });

  it('is silent when it is turned off', () => {
    setSoundOn(false);
    playSound('land');
    expect(total()).toBe(0);
  });

  it('stays quiet while the phone is on silent', () => {
    mockSilent = true;
    playSound('land');
    expect(total()).toBe(0);
    mockSilent = false;
    playSound('land');
    expect(total()).toBe(1);
  });
});
