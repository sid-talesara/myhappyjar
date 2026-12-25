import { checkPin, clearPin, savePin } from './pin';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockStore.set(key, value),
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));

beforeEach(async () => {
  await clearPin();
  await savePin('1234');
});

it('accepts the right PIN and rejects a wrong one', async () => {
  expect(await checkPin('1234')).toEqual({ ok: true });
  expect(await checkPin('0000')).toEqual({ ok: false, waitSeconds: 0 });
});

it('makes the user wait after five wrong tries, even with the right PIN', async () => {
  const now = 1_000_000;
  for (let i = 0; i < 5; i++) await checkPin('0000', now);
  expect(await checkPin('1234', now + 10_000)).toEqual({ ok: false, waitSeconds: 20 });
  expect(await checkPin('1234', now + 31_000)).toEqual({ ok: true });
});

it('rejects everything once the PIN is cleared', async () => {
  await clearPin();
  expect((await checkPin('1234')).ok).toBe(false);
});
