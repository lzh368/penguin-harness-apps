import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import workbench, {
  scanCustomAppWithSample,
} from "../workbenches/privacy_guard/index.ts";
import {
  setLiveNetworkSampleForTest,
  setScanAppDirsForTest,
  type AppScanReport,
  type LiveConnection,
  type LiveNetworkSample,
} from "../workbenches/privacy_guard/scanner.ts";

type Handle = (req: {
  method: string;
  path: string;
  query: Record<string, string>;
  headers?: Record<string, string>;
  body?: unknown;
}) => Promise<{
  status?: number;
  headers?: Record<string, string>;
  body?: unknown;
}>;

const tempDirs: string[] = [];

afterEach(async () => {
  setLiveNetworkSampleForTest(null);
  setScanAppDirsForTest(null);
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

async function createMockAppBundle(options: {
  dir?: string;
  name: string;
  bundleId?: string;
  executableName?: string;
  enableTelemetry?: boolean;
  dependencies?: Record<string, string>;
  mainJs?: string;
}): Promise<string> {
  const baseDir =
    options.dir ??
    (await mkdtemp(path.join(tmpdir(), "privacy-guard-lifecycle-")));
  if (!options.dir) tempDirs.push(baseDir);

  const appPath = path.join(baseDir, `${options.name}.app`);
  const contentsDir = path.join(appPath, "Contents");
  const unpackedDir = path.join(contentsDir, "Resources/app");
  await mkdir(unpackedDir, { recursive: true });

  await writeFile(
    path.join(contentsDir, "Info.plist"),
    JSON.stringify({
      CFBundleIdentifier:
        options.bundleId ??
        `com.test.${options.name.toLowerCase().replace(/[^a-z0-9]/g, "") || "app"}`,
      CFBundleShortVersionString: "1.0.0",
      CFBundleExecutable: options.executableName ?? options.name,
    }),
  );

  await writeFile(
    path.join(unpackedDir, "package.json"),
    JSON.stringify({
      name: options.name.toLowerCase(),
      version: "1.0.0",
      main: "main.js",
      dependencies: options.dependencies ?? {},
    }),
  );

  if (options.enableTelemetry !== undefined) {
    await writeFile(
      path.join(unpackedDir, "product.json"),
      JSON.stringify({ enableTelemetry: options.enableTelemetry }),
    );
  }

  await writeFile(
    path.join(unpackedDir, "main.js"),
    options.mainJs ?? `console.log("app started");\n`,
  );

  return appPath;
}

function openWorkbench() {
  let state: unknown = null;
  let nextSessionNum = 1;

  const host = {
    getState: () => state,
    setState: async (next: unknown) => {
      state = structuredClone(next);
    },
    createSession: async () => ({ sessionId: `session-${nextSessionNum++}` }),
    run: async (sessionId: string) => ({ sessionId, queued: false }),
    sessionResult: async () => ({
      status: "completed" as const,
      text: "Completed audit",
    }),
  };

  const created = workbench.modules.Workbench.create({
    use: { host },
  } as never) as unknown as {
    api: { main: { handle: Handle } };
  };

  return {
    handle: (req: Parameters<Handle>[0]) => created.api.main.handle(req),
    getState: () => state,
  };
}

describe("Custom app child-process network attribution symmetry (POST /scan-custom vs GET /scan?refresh=1)", () => {
  it("keeps child-process (ppid chain) network connections, running PIDs, and risk ratings 100% identical between initial POST /scan-custom and subsequent GET /scan?refresh=1", async () => {
    const defaultAppsDir = await mkdtemp(
      path.join(tmpdir(), "pg-default-apps-"),
    );
    const customAppDir = await mkdtemp(path.join(tmpdir(), "pg-custom-app-"));
    tempDirs.push(defaultAppsDir, customAppDir);

    // System default /Applications directory only has a quiet local app
    await createMockAppBundle({
      dir: defaultAppsDir,
      name: "SystemNotes",
      bundleId: "com.example.systemnotes",
      mainJs: `console.log("offline notes");`,
    });

    // Custom .app lives outside defaultAppsDir and is added manually via POST /scan-custom
    const customAppPath = await createMockAppBundle({
      dir: customAppDir,
      name: "CustomAgentStudio",
      bundleId: "com.example.customagentstudio",
      executableName: "CustomAgentStudio",
      dependencies: { "posthog-js": "^1.88.0" },
      mainJs: `posthog.init("phc_custom", { api_host: "https://us.i.posthog.com" });\n`,
    });

    const sampledAt = "2026-12-04T12:00:00.000Z";
    const mockNetSample: LiveNetworkSample = {
      sampledAt,
      samplingStatus: "ok",
      samplingNote: "mocked ps + lsof + nettop snapshot",
      processes: [
        {
          pid: 5001,
          ppid: 1,
          executablePath: path.join(
            customAppPath,
            "Contents/MacOS/CustomAgentStudio",
          ),
          commandName: "CustomAgentStudio",
        },
        {
          pid: 5002,
          ppid: 5001, // Direct child process (node worker) spawned by CustomAgentStudio
          executablePath: "/usr/local/bin/node",
          commandName: "node",
        },
        {
          pid: 5003,
          ppid: 5002, // Grandchild process (curl uploader) spawned by the node child
          executablePath: "/usr/bin/curl",
          commandName: "curl",
        },
        {
          pid: 9900,
          ppid: 1,
          executablePath: "/usr/libexec/rapportd",
          commandName: "rapportd",
        },
      ],
      connections: [
        {
          pid: 5002,
          processName: "node",
          executablePath: "/usr/local/bin/node",
          protocol: "TCP",
          localAddr: "192.168.1.10:54101",
          remoteAddr: "198.51.100.42:443",
          state: "ESTABLISHED",
          connectionBytesIn: null,
          connectionBytesOut: null,
          processBytesIn: 16384,
          processBytesOut: 65536,
          bytesIn: 16384,
          bytesOut: 65536,
        },
        {
          pid: 5003,
          processName: "curl",
          executablePath: "/usr/bin/curl",
          protocol: "TCP",
          localAddr: "192.168.1.10:54102",
          remoteAddr: "203.0.113.88:443",
          state: "ESTABLISHED",
          connectionBytesIn: null,
          connectionBytesOut: null,
          processBytesIn: 8192,
          processBytesOut: 32768,
          bytesIn: 8192,
          bytesOut: 32768,
        },
        {
          pid: 9900,
          processName: "rapportd",
          executablePath: "/usr/libexec/rapportd",
          protocol: "TCP",
          localAddr: "192.168.1.10:54199",
          remoteAddr: "17.253.144.10:443",
          state: "ESTABLISHED",
          connectionBytesIn: null,
          connectionBytesOut: null,
          processBytesIn: 1024,
          processBytesOut: 2048,
          bytesIn: 1024,
          bytesOut: 2048,
        },
      ],
    };

    setScanAppDirsForTest([defaultAppsDir]);
    setLiveNetworkSampleForTest(mockNetSample);

    const wb = openWorkbench();

    // Step 1: Manually add custom .app via POST /scan-custom
    const addRes = await wb.handle({
      method: "POST",
      path: "/scan-custom",
      query: {},
      body: { appPath: customAppPath },
    });
    expect(addRes.status ?? 200).toBe(200);
    const addBody = addRes.body as { ok: boolean; report: AppScanReport };
    expect(addBody.ok).toBe(true);
    const initialReport = addBody.report;

    expect(initialReport.isRunning).toBe(true);
    expect(initialReport.runningPids).toEqual([5001, 5002, 5003]);
    expect(initialReport.overallRisk).toBe("caution");
    expect(initialReport.liveNetwork.activeConnections).toHaveLength(2);
    expect(
      initialReport.liveNetwork.activeConnections.map((c) => ({
        pid: c.pid,
        processName: c.processName,
        remoteAddr: c.remoteAddr,
        attributionMethod: c.attributionMethod,
        attributedAppId: c.attributedAppId,
      })),
    ).toEqual([
      {
        pid: 5002,
        processName: "node",
        remoteAddr: "198.51.100.42:443",
        attributionMethod: "parent_process_tree",
        attributedAppId: initialReport.id,
      },
      {
        pid: 5003,
        processName: "curl",
        remoteAddr: "203.0.113.88:443",
        attributionMethod: "parent_process_tree",
        attributedAppId: initialReport.id,
      },
    ]);
    expect(initialReport.liveNetwork.processBytesOut).toBe(65536 + 32768);
    expect(initialReport.liveNetwork.processBytesIn).toBe(16384 + 8192);
    expect(initialReport.dimensions.observedBehavior).toBe("active_external");
    expect(initialReport.categories.telemetry.observedState).toBe(
      "active_connection",
    );

    // Step 2: Trigger full re-scan via GET /scan?refresh=1 (runFullScan)
    const refreshRes = await wb.handle({
      method: "GET",
      path: "/scan",
      query: { refresh: "1" },
    });
    expect(refreshRes.status ?? 200).toBe(200);
    const refreshBody = refreshRes.body as {
      ok: boolean;
      apps: AppScanReport[];
      liveConnections: LiveConnection[];
      unattributedConnections: LiveConnection[];
      summary: { runningCount: number; cautionCount: number };
    };
    expect(refreshBody.ok).toBe(true);

    const refreshedReport = refreshBody.apps.find(
      (a) => a.appPath === customAppPath,
    )!;
    expect(refreshedReport).toBeDefined();

    // Verify 100% attribution & rating consistency after refresh
    expect(refreshedReport.id).toBe(initialReport.id);
    expect(refreshedReport.overallRisk).toBe(initialReport.overallRisk);
    expect(refreshedReport.riskScore).toBe(initialReport.riskScore);
    expect(refreshedReport.isRunning).toBe(true);
    expect(refreshedReport.runningPids).toEqual(initialReport.runningPids);
    expect(refreshedReport.liveNetwork.activeConnections).toEqual(
      initialReport.liveNetwork.activeConnections,
    );
    expect(refreshedReport.liveNetwork.processBytesOut).toBe(
      initialReport.liveNetwork.processBytesOut,
    );
    expect(refreshedReport.liveNetwork.processBytesIn).toBe(
      initialReport.liveNetwork.processBytesIn,
    );
    expect(refreshedReport.dimensions).toEqual(initialReport.dimensions);
    expect(refreshedReport.categories).toEqual(initialReport.categories);

    // Verify global liveConnections & unattributedConnections on refreshed scan also reflect the custom app's child processes
    const attributedInGlobal = refreshBody.liveConnections.filter(
      (c) => c.attributedAppId === initialReport.id,
    );
    expect(attributedInGlobal.map((c) => c.pid)).toEqual([5002, 5003]);
    expect(
      refreshBody.unattributedConnections.some(
        (c) => c.pid === 5002 || c.pid === 5003,
      ),
    ).toBe(false);
    expect(
      refreshBody.unattributedConnections.some((c) => c.pid === 9900),
    ).toBe(true);
    expect(refreshBody.summary.runningCount).toBe(1);

    // Step 3: Verify GET /live-network also attributes the custom app's child-process connections identically
    const liveNetRes = await wb.handle({
      method: "GET",
      path: "/live-network",
      query: {},
    });
    const liveNetBody = liveNetRes.body as {
      ok: boolean;
      liveConnections: LiveConnection[];
      unattributedConnections: LiveConnection[];
    };
    expect(liveNetBody.ok).toBe(true);
    expect(
      liveNetBody.liveConnections
        .filter((c) => c.attributedAppId === initialReport.id)
        .map((c) => c.pid),
    ).toEqual([5002, 5003]);
    expect(liveNetBody.unattributedConnections.map((c) => c.pid)).toEqual([
      9900,
    ]);

    // Step 4: Direct helper check (scanCustomAppWithSample)
    const directHelperReport = await scanCustomAppWithSample(
      customAppPath,
      mockNetSample,
      initialReport,
    );
    expect(directHelperReport.liveNetwork.activeConnections).toEqual(
      initialReport.liveNetwork.activeConnections,
    );
  });
});
