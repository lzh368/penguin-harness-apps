import { createHash, randomUUID } from "node:crypto";
// "fs/promises", not "node:fs/promises": other workbenches in this typecheck narrow the latter.
import * as fs from "fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  WorkbenchHost,
  WorkbenchPackage,
  WorkbenchRequest,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";

/**
 * Design Style Library: copies the style Skills this workbench carries into another Agent's
 * `agent_state/skills/<name>/`, the folder an Agent's Skills are read from at the start of each
 * model context. Installing is the copy; there is no host API for it and none is needed.
 *
 * The Skills sit under `styles/<name>/` beside this file, written there by the repository's
 * `build:desks` from `plugins/design-styles/skills/`. The host installs a workbench as text, so
 * a binary file travels as `<file>.b64` (base64) and is decoded back when it is copied.
 *
 * Every copy carries `.design-styles.json`: the package and a SHA-256 per file. A folder of the
 * same name without it is someone else's Skill, and one whose files no longer match it was
 * edited; either is replaced only when the person confirms it (`replace`). Uninstall removes only a
 * folder with the marker.
 */

const PACKAGE = "@penguinharness/design-styles";
const WORKBENCH_PACKAGE = "design-styles-workbench";
const MARKER = ".design-styles.json";
const ENCODED = ".b64";
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The ten styles in gallery order, with the labels the gallery shows. */
export const STYLES = [
  {
    name: "ui-style-linear",
    brand: "Linear",
    zh: "精密暗黑派",
    en: "Precision dark",
  },
  {
    name: "ui-style-vercel",
    brand: "Vercel",
    zh: "极致黑白派",
    en: "Pure monochrome",
  },
  {
    name: "ui-style-stripe",
    brand: "Stripe",
    zh: "金融精密派",
    en: "Financial precision",
  },
  {
    name: "ui-style-notion",
    brand: "Notion",
    zh: "温润文档派",
    en: "Warm document",
  },
  {
    name: "ui-style-apple",
    brand: "Apple",
    zh: "光感留白派",
    en: "Luminous space",
  },
  {
    name: "ui-style-teenage-engineering",
    brand: "Teenage Engineering",
    zh: "工业硬件派",
    en: "Industrial hardware",
  },
  {
    name: "ui-style-raycast",
    brand: "Raycast",
    zh: "效率毛玻璃派",
    en: "Productive glass",
  },
  {
    name: "ui-style-nothing",
    brand: "Nothing",
    zh: "点阵机械派",
    en: "Dot-matrix mechanical",
  },
  {
    name: "ui-style-arc",
    brand: "Arc",
    zh: "情绪色彩派",
    en: "Expressive colour",
  },
  {
    name: "ui-style-swiss-braun",
    brand: "Swiss & Braun",
    zh: "功能主义极简",
    en: "Functionalist minimal",
  },
] as const;

export type InstallState =
  /** No folder of that name on the Agent. */
  | "absent"
  /** Our copy, identical to what this workbench carries. */
  | "installed"
  /** Our copy, unedited, from another version of the package. */
  | "outdated"
  /** Our copy, with files changed since it was copied. */
  | "edited"
  /** A folder of that name that this app did not copy. */
  | "foreign";

type Marker = {
  package: string;
  skill: string;
  version: string;
  files: Record<string, string>;
};

type Shipped = {
  name: string;
  files: Map<string, Uint8Array>;
  hashes: Record<string, string>;
  version: string;
  description: string;
  descriptionZh: string;
};

