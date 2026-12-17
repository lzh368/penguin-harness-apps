/// <reference path="./node-builtins.d.ts" />
// Zero-dependency ZIP builder and reader using node:zlib for bot package import/export.

import { deflateRawSync, inflateRawSync } from "node:zlib";
import { Buffer } from "./bytes.js";

export type ZipEntry = { path: string; data: Uint8Array };

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function u16(v: number): Uint8Array {
  const b = new Uint8Array(2);
  b[0] = v & 0xff;
  b[1] = (v >>> 8) & 0xff;
  return b;
}

function u32(v: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = v & 0xff;
  b[1] = (v >>> 8) & 0xff;
  b[2] = (v >>> 16) & 0xff;
  b[3] = (v >>> 24) & 0xff;
  return b;
}

function readU16(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}

function readU32(buf: Uint8Array, off: number): number {
  return (
    (buf[off] |
      (buf[off + 1] << 8) |
      (buf[off + 2] << 16) |
      (buf[off + 3] << 24)) >>>
    0
  );
}

export function buildZip(entries: readonly ZipEntry[]): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.path.replace(/\\/g, "/"), "utf8");
    const raw = entry.data;
    const deflated = deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : raw;
    const crc = crc32(raw);

    const localHeader = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(0x0800), // UTF-8 flag
      u16(method),
      u16(0),
      u16(0),
      u32(crc),
      u32(payload.length),
      u32(raw.length),
      u16(nameBytes.length),
      u16(0),
      nameBytes,
    ]);
    locals.push(localHeader, payload);

    const centralHeader = Buffer.concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0x0800),
      u16(method),
      u16(0),
      u16(0),
      u32(crc),
      u32(payload.length),
      u32(raw.length),
      u16(nameBytes.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      nameBytes,
    ]);
    centrals.push(centralHeader);
    offset += localHeader.length + payload.length;
  }

  const centralDir = Buffer.concat(centrals);
  const eocd = Buffer.concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);

  return Buffer.concat([...locals, centralDir, eocd]);
}

export function extractZip(
  archive: Uint8Array,
  limits: { maxEntries?: number; maxTotalBytes?: number } = {},
): ZipEntry[] {
  const maxEntries = limits.maxEntries ?? 400;
  const maxTotalBytes = limits.maxTotalBytes ?? 12 * 1024 * 1024;
  if (archive.length < 22) throw new Error("Invalid ZIP archive");

  // Locate End of Central Directory (EOCD) scanning backwards from the end,
  // verifying that the trailing comment length lands exactly at archive.length.
  let eocdOffset = -1;
  const minPos = Math.max(0, archive.length - 65557);
  for (let i = archive.length - 22; i >= minPos; i--) {
    if (readU32(archive, i) === 0x06054b50) {
      const commentLen = readU16(archive, i + 20);
      if (i + 22 + commentLen === archive.length) {
        eocdOffset = i;
        break;
      }
    }
  }
  if (eocdOffset < 0) throw new Error("ZIP EOCD signature not found");

  const entryCount = readU16(archive, eocdOffset + 10);
  const cdSize = readU32(archive, eocdOffset + 12);
  const cdOffset = readU32(archive, eocdOffset + 16);
  if (
    entryCount === 0xffff ||
    cdSize === 0xffffffff ||
    cdOffset === 0xffffffff
  ) {
    throw new Error("ZIP64 archives are not supported");
  }
  if (cdOffset + cdSize > eocdOffset) {
    throw new Error("Corrupt ZIP central directory bounds");
  }
  if (entryCount > maxEntries) {
    throw new Error(`ZIP has too many entries (${entryCount} > ${maxEntries})`);
  }

  const entries: ZipEntry[] = [];
  let cursor = cdOffset;
  let actualBytes = 0;

  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > eocdOffset || readU32(archive, cursor) !== 0x02014b50) {
      throw new Error("Corrupt ZIP central directory");
    }
    const method = readU16(archive, cursor + 10);
    const expectedCrc = readU32(archive, cursor + 16);
    const compSize = readU32(archive, cursor + 20);
    const uncompSize = readU32(archive, cursor + 24);
    const nameLen = readU16(archive, cursor + 28);
    const extraLen = readU16(archive, cursor + 30);
    const commentLen = readU16(archive, cursor + 32);
    const localOffset = readU32(archive, cursor + 42);
    if (
      compSize === 0xffffffff ||
      uncompSize === 0xffffffff ||
      localOffset === 0xffffffff
    ) {
      throw new Error("ZIP64 entries are not supported");
    }
    const nextCursor = cursor + 46 + nameLen + extraLen + commentLen;
    if (nextCursor > eocdOffset) {
      throw new Error("Truncated ZIP central directory entry");
    }
    const name = Buffer.from(
      archive.subarray(cursor + 46, cursor + 46 + nameLen),
    ).toString("utf8");
    cursor = nextCursor;

    if (name.endsWith("/")) continue;
    const remaining = maxTotalBytes - actualBytes;
    if (uncompSize > remaining) {
      throw new Error("ZIP uncompressed content exceeds safety limit");
    }
    if (
      localOffset + 30 > eocdOffset ||
      readU32(archive, localOffset) !== 0x04034b50
    ) {
      throw new Error(`Corrupt local header for ${name}`);
    }
    const lNameLen = readU16(archive, localOffset + 26);
    const lExtraLen = readU16(archive, localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    if (dataStart + compSize > eocdOffset) {
      throw new Error(`Truncated ZIP entry payload for ${name}`);
    }
    const compData = archive.subarray(dataStart, dataStart + compSize);

    let data: Uint8Array;
    if (method === 0) {
      if (compSize !== uncompSize) {
        throw new Error(`Stored ZIP entry size mismatch for ${name}`);
      }
      data = compData.slice();
    } else if (method === 8) {
      data = inflateRawSync(compData, { maxOutputLength: remaining });
    } else {
      throw new Error(
        `Unsupported ZIP compression method ${method} on ${name}`,
      );
    }
    if (data.length !== uncompSize) {
      throw new Error(`Decompressed size mismatch for ${name}`);
    }
    if (crc32(data) !== expectedCrc) {
      throw new Error(`CRC-32 checksum mismatch for ${name}`);
    }
    actualBytes += data.length;
    if (actualBytes > maxTotalBytes) {
      throw new Error("ZIP uncompressed content exceeds safety limit");
    }
    entries.push({ path: name, data });
  }

  return entries;
}
