/// <reference types="node" />
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { File } from 'expo-file-system';
import { JarRepository, NoteRepository, runMigrations } from '@myhappyjar/core';
import { createTestDb } from '@myhappyjar/core/src/repositories/testDb';
import { readBackup, writeBackup } from './backup';

jest.mock('@react-native-documents/picker', () => ({}));

/** expo-file-system's File and Directory over real files, with one folder per pretend phone. */
let mockPhone = '';
jest.mock('expo-file-system', () => {
  const fs = jest.requireActual('fs');
  const path = jest.requireActual('path');
  class Directory {
    path: string;
    constructor(...parts: { path?: string }[]) {
      this.path = path.join(...parts.map((part) => part.path ?? part));
    }
    get exists() {
      return fs.existsSync(this.path);
    }
    create() {
      fs.mkdirSync(this.path, { recursive: true });
    }
  }
  class File extends Directory {
    get name() {
      return path.basename(this.path);
    }
    create() {
      fs.writeFileSync(this.path, '', { flag: 'wx' });
    }
    delete() {
      fs.rmSync(this.path);
    }
    open() {
      const fd = fs.openSync(this.path, 'r+');
      const handle = {
        offset: 0,
        get size() {
          return fs.fstatSync(fd).size;
        },
        readBytes(length: number) {
          const bytes = new Uint8Array(length);
          const count = fs.readSync(fd, bytes, 0, length, handle.offset);
          handle.offset += count;
          return bytes.slice(0, count);
        },
        writeBytes(bytes: Uint8Array) {
          handle.offset += fs.writeSync(fd, bytes, 0, bytes.length, handle.offset);
        },
        close: () => fs.closeSync(fd),
      };
      return handle;
    }
  }
  return {
    File,
    Directory,
    Paths: {
      get document() {
        return new Directory({ path: mockPhone });
      },
    },
  };
});

const folders: string[] = [];
function newPhone() {
  mockPhone = mkdtempSync(join(tmpdir(), 'jar-phone-'));
  folders.push(mockPhone);
  const db = createTestDb();
  runMigrations(db);
  const jar = new JarRepository(db).openYear(2026);
  const notes = new NoteRepository(db);
  return { db, folder: mockPhone, notes, jarId: jar.id };
}
const mediaIn = (folder: string) => (existsSync(join(folder, 'media')) ? readdirSync(join(folder, 'media')) : []);

afterAll(() => folders.forEach((folder) => rmSync(folder, { recursive: true })));

async function backupWithPhoto() {
  const phone = newPhone();
  const media = new (jest.requireMock('expo-file-system').Directory)({ path: join(phone.folder, 'media') });
  media.create();
  writeFileSync(join(phone.folder, 'media/1-photo.jpg'), 'a sunny day');
  phone.notes.create({
    jar_id: phone.jarId,
    date_key: '2026-06-01',
    text: 'Beach',
    color: 'dusk',
    image_uri: '1-photo.jpg',
    audio_uri: '1-lost.m4a',
  });
  const file = new File(join(phone.folder, 'backup.zip'));
  await writeBackup(phone.db, file, new Date());
  return { file, path: join(phone.folder, 'backup.zip') };
}

it('carries notes and photos to a new phone', async () => {
  const { file } = await backupWithPhoto();
  const next = newPhone();
  expect(await readBackup(next.db, file)).toEqual({ added: 1, alreadyHere: 0 });

  const note = next.notes.getByDateKey('2026-06-01')!;
  expect(note.text).toBe('Beach');
  expect(readFileSync(join(next.folder, 'media', note.image_uri!), 'utf8')).toBe('a sunny day');
  expect(note.audio_uri).toBeNull(); // The recording was already missing on the old phone.

  expect(await readBackup(next.db, file)).toEqual({ added: 0, alreadyHere: 1 });
  expect(mediaIn(next.folder)).toHaveLength(1);
});

it('carries a photo once when an earlier version shares it', async () => {
  const phone = newPhone();
  const media = new (jest.requireMock('expo-file-system').Directory)({ path: join(phone.folder, 'media') });
  media.create();
  writeFileSync(join(phone.folder, 'media/1-photo.jpg'), 'a sunny day');
  const note = phone.notes.create({
    jar_id: phone.jarId,
    date_key: '2026-06-01',
    text: 'Beach',
    color: 'dusk',
    image_uri: '1-photo.jpg',
  });
  phone.notes.update(note.id, { text: 'Beach, and ice cream' }, new Date(Date.now() + 3_600_000));
  const file = new File(join(phone.folder, 'backup.zip'));
  await writeBackup(phone.db, file, new Date());

  const next = newPhone();
  await readBackup(next.db, file);
  const restored = next.notes.getByDateKey('2026-06-01')!;
  const [earlier] = next.notes.versions(restored.id);
  expect(earlier.text).toBe('Beach');
  expect(earlier.image_uri).toBe(restored.image_uri);
  expect(mediaIn(next.folder)).toEqual([restored.image_uri]);
});

it('leaves nothing behind when the file is damaged', async () => {
  const { file, path } = await backupWithPhoto();
  const bytes = readFileSync(path);
  bytes[bytes.indexOf('a sunny day')] ^= 1;
  writeFileSync(path, bytes);

  const next = newPhone();
  await expect(readBackup(next.db, file)).rejects.toThrow('damaged');
  expect(next.notes.listAll()).toEqual([]);
  expect(mediaIn(next.folder)).toEqual([]);
});

it('says so when the file is something else', async () => {
  const { file, path } = await backupWithPhoto();
  writeFileSync(path, 'holiday photos');
  await expect(readBackup(newPhone().db, file)).rejects.toMatchObject({ reason: 'not-a-backup' });
});
