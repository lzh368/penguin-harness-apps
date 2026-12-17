// Read Buffer off globalThis so the workbench compiles strictly both with and without @types/node.

export type Bytes = Uint8Array & { toString(encoding?: string): string };

export type BufferLike = {
  from(value: string, encoding?: string): Bytes;
  from(value: Uint8Array): Bytes;
  alloc(size: number): Bytes;
  byteLength(value: string | Uint8Array): number;
  concat(parts: readonly Uint8Array[]): Bytes;
};

export const Buffer: BufferLike = (
  globalThis as unknown as { Buffer: BufferLike }
).Buffer;
