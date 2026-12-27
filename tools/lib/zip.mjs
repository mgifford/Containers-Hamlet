/*
 * A plain ZIP file from a list of [name, text]. The date inside is fixed, so
 * the same files always give the same archive.
 *
 * Code licence: AGPL-3.0-or-later.
 */
import { crc32, deflateRawSync } from 'node:zlib';

export function toZip(files) {
  const parts = [], index = [];
  let at = 0;
  const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  files.forEach(([name, content]) => {
    const raw = Buffer.from(content), data = deflateRawSync(raw, { level: 9 }), file = Buffer.from(name), meta = Buffer.alloc(26);
    meta.writeUInt16LE(20, 0); meta.writeUInt16LE(0x800, 2); meta.writeUInt16LE(8, 4); meta.writeUInt16LE(0, 6); meta.writeUInt16LE(DATE, 8);
    meta.writeUInt32LE(crc32(raw), 10); meta.writeUInt32LE(data.length, 14); meta.writeUInt32LE(raw.length, 18); meta.writeUInt16LE(file.length, 22); meta.writeUInt16LE(0, 24);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), meta, file, data]);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), meta, tail, file]));
    parts.push(local); at += local.length;
  });
  const dir = Buffer.concat(index), end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
