/// <reference types="node" />
import { execFileSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ZipReader, ZipWriter, type RandomAccess } from './zip';

class MemoryFile implements RandomAccess {
  offset = 0;
  constructor(public data: Uint8Array = new Uint8Array(0)) {}
  get size() {
    return this.data.length;
  }
  readBytes(length: number) {
    const bytes = this.data.slice(this.offset, this.offset + length);
    this.offset += bytes.length;
    return bytes;
  }
  writeBytes(bytes: Uint8Array) {
    const end = this.offset + bytes.length;
    if (end > this.data.length) {
      const grown = new Uint8Array(end);
      grown.set(this.data);
      this.data = grown;
    }
    this.data.set(bytes, this.offset);
    this.offset = end;
  }
  close() {}
}

// Larger than one chunk, so copying in pieces is covered.
const PHOTO = Uint8Array.from({ length: 1_300_000 }, (_, i) => (i * 31 + (i >> 8)) & 255);
const TEXT = '{"text":"Café 🌻"}';

async function sample() {
  const file = new MemoryFile();
  const zip = new ZipWriter(file);
  zip.addBytes('my-happy-jar.json', new TextEncoder().encode(TEXT));
  await zip.addFile('media/photo.jpg', new MemoryFile(PHOTO));
  await zip.addFile('media/empty.m4a', new MemoryFile());
  zip.finish();
  return file;
}

it('reads back what it wrote', async () => {
  const zip = new ZipReader(await sample());
  expect([...zip.entries.keys()]).toEqual(['my-happy-jar.json', 'media/photo.jpg', 'media/empty.m4a']);
  expect(await zip.text(zip.entries.get('my-happy-jar.json')!)).toBe(TEXT);
  const out = new MemoryFile();
  await zip.extract(zip.entries.get('media/photo.jpg')!, (bytes) => out.writeBytes(bytes));
  expect(Buffer.compare(Buffer.from(out.data), Buffer.from(PHOTO))).toBe(0);
});

it('notices damage', async () => {
  const file = await sample();
  file.data[600_000] ^= 1;
  const zip = new ZipReader(file);
  await expect(zip.extract(zip.entries.get('media/photo.jpg')!, () => {})).rejects.toThrow('damaged');
  expect(() => new ZipReader(new MemoryFile(file.data.slice(0, 900_000)))).toThrow('Not a zip file');
  expect(() => new ZipReader(new MemoryFile())).toThrow('Not a zip file');
});

it('makes files that other zip tools accept', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'jar-zip-'));
  try {
    const path = join(folder, 'backup.zip');
    writeFileSync(path, (await sample()).data);
    execFileSync('python3', ['-m', 'zipfile', '-e', path, folder]);
    expect(readFileSync(join(folder, 'my-happy-jar.json'), 'utf8')).toBe(TEXT);
    expect(Buffer.compare(readFileSync(join(folder, 'media/photo.jpg')), Buffer.from(PHOTO))).toBe(0);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
