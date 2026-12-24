import { requireOptionalNativeModule } from 'expo';
import * as ImagePicker from 'expo-image-picker';
import { deleteTemporary } from './media';

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('./media', () => ({ deleteTemporary: jest.fn() }));

const shrink = jest.fn();
const chosen = { canceled: false, assets: [{ uri: 'file:///cache/huge.jpg' }] };

/** The service looks for the native part once, when it is loaded. */
function load(onAndroid: boolean): typeof import('./pickPhoto') {
  jest.mocked(requireOptionalNativeModule).mockReturnValue(onAndroid ? { shrink } : null);
  let loaded!: typeof import('./pickPhoto');
  jest.isolateModules(() => {
    loaded = require('./pickPhoto');
  });
  return loaded;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue(chosen as never);
});

it('never lets the picker open the whole photo on Android, and keeps only the small copy', async () => {
  shrink.mockResolvedValue('file:///cache/small.jpg');
  await expect(load(true).pickPhoto(0.7)).resolves.toBe('file:///cache/small.jpg');
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ quality: 1 }));
  expect(deleteTemporary).toHaveBeenCalledWith('file:///cache/huge.jpg');
});

it('clears the copy of a photo that cannot be read', async () => {
  shrink.mockRejectedValue(new Error('unreadable'));
  await expect(load(true).pickPhoto(0.7)).rejects.toThrow('unreadable');
  expect(deleteTemporary).toHaveBeenCalledWith('file:///cache/huge.jpg');
});

it('takes the photo from the picker as it is elsewhere, and nothing when none was chosen', async () => {
  await expect(load(false).pickPhoto(0.7)).resolves.toBe('file:///cache/huge.jpg');
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ quality: 0.7 }));
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null } as never);
  await expect(load(false).pickPhoto(0.7)).resolves.toBeNull();
});
