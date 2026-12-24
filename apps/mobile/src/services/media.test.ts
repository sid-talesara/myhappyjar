import { deleteTemporary, persistMedia } from './media';

const mockDeleted: string[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///data/files' },
  Directory: jest.fn(() => ({ exists: true })),
  File: jest.fn((uri: string, name?: string) => ({
    name,
    exists: true,
    extension: '.jpg',
    copy: jest.fn(),
    delete: () => mockDeleted.push(uri),
  })),
}));

beforeEach(() => {
  mockDeleted.length = 0;
});

it('keeps the original when copying, so a failed save can be retried', () => {
  expect(persistMedia('file:///data/cache/picked.jpg')).toMatch(/^\d+-\w+\.jpg$/);
  expect(mockDeleted).toEqual([]);
});

it('cleans up working copies on both platforms, and nothing else', () => {
  deleteTemporary('file:///data/user/0/app/cache/picked.jpg');
  deleteTemporary('file:///var/mobile/app/Library/Caches/ExpoAudio/clip.m4a');
  deleteTemporary('file:///private/var/mobile/app/tmp/ReactNative/page.jpg');
  expect(mockDeleted).toHaveLength(3);

  deleteTemporary('1766570000000-abc123.jpg');
  deleteTemporary('file:///var/mobile/Documents/media/kept.jpg');
  deleteTemporary(null);
  expect(mockDeleted).toHaveLength(3);
});
