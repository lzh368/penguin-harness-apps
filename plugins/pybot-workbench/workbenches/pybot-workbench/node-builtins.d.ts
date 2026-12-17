// Minimal Node built-in declarations so the workbench type-checks cleanly both inside
// penguin-harness-apps (with @types/node) and when loaded by a PenguinHarness host
// (which compiles workbenches without @types/node).

type Bytes = Uint8Array & { toString(encoding?: string): string };

declare module "node:child_process" {
  type ReadableStream = {
    on(event: "data", listener: (chunk: Bytes) => void): void;
  };
  type WritableStream = {
    write(chunk: string | Uint8Array): boolean;
    end(chunk?: string | Uint8Array): void;
    on(event: "error", listener: (error: Error) => void): void;
  };
  type SpawnedProc = {
    stdin: WritableStream | null;
    stdout: ReadableStream | null;
    stderr: ReadableStream | null;
    on(event: "error", listener: (error: Error) => void): void;
    on(event: "close", listener: (code: number | null) => void): void;
    kill(signal?: string): boolean;
  };
  export function spawn(
    command: string,
    args: readonly string[],
    options?: {
      cwd?: string;
      env?: Record<string, string | undefined>;
      stdio?: readonly (string | number)[];
    },
  ): SpawnedProc;
}

declare module "node:fs/promises" {
  export type DirEntry = {
    name: string;
    isDirectory(): boolean;
    isFile(): boolean;
    isSymbolicLink(): boolean;
  };
  export function mkdir(
    path: string,
    options?: { recursive?: boolean },
  ): Promise<string | undefined>;
  export function mkdtemp(prefix: string): Promise<string>;
  export function readFile(path: string): Promise<Bytes>;
  export function readFile(path: string, encoding: "utf8"): Promise<string>;
  export function readdir(
    path: string,
    options: { withFileTypes: true },
  ): Promise<DirEntry[]>;
  export function realpath(path: string): Promise<string>;
  export function rm(
    path: string,
    options?: { recursive?: boolean; force?: boolean },
  ): Promise<void>;
  export function stat(path: string): Promise<{
    isFile(): boolean;
    isDirectory(): boolean;
    size: number;
    mtimeMs: number;
  }>;
  export function lstat(path: string): Promise<{
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
    size: number;
    mtimeMs: number;
  }>;
  export function writeFile(
    path: string,
    data: string | Uint8Array,
    options?: { flag?: string },
  ): Promise<void>;
  export function rename(oldPath: string, newPath: string): Promise<void>;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:path" {
  type PathLike = {
    join(...parts: string[]): string;
    resolve(...parts: string[]): string;
    dirname(path: string): string;
    basename(path: string, extension?: string): string;
    extname(path: string): string;
    relative(from: string, to: string): string;
    isAbsolute(path: string): boolean;
    readonly sep: string;
  };
  const path: PathLike & { readonly posix: PathLike };
  export default path;
}

declare module "node:crypto" {
  export function randomUUID(): string;
  export function createHash(algorithm: string): {
    update(data: string | Uint8Array): { digest(encoding: "hex"): string };
  };
}

declare module "node:url" {
  export function fileURLToPath(url: string): string;
}

declare module "node:zlib" {
  export function deflateRawSync(
    data: Uint8Array,
    options?: { level?: number },
  ): Bytes;
  export function inflateRawSync(
    data: Uint8Array,
    options?: { maxOutputLength?: number },
  ): Bytes;
}
