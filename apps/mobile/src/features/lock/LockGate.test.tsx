import React from 'react';
import { AppState, BackHandler, Text, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import { LockGate } from './LockGate';

const mockPreferences = { app_lock_enabled: 1, biometric_enabled: 1 };
const mockAuthenticate = jest.fn();
const mockHide = jest.fn();
const mockSlip = jest.fn();
let mockLevel = 3;

jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2 },
  SecurityLevel: { NONE: 0 },
  supportedAuthenticationTypesAsync: async () => [1],
  getEnrolledLevelAsync: async () => mockLevel,
  authenticateAsync: () => mockAuthenticate(),
}));
jest.mock('@myhappyjar/core', () => ({
  PreferencesRepository: class {
    get = () => mockPreferences;
    update = (input: object) => Object.assign(mockPreferences, input);
  },
}));
jest.mock('@myhappyjar/ui', () => {
  const { Pressable, Text: Words } = jest.requireActual('react-native');
  return {
    colors: {},
    Sketch: () => null,
    Text: Words,
    Press: Pressable,
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => <Words onPress={onPress}>{label}</Words>,
  };
});
jest.mock('react-native-screens', () => ({ FullWindowOverlay: jest.requireActual('react-native').View }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: jest.requireActual('react-native').View },
  FadeOut: { duration: () => undefined },
}));
jest.mock('../../theme/motion', () => ({ SWAP_MS: 0 }));
jest.mock('../../providers/DbProvider', () => ({ useDb: () => ({}) }));
jest.mock('../../db/changes', () => ({ notifyDataChanged: () => {}, useDataVersion: () => 0 }));
jest.mock('../../components/Slip', () => ({ showSlip: (...words: unknown[]) => mockSlip(...words) }));
jest.mock('../../services/arrival', () => ({ arrived: () => {} }));
jest.mock('../../services/erase', () => ({ eraseEverything: async () => {} }));
jest.mock('../../services/recents', () => ({ hideFromRecents: (hidden: boolean) => mockHide(hidden) }));
jest.mock('./pin', () => ({ PIN_LENGTH: 4, checkPin: jest.fn(), clearPin: async () => {} }));
jest.mock('./PinPad', () => ({ PinPad: () => null }));

const CLOSED = 'Your jar is closed.';
const listeners = new Set<(state: AppStateStatus) => void>();
let now = 1_000_000;

const settle = () => act(async () => void (await new Promise((done) => setImmediate(done))));
const go = async (...states: AppStateStatus[]) => {
  for (const state of states) {
    AppState.currentState = state;
    act(() => listeners.forEach((listener) => listener(state)));
  }
  await settle();
};
const open = async () => {
  const screen = render(
    <LockGate>
      <Text>notes</Text>
    </LockGate>,
  );
  await settle();
  return screen;
};

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockPreferences, { app_lock_enabled: 1, biometric_enabled: 1 });
  mockLevel = 3;
  now = 1_000_000;
  AppState.currentState = 'active';
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: () => {} });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    const heard = listener as (state: AppStateStatus) => void;
    listeners.add(heard);
    return { remove: () => listeners.delete(heard) } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

it('asks at once and opens when the phone knows the user', async () => {
  mockAuthenticate.mockResolvedValue({ success: true });
  const screen = await open();
  expect(mockAuthenticate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(CLOSED)).toBeNull();
  expect(mockHide).toHaveBeenLastCalledWith(true);
});

it('opens when the app is mounted again while the phone is still asking', async () => {
  let answer = (_: object) => {};
  mockAuthenticate.mockReturnValue(new Promise((done) => (answer = done)));
  (await open()).unmount();
  const screen = await open();
  expect(screen.getByText(CLOSED)).toBeTruthy();
  answer({ success: true });
  await settle();
  expect(mockAuthenticate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(CLOSED)).toBeNull();
});

it('stays closed after a refusal, and does not ask again until the user does', async () => {
  mockAuthenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
  const screen = await open();
  // The question itself takes an iPhone app out of the front for a moment.
  await go('inactive', 'active');
  expect(screen.getByText(CLOSED)).toBeTruthy();
  expect(mockAuthenticate).toHaveBeenCalledTimes(1);

  mockAuthenticate.mockResolvedValue({ success: true });
  fireEvent.press(screen.getByText(/^Open with/));
  await settle();
  expect(screen.queryByText(CLOSED)).toBeNull();
});

it('asks again when the user left and came back to the closed jar', async () => {
  mockAuthenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
  await open();
  await go('background', 'active');
  expect(mockAuthenticate).toHaveBeenCalledTimes(2);
});

it('locks again after half a minute away, and not before', async () => {
  mockAuthenticate.mockResolvedValue({ success: true });
  const screen = await open();
  mockAuthenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
  await go('background');
  now += 20_000;
  await go('active');
  expect(screen.queryByText(CLOSED)).toBeNull();
  await go('background');
  now += 31_000;
  await go('active');
  expect(screen.getByText(CLOSED)).toBeTruthy();
});

it('opens and turns itself off only when the phone has no screen lock left', async () => {
  mockAuthenticate.mockResolvedValue({ success: false, error: 'not_enrolled' });
  const closed = await open();
  expect(closed.getByText(CLOSED)).toBeTruthy();
  closed.unmount();

  mockLevel = 0;
  const screen = await open();
  expect(screen.queryByText(CLOSED)).toBeNull();
  expect(mockPreferences).toEqual({ app_lock_enabled: 0, biometric_enabled: 0 });
  expect(mockSlip).toHaveBeenCalledTimes(1);
});
