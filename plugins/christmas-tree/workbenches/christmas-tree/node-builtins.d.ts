// Minimal Node built-in declarations for standalone workbench compilation without @types/node.
type Bytes = Uint8Array & { toString(encoding?: string): string };

declare module "node:child_process" {
  type Stream = { on(event: "data", listener: (chunk: Bytes) => void): void };
  export type Child = {
    stdout: Stream | null;
    stderr: Stream | null;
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
  ): Child;
}

declare module "node:crypto" {
  export function randomUUID(): string;
}

declare module "node:fs/promises" {
  export function mkdir(
    path: string,
    options?: { recursive?: boolean },
  ): Promise<string | undefined>;
  export function readFile(path: string): Promise<Bytes>;
  export function readdir(path: string): Promise<string[]>;
  export function rename(oldPath: string, newPath: string): Promise<void>;
  export function rm(
    path: string,
    options?: { recursive?: boolean; force?: boolean },
  ): Promise<void>;
  export function writeFile(
    path: string,
    data: string | Uint8Array,
  ): Promise<void>;
}

declare module "node:http" {
  export type IncomingMessage = {
    url?: string;
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
    on(event: "data", listener: (chunk: Bytes) => void): IncomingMessage;
    on(event: "end", listener: () => void): IncomingMessage;
    on(event: "error", listener: (err: Error) => void): IncomingMessage;
  };
  export type ServerResponse = {
    writeHead(statusCode: number, headers?: Record<string, string>): void;
    end(data?: string | Uint8Array): void;
  };
  export type AddressInfo = {
    port: number;
  };
  export type Server = {
    listen(port: number, host: string, listeningListener?: () => void): Server;
    address(): AddressInfo | string | null;
    close(callback?: (err?: Error) => void): Server;
    on(event: "error", listener: (err: Error) => void): Server;
  };
  export function createServer(
    requestListener: (req: IncomingMessage, res: ServerResponse) => void,
  ): Server;
}

declare module "node:path" {
  export function dirname(p: string): string;
  export function resolve(...parts: string[]): string;
  export function join(...parts: string[]): string;
}

declare module "node:url" {
  export function fileURLToPath(url: string): string;
}