class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const sha = (data: Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
const missing = (err: unknown) =>
  (err as NodeJS.ErrnoException).code === "ENOENT";
const errorText = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

async function lstatOrNull(file: string) {
  try {
    return await fs.lstat(file);
  } catch (err) {
    if (missing(err)) return null;
    throw err;
  }
}

/** Every regular file below `dir` by POSIX-relative path; a link anywhere makes it null. */
async function readTree(dir: string, skipTop: readonly string[] = []) {
  const files = new Map<string, Uint8Array>();
  const walk = async (abs: string, rel: string): Promise<boolean> => {
    for (const entry of await fs.readdir(abs, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (rel === "" && skipTop.includes(entry.name)) continue;
      if (entry.isDirectory()) {
        if (!(await walk(path.join(abs, entry.name), childRel))) return false;
      } else if (entry.isFile()) {
        files.set(childRel, await fs.readFile(path.join(abs, entry.name)));
      } else {
        return false;
      }
    }
    return true;
  };
  return (await walk(dir, "")) ? files : null;
}

const hashesOf = (files: Map<string, Uint8Array>) =>
  Object.fromEntries([...files].map(([rel, data]) => [rel, sha(data)]).sort());

function sameHashes(a: Record<string, string>, b: Record<string, string>) {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
}

/** The top-level scalar fields of a SKILL.md frontmatter (`key: value`, optionally quoted). */
export function frontmatter(text: string): Record<string, string> {
  const block = /^﻿?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const fields: Record<string, string> = {};
  for (const line of block?.[1]?.split(/\r?\n/) ?? []) {
    const match = /^([A-Za-z_][\w-]*):[ \t]*(.*?)[ \t]*$/.exec(line);
    if (!match) continue;
    let value = match[2]!;
    if (/^"(?:[^"\\]|\\.)*"$/.test(value)) {
      try {
        value = JSON.parse(value) as string;
      } catch {
        value = value.slice(1, -1);
      }
    } else if (/^'.*'$/.test(value))
      value = value.slice(1, -1).replace(/''/g, "'");
    fields[match[1]!] = value;
  }
  return fields;
}

