/**
 * Reads and writes ordinary .zip files without loading them into memory, so a year of
 * photos can be backed up on a small phone. Entries are stored, not compressed: photos
 * and recordings already are.
 */

/** The part of expo-file-system's FileHandle used here. */
export interface RandomAccess {
  offset: number | null;
  readonly size: number | null;
  readBytes(length: number): Uint8Array;
  writeBytes(bytes: Uint8Array): void;
  close(): void;
}

export interface ZipEntry {
  name: string;
  size: number;
  crc: number;
  headerOffset: number;
}

const CHUNK = 1024 * 1024;
const MAX_SIZE = 0xffffffff;
const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_RECORD = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
const UTF8_NAMES = 0x0800;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function updateCrc(crc: number, bytes: Uint8Array): number {
  let c = ~crc;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

/** Lets the screen redraw between chunks. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Copies `size` bytes in pieces and returns their checksum. */
async function pump(from: RandomAccess, size: number, write: (bytes: Uint8Array) => void): Promise<number> {
  let crc = 0;
  let left = size;
  while (left > 0) {
    const bytes = from.readBytes(Math.min(CHUNK, left));
    if (bytes.length === 0) throw new Error('The file ended early');
    crc = updateCrc(crc, bytes);
    write(bytes);
    left -= bytes.length;
    await breathe();
  }
  return crc;
}

function localHeader(name: Uint8Array, size: number, crc: number): Uint8Array {
  const bytes = new Uint8Array(LOCAL_SIZE + name.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, LOCAL_HEADER, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, UTF8_NAMES, true);
  view.setUint16(12, 0x21, true); // 1 January 1980, the earliest date a zip can hold
  view.setUint32(14, crc, true);
  view.setUint32(18, size, true);
  view.setUint32(22, size, true);
  view.setUint16(26, name.length, true);
  bytes.set(name, LOCAL_SIZE);
  return bytes;
}

export class ZipWriter {
  private entries: (ZipEntry & { encoded: Uint8Array })[] = [];
  private position = 0;

  constructor(private out: RandomAccess) {}

  private append(bytes: Uint8Array) {
    if (this.position + bytes.length > MAX_SIZE) throw new Error('The backup is larger than a zip file can hold');
    this.out.writeBytes(bytes);
    this.position += bytes.length;
  }

  addBytes(name: string, bytes: Uint8Array) {
    const encoded = new TextEncoder().encode(name);
    const crc = updateCrc(0, bytes);
    this.entries.push({ name, encoded, size: bytes.length, crc, headerOffset: this.position });
    this.append(localHeader(encoded, bytes.length, crc));
    this.append(bytes);
  }

  async addFile(name: string, source: RandomAccess) {
    const encoded = new TextEncoder().encode(name);
    const size = source.size ?? 0;
    const headerOffset = this.position;
    this.append(localHeader(encoded, size, 0));
    const crc = await pump(source, size, (bytes) => this.append(bytes));
    // The checksum is only known now, so go back and fill it in.
    this.out.offset = headerOffset;
    this.out.writeBytes(localHeader(encoded, size, crc));
    this.out.offset = this.position;
    this.entries.push({ name, encoded, size, crc, headerOffset });
  }

  finish() {
    const start = this.position;
    for (const { encoded, size, crc, headerOffset } of this.entries) {
      const bytes = new Uint8Array(CENTRAL_SIZE + encoded.length);
      const view = new DataView(bytes.buffer);
      view.setUint32(0, CENTRAL_HEADER, true);
      view.setUint16(4, 20, true);
      // From here the fields repeat the local header.
      bytes.set(localHeader(encoded, size, crc).subarray(4, LOCAL_SIZE), 6);
      view.setUint32(42, headerOffset, true);
      bytes.set(encoded, CENTRAL_SIZE);
      this.append(bytes);
    }
    const end = new Uint8Array(END_SIZE);
    const view = new DataView(end.buffer);
    view.setUint32(0, END_RECORD, true);
    view.setUint16(8, this.entries.length, true);
    view.setUint16(10, this.entries.length, true);
    view.setUint32(12, this.position - start, true);
    view.setUint32(16, start, true);
    this.append(end);
  }
}

export class ZipReader {
  readonly entries = new Map<string, ZipEntry>();

  constructor(private file: RandomAccess) {
    const size = file.size ?? 0;
    const tail = this.read(Math.max(0, size - END_SIZE - 0xffff), Math.min(size, END_SIZE + 0xffff));
    const tailView = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
    let end = tail.length - END_SIZE;
    while (end >= 0 && tailView.getUint32(end, true) !== END_RECORD) end--;
    if (end < 0) throw new Error('Not a zip file');

    const count = tailView.getUint16(end + 10, true);
    const directory = this.read(tailView.getUint32(end + 16, true), tailView.getUint32(end + 12, true));
    const view = new DataView(directory.buffer, directory.byteOffset, directory.byteLength);
    let at = 0;
    for (let i = 0; i < count; i++) {
      if (view.getUint32(at, true) !== CENTRAL_HEADER) throw new Error('Damaged zip file');
      const nameLength = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(directory.subarray(at + CENTRAL_SIZE, at + CENTRAL_SIZE + nameLength));
      // Someone may have unpacked the backup and zipped it again with compression.
      if (view.getUint16(at + 10, true) === 0) {
        this.entries.set(name, {
          name,
          crc: view.getUint32(at + 16, true),
          size: view.getUint32(at + 24, true),
          headerOffset: view.getUint32(at + 42, true),
        });
      }
      at += CENTRAL_SIZE + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
  }

  private read(offset: number, length: number): Uint8Array {
    this.file.offset = offset;
    const bytes = this.file.readBytes(length);
    if (bytes.length < length) throw new Error('Damaged zip file');
    return bytes;
  }

  /** Copies an entry out, and fails if its contents do not match their checksum. */
  async extract(entry: ZipEntry, write: (bytes: Uint8Array) => void): Promise<void> {
    const header = this.read(entry.headerOffset, LOCAL_SIZE);
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
    if (view.getUint32(0, true) !== LOCAL_HEADER) throw new Error('Damaged zip file');
    this.file.offset = entry.headerOffset + LOCAL_SIZE + view.getUint16(26, true) + view.getUint16(28, true);
    const crc = await pump(this.file, entry.size, write);
    if (crc !== entry.crc) throw new Error(`${entry.name} is damaged`);
  }

  async text(entry: ZipEntry): Promise<string> {
    const bytes = new Uint8Array(entry.size);
    let at = 0;
    await this.extract(entry, (chunk) => {
      bytes.set(chunk, at);
      at += chunk.length;
    });
    return new TextDecoder().decode(bytes);
  }
}