/** The workbench folder: the nearest folder up from this module holding its package.json. */
async function ownFolder(): Promise<string> {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 5; depth++) {
    try {
      const pkg = JSON.parse(
        await fs.readFile(path.join(dir, "package.json"), "utf8"),
      ) as {
        name?: unknown;
      };
      if (pkg.name === WORKBENCH_PACKAGE) return dir;
    } catch (err) {
      if (!missing(err)) throw err;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error("Cannot find the Design Style Library's own folder.");
}

/** Reads one style from `styles/<name>/`, decoding `.b64` files back to their bytes. */
async function readShipped(stylesDir: string, name: string): Promise<Shipped> {
  const dir = path.join(stylesDir, name);
  const raw = await readTree(dir);
  if (raw === null || !raw.has("SKILL.md")) {
    throw new Error(`The style ${name} is missing from this package.`);
  }
  const files = new Map<string, Uint8Array>();
  for (const [rel, data] of raw) {
    if (rel.endsWith(ENCODED)) {
      files.set(
        rel.slice(0, -ENCODED.length),
        Buffer.from(Buffer.from(data).toString("utf8"), "base64"),
      );
    } else files.set(rel, data);
  }
  const meta = frontmatter(
    Buffer.from(files.get("SKILL.md")!).toString("utf8"),
  );
  return {
    name,
    files,
    hashes: hashesOf(files),
    version: meta.version ?? "",
    description: meta.short_description ?? meta.description ?? "",
    descriptionZh: meta.short_description_zh ?? meta.short_description ?? "",
  };
}

/** `<root>/projects/<project>/agents`, from this Agent's data folder `<agentDir>/app/data/<id>`. */
function projectAgents(host: WorkbenchHost): {
  agentsDir: string;
  self: string;
} {
  const dataDir = host.dataPaths("agent").dataDir;
  const agentDir = path.resolve(dataDir, "../../..");
  const agentsDir = path.dirname(agentDir);
  const self = path.basename(agentDir);
  if (
    path.dirname(dataDir) !== path.join(agentDir, "app", "data") ||
    path.basename(agentsDir) !== "agents" ||
    !ID.test(self) ||
    !host.listAgents().some((agent) => agent.agentId === self)
  ) {
    throw new Error("Cannot locate this Project's Agents.");
  }
  return { agentsDir, self };
}

/** A display name from `system_config.yaml`'s top-level `name:`, else the id. */
async function agentName(agentsDir: string, agentId: string): Promise<string> {
  const file = path.join(
    agentsDir,
    agentId,
    "agent_state",
    "system_config.yaml",
  );
  try {
    if (!(await fs.lstat(file)).isFile()) return agentId;
    const text = await fs.readFile(file, "utf8");
    const line = /^name:[ \t]*(.+?)[ \t]*$/m.exec(text)?.[1];
    if (!line) return agentId;
    const name = frontmatter(`---\nname: ${line}\n---`).name?.trim();
    return name || agentId;
  } catch {
    return agentId;
  }
}

async function readMarker(dir: string): Promise<Marker | null> {
  const file = path.join(dir, MARKER);
  const stat = await lstatOrNull(file);
  if (!stat?.isFile()) return null;
  try {
    const data = JSON.parse(await fs.readFile(file, "utf8")) as Partial<Marker>;
    if (
      data.package !== PACKAGE ||
      typeof data.files !== "object" ||
      data.files === null ||
      !Object.values(data.files).every((hash) => typeof hash === "string")
    )
      return null;
    return data as Marker;
  } catch {
    return null;
  }
}

export function createWorkbench(
  host: WorkbenchHost,
  stylesDir: Promise<string>,
) {
  let shipped: Promise<Map<string, Shipped>> | null = null;
  const styles = () =>
    (shipped ??= stylesDir
      .then(async (dir) => {
        const map = new Map<string, Shipped>();
        for (const style of STYLES)
          map.set(style.name, await readShipped(dir, style.name));
        return map;
      })
      .catch((err) => {
        shipped = null;
        throw err;
      }));

  function targetAgent(agentId: unknown): string {
    if (typeof agentId !== "string" || !ID.test(agentId)) {
      throw new RequestError(400, "Choose an Agent.");
    }
    if (!host.listAgents().some((agent) => agent.agentId === agentId)) {
      throw new RequestError(404, "This Project has no such Agent.");
    }
    return agentId;
  }

  /** `<agent>/agent_state/skills`, every level a real folder; made when `create` and missing. */
  async function skillsDir(
    agentId: string,
    create: boolean,
  ): Promise<string | null> {
    const { agentsDir } = projectAgents(host);
    const state = path.join(agentsDir, agentId, "agent_state");
    if (!(await lstatOrNull(state))?.isDirectory()) {
      throw new RequestError(409, "The Agent's folder is not readable.");
    }
    const dir = path.join(state, "skills");
    const stat = await lstatOrNull(dir);
    if (stat === null) {
      if (!create) return null;
      await fs.mkdir(dir);
      return dir;
    }
    if (!stat.isDirectory())
      throw new RequestError(409, "The Agent's skills folder is a link.");
    return dir;
  }

  async function stateOf(
    dir: string | null,
    style: Shipped,
  ): Promise<InstallState> {
    if (dir === null) return "absent";
    const target = path.join(dir, style.name);
    const stat = await lstatOrNull(target);
    if (stat === null) return "absent";
    if (!stat.isDirectory()) return "foreign";
    const marker = await readMarker(target);
    if (marker === null) return "foreign";
    const disk = await readTree(target, [MARKER]);
    if (disk === null || !sameHashes(hashesOf(disk), marker.files))
      return "edited";
    return sameHashes(marker.files, style.hashes) ? "installed" : "outdated";
  }

  async function statesFor(
    agentId: string,
  ): Promise<Record<string, InstallState>> {
    const dir = await skillsDir(agentId, false);
    const out: Record<string, InstallState> = {};
    for (const style of (await styles()).values())
      out[style.name] = await stateOf(dir, style);
    return out;
  }

  /** core's replaceSkillDirectory: stage beside it, then swap in as the last step. */
  async function copyInto(dir: string, style: Shipped): Promise<void> {
    const target = path.join(dir, style.name);
    const staging = path.join(
      dir,
      `.${style.name}.incoming-${randomUUID().slice(0, 8)}`,
    );
    await fs.mkdir(staging);
    try {
      for (const [rel, data] of style.files) {
        const file = path.join(staging, ...rel.split("/"));
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, data);
      }
      const marker: Marker = {
        package: PACKAGE,
        skill: style.name,
        version: style.version,
        files: style.hashes,
      };
      await fs.writeFile(
        path.join(staging, MARKER),
        JSON.stringify(marker, null, 2) + "\n",
      );
      await fs.rm(target, { recursive: true, force: true });
      await fs.rename(staging, target);
    } finally {
      await fs.rm(staging, { recursive: true, force: true });
    }
  }

  function pickStyles(names: unknown, all: Map<string, Shipped>): Shipped[] {
    if (!Array.isArray(names) || names.length === 0) {
      throw new RequestError(400, "Choose at least one style.");
    }
    return [...new Set(names)].map((name) => {
      const style = typeof name === "string" ? all.get(name) : undefined;
      if (!style) throw new RequestError(400, `Unknown style: ${String(name)}`);
      return style;
    });
  }

  /**
   * `replace` names the styles the person confirmed in the dialog that showed their state: on
   * install, a same-name Skill from elsewhere or an edited copy to overwrite; on uninstall, an
   * edited copy to remove. Any other such style is refused and reported.
   */
  type Body = { agentId?: unknown; skills?: unknown; replace?: unknown };

  async function change(body: Body, install: boolean) {
    const agentId = targetAgent(body.agentId);
    const confirmed = new Set(
      Array.isArray(body.replace)
        ? body.replace.filter(
            (name): name is string => typeof name === "string",
          )
        : [],
    );
    const picked = pickStyles(body.skills, await styles());
    const dir = await skillsDir(agentId, install);
    const results: {
      name: string;
      state: InstallState;
      refused?: InstallState;
    }[] = [];
    for (const style of picked) {
      const before = await stateOf(dir, style);
      const force = confirmed.has(style.name);
      const refuse = install
        ? (before === "foreign" || before === "edited") && !force
        : before === "foreign" || (before === "edited" && !force);
      if (refuse) {
        results.push({ name: style.name, state: before, refused: before });
        continue;
      }
      if (install && dir !== null) {
        if (before !== "installed") await copyInto(dir, style);
        results.push({ name: style.name, state: "installed" });
      } else {
        if (dir !== null && before !== "absent") {
          await fs.rm(path.join(dir, style.name), {
            recursive: true,
            force: true,
          });
        }
        results.push({ name: style.name, state: "absent" });
      }
    }
    return { agentId, results, installs: await statesFor(agentId) };
  }

  async function overview() {
    const all = await styles();
    const { agentsDir, self } = projectAgents(host);
    const agents = [];
    const installs: Record<string, Record<string, InstallState>> = {};
    for (const { agentId } of host.listAgents()) {
      if (!ID.test(agentId)) continue;
      agents.push({
        agentId,
        name: await agentName(agentsDir, agentId),
        self: agentId === self,
      });
      try {
        installs[agentId] = await statesFor(agentId);
      } catch {
        // An Agent mid-deletion or without a readable folder is listed with nothing installed.
        installs[agentId] = {};
      }
    }
    return {
      styles: STYLES.map((style) => {
        const found = all.get(style.name)!;
        return {
          ...style,
          version: found.version,
          description: found.description,
          descriptionZh: found.descriptionZh,
        };
      }),
      agents,
      installs,
    };
  }

  async function file(
    name: string,
    rel: string,
    type: string,
  ): Promise<WorkbenchResponse> {
    const style = (await styles()).get(name);
    const data = style?.files.get(rel);
    if (!data) return { status: 404, body: { error: "Not found." } };
    return {
      headers: {
        "content-type": type,
        "cache-control": "private, max-age=3600",
        // The example runs as its own opaque origin, never as the app's.
        ...(type.startsWith("text/html")
          ? { "content-security-policy": "sandbox allow-scripts" }
          : {}),
      },
      bytes: data,
    };
  }

  return {
    async handle(req: WorkbenchRequest): Promise<WorkbenchResponse> {
      try {
        if (req.method === "GET" && req.path === "/overview")
          return { body: await overview() };
        const asset =
          /^\/styles\/([a-z0-9-]+)\/(preview\.webp|example\.html)$/.exec(
            req.path,
          );
        if (req.method === "GET" && asset) {
          return asset[2] === "preview.webp"
            ? await file(asset[1]!, "preview.webp", "image/webp")
            : await file(asset[1]!, "example.html", "text/html; charset=utf-8");
        }
        if (
          req.method === "POST" &&
          (req.path === "/install" || req.path === "/uninstall")
        ) {
          const body = (req.body ?? {}) as Body;
          return { body: await change(body, req.path === "/install") };
        }
        return { status: 404, body: { error: "Not found." } };
      } catch (err) {
        if (err instanceof RequestError)
          return { status: err.status, body: { error: err.message } };
        host.log(errorText(err));
        return { status: 500, body: { error: errorText(err) } };
      }
    },
  };
}

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const stylesDir = ownFolder().then((dir) => path.join(dir, "styles"));
        // Never left unhandled: the first request reports it.
        stylesDir.catch(() => undefined);
        return { api: { main: createWorkbench(use.host, stylesDir) } };
      },
    },
  },
} satisfies WorkbenchPackage;
