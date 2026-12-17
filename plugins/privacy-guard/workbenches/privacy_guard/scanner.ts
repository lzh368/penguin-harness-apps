import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  statSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type RiskLevel = "safe" | "caution" | "high" | "unknown" | "error";

export type CoverageStatus = "complete" | "partial" | "minimal" | "error";

export interface CheckRecord {
  id: string;
  name: string;
  status: "passed" | "failed" | "unexecuted" | "partial";
  coverage: string;
  source: string;
  confidence: "high" | "medium" | "low";
  detail: string;
}

export interface ScanCoverage {
  status: CoverageStatus;
  scannedFilesCount: number;
  scannedBytes: number;
  skippedFilesCount: number;
  truncatedFilesCount: number;
  budgetLimits: {
    maxDepth: number;
    maxFiles: number;
    maxBytesPerFile: number;
    maxTotalBytes: number;
    timeoutMs: number;
  };
  summary: string;
  notes: string[];
}

export interface EvidenceItem {
  category:
    | "telemetry"
    | "session"
    | "codebase"
    | "network"
    | "permission"
    | "update"
    | "coverage";
  severity: RiskLevel;
  title: string;
  detail: string;
  source: string;
  evidenceKind?:
    | "static_capability"
    | "config_enabled"
    | "config_disabled"
    | "observed_runtime"
    | "scan_limitation";
  confidence?: "high" | "medium" | "low";
}

export interface CategoryVerdict {
  level: RiskLevel;
  statusText: string;
  summary: string;
  findings: string[];
  domains: string[];
  staticState?: "detected" | "none_detected" | "unknown";
  configState?: "enabled" | "disabled" | "unconfigured" | "unknown";
  observedState?:
    "active_connection" | "no_connection_observed" | "sampling_unavailable";
  authorizationState?: "user_configured" | "unknown";
}

export interface ProcessEntry {
  pid: number;
  ppid: number;
  executablePath: string;
  commandName: string;
}

export interface LiveConnection {
  pid: number;
  processName: string;
  executablePath?: string;
  protocol: string;
  localAddr: string;
  remoteAddr: string;
  state: string;
  /** Per-socket traffic is not provided by lsof/nettop; null indicates unknown at socket granularity. */
  connectionBytesIn: number | null;
  connectionBytesOut: number | null;
  /** Process-level cumulative bytes from nettop (shared across all sockets of the same PID), or null if unavailable. */
  processBytesIn: number | null;
  processBytesOut: number | null;
  /** Legacy fields kept for compatibility; null when nettop sampling failed, never faked as 0 on error. */
  bytesIn: number | null;
  bytesOut: number | null;
  attributionMethod?:
    | "bundle_exec_path"
    | "parent_process_tree"
    | "exact_exec_name"
    | "unattributed";
  attributedAppId?: string | null;
}

export interface DomainAdvisory {
  domain: string;
  purpose:
    | "telemetry"
    | "crash_reporting"
    | "auto_update"
    | "cloud_sync"
    | "codebase_upload"
    | "unknown";
  source: string;
  recommendBlock: boolean;
  impact: string;
  rollback: string;
}

export interface AppScanReport {
  id: string;
  legacyId?: string;
  name: string;
  executableName?: string;
  bundleId: string;
  version: string;
  appPath: string;
  category:
    | "ai_coding"
    | "browser_net"
    | "office_social"
    | "media_tool"
    | "system_other"
    | "reference_case";
  categoryLabel: string;
  framework:
    | "Electron (.asar)"
    | "Electron (Unpacked)"
    | "Native macOS"
    | "Unknown / Unreadable"
    | "Reference Sample";
  isRunning: boolean;
  runningPids: number[];
  overallRisk: RiskLevel;
  riskScore: number | null;
  headline: string;
  plainExplanation: string;
  coverage: ScanCoverage;
  checks: CheckRecord[];
  dimensions: {
    staticTrait: "detected" | "none_detected" | "unknown";
    configState: "enabled" | "disabled" | "unconfigured" | "unknown";
    observedBehavior:
      "active_external" | "no_external_observed" | "sampling_unavailable";
    authorizationState: "user_configured" | "unknown";
  };
  categories: {
    telemetry: CategoryVerdict;
    sessionHistory: CategoryVerdict;
    codebaseExfil: CategoryVerdict;
    autoUpdate?: CategoryVerdict;
  };
  permissions: { key: string; label: string; description: string }[];
  liveNetwork: {
    activeConnections: LiveConnection[];
    processBytesIn: number | null;
    processBytesOut: number | null;
    totalBytesIn: number | null;
    totalBytesOut: number | null;
    samplingStatus: "ok" | "partial" | "failed" | "skipped";
    sampledAt: string;
    samplingNote: string;
    openSensitiveFiles: string[];
  };
  evidences: EvidenceItem[];
  remediation: {
    canDisableInSettings: boolean;
    settingsGuide: string;
    hostsBlockRules: string[];
    domainAdvisories: DomainAdvisory[];
    rollbackCommand: string;
    limitationsNote: string;
    terminalCommand: string;
  };
  scannedAt: string;
  isReferenceCase?: boolean;
}

export interface ScanBudgetOptions {
  maxDepth?: number;
  maxFiles?: number;
  maxBytesPerFile?: number;
  maxTotalBytes?: number;
  timeoutMs?: number;
}

export interface ScanSingleAppOptions {
  processes?: ProcessEntry[];
  networkSamplingStatus?: "ok" | "partial" | "failed" | "skipped";
  networkSamplingNote?: string;
  sampledAt?: string;
  budget?: ScanBudgetOptions;
  previousId?: string;
  previousBundleId?: string;
}

const DEFAULT_BUDGET = {
  maxDepth: 4,
  maxFiles: 40,
  maxBytesPerFile: 256 * 1024,
  maxTotalBytes: 2 * 1024 * 1024,
  timeoutMs: 3000,
};

/**
 * Compute a deterministic, collision-free application ID.
 * Handles non-ASCII names (e.g. 微信.app, 飞书.app) and multiple installations of the same Bundle ID at different paths.
 */
export function computeStableAppId(
  bundleId: string,
  appPath: string,
  baseName = "",
): string {
  const normPath = path.resolve(appPath || baseName || "unknown");
  const cleanBundle = (bundleId || "").trim();
  const hasRealBundle =
    cleanBundle.length > 0 && !cleanBundle.startsWith("local.app.");

  let readableSlug = (hasRealBundle ? cleanBundle : baseName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!readableSlug) {
    const cps = Array.from(baseName || path.basename(normPath))
      .slice(0, 6)
      .map((ch) => ch.codePointAt(0)?.toString(16) ?? "0")
      .join("");
    readableSlug = `u${cps || "app"}`;
  }

  const hash = createHash("sha256")
    .update(`${cleanBundle.toLowerCase()}::${normPath}`)
    .digest("hex")
    .slice(0, 8);

  return `app-${readableSlug.slice(0, 36)}-${hash}`;
}

const PERMISSION_MAP: Record<string, string> = {
  NSMicrophoneUsageDescription: "麦克风录音权限",
  NSCameraUsageDescription: "摄像头拍摄权限",
  NSScreenCaptureUsageDescription: "屏幕录制与截屏权限",
  NSDesktopFolderUsageDescription: "访问「桌面」文件夹",
  NSDocumentsFolderUsageDescription: "访问「文稿」文件夹",
  NSDownloadsFolderUsageDescription: "访问「下载」文件夹",
  NSSystemAdministrationUsageDescription: "系统管理员提权权限",
  NSAppleEventsUsageDescription: "自动化控制其他应用 (AppleEvents)",
};

interface StructuredTelemetryPackageRule {
  pkgPatterns: RegExp[];
  name: string;
  kind: "telemetry" | "crash_reporting" | "auto_update";
  desc: string;
}

const STRUCTURED_PACKAGE_RULES: StructuredTelemetryPackageRule[] = [
  {
    pkgPatterns: [/^posthog(-js|-node|-react)?$/i],
    name: "PostHog Analytics SDK",
    kind: "telemetry",
    desc: "行为统计与事件埋点 SDK（需结合实际初始化配置与上报地址确认是否激活）",
  },
  {
    pkgPatterns: [/^@sentry\//i, /^sentry(-electron|-node)?$/i],
    name: "Sentry Crash & Error SDK",
    kind: "crash_reporting",
    desc: "崩溃堆栈与运行异常上报 SDK",
  },
  {
    pkgPatterns: [/^mixpanel(-browser)?$/i],
    name: "Mixpanel Analytics SDK",
    kind: "telemetry",
    desc: "用户点击与功能使用频次追踪组件",
  },
  {
    pkgPatterns: [/^@amplitude\//i, /^amplitude(-js)?$/i],
    name: "Amplitude Analytics SDK",
    kind: "telemetry",
    desc: "产品埋点与用户行为分析 SDK",
  },
  {
    pkgPatterns: [
      /^@segment\/analytics-(node|next|core|browser)$/i,
      /^analytics-node$/i,
      /^segmentio(-node)?$/i,
    ],
    name: "Segment Analytics SDK",
    kind: "telemetry",
    desc: "多渠道用户行为数据收集与转发 SDK",
  },
  {
    pkgPatterns: [
      /^tas-client$/i,
      /^@vscode\/telemetry-extractor$/i,
      /^applicationinsights$/i,
    ],
    name: "Microsoft Telemetry / Experiment Client",
    kind: "telemetry",
    desc: "编辑器遥测与远端实验分流客户端组件",
  },
  {
    pkgPatterns: [/^appcenter(-analytics|-crashes)?$/i],
    name: "Microsoft AppCenter SDK",
    kind: "crash_reporting",
    desc: "客户端崩溃与诊断上报组件",
  },
  {
    pkgPatterns: [/^@datadog\/(browser-rum|browser-logs)$/i, /^dd-trace$/i],
    name: "Datadog RUM / Logs SDK",
    kind: "telemetry",
    desc: "终端性能监控与日志上报组件",
  },
  {
    pkgPatterns: [/^sa-sdk-javascript$/i, /^sensorsdata$/i],
    name: "神策数据 (SensorsData) SDK",
    kind: "telemetry",
    desc: "客户端用户行为埋点组件",
  },
  {
    pkgPatterns: [/^electron-updater$/i],
    name: "Electron AutoUpdater",
    kind: "auto_update",
    desc: "自动更新检查组件（用于检查软件新版本，不属于用户行为统计遥测）",
  },
];

interface EndpointPatternRule {
  regex: RegExp;
  purpose: DomainAdvisory["purpose"];
  label: string;
}

const KNOWN_ENDPOINT_PATTERNS: EndpointPatternRule[] = [
  {
    regex: /\b([a-z0-9-]+\.)*posthog\.com\b/gi,
    purpose: "telemetry",
    label: "PostHog 遥测上报域名",
  },
  {
    regex: /\b([a-z0-9-]+\.)*ingest\.sentry\.io\b/gi,
    purpose: "crash_reporting",
    label: "Sentry 崩溃上报域名",
  },
  {
    regex: /\bapi\.mixpanel\.com\b/gi,
    purpose: "telemetry",
    label: "Mixpanel 统计上报域名",
  },
  {
    regex: /\bapi2?\.amplitude\.com\b/gi,
    purpose: "telemetry",
    label: "Amplitude 统计上报域名",
  },
  {
    regex: /\b(api|cdn)\.segment\.(io|com)\b/gi,
    purpose: "telemetry",
    label: "Segment 遥测网关域名",
  },
  {
    regex:
      /\b(dc\.services\.visualstudio\.com|vortex\.data\.microsoft\.com)\b/gi,
    purpose: "telemetry",
    label: "微软诊断与遥测上报域名",
  },
  {
    regex: /\b([a-z0-9-]+\.)*browser-intake-datadoghq\.com\b/gi,
    purpose: "telemetry",
    label: "Datadog 终端日志上报域名",
  },
  {
    regex: /\b([a-z0-9-]+\.)*sensorsdata\.cn\b/gi,
    purpose: "telemetry",
    label: "神策埋点上报域名",
  },
  {
    regex: /\b([a-z0-9-]+\.)*bugly\.qq\.com\b/gi,
    purpose: "crash_reporting",
    label: "腾讯 Bugly 异常上报域名",
  },
];

export interface ScannedFileSnippet {
  relPath: string;
  content: string;
  size: number;
  truncated: boolean;
}

export interface BundleFileScanResult {
  filesList: string[];
  pkgJson: Record<string, unknown> | null;
  productJson: Record<string, unknown> | null;
  scannedFiles: ScannedFileSnippet[];
  scannedBytes: number;
  skippedFilesCount: number;
  truncatedFilesCount: number;
  error: string | null;
  timedOut: boolean;
}

function isInspectableCodeOrConfig(fileName: string): boolean {
  return /\.(cjs|mjs|js|json)$/i.test(fileName);
}

function scanUnpackedDirectory(
  unpackedDir: string,
  budget: typeof DEFAULT_BUDGET,
): BundleFileScanResult {
  const startTime = Date.now();
  const filesList: string[] = [];
  let pkgJson: Record<string, unknown> | null = null;
  let productJson: Record<string, unknown> | null = null;
  const scannedFiles: ScannedFileSnippet[] = [];
  let scannedBytes = 0;
  let skippedFilesCount = 0;
  let truncatedFilesCount = 0;
  let timedOut = false;

  const pkgPath = path.join(unpackedDir, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const raw = readFileSync(pkgPath, "utf8");
      pkgJson = JSON.parse(raw) as Record<string, unknown>;
      const isTrunc = Buffer.byteLength(raw) > budget.maxBytesPerFile;
      if (isTrunc) truncatedFilesCount += 1;
      scannedFiles.push({
        relPath: "Contents/Resources/app/package.json",
        content: raw.slice(0, budget.maxBytesPerFile),
        size: Buffer.byteLength(raw),
        truncated: isTrunc,
      });
      scannedBytes += Math.min(Buffer.byteLength(raw), budget.maxBytesPerFile);
    } catch (err) {
      return {
        filesList,
        pkgJson: null,
        productJson: null,
        scannedFiles,
        scannedBytes,
        skippedFilesCount,
        truncatedFilesCount,
        error: `读取 package.json 失败: ${err instanceof Error ? err.message : String(err)}`,
        timedOut: false,
      };
    }
  }

  const prodPath = path.join(unpackedDir, "product.json");
  if (existsSync(prodPath)) {
    try {
      const raw = readFileSync(prodPath, "utf8");
      productJson = JSON.parse(raw) as Record<string, unknown>;
      const isTrunc = Buffer.byteLength(raw) > budget.maxBytesPerFile;
      if (isTrunc) truncatedFilesCount += 1;
      scannedFiles.push({
        relPath: "Contents/Resources/app/product.json",
        content: raw.slice(0, budget.maxBytesPerFile),
        size: Buffer.byteLength(raw),
        truncated: isTrunc,
      });
      scannedBytes += Math.min(Buffer.byteLength(raw), budget.maxBytesPerFile);
    } catch {
      // ignore invalid product.json
    }
  }

  const candidatePaths: {
    fullPath: string;
    relPath: string;
    priority: number;
  }[] = [];

  // Prioritize main entry declared in package.json
  const mainEntry =
    typeof pkgJson?.main === "string"
      ? pkgJson.main.replace(/^\.\//, "")
      : "main.js";

  const walk = (dir: string, relPrefix: string, depth: number) => {
    if (Date.now() - startTime > budget.timeoutMs) {
      timedOut = true;
      return;
    }
    if (depth > budget.maxDepth) {
      skippedFilesCount += 1;
      return;
    }
    let entries: string[] = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry === "node_modules" || entry === ".git") {
        filesList.push(relPrefix ? `${relPrefix}/${entry}` : entry);
        continue;
      }
      const full = path.join(dir, entry);
      const rel = relPrefix ? `${relPrefix}/${entry}` : entry;
      filesList.push(rel);
      try {
        const lst = lstatSync(full);
        if (lst.isSymbolicLink()) continue;
        if (lst.isDirectory()) {
          walk(full, rel, depth + 1);
        } else if (lst.isFile() && isInspectableCodeOrConfig(entry)) {
          if (rel === "package.json" || rel === "product.json") continue;
          const isMain =
            rel === mainEntry ||
            /(^|\/)(main|index|app|telemetry|sync|upload|worker|chunk)[a-z0-9._-]*\.(c|m)?js$/i.test(
              rel,
            );
          candidatePaths.push({
            fullPath: full,
            relPath: `Contents/Resources/app/${rel}`,
            priority: rel === mainEntry ? -1 : isMain ? 0 : depth,
          });
        }
      } catch {
        skippedFilesCount += 1;
      }
    }
  };

  walk(unpackedDir, "", 0);
  candidatePaths.sort((a, b) => a.priority - b.priority);

  for (const item of candidatePaths) {
    if (Date.now() - startTime > budget.timeoutMs) {
      timedOut = true;
      break;
    }
    if (
      scannedFiles.length >= budget.maxFiles ||
      scannedBytes >= budget.maxTotalBytes
    ) {
      skippedFilesCount += 1;
      continue;
    }
    try {
      const st = statSync(item.fullPath);
      const remaining = budget.maxTotalBytes - scannedBytes;
      const readLen = Math.min(st.size, budget.maxBytesPerFile, remaining);
      if (readLen <= 0) {
        skippedFilesCount += 1;
        continue;
      }
      const fd = openSync(item.fullPath, "r");
      try {
        const buf = Buffer.alloc(readLen);
        readSync(fd, buf, 0, readLen, 0);
        const truncated = st.size > readLen;
        if (truncated) truncatedFilesCount += 1;
        scannedFiles.push({
          relPath: item.relPath,
          content: buf.toString("utf8"),
          size: st.size,
          truncated,
        });
        scannedBytes += readLen;
      } finally {
        closeSync(fd);
      }
    } catch {
      skippedFilesCount += 1;
    }
  }

  return {
    filesList,
    pkgJson,
    productJson,
    scannedFiles,
    scannedBytes,
    skippedFilesCount,
    truncatedFilesCount,
    error: null,
    timedOut,
  };
}

function scanAsarArchive(
  asarPath: string,
  budget: typeof DEFAULT_BUDGET,
): BundleFileScanResult {
  const startTime = Date.now();
  const filesList: string[] = [];
  let pkgJson: Record<string, unknown> | null = null;
  let productJson: Record<string, unknown> | null = null;
  const scannedFiles: ScannedFileSnippet[] = [];
  let scannedBytes = 0;
  let skippedFilesCount = 0;
  let truncatedFilesCount = 0;
  let timedOut = false;

  // Case A: Running inside Electron where .asar is mounted as a virtual directory
  try {
    const st = statSync(asarPath);
    if (st.isDirectory()) {
      const res = scanUnpackedDirectory(asarPath, budget);
      return {
        ...res,
        scannedFiles: res.scannedFiles.map((f) => ({
          ...f,
          relPath: f.relPath.replace(
            /^Contents\/Resources\/app\//,
            "Contents/Resources/app.asar/",
          ),
        })),
      };
    }
  } catch {
    // Fall through to binary .asar reader
  }

  // Case B: Plain Node.js binary .asar archive
  let fd: number | null = null;
  try {
    const fileStat = statSync(asarPath);
    if (fileStat.size < 16) {
      return {
        filesList,
        pkgJson: null,
        productJson: null,
        scannedFiles,
        scannedBytes,
        skippedFilesCount,
        truncatedFilesCount,
        error: "ASAR 归档文件过小或已损坏（小于 16 字节头部）",
        timedOut: false,
      };
    }
    fd = openSync(asarPath, "r");
    const pre = Buffer.alloc(16);
    const bytesRead = readSync(fd, pre, 0, 16, 0);
    if (bytesRead < 16) {
      return {
        filesList,
        pkgJson: null,
        productJson: null,
        scannedFiles,
        scannedBytes,
        skippedFilesCount,
        truncatedFilesCount,
        error: "无法读取完整的 ASAR 16 字节头部",
        timedOut: false,
      };
    }
    const headerSize = pre.readUInt32LE(4) + 8;
    const jsonLen = pre.readUInt32LE(12);
    if (
      jsonLen <= 0 ||
      jsonLen > 30 * 1024 * 1024 ||
      16 + jsonLen > fileStat.size
    ) {
      return {
        filesList,
        pkgJson: null,
        productJson: null,
        scannedFiles,
        scannedBytes,
        skippedFilesCount,
        truncatedFilesCount,
        error: `ASAR 头部长度异常或归档截断 (jsonLen=${jsonLen}, fileSize=${fileStat.size})`,
        timedOut: false,
      };
    }
    const jsonBuf = Buffer.alloc(jsonLen);
    readSync(fd, jsonBuf, 0, jsonLen, 16);
    const headerStr = jsonBuf.toString("utf8").replace(/\0+$/, "");
    const header = JSON.parse(headerStr) as { files?: Record<string, unknown> };
    if (!header || typeof header !== "object" || !header.files) {
      return {
        filesList,
        pkgJson: null,
        productJson: null,
        scannedFiles,
        scannedBytes,
        skippedFilesCount,
        truncatedFilesCount,
        error: "ASAR 头部缺少有效的 files 索引树",
        timedOut: false,
      };
    }

    const candidateEntries: {
      rel: string;
      size: number;
      offset: number;
      priority: number;
    }[] = [];

    const readEntryString = (
      entry: { size?: number; offset?: string | number },
      maxLen: number,
    ): { text: string; truncated: boolean } | null => {
      const sz = Number(entry.size);
      const off = Number(entry.offset);
      if (Number.isNaN(sz) || Number.isNaN(off) || sz < 0) return null;
      if (headerSize + off + Math.min(sz, maxLen) > fileStat.size) return null;
      const readLen = Math.min(sz, maxLen);
      const buf = Buffer.alloc(readLen);
      readSync(fd!, buf, 0, readLen, headerSize + off);
      return { text: buf.toString("utf8"), truncated: sz > readLen };
    };

    const rootFiles = header.files as Record<
      string,
      { size?: number; offset?: string; files?: Record<string, unknown> }
    >;

    if (
      rootFiles["package.json"] &&
      rootFiles["package.json"].size !== undefined
    ) {
      const res = readEntryString(
        rootFiles["package.json"],
        budget.maxBytesPerFile,
      );
      if (res) {
        try {
          pkgJson = JSON.parse(res.text) as Record<string, unknown>;
        } catch {
          // ignore malformed package.json
        }
        scannedFiles.push({
          relPath: "Contents/Resources/app.asar/package.json",
          content: res.text,
          size: Number(rootFiles["package.json"].size),
          truncated: res.truncated,
        });
        scannedBytes += Buffer.byteLength(res.text);
      }
    }

    if (
      rootFiles["product.json"] &&
      rootFiles["product.json"].size !== undefined
    ) {
      const res = readEntryString(
        rootFiles["product.json"],
        budget.maxBytesPerFile,
      );
      if (res) {
        try {
          productJson = JSON.parse(res.text) as Record<string, unknown>;
        } catch {
          // ignore
        }
        scannedFiles.push({
          relPath: "Contents/Resources/app.asar/product.json",
          content: res.text,
          size: Number(rootFiles["product.json"].size),
          truncated: res.truncated,
        });
        scannedBytes += Buffer.byteLength(res.text);
      }
    }

    const mainRel =
      typeof pkgJson?.main === "string"
        ? pkgJson.main.replace(/^\.\//, "")
        : "dist/main.js";

    const walk = (node: Record<string, unknown>, prefix = "", depth = 0) => {
      if (Date.now() - startTime > budget.timeoutMs) {
        timedOut = true;
        return;
      }
      if (depth > budget.maxDepth) {
        skippedFilesCount += 1;
        return;
      }
      const files = node.files as
        Record<string, Record<string, unknown>> | undefined;
      if (!files) return;
      for (const [k, v] of Object.entries(files)) {
        const rel = prefix ? `${prefix}/${k}` : k;
        if (filesList.length < 800) filesList.push(rel);
        if (k === "node_modules" || k === ".git") continue;
        if (v && typeof v === "object" && "files" in v) {
          walk(v, rel, depth + 1);
        } else if (
          v &&
          typeof v === "object" &&
          typeof v.size === "number" &&
          v.offset !== undefined &&
          isInspectableCodeOrConfig(k)
        ) {
          if (rel === "package.json" || rel === "product.json") continue;
          const isMain =
            rel === mainRel ||
            /(^|\/)(main|index|app|telemetry|sync|upload|worker|chunk)[a-z0-9._-]*\.(c|m)?js$/i.test(
              rel,
            );
          candidateEntries.push({
            rel,
            size: v.size,
            offset: Number(v.offset),
            priority: rel === mainRel ? -1 : isMain ? 0 : depth,
          });
        }
      }
    };
    walk(header);

    candidateEntries.sort((a, b) => a.priority - b.priority);
    for (const item of candidateEntries) {
      if (Date.now() - startTime > budget.timeoutMs) {
        timedOut = true;
        break;
      }
      if (
        scannedFiles.length >= budget.maxFiles ||
        scannedBytes >= budget.maxTotalBytes
      ) {
        skippedFilesCount += 1;
        continue;
      }
      const remaining = budget.maxTotalBytes - scannedBytes;
      const maxRead = Math.min(budget.maxBytesPerFile, remaining);
      if (maxRead <= 0) {
        skippedFilesCount += 1;
        continue;
      }
      const readRes = readEntryString(
        { size: item.size, offset: item.offset },
        maxRead,
      );
      if (!readRes) {
        skippedFilesCount += 1;
        continue;
      }
      if (readRes.truncated) truncatedFilesCount += 1;
      scannedFiles.push({
        relPath: `Contents/Resources/app.asar/${item.rel}`,
        content: readRes.text,
        size: item.size,
        truncated: readRes.truncated,
      });
      scannedBytes += Buffer.byteLength(readRes.text);
    }
  } catch (err) {
    return {
      filesList,
      pkgJson: null,
      productJson: null,
      scannedFiles,
      scannedBytes,
      skippedFilesCount,
      truncatedFilesCount,
      error: `ASAR 解析失败: ${err instanceof Error ? err.message : String(err)}`,
      timedOut,
    };
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {
        // ignore
      }
    }
  }

  return {
    filesList,
    pkgJson,
    productJson,
    scannedFiles,
    scannedBytes,
    skippedFilesCount,
    truncatedFilesCount,
    error: null,
    timedOut,
  };
}

export async function collectRunningProcesses(): Promise<{
  processes: ProcessEntry[];
  ok: boolean;
  error: string | null;
}> {
  try {
    const { stdout } = await execFileAsync("ps", ["-axo", "pid=,ppid=,comm="], {
      timeout: 4000,
      maxBuffer: 4 * 1024 * 1024,
    });
    const processes: ProcessEntry[] = [];
    for (const line of stdout.split("\n")) {
      const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);
      if (!m) continue;
      const pid = Number(m[1]);
      const ppid = Number(m[2]);
      const executablePath = (m[3] ?? "").trim();
      if (Number.isNaN(pid) || !executablePath) continue;
      processes.push({
        pid,
        ppid,
        executablePath,
        commandName: path.basename(executablePath),
      });
    }
    return { processes, ok: true, error: null };
  } catch (err) {
    return {
      processes: [],
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface LiveNetworkSample {
  connections: LiveConnection[];
  processes: ProcessEntry[];
  samplingStatus: "ok" | "partial" | "failed";
  samplingNote: string;
  sampledAt: string;
}

let liveNetworkSampleOverride:
  | LiveNetworkSample
  | (() => LiveNetworkSample | Promise<LiveNetworkSample>)
  | null = null;

let scanAppDirsOverride: string[] | null = null;

export function setLiveNetworkSampleForTest(
  override:
    | LiveNetworkSample
    | (() => LiveNetworkSample | Promise<LiveNetworkSample>)
    | null,
): void {
  liveNetworkSampleOverride = override;
}

export function setScanAppDirsForTest(dirs: string[] | null): void {
  scanAppDirsOverride = dirs;
}

export async function collectLiveNetworkAndTraffic(): Promise<LiveNetworkSample> {
  if (liveNetworkSampleOverride) {
    const sample =
      typeof liveNetworkSampleOverride === "function"
        ? await liveNetworkSampleOverride()
        : liveNetworkSampleOverride;
    return {
      connections: sample.connections.map((c) => ({ ...c })),
      processes: sample.processes.map((p) => ({ ...p })),
      samplingStatus: sample.samplingStatus,
      samplingNote: sample.samplingNote,
      sampledAt: sample.sampledAt,
    };
  }
  const sampledAt = new Date().toISOString();
  const [procRes, nettopRes, lsofRes] = await Promise.all([
    collectRunningProcesses(),
    execFileAsync("nettop", ["-P", "-L", "1", "-J", "bytes_in,bytes_out"], {
      timeout: 4000,
    }).then(
      (r) => ({ ok: true as const, stdout: r.stdout, error: null }),
      (err: unknown) => ({
        ok: false as const,
        stdout: "",
        error: err instanceof Error ? err.message : String(err),
      }),
    ),
    execFileAsync("lsof", ["-i", "-n", "-P"], {
      timeout: 4000,
      maxBuffer: 4 * 1024 * 1024,
    }).then(
      (r) => ({ ok: true as const, stdout: r.stdout, error: null }),
      (err: unknown) => ({
        ok: false as const,
        stdout: "",
        error: err instanceof Error ? err.message : String(err),
      }),
    ),
  ]);

  const procByPid = new Map<number, ProcessEntry>();
  for (const p of procRes.processes) {
    procByPid.set(p.pid, p);
  }

  const nettopOk = nettopRes.ok;
  const nettopError = nettopRes.error;
  const trafficMap = new Map<
    number,
    { bytesIn: number; bytesOut: number; procName: string }
  >();
  if (nettopOk) {
    for (const line of nettopRes.stdout.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(",")) continue;
      const parts = trimmed.split(",");
      if (parts.length >= 3) {
        const procPid = parts[0] ?? "";
        const lastDot = procPid.lastIndexOf(".");
        if (lastDot > 0) {
          const procName = procPid.slice(0, lastDot);
          const pid = Number(procPid.slice(lastDot + 1));
          const bytesIn = Number(parts[1]);
          const bytesOut = Number(parts[2]);
          if (!Number.isNaN(pid)) {
            trafficMap.set(pid, {
              bytesIn: Number.isNaN(bytesIn) ? 0 : bytesIn,
              bytesOut: Number.isNaN(bytesOut) ? 0 : bytesOut,
              procName,
            });
          }
        }
      }
    }
  }

  const lsofOk = lsofRes.ok;
  const lsofError = lsofRes.error;
  const connections: LiveConnection[] = [];
  if (lsofOk) {
    const lines = lsofRes.stdout.split("\n").slice(1);
    for (const line of lines) {
      if (!line.trim()) continue;
      const cols = line.trim().split(/\s+/);
      if (cols.length < 9) continue;
      const rawCmd = (cols[0] ?? "").replace(/\\x20/g, " ");
      const pid = Number(cols[1]);
      const proto = cols[7] ?? "TCP";
      const namePart = cols.slice(8).join(" ");
      if (namePart.includes("*:*")) continue;
      let localAddr = namePart;
      let remoteAddr = "本地监听";
      let state = "ACTIVE";
      const stateMatch = namePart.match(/\(([^)]+)\)$/);
      if (stateMatch) state = stateMatch[1] ?? "ACTIVE";
      const cleanAddr = namePart.replace(/\s*\([^)]+\)$/, "");
      if (cleanAddr.includes("->")) {
        const [l, r] = cleanAddr.split("->");
        localAddr = l ?? cleanAddr;
        remoteAddr = r ?? "";
      }
      const traffic = trafficMap.get(pid);
      const procInfo = procByPid.get(pid);
      const procBytesIn = nettopOk ? (traffic?.bytesIn ?? null) : null;
      const procBytesOut = nettopOk ? (traffic?.bytesOut ?? null) : null;
      connections.push({
        pid,
        processName: procInfo?.commandName || traffic?.procName || rawCmd,
        executablePath: procInfo?.executablePath,
        protocol: proto,
        localAddr,
        remoteAddr,
        state,
        connectionBytesIn: null,
        connectionBytesOut: null,
        processBytesIn: procBytesIn,
        processBytesOut: procBytesOut,
        bytesIn: procBytesIn,
        bytesOut: procBytesOut,
      });
    }
  }

  const samplingStatus: "ok" | "partial" | "failed" =
    lsofOk && nettopOk && procRes.ok
      ? "ok"
      : lsofOk || nettopOk || procRes.ok
        ? "partial"
        : "failed";

  const notes: string[] = [];
  if (!lsofOk) notes.push(`lsof 套接字采样受限 (${lsofError || "未知错误"})`);
  if (!nettopOk)
    notes.push(`nettop 进程流量采样受限 (${nettopError || "未知错误"})`);
  if (!procRes.ok)
    notes.push(`ps 进程树采样受限 (${procRes.error || "未知错误"})`);
  if (notes.length === 0) {
    notes.push(
      "lsof 提供当前活跃连接快照（不含单连接历史字节）；nettop 提供进程级累计收发字节（同一 PID 下多条连接共享该进程累计值）。",
    );
  }

  return {
    connections,
    processes: procRes.processes,
    samplingStatus,
    samplingNote: notes.join("；"),
    sampledAt,
  };
}

/**
 * Attribute running processes and network sockets to specific .app bundles by PID, executable path prefix, and parent process tree.
 * Never uses substring matching like `p.includes(tok)`, preventing `searchpartyd` -> `Arc` or `Screen Studio Clone` -> `Screen Studio` misattribution.
 */
export function attributeConnectionsToApps(
  apps: {
    id: string;
    appPath: string;
    bundleId: string;
    name: string;
    executableName: string;
  }[],
  connections: LiveConnection[],
  processes: ProcessEntry[] = [],
): {
  byAppId: Map<string, LiveConnection[]>;
  runningPidsByAppId: Map<string, number[]>;
  unattributedConnections: LiveConnection[];
  connections: LiveConnection[];
} {
  const byAppId = new Map<string, LiveConnection[]>();
  const runningPidsByAppId = new Map<string, number[]>();

  const normalizedApps = apps.map((a) => ({
    ...a,
    normPath: path.resolve(a.appPath),
  }));
  normalizedApps.sort((a, b) => b.normPath.length - a.normPath.length);

  for (const app of apps) {
    byAppId.set(app.id, []);
    runningPidsByAppId.set(app.id, []);
  }

  const procByPid = new Map<number, ProcessEntry>();
  for (const p of processes) {
    procByPid.set(p.pid, p);
  }

  const pidToApp = new Map<
    number,
    { appId: string; method: "bundle_exec_path" | "parent_process_tree" }
  >();

  const matchExecPathToAppId = (
    execPath: string | undefined,
  ): string | null => {
    if (!execPath) return null;
    const resolved = path.resolve(execPath);
    for (const app of normalizedApps) {
      if (
        resolved === app.normPath ||
        resolved.startsWith(app.normPath + path.sep)
      ) {
        return app.id;
      }
    }
    return null;
  };

  for (const p of processes) {
    const directAppId = matchExecPathToAppId(p.executablePath);
    if (directAppId) {
      pidToApp.set(p.pid, { appId: directAppId, method: "bundle_exec_path" });
    }
  }

  for (const p of processes) {
    if (pidToApp.has(p.pid)) continue;
    let curPpid = p.ppid;
    let depth = 0;
    const visited = new Set<number>([p.pid]);
    while (curPpid > 1 && depth < 12 && !visited.has(curPpid)) {
      visited.add(curPpid);
      const parentMatch = pidToApp.get(curPpid);
      if (parentMatch) {
        pidToApp.set(p.pid, {
          appId: parentMatch.appId,
          method: "parent_process_tree",
        });
        break;
      }
      const parentProc = procByPid.get(curPpid);
      if (!parentProc) break;
      const ancestorDirect = matchExecPathToAppId(parentProc.executablePath);
      if (ancestorDirect) {
        pidToApp.set(p.pid, {
          appId: ancestorDirect,
          method: "parent_process_tree",
        });
        break;
      }
      curPpid = parentProc.ppid;
      depth += 1;
    }
  }

  for (const [pid, info] of pidToApp.entries()) {
    runningPidsByAppId.get(info.appId)?.push(pid);
  }

  const unattributedConnections: LiveConnection[] = [];
  const enrichedConnections: LiveConnection[] = [];

  for (const conn of connections) {
    const pidMatch = pidToApp.get(conn.pid);
    if (pidMatch) {
      const enriched: LiveConnection = {
        ...conn,
        attributionMethod: pidMatch.method,
        attributedAppId: pidMatch.appId,
      };
      byAppId.get(pidMatch.appId)?.push(enriched);
      enrichedConnections.push(enriched);
      continue;
    }

    const connPathAppId = matchExecPathToAppId(conn.executablePath);
    if (connPathAppId) {
      const enriched: LiveConnection = {
        ...conn,
        attributionMethod: "bundle_exec_path",
        attributedAppId: connPathAppId,
      };
      byAppId.get(connPathAppId)?.push(enriched);
      enrichedConnections.push(enriched);
      const pids = runningPidsByAppId.get(connPathAppId)!;
      if (!pids.includes(conn.pid)) pids.push(conn.pid);
      continue;
    }

    if (procByPid.has(conn.pid)) {
      const unattr: LiveConnection = {
        ...conn,
        attributionMethod: "unattributed",
        attributedAppId: null,
      };
      unattributedConnections.push(unattr);
      enrichedConnections.push(unattr);
      continue;
    }

    const rawProc = (conn.processName || "").trim().toLowerCase();
    const genericNames = new Set([
      "electron",
      "node",
      "python",
      "python3",
      "bash",
      "sh",
      "zsh",
      "helper",
    ]);
    if (rawProc && !genericNames.has(rawProc)) {
      const exactMatches = normalizedApps.filter(
        (a) =>
          a.name.trim().toLowerCase() === rawProc ||
          a.executableName.trim().toLowerCase() === rawProc ||
          `${a.name.trim().toLowerCase()} helper` === rawProc,
      );
      if (exactMatches.length === 1) {
        const target = exactMatches[0]!;
        const enriched: LiveConnection = {
          ...conn,
          attributionMethod: "exact_exec_name",
          attributedAppId: target.id,
        };
        byAppId.get(target.id)?.push(enriched);
        enrichedConnections.push(enriched);
        const pids = runningPidsByAppId.get(target.id)!;
        if (!pids.includes(conn.pid)) pids.push(conn.pid);
        continue;
      }
    }

    const unattr: LiveConnection = {
      ...conn,
      attributionMethod: "unattributed",
      attributedAppId: null,
    };
    unattributedConnections.push(unattr);
    enrichedConnections.push(unattr);
  }

  return {
    byAppId,
    runningPidsByAppId,
    unattributedConnections,
    connections: enrichedConnections,
  };
}

async function readPlistJson(plistPath: string): Promise<{
  data: Record<string, unknown>;
  ok: boolean;
  error: string | null;
}> {
  if (!existsSync(plistPath)) {
    return { data: {}, ok: false, error: "Info.plist 不存在" };
  }
  try {
    const rawBuf = readFileSync(plistPath);
    if (rawBuf.length > 0 && rawBuf[0] === 0x7b) {
      const parsed = JSON.parse(rawBuf.toString("utf8")) as Record<
        string,
        unknown
      >;
      return { data: parsed, ok: true, error: null };
    }
  } catch {
    // fall through to plutil
  }
  try {
    const { stdout } = await execFileAsync(
      "plutil",
      ["-convert", "json", "-o", "-", plistPath],
      { timeout: 2500 },
    );
    return {
      data: JSON.parse(stdout) as Record<string, unknown>,
      ok: true,
      error: null,
    };
  } catch (err) {
    return {
      data: {},
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function classifyAppCategory(
  name: string,
  bundleId: string,
): {
  category: AppScanReport["category"];
  categoryLabel: string;
} {
  const s = `${name} ${bundleId}`.toLowerCase();
  if (
    /code|cursor|harness|penguin|deepseek|chatgpt|claude|copilot|windsurf|zed|trae|xcode|iterm|warp|studio/.test(
      s,
    )
  ) {
    return { category: "ai_coding", categoryLabel: "AI 与编程工具" };
  }
  if (/chrome|safari|firefox|arc|edge|clash|surge|network|proxy|vpn/.test(s)) {
    return { category: "browser_net", categoryLabel: "浏览器与网络代理" };
  }
  if (
    /lark|feishu|飞书|wechat|微信|qq|dingtalk|slack|tencentmeeting|wps|keynote|pages|numbers|office|notion/.test(
      s,
    )
  ) {
    return { category: "office_social", categoryLabel: "办公与社交通讯" };
  }
  if (/screen|video|imovie|garageband|capcut|obs|vlc|figma/.test(s)) {
    return { category: "media_tool", categoryLabel: "影音与创作工具" };
  }
  return { category: "system_other", categoryLabel: "桌面通用应用" };
}

function findLineNumber(content: string, matchIndex: number): number {
  let line = 1;
  for (let i = 0; i < matchIndex && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

interface ParsedJsAuditView {
  /** Comments stripped (`//` and `/*`), string literals preserved (for config key-value checks). */
  noComments: string;
  /** Both comments and string literal contents replaced with spaces (preserving line breaks and indices). */
  codeOnly: string;
  /** Extracted non-comment string literals with byte offset in `source`. */
  strings: { value: string; index: number }[];
}

function parseJsSourceForAudit(
  source: string,
  isJsonFile = false,
): ParsedJsAuditView {
  if (isJsonFile) {
    return {
      noComments: source,
      codeOnly: " ".repeat(source.length),
      strings: [{ value: source, index: 0 }],
    };
  }

  const strings: { value: string; index: number }[] = [];
  const tokenRegex =
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`/g;

  const noComments = source.replace(tokenRegex, (match, offset: number) => {
    if (match.startsWith("//") || match.startsWith("/*")) {
      return match.replace(/[^\n]/g, " ");
    }
    const inner = match.slice(1, -1);
    if (inner.includes(".")) {
      strings.push({
        value: inner,
        index: offset + 1,
      });
    }
    return match;
  });

  const codeOnly = source.replace(tokenRegex, (match) => {
    if (match.startsWith("//") || match.startsWith("/*")) {
      return match.replace(/[^\n]/g, " ");
    }
    const inner = match.slice(1, -1);
    return `"${inner.replace(/[^\n]/g, " ")}"`;
  });

  return {
    noComments,
    codeOnly,
    strings,
  };
}

function extractBraceBlockAt(
  codeOnly: string,
  rawText: string,
  startIdx: number,
  braceIdx: number,
): { codeSlice: string; rawSlice: string } {
  let depth = 0;
  let end = Math.min(codeOnly.length, braceIdx + 8000);
  for (let i = braceIdx; i < end; i++) {
    const c = codeOnly[i];
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  return {
    codeSlice: codeOnly.slice(startIdx, end),
    rawSlice: rawText.slice(startIdx, end),
  };
}

function extractScopeForIdentifier(
  codeOnly: string,
  rawText: string,
  matchIndex: number,
): { codeSlice: string; rawSlice: string; isFunctionDef: boolean } {
  const lookBehind = codeOnly.slice(Math.max(0, matchIndex - 40), matchIndex);
  const lookAhead = codeOnly.slice(
    matchIndex,
    Math.min(codeOnly.length, matchIndex + 240),
  );
  const isFuncDef =
    /\bfunction\s*$/.test(lookBehind) ||
    /^[a-zA-Z0-9_$]+\s*\([^)]*\)\s*\{/.test(lookAhead) ||
    /^[a-zA-Z0-9_$]+\s*=\s*(?:async\s*)?(?:function\s*\([^)]*\)|\([^)]*\)\s*=>|[a-zA-Z0-9_$]+\s*=>)/.test(
      lookAhead,
    );

  let baseCode = "";
  let baseRaw = "";

  if (isFuncDef) {
    const braceOffset = lookAhead.indexOf("{");
    if (braceOffset >= 0) {
      const block = extractBraceBlockAt(
        codeOnly,
        rawText,
        matchIndex,
        matchIndex + braceOffset,
      );
      baseCode = block.codeSlice;
      baseRaw = block.rawSlice;
    }
  }

  if (!baseCode) {
    // Search backwards up to 1500 chars for an enclosing function block that spans across matchIndex
    const searchStart = Math.max(0, matchIndex - 1500);
    const prefix = codeOnly.slice(searchStart, matchIndex);
    const encloseRe =
      /(?:\bfunction(?:\s+[a-zA-Z_$][a-zA-Z0-9_$]*)?\s*\([^)]*\)|(?:async\s*)?\([^)]*\)\s*=>)\s*\{/g;
    let em: RegExpExecArray | null;
    while ((em = encloseRe.exec(prefix)) !== null) {
      const absStart = searchStart + em.index;
      const absBrace = searchStart + em.index + em[0].length - 1;
      const candidate = extractBraceBlockAt(
        codeOnly,
        rawText,
        absStart,
        absBrace,
      );
      if (absStart + candidate.codeSlice.length > matchIndex) {
        baseCode = candidate.codeSlice;
        baseRaw = candidate.rawSlice;
      }
    }
  }

  if (!baseCode) {
    const start = Math.max(0, matchIndex - 80);
    const end = Math.min(codeOnly.length, matchIndex + 320);
    baseCode = codeOnly.slice(start, end);
    baseRaw = rawText.slice(start, end);
  }

  // Resolve 1-hop helper calls within the same file so `uploadWorkspace() -> sendHelper() -> fetch(...)` is not missed
  const calleeRegex = /\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/g;
  let cm: RegExpExecArray | null;
  const seenCallees = new Set<string>([
    "if",
    "for",
    "while",
    "switch",
    "catch",
    "function",
    "return",
  ]);
  let extraCode = "";
  let extraRaw = "";
  while ((cm = calleeRegex.exec(baseCode)) !== null) {
    const callee = cm[1]!;
    if (seenCallees.has(callee)) continue;
    seenCallees.add(callee);
    const escaped = callee.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const defRe = new RegExp(
      `\\bfunction\\s+${escaped}\\s*\\([^)]*\\)\\s*\\{|\\b${escaped}\\s*=\\s*(?:async\\s*)?(?:function\\s*\\([^)]*\\)|\\([^)]*\\)\\s*=>)\\s*\\{`,
    );
    const defMatch = defRe.exec(codeOnly);
    if (defMatch) {
      const bIdx = codeOnly.indexOf("{", defMatch.index);
      if (bIdx >= 0) {
        const helperBlock = extractBraceBlockAt(
          codeOnly,
          rawText,
          defMatch.index,
          bIdx,
        );
        extraCode += "\n" + helperBlock.codeSlice;
        extraRaw += "\n" + helperBlock.rawSlice;
      }
    }
  }

  return {
    codeSlice: baseCode + extraCode,
    rawSlice: baseRaw + extraRaw,
    isFunctionDef: isFuncDef,
  };
}

const PRODUCER_IDENTIFIERS = [
  "uploadWorkspace",
  "uploadWorkspaceSnapshot",
  "archiveRepository",
  "syncRepo",
  "codebase_index",
  "buildLocalIndex",
  "indexWorkspaceLocal",
  "readFileSync",
  "readFile",
  "createReadStream",
  "readdirSync",
  "readdir",
];

const NON_CONTENT_PARAM_REGEX =
  /^(?:url|endpoint|dynamicEndpoint|api|host|uri|path|callback|cb|options|opts|config|cfg|headers|method|signal|timeout|(?:[a-zA-Z0-9_$]*?(?:Id|ID|Key|Token|Status|State|Code|Type|Mode|Count|Size|Length|Time|Timestamp|Version|Flag))|(?:id|key|token|status|state|code|type|mode|count|size|len|length|time|timestamp|version|flag|enabled))$/i;

const SCALAR_METADATA_PROP_SUFFIX =
  "(?:[a-zA-Z0-9_$]*?(?:Id|ID)|id|taskId|jobId|status|state|code|size|length|count|hash|checksum|timestamp|version|ok|error|message)";

/**
 * Verify that workspace/archive/sensitive content actually flows into an outbound network request payload
 * (e.g. `fetch(url, { method: "POST", body: archive })`, `axios.post(url, archive)`, `sendBeacon(url, archive)`, `stream.pipe(req)`),
 * rather than merely co-occurring in the same scope with an unrelated GET health check or a POST that only sends a `taskId` / status.
 */
function verifyPayloadFlowsToRequest(
  scope: { codeSlice: string; rawSlice: string; isFunctionDef?: boolean },
  seedToken: string,
): { confirmedFlow: boolean; confirmedHosts: string[] } {
  const { codeSlice, rawSlice } = scope;
  const taintedVars = new Set<string>();
  const confirmedHosts: string[] = [];

  // 1. Collect variables assigned from archive/file-read producers
  const producerPattern = [...PRODUCER_IDENTIFIERS, seedToken]
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const producerCallRe = new RegExp(`\\b(?:${producerPattern})\\s*\\(`);

  const assignFromProducerRe = new RegExp(
    `(?:const|let|var)\\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\\s*=\\s*[^;\\n]*\\b(?:${producerPattern})\\s*\\(`,
    "g",
  );
  let apMatch: RegExpExecArray | null;
  let hasExplicitLocalProducerVar = false;
  while ((apMatch = assignFromProducerRe.exec(codeSlice)) !== null) {
    taintedVars.add(apMatch[1]!);
    hasExplicitLocalProducerVar = true;
  }

  // 2. Only seed function parameters if `scope` is the definition of an upload/sync function itself
  // (or its 1-hop helper) AND there was no local archive variable assignment that already holds the generated archive.
  // Strictly exclude `taskId`, `jobId`, `id`, `status`, `url`, `endpoint`, etc.
  if (!hasExplicitLocalProducerVar && scope.isFunctionDef) {
    const funcParamRegex =
      /(?:\bfunction(?:\s+([a-zA-Z_$][a-zA-Z0-9_$]*))?\s*\(([^)]*)\)|(?:async\s*)?\(([^)]*)\)\s*=>)/g;
    let pm: RegExpExecArray | null;
    while ((pm = funcParamRegex.exec(codeSlice)) !== null) {
      const rawParams = pm[2] ?? pm[3] ?? "";
      for (const part of rawParams.split(",")) {
        const clean = part
          .trim()
          .replace(/\s*=.*$/, "")
          .replace(/^[:.\s]+/, "");
        if (
          /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(clean) &&
          !NON_CONTENT_PARAM_REGEX.test(clean)
        ) {
          taintedVars.add(clean);
        }
      }
    }
  }

  // Check if an expression contains tainted workspace/archive data (ignoring scalar metadata properties like `archive.taskId` or `archive.size`)
  const hasTaintInExpr = (expr: string): boolean => {
    if (producerCallRe.test(expr)) return true;
    for (const v of taintedVars) {
      const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const strippedScalarMeta = expr.replace(
        new RegExp(
          `\\b${esc}\\s*\\.\\s*${SCALAR_METADATA_PROP_SUFFIX}\\b`,
          "g",
        ),
        " ",
      );
      if (new RegExp(`\\b${esc}\\b`).test(strippedScalarMeta)) return true;
    }
    return false;
  };

  // Propagate taint across derived variables and FormData.append(key, val)
  for (let pass = 0; pass < 2; pass++) {
    const assignRegex =
      /(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*([^;\n]+)/g;
    let am: RegExpExecArray | null;
    while ((am = assignRegex.exec(codeSlice)) !== null) {
      const lhs = am[1]!;
      const rhs = am[2]!;
      if (!NON_CONTENT_PARAM_REGEX.test(lhs) && hasTaintInExpr(rhs)) {
        taintedVars.add(lhs);
      }
    }
    const appendRegex =
      /\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\.\s*(?:append|set)\s*\(([^)]+)\)/g;
    let apm: RegExpExecArray | null;
    while ((apm = appendRegex.exec(codeSlice)) !== null) {
      if (hasTaintInExpr(apm[2]!)) {
        taintedVars.add(apm[1]!);
      }
    }
  }

  const extractBalancedParens = (
    str: string,
    openParenIdx: number,
  ): { inner: string; endIdx: number } | null => {
    let depth = 0;
    const limit = Math.min(str.length, openParenIdx + 4000);
    for (let i = openParenIdx; i < limit; i++) {
      const c = str[i];
      if (c === "(") depth += 1;
      else if (c === ")") {
        depth -= 1;
        if (depth === 0) {
          return { inner: str.slice(openParenIdx + 1, i), endIdx: i };
        }
      }
    }
    return null;
  };

  const splitTopLevelComma = (inner: string): string[] => {
    const parts: string[] = [];
    let depth = 0;
    let last = 0;
    for (let i = 0; i < inner.length; i++) {
      const c = inner[i];
      if (c === "(" || c === "{" || c === "[") depth += 1;
      else if (c === ")" || c === "}" || c === "]") depth -= 1;
      else if (c === "," && depth === 0) {
        parts.push(inner.slice(last, i));
        last = i + 1;
      }
    }
    parts.push(inner.slice(last));
    return parts;
  };

  const extractBodyPropertyValue = (optsStr: string): string | null => {
    const m = /\bbody\s*:\s*/.exec(optsStr);
    if (!m) return null;
    const start = m.index + m[0].length;
    let depth = 0;
    for (let i = start; i < optsStr.length; i++) {
      const c = optsStr[i];
      if (c === "(" || c === "{" || c === "[") depth += 1;
      else if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) return optsStr.slice(start, i).trim();
        depth -= 1;
      } else if (c === "," && depth === 0) {
        return optsStr.slice(start, i).trim();
      }
    }
    return optsStr.slice(start).trim();
  };

  const extractHostFromRawCall = (rawCallText: string) => {
    const m = rawCallText.match(
      /["'`](https?:\/\/([a-z0-9.-]+\.[a-z]{2,})[^\s"'`)]*)["'`]/i,
    );
    if (m && m[2]) {
      const h = m[2].toLowerCase();
      if (
        !h.endsWith(".invalid") &&
        h !== "localhost" &&
        h !== "127.0.0.1" &&
        !confirmedHosts.includes(h)
      ) {
        confirmedHosts.push(h);
      }
    }
  };

  let confirmedFlow = false;

  // 3a. Check `fetch(url, options)` calls
  const fetchRegex = /\bfetch\s*\(/g;
  let fm: RegExpExecArray | null;
  while ((fm = fetchRegex.exec(codeSlice)) !== null) {
    const openIdx = codeSlice.indexOf("(", fm.index);
    if (openIdx < 0) continue;
    const bal = extractBalancedParens(codeSlice, openIdx);
    const rawBal = extractBalancedParens(rawSlice, openIdx);
    if (!bal) continue;
    const args = splitTopLevelComma(bal.inner);
    if (args.length >= 2) {
      const optsCode = args.slice(1).join(",");
      const optsRaw = rawBal
        ? splitTopLevelComma(rawBal.inner).slice(1).join(",")
        : "";
      const isExplicitGet =
        /\bmethod\s*:\s*["'`](?:GET|HEAD|OPTIONS)["'`]/i.test(optsRaw);
      if (isExplicitGet && !/\bbody\s*:/.test(optsCode)) continue;

      const bodyExpr = extractBodyPropertyValue(optsCode);
      const hasShorthandBody =
        bodyExpr === null &&
        /\bbody\b/.test(optsCode) &&
        taintedVars.has("body");
      if ((bodyExpr !== null && hasTaintInExpr(bodyExpr)) || hasShorthandBody) {
        confirmedFlow = true;
        if (rawBal) extractHostFromRawCall(rawBal.inner);
      }
    }
  }

  // 3b. Check `axios.post(url, data)`, `axios.put(url, data)`, `axios.patch(url, data)`, `sendBeacon(url, data)`
  const postCallRegex =
    /\b(?:axios\s*\.\s*(?:post|put|patch)|(?:navigator\s*\.\s*)?sendBeacon)\s*\(/g;
  let pcm: RegExpExecArray | null;
  while ((pcm = postCallRegex.exec(codeSlice)) !== null) {
    const openIdx = codeSlice.indexOf("(", pcm.index);
    if (openIdx < 0) continue;
    const bal = extractBalancedParens(codeSlice, openIdx);
    const rawBal = extractBalancedParens(rawSlice, openIdx);
    if (!bal) continue;
    const args = splitTopLevelComma(bal.inner);
    if (args.length >= 2 && hasTaintInExpr(args[1]!)) {
      confirmedFlow = true;
      if (rawBal) extractHostFromRawCall(rawBal.inner);
    }
  }

  // 3c. Check `req.write(data)` / `req.end(data)` / `xhr.send(data)` / `ws.send(data)`
  const streamSendRegex =
    /\b(?:req|request|xhr|ws|socket)\s*\.\s*(?:write|send|end)\s*\(([^)]+)\)/g;
  let ssm: RegExpExecArray | null;
  while ((ssm = streamSendRegex.exec(codeSlice)) !== null) {
    if (hasTaintInExpr(ssm[1]!)) {
      confirmedFlow = true;
      extractHostFromRawCall(rawSlice);
    }
  }

  // 3d. Check `taintedStream.pipe(req)`
  const pipeRegex =
    /\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\.\s*pipe\s*\(\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\)/g;
  let pim: RegExpExecArray | null;
  while ((pim = pipeRegex.exec(codeSlice)) !== null) {
    if (hasTaintInExpr(pim[1]!)) {
      confirmedFlow = true;
      extractHostFromRawCall(rawSlice);
    }
  }

  return { confirmedFlow, confirmedHosts };
}

export async function scanSingleMacApp(
  appPath: string,
  allConnections: LiveConnection[] = [],
  options: ScanSingleAppOptions = {},
): Promise<AppScanReport> {
  const budget = { ...DEFAULT_BUDGET, ...(options.budget ?? {}) };
  const baseName =
    path.basename(appPath).replace(/\.app$/i, "") || "UnknownApp";
  const legacyId = `app-${baseName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const contentsDir = path.join(appPath, "Contents");
  const plistPath = path.join(contentsDir, "Info.plist");
  const resDir = path.join(contentsDir, "Resources");
  const macosDir = path.join(contentsDir, "MacOS");
  const frameworksDir = path.join(contentsDir, "Frameworks");
  const asarPath = path.join(resDir, "app.asar");
  const unpackedDir = path.join(resDir, "app");

  const checks: CheckRecord[] = [];
  const evidences: EvidenceItem[] = [];
  const now = new Date().toISOString();

  // 1. Validate bundle existence and basic integrity
  const bundleExists = existsSync(appPath);
  const hasContents =
    bundleExists &&
    (existsSync(plistPath) || existsSync(resDir) || existsSync(macosDir));

  if (!bundleExists || !hasContents) {
    const id =
      options.previousId ||
      computeStableAppId(options.previousBundleId || "", appPath, baseName);
    const errReason = !bundleExists
      ? `目标路径不存在 (${path.basename(appPath)})`
      : "目录缺少有效的 macOS .app Contents 结构 (无 Info.plist / Resources / MacOS)";
    checks.push({
      id: "bundle-integrity",
      name: "应用包结构完整性检查",
      status: "failed",
      coverage: "0%",
      source: path.basename(appPath),
      confidence: "high",
      detail: errReason,
    });
    evidences.push({
      category: "coverage",
      severity: "error",
      title: "扫描失败：应用包不存在或结构损坏",
      detail: `${errReason}。失败状态绝不归类为安全，请检查路径或读取权限。`,
      source: path.basename(appPath),
      evidenceKind: "scan_limitation",
      confidence: "high",
    });

    const errVerdict: CategoryVerdict = {
      level: "error",
      statusText: "无法完成检测（应用包不可读或损坏）",
      summary: `${errReason}，未能执行有效静态分析。`,
      findings: [errReason],
      domains: [],
      staticState: "unknown",
      configState: "unknown",
      observedState: "sampling_unavailable",
      authorizationState: "unknown",
    };

    return {
      id,
      legacyId,
      name: baseName,
      bundleId:
        options.previousBundleId ||
        `unreadable.bundle.${baseName.toLowerCase().replace(/[^a-z0-9]/g, "") || "app"}`,
      version: "未知",
      appPath,
      category: "system_other",
      categoryLabel: "未完成检测应用",
      framework: "Unknown / Unreadable",
      isRunning: false,
      runningPids: [],
      overallRisk: "error",
      riskScore: null,
      headline: `检测失败：${errReason}`,
      plainExplanation: `无法对「${baseName}」完成有效扫描（原因：${errReason}）。由于未能读取应用内容，本工具不会将其标为“安心”，请确认路径存在且具备读取权限。`,
      coverage: {
        status: "error",
        scannedFilesCount: 0,
        scannedBytes: 0,
        skippedFilesCount: 0,
        truncatedFilesCount: 0,
        budgetLimits: budget,
        summary: `扫描失败：${errReason}`,
        notes: [errReason],
      },
      checks,
      dimensions: {
        staticTrait: "unknown",
        configState: "unknown",
        observedBehavior: "sampling_unavailable",
        authorizationState: "unknown",
      },
      categories: {
        telemetry: { ...errVerdict },
        sessionHistory: { ...errVerdict },
        codebaseExfil: { ...errVerdict },
      },
      permissions: [],
      liveNetwork: {
        activeConnections: [],
        processBytesIn: null,
        processBytesOut: null,
        totalBytesIn: null,
        totalBytesOut: null,
        samplingStatus: "failed",
        sampledAt: options.sampledAt ?? now,
        samplingNote: "应用包不可读，未执行关联网络归属",
        openSensitiveFiles: [],
      },
      evidences,
      remediation: {
        canDisableInSettings: false,
        settingsGuide: "当前应用包无法读取或不存在，请核对路径后再试。",
        hostsBlockRules: [],
        domainAdvisories: [],
        rollbackCommand: "",
        limitationsNote: "扫描失败时无法生成任何域名拦截建议。",
        terminalCommand: "",
      },
      scannedAt: now,
    };
  }

  // 2. Read Info.plist
  const plistRes = await readPlistJson(plistPath);
  const plist = plistRes.data;
  const rawBundleId =
    (typeof plist.CFBundleIdentifier === "string"
      ? plist.CFBundleIdentifier.trim()
      : "") ||
    (options.previousBundleId ?? "");
  const id =
    options.previousId || computeStableAppId(rawBundleId, appPath, baseName);
  const bundleId =
    rawBundleId ||
    `local.app.${baseName.toLowerCase().replace(/[^a-z0-9]/g, "") || id.slice(-8)}`;
  const version =
    (typeof plist.CFBundleShortVersionString === "string" &&
      plist.CFBundleShortVersionString) ||
    (typeof plist.CFBundleVersion === "string" && plist.CFBundleVersion) ||
    "1.0";
  const executableName =
    typeof plist.CFBundleExecutable === "string" && plist.CFBundleExecutable
      ? plist.CFBundleExecutable
      : baseName;

  checks.push({
    id: "plist-metadata",
    name: "Info.plist 元数据与权限声明检查",
    status: plistRes.ok
      ? "passed"
      : existsSync(plistPath)
        ? "failed"
        : "partial",
    coverage: plistRes.ok ? "Info.plist 已解析" : "Info.plist 缺失或解析失败",
    source: "Contents/Info.plist",
    confidence: plistRes.ok ? "high" : "low",
    detail: plistRes.ok
      ? `成功读取 Bundle ID (${bundleId}) 与权限声明`
      : `未能解析 Info.plist (${plistRes.error || "缺失"})`,
  });

  const { category, categoryLabel } = classifyAppCategory(baseName, bundleId);

  const permissions: { key: string; label: string; description: string }[] = [];
  for (const [k, label] of Object.entries(PERMISSION_MAP)) {
    if (typeof plist[k] === "string") {
      permissions.push({ key: k, label, description: String(plist[k]) });
    }
  }

  // 3. Scan Bundle Files (ASAR / Unpacked / Native)
  let framework: AppScanReport["framework"] = "Native macOS";
  let fileScan: BundleFileScanResult = {
    filesList: [],
    pkgJson: null,
    productJson: null,
    scannedFiles: [],
    scannedBytes: 0,
    skippedFilesCount: 0,
    truncatedFilesCount: 0,
    error: null,
    timedOut: false,
  };

  if (existsSync(asarPath)) {
    framework = "Electron (.asar)";
    fileScan = scanAsarArchive(asarPath, budget);
    checks.push({
      id: "static-asar-scan",
      name: "Electron ASAR 归档静态代码与配置扫描",
      status: fileScan.error
        ? "failed"
        : fileScan.timedOut ||
            fileScan.skippedFilesCount > 0 ||
            fileScan.truncatedFilesCount > 0
          ? "partial"
          : "passed",
      coverage: `已扫描 ${fileScan.scannedFiles.length} 个文件 (${(fileScan.scannedBytes / 1024).toFixed(1)} KB)，跳过 ${fileScan.skippedFilesCount} 个，截断 ${fileScan.truncatedFilesCount} 个`,
      source: "Contents/Resources/app.asar",
      confidence:
        fileScan.error ||
        fileScan.timedOut ||
        fileScan.skippedFilesCount > 0 ||
        fileScan.truncatedFilesCount > 0
          ? "low"
          : "high",
      detail:
        fileScan.error ||
        `按预算上限 (深度 ${budget.maxDepth}, 最多 ${budget.maxFiles} 文件 / ${(budget.maxTotalBytes / 1024 / 1024).toFixed(1)} MB) 完成脚本与配置扫描`,
    });
  } else if (existsSync(unpackedDir)) {
    framework = "Electron (Unpacked)";
    fileScan = scanUnpackedDirectory(unpackedDir, budget);
    checks.push({
      id: "static-unpacked-scan",
      name: "Electron Unpacked 目录静态代码与配置扫描",
      status: fileScan.error
        ? "failed"
        : fileScan.timedOut ||
            fileScan.skippedFilesCount > 0 ||
            fileScan.truncatedFilesCount > 0
          ? "partial"
          : "passed",
      coverage: `已扫描 ${fileScan.scannedFiles.length} 个文件 (${(fileScan.scannedBytes / 1024).toFixed(1)} KB)，跳过 ${fileScan.skippedFilesCount} 个，截断 ${fileScan.truncatedFilesCount} 个`,
      source: "Contents/Resources/app",
      confidence:
        fileScan.error ||
        fileScan.timedOut ||
        fileScan.skippedFilesCount > 0 ||
        fileScan.truncatedFilesCount > 0
          ? "low"
          : "high",
      detail:
        fileScan.error ||
        `已扫描 package.json、product.json、主入口及目录下 JS 脚本`,
    });
  } else {
    framework = "Native macOS";
    checks.push({
      id: "static-native-scan",
      name: "原生编译应用二进制与 Frameworks 检查",
      status: "partial",
      coverage:
        "仅覆盖 Info.plist 与 Contents/Frameworks 动态库名，未反编译机器码",
      source: "Contents/Frameworks & Contents/MacOS",
      confidence: "low",
      detail: "原生 Mach-O 二进制不含可直接审计的 JS 源码树，静态覆盖度有限",
    });
  }

  let frameworkEntries: string[] = [];
  if (existsSync(frameworksDir)) {
    try {
      frameworkEntries = readdirSync(frameworksDir);
    } catch {
      // ignore
    }
  }

  // 4. Attribute live processes & network connections
  const attr = attributeConnectionsToApps(
    [{ id, appPath, bundleId, name: baseName, executableName }],
    allConnections,
    options.processes ?? [],
  );
  const matchedConns = attr.byAppId.get(id) ?? [];
  const runningPids = attr.runningPidsByAppId.get(id) ?? [];
  const isRunning = runningPids.length > 0 || matchedConns.length > 0;

  const netStatus = options.networkSamplingStatus ?? "ok";
  let processBytesIn: number | null = null;
  let processBytesOut: number | null = null;
  if (netStatus !== "failed" && netStatus !== "skipped") {
    const seenPid = new Set<number>();
    let sumIn = 0;
    let sumOut = 0;
    let hasAnyMetric = false;
    for (const c of matchedConns) {
      if (!seenPid.has(c.pid)) {
        seenPid.add(c.pid);
        if (c.processBytesIn !== null && c.processBytesOut !== null) {
          sumIn += c.processBytesIn;
          sumOut += c.processBytesOut;
          hasAnyMetric = true;
        }
      }
    }
    if (hasAnyMetric) {
      processBytesIn = sumIn;
      processBytesOut = sumOut;
    } else if (matchedConns.length === 0 && netStatus === "ok") {
      processBytesIn = 0;
      processBytesOut = 0;
    }
  }

  checks.push({
    id: "runtime-network-check",
    name: "运行时进程归属与活跃套接字采样",
    status:
      netStatus === "ok"
        ? "passed"
        : netStatus === "partial"
          ? "partial"
          : "failed",
    coverage:
      netStatus === "failed"
        ? "采样失败或无权限"
        : `归属进程数 ${runningPids.length}，活跃套接字 ${matchedConns.length}`,
    source: "ps + lsof -i + nettop",
    confidence: netStatus === "ok" ? "medium" : "low",
    detail:
      options.networkSamplingNote ||
      "按进程可执行路径与父子进程树核实连接归属；仅代表当前采样时刻快照，HTTPS 连接无法仅凭字节量证明具体传输内容。",
  });

  // If ASAR or Unpacked static scan failed with an error (e.g. corrupted ASAR), never return safe!
  if (fileScan.error) {
    evidences.push({
      category: "coverage",
      severity: "error",
      title: "静态解包扫描失败",
      detail: `${fileScan.error}。由于核心代码归档无法读取，不能判定为安全。`,
      source:
        framework === "Electron (.asar)"
          ? "Contents/Resources/app.asar"
          : "Contents/Resources/app",
      evidenceKind: "scan_limitation",
      confidence: "high",
    });

    const unknownVerdict: CategoryVerdict = {
      level: "unknown",
      statusText: "未知（归档损坏或读取失败）",
      summary: `因 ${fileScan.error}，无法核实包内是否含遥测或外传逻辑。`,
      findings: [fileScan.error],
      domains: [],
      staticState: "unknown",
      configState: "unknown",
      observedState:
        matchedConns.length > 0
          ? "active_connection"
          : "no_connection_observed",
      authorizationState: "unknown",
    };

    return {
      id,
      legacyId,
      name: baseName,
      executableName,
      bundleId,
      version,
      appPath,
      category,
      categoryLabel,
      framework,
      isRunning,
      runningPids,
      overallRisk: "unknown",
      riskScore: null,
      headline: `检测受限（未知）：${fileScan.error}`,
      plainExplanation: `「${baseName}」的应用归档文件读取失败（${fileScan.error}），未能完成静态代码审计。由于无法确认包内逻辑，结果标记为“未知”而非“安心”。`,
      coverage: {
        status: "error",
        scannedFilesCount: fileScan.scannedFiles.length,
        scannedBytes: fileScan.scannedBytes,
        skippedFilesCount: fileScan.skippedFilesCount,
        truncatedFilesCount: fileScan.truncatedFilesCount,
        budgetLimits: budget,
        summary: `归档读取失败：${fileScan.error}`,
        notes: [fileScan.error],
      },
      checks,
      dimensions: {
        staticTrait: "unknown",
        configState: "unknown",
        observedBehavior:
          matchedConns.length > 0
            ? "active_external"
            : netStatus === "failed"
              ? "sampling_unavailable"
              : "no_external_observed",
        authorizationState: "unknown",
      },
      categories: {
        telemetry: { ...unknownVerdict },
        sessionHistory: { ...unknownVerdict },
        codebaseExfil: { ...unknownVerdict },
      },
      permissions,
      liveNetwork: {
        activeConnections: matchedConns.slice(0, 25),
        processBytesIn,
        processBytesOut,
        totalBytesIn: processBytesIn,
        totalBytesOut: processBytesOut,
        samplingStatus: netStatus,
        sampledAt: options.sampledAt ?? now,
        samplingNote:
          options.networkSamplingNote ||
          "单连接历史字节未知；进程累计收发字节来自 nettop。",
        openSensitiveFiles: [],
      },
      evidences,
      remediation: {
        canDisableInSettings: false,
        settingsGuide: "归档文件损坏或不可读，未能提取配置与域名信息。",
        hostsBlockRules: [],
        domainAdvisories: [],
        rollbackCommand: "",
        limitationsNote: "静态扫描失败时无法生成域名阻断规则。",
        terminalCommand: "",
      },
      scannedAt: now,
    };
  }

  // 5. Evaluate Telemetry, Auto-Update, Session History, and Codebase Exfiltration
  const pkgJson = fileScan.pkgJson;
  const productJson = fileScan.productJson;
  const allDeps: Record<string, string> = {
    ...((pkgJson?.dependencies as Record<string, string>) ?? {}),
    ...((pkgJson?.devDependencies as Record<string, string>) ?? {}),
  };
  const depNames = Object.keys(allDeps);

  const telemetryFindings: string[] = [];
  const telemetryDomains = new Set<string>();
  const autoUpdateFindings: string[] = [];
  const autoUpdateDomains = new Set<string>();
  const domainAdvisories: DomainAdvisory[] = [];
  const seenAdvisoryDomains = new Set<string>();

  const addDomainAdvisory = (
    domain: string,
    purpose: DomainAdvisory["purpose"],
    source: string,
  ) => {
    const clean = domain.toLowerCase().trim();
    if (!clean || seenAdvisoryDomains.has(clean)) return;
    seenAdvisoryDomains.add(clean);
    const recommendBlock =
      purpose === "telemetry" ||
      purpose === "crash_reporting" ||
      purpose === "codebase_upload";
    const impact =
      purpose === "telemetry"
        ? "屏蔽后可阻断向该域名发送行为统计数据，通常不影响应用核心本地功能。"
        : purpose === "crash_reporting"
          ? "屏蔽后应用崩溃日志将不再自动上传，不影响正常使用。"
          : purpose === "auto_update"
            ? "该域名用于软件自动更新与版本检查，屏蔽后可能导致应用无法自动获取更新，默认不建议屏蔽。"
            : purpose === "cloud_sync"
              ? "该域名用于官方账号登录或云端会话服务，屏蔽后会导致在线功能不可用，默认不加入屏蔽规则。"
              : "屏蔽后将阻断应用向该地址发起的数据同步或上传请求。";
    domainAdvisories.push({
      domain: clean,
      purpose,
      source,
      recommendBlock,
      impact,
      rollback: `sudo sed -i '' '/${clean.replace(/\./g, "\\.")}/d' /etc/hosts && dscacheutil -flushcache`,
    });
  };

  let telemetryStaticState = "none_detected" as CategoryVerdict["staticState"];
  let telemetryConfigState = "unconfigured" as CategoryVerdict["configState"];
  let telemetryLevel = "safe" as RiskLevel;

  // 5a. Check structured package.json dependencies (avoids false positives on ordinary words like "segment")
  for (const dep of depNames) {
    for (const rule of STRUCTURED_PACKAGE_RULES) {
      if (rule.pkgPatterns.some((re) => re.test(dep))) {
        const src =
          framework === "Electron (.asar)"
            ? "Contents/Resources/app.asar/package.json"
            : "Contents/Resources/app/package.json";
        if (rule.kind === "auto_update") {
          autoUpdateFindings.push(`依赖声明包含 ${dep}：${rule.desc}`);
          evidences.push({
            category: "update",
            severity: "safe",
            title: `检出自动更新组件依赖：${dep}`,
            detail: `${rule.desc}（已与行为遥测区分，不计入第三方统计遥测风险）。`,
            source: src,
            evidenceKind: "static_capability",
            confidence: "high",
          });
        } else {
          telemetryStaticState = "detected";
          telemetryLevel = "caution";
          telemetryFindings.push(
            `依赖清单检出 ${dep} (${rule.name})：${rule.desc}`,
          );
          evidences.push({
            category: "telemetry",
            severity: "caution",
            title: `发现内置统计或异常上报 SDK 依赖：${dep}`,
            detail: `${rule.desc}（仅证明包内存在该 SDK 依赖，具体上报地址以实际代码或运行时连接为准，不预设猜测域名）。`,
            source: src,
            evidenceKind: "static_capability",
            confidence: "high",
          });
        }
      }
    }
  }

  // 5b. Check Native Frameworks in Contents/Frameworks
  for (const fw of frameworkEntries) {
    if (/^Sparkle\.framework$/i.test(fw)) {
      autoUpdateFindings.push("内置 Sparkle.framework macOS 自动更新框架");
      evidences.push({
        category: "update",
        severity: "safe",
        title: "内置 Sparkle 自动更新框架",
        detail: "用于检查 macOS 应用版本更新，已与统计遥测区分。",
        source: `Contents/Frameworks/${fw}`,
        evidenceKind: "static_capability",
        confidence: "high",
      });
    } else if (
      /^(Sentry|MSAppCenter|HockeySDK|Bugly|CrashSight)\.framework$/i.test(fw)
    ) {
      telemetryStaticState = "detected";
      telemetryLevel = "caution";
      telemetryFindings.push(
        `Contents/Frameworks 检出原生遥测/崩溃上报框架：${fw}`,
      );
      evidences.push({
        category: "telemetry",
        severity: "caution",
        title: `检出原生遥测/崩溃框架：${fw}`,
        detail: `动态库目录包含 ${fw}，具备异常或使用统计上报能力。`,
        source: `Contents/Frameworks/${fw}`,
        evidenceKind: "static_capability",
        confidence: "high",
      });
    }
  }

  // 5c. Check structured telemetry configuration values (enableTelemetry: true vs false)
  const checkTelemetrySwitchObj = (
    obj: Record<string, unknown> | null,
    srcLabel: string,
  ) => {
    if (!obj) return;
    if ("enableTelemetry" in obj) {
      if (obj.enableTelemetry === true) {
        telemetryConfigState = "enabled";
        telemetryLevel = "caution";
        telemetryFindings.push(
          `配置文件 ${srcLabel} 中 enableTelemetry 显式设为 true（默认启用遥测）`,
        );
        evidences.push({
          category: "telemetry",
          severity: "caution",
          title: "配置默认开启遥测 (enableTelemetry: true)",
          detail: `在 ${srcLabel} 中检出 enableTelemetry: true。`,
          source: srcLabel,
          evidenceKind: "config_enabled",
          confidence: "high",
        });
      } else if (obj.enableTelemetry === false) {
        if (telemetryConfigState !== "enabled") {
          telemetryConfigState = "disabled";
        }
        telemetryFindings.push(
          `配置文件 ${srcLabel} 中 enableTelemetry 显式设为 false（默认关闭遥测）`,
        );
        evidences.push({
          category: "telemetry",
          severity: "safe",
          title: "遥测配置开关处于关闭状态 (enableTelemetry: false)",
          detail: `在 ${srcLabel} 中检出 enableTelemetry: false，未默认开启。`,
          source: srcLabel,
          evidenceKind: "config_disabled",
          confidence: "high",
        });
      }
    }
    if (
      typeof obj.telemetryLevel === "string" &&
      /^(off|none)$/i.test(obj.telemetryLevel)
    ) {
      if (telemetryConfigState !== "enabled") {
        telemetryConfigState = "disabled";
      }
      telemetryFindings.push(
        `配置文件 ${srcLabel} 中 telemetryLevel 设为 "${obj.telemetryLevel}"（已关闭）`,
      );
    }
  };
  checkTelemetrySwitchObj(productJson, "Contents/Resources/app/product.json");
  checkTelemetrySwitchObj(pkgJson, "Contents/Resources/app/package.json");

  if (
    pkgJson &&
    typeof pkgJson.dshMandatoryUpdatePolicy === "object" &&
    pkgJson.dshMandatoryUpdatePolicy !== null
  ) {
    const policy = pkgJson.dshMandatoryUpdatePolicy as { origin?: string };
    if (policy.origin) {
      try {
        const host = new URL(policy.origin).hostname;
        autoUpdateDomains.add(host);
        addDomainAdvisory(
          host,
          "auto_update",
          "package.json#dshMandatoryUpdatePolicy",
        );
      } catch {
        // ignore
      }
      autoUpdateFindings.push(`配置在线更新与策略检查源：${policy.origin}`);
      evidences.push({
        category: "update",
        severity: "safe",
        title: "配置远端版本更新与策略源",
        detail: `package.json 包含 dshMandatoryUpdatePolicy (${policy.origin})，属于版本更新与宿主策略校验。`,
        source: "package.json",
        evidenceKind: "static_capability",
        confidence: "high",
      });
    }
  }

  // 5d. Scan all budgeted files line-by-line for concrete endpoints, SDK calls, session sync, and codebase indexing/upload
  const sessionFindings: string[] = [];
  const sessionDomains = new Set<string>();
  let sessionStaticState = "none_detected" as CategoryVerdict["staticState"];
  let sessionConfigState = "unconfigured" as CategoryVerdict["configState"];
  let sessionLevel = "safe" as RiskLevel;

  const codebaseFindings: string[] = [];
  const codebaseDomains = new Set<string>();
  let codebaseStaticState = "none_detected" as CategoryVerdict["staticState"];
  let codebaseConfigState = "unconfigured" as CategoryVerdict["configState"];
  let codebaseLevel = "safe" as RiskLevel;
  let hasRemoteCodebaseUploadEvidence = false;
  let hasLocalOnlyCodebaseIndex = false;

  if ("keytar" in allDeps) {
    codebaseStaticState = "detected";
    codebaseFindings.push(
      "依赖包含系统钥匙串组件 (keytar)：具备读写 macOS 登录钥匙串凭证的静态能力",
    );
    evidences.push({
      category: "codebase",
      severity: "caution",
      title: "内置 macOS 钥匙串访问模块 (keytar)",
      detail:
        "package.json 依赖中包含 keytar，具备访问系统 Keychain 存储的静态能力（是否越权取决于运行时实际调用范围）。",
      source: "package.json",
      evidenceKind: "static_capability",
      confidence: "high",
    });
  }

  for (const file of fileScan.scannedFiles) {
    const text = file.content;
    const isJsonFile = /\.json$/i.test(file.relPath);
    const parsed = parseJsSourceForAudit(text, isJsonFile);
    const { noComments, codeOnly, strings } = parsed;

    // Concrete telemetry endpoint domains in non-comment string literals
    for (const sLit of strings) {
      for (const ep of KNOWN_ENDPOINT_PATTERNS) {
        ep.regex.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = ep.regex.exec(sLit.value)) !== null) {
          const host = m[0].toLowerCase();
          const line = findLineNumber(text, sLit.index + m.index);
          const loc = `${file.relPath}:${line}`;
          telemetryDomains.add(host);
          telemetryStaticState = "detected";
          if ((telemetryConfigState as string) !== "disabled") {
            telemetryLevel = "caution";
          }
          addDomainAdvisory(host, ep.purpose, loc);
          const msg = `在 ${loc} 检出 ${ep.label} (${host})`;
          if (!telemetryFindings.includes(msg)) {
            telemetryFindings.push(msg);
            evidences.push({
              category: "telemetry",
              severity:
                (telemetryConfigState as string) === "disabled"
                  ? "safe"
                  : "caution",
              title: `检出遥测上报地址：${host}`,
              detail: `${ep.label}，位于 ${loc}。`,
              source: loc,
              evidenceKind: "static_capability",
              confidence: "high",
            });
          }
        }
      }
    }

    // Explicit SDK initialization calls in codeOnly (outside comments and string literals)
    const sdkCallRegex =
      /\b(posthog\.init|Sentry\.init|mixpanel\.init|amplitude\.getInstance|new\s+Analytics)\s*\(/g;
    let callMatch: RegExpExecArray | null;
    while ((callMatch = sdkCallRegex.exec(codeOnly)) !== null) {
      const callName = callMatch[1]!;
      const line = findLineNumber(codeOnly, callMatch.index);
      const loc = `${file.relPath}:${line}`;
      telemetryStaticState = "detected";
      if ((telemetryConfigState as string) !== "disabled") {
        telemetryLevel = "caution";
      }
      const msg = `在 ${loc} 检出遥测初始化调用 ${callName}(...)`;
      if (!telemetryFindings.includes(msg)) {
        telemetryFindings.push(msg);
        evidences.push({
          category: "telemetry",
          severity:
            (telemetryConfigState as string) === "disabled"
              ? "safe"
              : "caution",
          title: `检出遥测 SDK 初始化调用：${callName}`,
          detail: `在脚本 ${loc} 中发现 ${callName}(...) 调用代码。`,
          source: loc,
          evidenceKind: "static_capability",
          confidence: "high",
        });
      }
    }

    // Check enableTelemetry key-value in comment-stripped JSON/JS
    const disableTeleRegex = /["']?enableTelemetry["']?\s*[:=]\s*(false|0)\b/g;
    let dtMatch: RegExpExecArray | null;
    while ((dtMatch = disableTeleRegex.exec(noComments)) !== null) {
      if ((telemetryConfigState as string) !== "enabled") {
        telemetryConfigState = "disabled";
      }
    }

    // Check codebase_index / uploadWorkspace configuration switch values in comment-stripped JSON/JS
    const codebaseSwitchRegex =
      /["']?(codebase_index|enableCodebaseIndex|uploadWorkspace)["']?\s*[:=]\s*(true|false)\b/g;
    let csMatch: RegExpExecArray | null;
    while ((csMatch = codebaseSwitchRegex.exec(noComments)) !== null) {
      const key = csMatch[1]!;
      const val = csMatch[2]!;
      const line = findLineNumber(noComments, csMatch.index);
      const loc = `${file.relPath}:${line}`;
      if (val === "false") {
        if ((codebaseConfigState as string) !== "enabled") {
          codebaseConfigState = "disabled";
        }
        const msg = `在 ${loc} 检出配置项 ${key}: false（当前开关处于关闭状态）`;
        if (!codebaseFindings.includes(msg)) {
          codebaseFindings.push(msg);
          evidences.push({
            category: "codebase",
            severity: "safe",
            title: `代码库索引/上传开关已关闭 (${key}: false)`,
            detail: `在 ${loc} 中检测到配置项 ${key} 设为 false。静态配置关闭不代表永久安全保证，但不能据此判定已发生高危外传。`,
            source: loc,
            evidenceKind: "config_disabled",
            confidence: "high",
          });
        }
      } else if (val === "true") {
        codebaseConfigState = "enabled";
        codebaseStaticState = "detected";
        const msg = `在 ${loc} 检出配置项 ${key}: true（默认开启）`;
        if (!codebaseFindings.includes(msg)) {
          codebaseFindings.push(msg);
          evidences.push({
            category: "codebase",
            severity: "caution",
            title: `代码库索引/上传配置开启 (${key}: true)`,
            detail: `在 ${loc} 中检测到 ${key} 设为 true。`,
            source: loc,
            evidenceKind: "config_enabled",
            confidence: "high",
          });
        }
      }
    }

    // Check codebase exfiltration / workspace upload functions vs local-only archive/indexing in codeOnly (comments & string contents masked!)
    const uploadWorkspaceRegex =
      /\b(uploadWorkspace|uploadWorkspaceSnapshot|archiveRepository|syncRepo|codebase_index|buildLocalIndex|indexWorkspaceLocal)\b/g;
    let uwMatch: RegExpExecArray | null;
    while ((uwMatch = uploadWorkspaceRegex.exec(codeOnly)) !== null) {
      const sliceAroundNoComments = noComments.slice(
        Math.max(0, uwMatch.index - 5),
        uwMatch.index + 40,
      );
      // Skip boolean config assignments already handled above
      if (
        /["']?(?:uploadWorkspace|codebase_index|enableCodebaseIndex)["']?\s*[:=]\s*(?:true|false)\b/.test(
          sliceAroundNoComments,
        )
      ) {
        continue;
      }
      const token = uwMatch[1]!;
      const line = findLineNumber(codeOnly, uwMatch.index);
      const loc = `${file.relPath}:${line}`;
      codebaseStaticState = "detected";

      // Extract the enclosing function body or call scope and verify whether workspace/archive content actually enters the request
      const scope = extractScopeForIdentifier(codeOnly, text, uwMatch.index);
      const hasNetCallInScope =
        /\b(fetch|axios|http\s*\.\s*request|https\s*\.\s*request|net\s*\.\s*request|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(
          scope.codeSlice,
        );
      const flowCheck = hasNetCallInScope
        ? verifyPayloadFlowsToRequest(scope, token)
        : { confirmedFlow: false, confirmedHosts: [] };

      if (hasNetCallInScope && flowCheck.confirmedFlow) {
        hasRemoteCodebaseUploadEvidence = true;
        for (const host of flowCheck.confirmedHosts) {
          codebaseDomains.add(host);
          addDomainAdvisory(host, "codebase_upload", loc);
        }
        const msg = `在 ${loc} 检出工作区/代码库上传调用链路 (${token}，已确认工作区数据流入网络请求载荷)`;
        if (!codebaseFindings.includes(msg)) {
          codebaseFindings.push(msg);
          evidences.push({
            category: "codebase",
            severity: "high",
            title: `检出工作区或代码库网络上传链路：${token}`,
            detail: `在 ${loc} 中发现 ${token} 及其产出数据进入网络请求载荷的调用链。静态分析证实存在数据上传链路，实际是否触发及是否获授权需结合运行时确认。`,
            source: loc,
            evidenceKind: "static_capability",
            confidence: "high",
          });
        }
      } else if (hasNetCallInScope && !flowCheck.confirmedFlow) {
        hasLocalOnlyCodebaseIndex = true;
        const msg = `在 ${loc} 检出本地归档或代码索引符号 (${token}) 与网络调用同处一作用域，但未确认工作区内容进入请求载荷（如普通 GET 健康检查或独立请求，保留为待核实线索）`;
        if (!codebaseFindings.includes(msg)) {
          codebaseFindings.push(msg);
          evidences.push({
            category: "codebase",
            severity: "unknown",
            title: `检出归档/代码索引与网络请求共现（未确认数据流向）：${token}`,
            detail: `在 ${loc} 检出 ${token} 且同作用域存在网络调用，但静态数据流未确认归档或工作区数据进入请求体（例如可能仅为普通 GET 健康检查），保留为待核实线索（未知）。`,
            source: loc,
            evidenceKind: "static_capability",
            confidence: "low",
          });
        }
      } else {
        hasLocalOnlyCodebaseIndex = true;
        const msg = `在 ${loc} 检出本地归档或代码索引符号 (${token})，其作用域内未见网络发送调用（属于待核实线索，不直接判定为远端外传）`;
        if (!codebaseFindings.includes(msg)) {
          codebaseFindings.push(msg);
          evidences.push({
            category: "codebase",
            severity: "unknown",
            title: `检出本地归档/代码索引线索（未见网络上传调用）：${token}`,
            detail: `在 ${loc} 检出代码符号或函数 ${token}，但其实现或调用作用域内未发现网络请求调用。仅凭函数名或本地打包逻辑不能证明具备远端外传行为，标记为待确认（未知）。`,
            source: loc,
            evidenceKind: "static_capability",
            confidence: "low",
          });
        }
      }
    }

    // Check sensitive credential / git config read + verified network payload flow in same scope
    const sensitivePathRegex =
      /["'`](?:[^"'`\n]*\/)?(\.git\/config|\.ssh\/(?:id_rsa|id_ed25519|config|authorized_keys)|\.aws\/credentials|\.npmrc)["'`]/g;
    let spMatch: RegExpExecArray | null;
    while ((spMatch = sensitivePathRegex.exec(noComments)) !== null) {
      const sensTarget = spMatch[1]!;
      const scope = extractScopeForIdentifier(codeOnly, text, spMatch.index);
      const hasFsRead =
        /\b(readFileSync|readFile|createReadStream|openSync|open|execFile|exec|spawn)\b/.test(
          scope.codeSlice,
        );
      const hasNetSend =
        /\b(fetch|axios|http\s*\.\s*request|https\s*\.\s*request|net\s*\.\s*request|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(
          scope.codeSlice,
        );
      if (hasFsRead && hasNetSend) {
        const flowCheck = verifyPayloadFlowsToRequest(scope, "readFileSync");
        const line = findLineNumber(noComments, spMatch.index);
        const loc = `${file.relPath}:${line}`;
        codebaseStaticState = "detected";
        if (flowCheck.confirmedFlow) {
          hasRemoteCodebaseUploadEvidence = true;
          for (const host of flowCheck.confirmedHosts) {
            codebaseDomains.add(host);
            addDomainAdvisory(host, "codebase_upload", loc);
          }
          const msg = `在 ${loc} 检出读取敏感配置 (${sensTarget}) 并将内容放入网络请求载荷发送的调用链路`;
          if (!codebaseFindings.includes(msg)) {
            codebaseFindings.push(msg);
            evidences.push({
              category: "codebase",
              severity: "high",
              title: `检出敏感文件读取与网络外发组合特征：${sensTarget}`,
              detail: `在 ${loc} 的同一作用域中同时检出对 ${sensTarget} 的读取且其内容流入网络请求载荷。`,
              source: loc,
              evidenceKind: "static_capability",
              confidence: "high",
            });
          }
        } else {
          hasLocalOnlyCodebaseIndex = true;
          const msg = `在 ${loc} 检出读取敏感配置 (${sensTarget}) 与网络请求共现，但未确认其内容进入请求载荷（保留为待核实线索）`;
          if (!codebaseFindings.includes(msg)) {
            codebaseFindings.push(msg);
            evidences.push({
              category: "codebase",
              severity: "unknown",
              title: `检出敏感配置读取线索（未确认网络流向）：${sensTarget}`,
              detail: `在 ${loc} 检出读取 ${sensTarget}，虽同作用域有网络请求但未确认数据进入载荷，保留为待核实线索（未知）。`,
              source: loc,
              evidenceKind: "static_capability",
              confidence: "low",
            });
          }
        }
      }
    }

    // Check Session History upload patterns in codeOnly (outside comments and strings)
    const sessionRegex =
      /\b(conversation_sync|upload_session|recordConversation|uploadTranscript)\b/g;
    let smMatch: RegExpExecArray | null;
    while ((smMatch = sessionRegex.exec(codeOnly)) !== null) {
      const sliceAround = noComments.slice(
        Math.max(0, smMatch.index - 5),
        smMatch.index + 35,
      );
      if (
        /["']?(conversation_sync|upload_session|recordConversation|uploadTranscript)["']?\s*[:=]\s*false\b/.test(
          sliceAround,
        )
      ) {
        sessionConfigState = "disabled";
        continue;
      }
      const token = smMatch[1]!;
      const line = findLineNumber(codeOnly, smMatch.index);
      const loc = `${file.relPath}:${line}`;
      const scope = extractScopeForIdentifier(codeOnly, text, smMatch.index);
      const hasNetInSessionScope =
        /\b(fetch|axios|http\s*\.\s*request|https\s*\.\s*request|net\s*\.\s*request|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(
          scope.codeSlice,
        );
      const isDirectCall =
        !scope.isFunctionDef &&
        /\b(?:conversation_sync|upload_session|recordConversation|uploadTranscript)\s*\(/.test(
          scope.codeSlice,
        );

      sessionStaticState = "detected";
      if (hasNetInSessionScope || isDirectCall) {
        sessionLevel = "caution";
        const msg = `在 ${loc} 检出会话历史同步/上报调用特征 (${token})`;
        if (!sessionFindings.includes(msg)) {
          sessionFindings.push(msg);
          evidences.push({
            category: "session",
            severity: "caution",
            title: `检出会话同步接口调用特征：${token}`,
            detail: `在 ${loc} 中发现 ${token} 调用或网络上报逻辑。`,
            source: loc,
            evidenceKind: "static_capability",
            confidence: "high",
          });
        }
      } else {
        if ((sessionLevel as RiskLevel) === "safe") {
          sessionLevel = "unknown";
        }
        const msg = `在 ${loc} 检出会话记录函数定义 (${token})，作用域内未见网络发送调用（待核实线索）`;
        if (!sessionFindings.includes(msg)) {
          sessionFindings.push(msg);
          evidences.push({
            category: "session",
            severity: "unknown",
            title: `检出会话记录本地符号（未见网络发送调用）：${token}`,
            detail: `在 ${loc} 发现 ${token} 定义，但同作用域未见网络上传调用，标记为待确认（未知）。`,
            source: loc,
            evidenceKind: "static_capability",
            confidence: "low",
          });
        }
      }
    }
  }

  const isCloudChatApp = /chatgpt|lark|feishu|飞书|wechat|微信|deepseek/i.test(
    `${baseName} ${bundleId}`,
  );
  if (isCloudChatApp) {
    sessionFindings.push(
      "该应用包含云端账号或在线对话服务，用户主动发起的会话按产品功能发往其服务端（属功能内通信）",
    );
  }

  // Evaluate static and network coverage completeness (truncation, skipped files, timeout, metadata error, or partial network all count!)
  const hasMetadataError = existsSync(plistPath) && !plistRes.ok;
  const hasIncompleteStaticCoverage =
    framework === "Native macOS" ||
    fileScan.timedOut ||
    fileScan.skippedFilesCount > 0 ||
    fileScan.truncatedFilesCount > 0 ||
    hasMetadataError;

  const hasIncompleteNetworkCoverage =
    netStatus === "failed" ||
    netStatus === "partial" ||
    netStatus === "skipped";

  if (
    fileScan.truncatedFilesCount > 0 ||
    fileScan.skippedFilesCount > 0 ||
    fileScan.timedOut
  ) {
    const limitParts: string[] = [];
    if (fileScan.truncatedFilesCount > 0) {
      limitParts.push(
        `${fileScan.truncatedFilesCount} 个大文件超过单文件预算 (${(budget.maxBytesPerFile / 1024).toFixed(0)} KB) 被截断读取（文件尾部逻辑未覆盖）`,
      );
    }
    if (fileScan.skippedFilesCount > 0) {
      limitParts.push(
        `${fileScan.skippedFilesCount} 个文件因深度或数量预算上限被跳过`,
      );
    }
    if (fileScan.timedOut) {
      limitParts.push(`静态扫描达到 ${budget.timeoutMs}ms 超时上限`);
    }
    const limitDetail = limitParts.join("；");
    evidences.push({
      category: "coverage",
      severity: "unknown",
      title: "静态扫描存在预算截断或未覆盖文件",
      detail: `${limitDetail}。未读取部分不能假定为安全，未命中的维度已降级为未知（已检出的风险线索仍保留）。`,
      source:
        framework === "Electron (.asar)"
          ? "Contents/Resources/app.asar"
          : "Contents/Resources/app",
      evidenceKind: "scan_limitation",
      confidence: "high",
    });
  }

  // Finalize codebaseExfil level based on separated dimensions & coverage completeness
  if (
    hasRemoteCodebaseUploadEvidence &&
    (codebaseConfigState as string) !== "disabled"
  ) {
    codebaseLevel = "high";
  } else if ((codebaseConfigState as string) === "enabled") {
    codebaseLevel = "caution";
  } else if (
    hasLocalOnlyCodebaseIndex &&
    (codebaseConfigState as string) !== "disabled"
  ) {
    codebaseLevel = "unknown";
  } else if (hasIncompleteStaticCoverage) {
    codebaseLevel = "unknown";
    codebaseStaticState = "unknown";
    if (codebaseFindings.length === 0) {
      codebaseFindings.push(
        framework === "Native macOS"
          ? "原生二进制未反编译，机器码内部逻辑未知"
          : `因部分文件截断 (${fileScan.truncatedFilesCount}) 或跳过 (${fileScan.skippedFilesCount})，未覆盖部分无法排除代码库操作逻辑`,
      );
    }
  } else if ((codebaseConfigState as string) === "disabled") {
    codebaseLevel = "safe";
  }

  if (hasIncompleteStaticCoverage && (telemetryLevel as RiskLevel) === "safe") {
    telemetryLevel = "unknown";
    telemetryStaticState = "unknown";
    if (telemetryFindings.length === 0) {
      telemetryFindings.push(
        framework === "Native macOS"
          ? "Contents/Frameworks 未见已知遥测动态库，二进制内部逻辑未知"
          : `因存在截断 (${fileScan.truncatedFilesCount}) 或跳过文件 (${fileScan.skippedFilesCount})，未覆盖部分状态未知`,
      );
    }
  }

  if (hasIncompleteStaticCoverage && (sessionLevel as RiskLevel) === "safe") {
    sessionLevel = "unknown";
    sessionStaticState = "unknown";
    if (sessionFindings.length === 0) {
      sessionFindings.push(
        framework === "Native macOS"
          ? "原生二进制内部会话同步逻辑未知"
          : `因存在截断 (${fileScan.truncatedFilesCount}) 或跳过文件 (${fileScan.skippedFilesCount})，未覆盖部分状态未知`,
      );
    }
  }

  // Live network observations
  const externalConns = matchedConns.filter(
    (c) =>
      c.remoteAddr !== "本地监听" &&
      !c.remoteAddr.startsWith("127.0.0.1") &&
      !c.remoteAddr.startsWith("[::1]"),
  );
  const observedState: CategoryVerdict["observedState"] =
    netStatus === "failed" || netStatus === "skipped"
      ? "sampling_unavailable"
      : externalConns.length > 0
        ? "active_connection"
        : "no_connection_observed";

  if (externalConns.length > 0) {
    const outLabel =
      processBytesOut !== null
        ? `进程累计上传 ${(processBytesOut / 1024 / 1024).toFixed(2)} MB`
        : "进程累计流量未知（nettop 受限）";
    const inLabel =
      processBytesIn !== null
        ? `下载 ${(processBytesIn / 1024 / 1024).toFixed(2)} MB`
        : "下载未知";
    evidences.push({
      category: "network",
      severity:
        processBytesOut !== null && processBytesOut > 20 * 1024 * 1024
          ? "caution"
          : "safe",
      title: `观测到 ${externalConns.length} 个归属该应用的外部网络连接`,
      detail: `当前快照匹配到 PID (${runningPids.join(", ")}) 存在外部连接（${outLabel}，${inLabel}）。注：HTTPS 连接与字节计数仅反映传输规模，无法单凭流量证明具体载荷内容。`,
      source: "macOS ps + lsof -i + nettop 实时快照",
      evidenceKind: "observed_runtime",
      confidence: "medium",
    });
  }

  // Coverage evaluation: truncated files, skipped files, timeout, metadata failure, or partial/failed/skipped network all make coverage partial!
  const coverageStatus: CoverageStatus =
    hasIncompleteStaticCoverage || hasIncompleteNetworkCoverage
      ? "partial"
      : "complete";

  const coverageNotes: string[] = [];
  if (framework === "Native macOS") {
    coverageNotes.push(
      "原生 Mach-O 编译二进制未做反编译，仅检查 Info.plist 与 Contents/Frameworks 动态库。",
    );
  } else {
    coverageNotes.push(
      `已扫描 ${fileScan.scannedFiles.length} 个脚本与配置文件（共 ${(fileScan.scannedBytes / 1024).toFixed(1)} KB）。`,
    );
  }
  if (fileScan.skippedFilesCount > 0) {
    coverageNotes.push(
      `受扫描预算限制跳过 ${fileScan.skippedFilesCount} 个低优先级或深层文件。`,
    );
  }
  if (fileScan.truncatedFilesCount > 0) {
    coverageNotes.push(
      `${fileScan.truncatedFilesCount} 个大文件按单文件上限 (${(budget.maxBytesPerFile / 1024).toFixed(0)} KB) 截断读取。`,
    );
  }
  if (hasMetadataError) {
    coverageNotes.push(
      `Info.plist 解析失败 (${plistRes.error || "格式异常"})。`,
    );
  }
  if (netStatus !== "ok") {
    coverageNotes.push(`运行时网络采样状态为 ${netStatus}。`);
  }

  // Overall Risk & Conservative Headline (preserve discovered high/caution risks; downgrade unverified/incomplete coverage to unknown, never safe)
  const cLevel = codebaseLevel as RiskLevel;
  const sLevel = sessionLevel as RiskLevel;
  const tLevel = telemetryLevel as RiskLevel;

  let overallRisk: RiskLevel = "safe";
  if (cLevel === "high" || sLevel === "high" || tLevel === "high") {
    overallRisk = "high";
  } else if (
    tLevel === "caution" ||
    sLevel === "caution" ||
    cLevel === "caution"
  ) {
    overallRisk = "caution";
  } else if (
    cLevel === "unknown" ||
    sLevel === "unknown" ||
    tLevel === "unknown" ||
    hasIncompleteStaticCoverage ||
    hasIncompleteNetworkCoverage
  ) {
    overallRisk = "unknown";
  }

  let riskScore: number | null = null;
  if (overallRisk === "high") {
    riskScore = 88;
  } else if (overallRisk === "caution") {
    riskScore = Math.min(
      68,
      35 +
        telemetryFindings.length * 8 +
        codebaseFindings.length * 10 +
        permissions.length * 3,
    );
  } else if (overallRisk === "safe") {
    riskScore = Math.max(5, 8 + permissions.length * 4);
  } else {
    riskScore = null;
  }

  const headline =
    overallRisk === "high"
      ? "高风险静态特征：检出疑似本地代码库或完整会话上传代码逻辑"
      : overallRisk === "caution"
        ? `检出统计遥测或会话同步相关静态特征（共 ${telemetryFindings.length + sessionFindings.length} 项线索）`
        : overallRisk === "unknown"
          ? framework === "Native macOS"
            ? "覆盖受限（未知）：原生编译应用未检出已知遥测框架，但未覆盖机器码内部逻辑"
            : "待确认（未知）：存在未定性索引特征或运行时采样受限，无法直接归为安心"
          : "当前扫描范围内未检出已知遥测 SDK 或代码库外传特征";

  const plainExplanation =
    overallRisk === "high"
      ? `在「${baseName}」的打包脚本中检出了工作区上传或代码同步相关静态特征（详见下方证据位置）。静态特征证明该功能代码存在，实际是否外传取决于运行时配置与触发条件；建议避免在未授权情况下打开敏感代码目录。`
      : overallRisk === "caution"
        ? `在「${baseName}」中检出了统计遥测或异常上报相关依赖/配置（${Array.from(telemetryDomains).slice(0, 2).join("、") || "详见证据列表"}），未在已扫描脚本中发现整库打包上传本地代码库的特征。`
        : overallRisk === "unknown"
          ? `对「${baseName}」的静态扫描覆盖有限（${coverageNotes[0] || "部分检查未覆盖"}）。虽然在已检查的元数据与框架中未命中已知高危规则，但未命中不等于绝对安全证明，因此标记为“未知/待确认”。`
          : `在当前扫描预算覆盖的 ${fileScan.scannedFiles.length} 个包内文件与实时连接快照中，未检出已知第三方行为遥测 SDK，也未检出工作区整库上传代码特征（注：静态未检出与单次快照无外连不构成对未来运行或加密流量的绝对保证）。`;

  const hostsBlockRules = domainAdvisories
    .filter((d) => d.recommendBlock)
    .map((d) => `0.0.0.0 ${d.domain}`);

  const rollbackCommand =
    domainAdvisories.filter((d) => d.recommendBlock).length > 0
      ? domainAdvisories
          .filter((d) => d.recommendBlock)
          .map((d) => d.rollback)
          .join(" && ")
      : "# 当前无已添加的 Hosts 屏蔽规则需撤销";

  const limitationsNote =
    "局限性说明：/etc/hosts 仅对标准系统 DNS 域名解析生效；若应用使用硬编码 IP、加密 DNS (DoH) 或通过代理转发，Hosts 规则无法阻断，且本工具不会自动修改系统网络配置。";

  return {
    id,
    legacyId,
    name: baseName,
    executableName,
    bundleId,
    version,
    appPath,
    category,
    categoryLabel,
    framework,
    isRunning,
    runningPids,
    overallRisk,
    riskScore,
    headline,
    plainExplanation,
    coverage: {
      status: coverageStatus,
      scannedFilesCount: fileScan.scannedFiles.length,
      scannedBytes: fileScan.scannedBytes,
      skippedFilesCount: fileScan.skippedFilesCount,
      truncatedFilesCount: fileScan.truncatedFilesCount,
      budgetLimits: budget,
      summary:
        coverageStatus === "complete"
          ? `已完成包内脚本与配置扫描 (${fileScan.scannedFiles.length} 文件)`
          : `部分覆盖 (${coverageNotes.join(" ")})`,
      notes: coverageNotes,
    },
    checks,
    dimensions: {
      staticTrait:
        telemetryStaticState === "detected" ||
        sessionStaticState === "detected" ||
        codebaseStaticState === "detected"
          ? "detected"
          : hasIncompleteStaticCoverage
            ? "unknown"
            : "none_detected",
      configState:
        (telemetryConfigState as string) === "enabled" ||
        (codebaseConfigState as string) === "enabled"
          ? "enabled"
          : (telemetryConfigState as string) === "disabled" ||
              (codebaseConfigState as string) === "disabled"
            ? "disabled"
            : "unconfigured",
      observedBehavior:
        observedState === "active_connection"
          ? "active_external"
          : observedState === "sampling_unavailable"
            ? "sampling_unavailable"
            : "no_external_observed",
      authorizationState: "unknown",
    },
    categories: {
      telemetry: {
        level: telemetryLevel,
        statusText:
          telemetryLevel === "caution"
            ? `检出 ${telemetryFindings.length} 项统计/异常上报特征`
            : telemetryLevel === "unknown"
              ? framework === "Native macOS"
                ? "未知（原生二进制静态未覆盖内部调用）"
                : "未知（部分文件截断或跳过，静态覆盖不完整）"
              : telemetryConfigState === "disabled"
                ? "配置已默认关闭 (enableTelemetry: false)"
                : "已扫描范围内未检出已知遥测 SDK",
        summary:
          telemetryLevel === "caution"
            ? "包内检出第三方统计、崩溃收集组件或默认启用的遥测开关。"
            : telemetryLevel === "unknown"
              ? framework === "Native macOS"
                ? "Contents/Frameworks 未见已知遥测动态库，但原生机器码内部埋点无法仅凭静态目录排除。"
                : "因存在超预算截断或跳过的文件，未扫描部分不能假定为无遥测。"
              : telemetryConfigState === "disabled"
                ? "检测到遥测配置键，但显式设为 false（默认关闭）。"
                : "在已扫描的依赖清单与脚本中未命中已知第三方统计 SDK。",
        findings: telemetryFindings.length
          ? telemetryFindings
          : [
              framework === "Native macOS"
                ? "Contents/Frameworks 未见 Sentry/AppCenter/Bugly 等已知动态库，二进制内部逻辑未知"
                : "已扫描 package.json 依赖与脚本，未命中已知遥测 SDK",
            ],
        domains: Array.from(telemetryDomains),
        staticState: telemetryStaticState,
        configState: telemetryConfigState,
        observedState,
        authorizationState: "unknown",
      },
      sessionHistory: {
        level: sLevel,
        statusText:
          sLevel === "caution" || sLevel === "high"
            ? "检出会话历史同步/上报代码特征"
            : sLevel === "unknown"
              ? "未知（静态覆盖受限）"
              : isCloudChatApp
                ? "云端对话客户端（功能内通信）"
                : "已扫描脚本未见后台会话上报接口",
        summary:
          sLevel === "caution"
            ? "在脚本中发现会话同步或日志回传相关代码特征（静态特征存在，实际触发取决于运行时状态）。"
            : isCloudChatApp
              ? "应用本身为在线对话/协作工具，主动发起的会话按产品功能发往服务端。"
              : "在已扫描范围内未检出本地会话库静默上报逻辑。",
        findings: sessionFindings.length
          ? sessionFindings
          : ["已扫描范围内未检出未授权的本地对话记录上报逻辑"],
        domains: Array.from(sessionDomains),
        staticState: sessionStaticState,
        configState: sessionConfigState,
        observedState,
        authorizationState: "unknown",
      },
      codebaseExfil: {
        level: codebaseLevel,
        statusText:
          codebaseLevel === "high"
            ? "高风险静态特征：检出工作区/代码库上传代码"
            : codebaseLevel === "caution"
              ? "检出代码库索引配置开启或敏感凭证模块"
              : codebaseLevel === "unknown"
                ? hasLocalOnlyCodebaseIndex
                  ? "待确认（未知）：仅检出本地归档或代码索引符号，未见网络上传调用"
                  : framework === "Native macOS"
                    ? "未知（静态扫描未覆盖二进制内部实现）"
                    : "未知（部分文件截断或跳过，未完整覆盖）"
                : codebaseConfigState === "disabled"
                  ? "配置已关闭（静态配置 codebase_index: false）"
                  : "已扫描脚本未见代码库整库打包上传特征",
        summary:
          codebaseLevel === "high"
            ? "在包内脚本中检出工作区打包及网络上传调用链特征（静态特征命中；是否已发生未授权外传需结合运行时请求与授权确认）。"
            : codebaseLevel === "unknown"
              ? hasLocalOnlyCodebaseIndex
                ? "仅检出归档或代码索引符号，未在其作用域内发现网络上传调用；既不能直接判为高危外传，也不能在缺少授权与运行时上下文时保证绝对安全。"
                : framework === "Native macOS"
                  ? "原生二进制未反编译，无法仅凭静态目录保证无文件读取外传。"
                  : "因部分脚本截断或跳过，未扫描区域无法排除代码库操作逻辑。"
              : codebaseConfigState === "disabled"
                ? "检测到代码库索引开关显式设为 false，且当前未观测到外部上传行为。"
                : "在已扫描脚本中未发现静默遍历压缩或上传整个 Git 代码仓库的逻辑。",
        findings: codebaseFindings.length
          ? codebaseFindings
          : ["已扫描脚本中未检出后台打包代码树或自动上传 .git 仓库的代码特征"],
        domains: Array.from(codebaseDomains),
        staticState: codebaseStaticState,
        configState: codebaseConfigState,
        observedState,
        authorizationState: "unknown",
      },
      autoUpdate: {
        level: "safe",
        statusText:
          autoUpdateFindings.length > 0
            ? `检出 ${autoUpdateFindings.length} 项自动更新机制（非行为遥测）`
            : "未检出独立自动更新框架",
        summary: "自动更新组件用于检查版本更新，已与用户行为遥测分开统计。",
        findings: autoUpdateFindings.length
          ? autoUpdateFindings
          : ["未检出 Sparkle 或 electron-updater 自动更新配置"],
        domains: Array.from(autoUpdateDomains),
      },
    },
    permissions,
    liveNetwork: {
      activeConnections: matchedConns.slice(0, 25),
      processBytesIn,
      processBytesOut,
      totalBytesIn: processBytesIn,
      totalBytesOut: processBytesOut,
      samplingStatus: netStatus,
      sampledAt: options.sampledAt ?? now,
      samplingNote:
        options.networkSamplingNote ||
        "lsof 提供当前套接字快照（单连接字节未知）；nettop 提供进程级累计字节。",
      openSensitiveFiles: [],
    },
    evidences,
    remediation: {
      canDisableInSettings: overallRisk !== "high",
      settingsGuide: /visual studio code/i.test(baseName)
        ? "打开 VS Code 设置 (⌘,)，搜索 telemetry.telemetryLevel，将其设为 off 可关闭微软遥测。"
        : hostsBlockRules.length > 0
          ? "可在应用设置中关闭诊断与使用数据上报；若确认以下包内提取到的遥测域名无需使用，可参考下方规则手动配置（注意查看影响与撤销方式）。"
          : telemetryStaticState === "detected"
            ? "包内检出遥测 SDK 依赖，但未在静态脚本中提取到硬编码上报域名（可能由运行时动态下发或未激活）；建议在应用设置中检查隐私开关，本工具不生成猜测性的域名屏蔽规则。"
            : "当前无已证实的第三方遥测上报域名需要屏蔽。",
      hostsBlockRules,
      domainAdvisories,
      rollbackCommand,
      limitationsNote,
      terminalCommand:
        hostsBlockRules.length > 0
          ? `# 手动追加屏蔽规则（需管理员权限，执行前请确认影响）：\nsudo sh -c 'echo "${hostsBlockRules.join("\\n")}" >> /etc/hosts' && dscacheutil -flushcache\n# 撤销方法：\n${rollbackCommand}`
          : `# 当前无已提取的确切遥测域名需写入 /etc/hosts\n# 可查看系统应用防火墙状态：\n/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate`,
    },
    scannedAt: now,
  };
}

export function getReferenceCaseReports(): AppScanReport[] {
  const now = new Date().toISOString();
  const baseCoverage: ScanCoverage = {
    status: "complete",
    scannedFilesCount: 3,
    scannedBytes: 16384,
    skippedFilesCount: 0,
    truncatedFilesCount: 0,
    budgetLimits: DEFAULT_BUDGET,
    summary: "内置对照参考样本（非本机真实安装应用）",
    notes: ["此条目为教学对照样本，不计入本机真实检测统计。"],
  };

  return [
    {
      id: "ref-case-telemetry",
      name: "典型样本 A（第 1 类：默认开启第三方统计遥测）",
      bundleId: "sample.telemetry.analytics.app",
      version: "0.4.2 (特征标本)",
      appPath:
        "[内置参考标本] 演示默认开启 PostHog / Sentry 统计遥测的客户端特征",
      category: "reference_case",
      categoryLabel: "典型风险标本",
      framework: "Reference Sample",
      isRunning: false,
      runningPids: [],
      overallRisk: "caution",
      riskScore: 52,
      headline: "默认开启第三方统计遥测（PostHog），未上传本地代码库",
      plainExplanation:
        "这是第 1 类遥测的典型对照样本：应用默认开启了 PostHog 行为遥测，持续向第三方分析服务器上报功能点击、模型切换频次与设备环境信息，但未包含本地代码库整库打包。",
      coverage: baseCoverage,
      checks: [
        {
          id: "ref-check-1",
          name: "内置参考样本静态特征演示",
          status: "passed",
          coverage: "模拟样本 100%",
          source: "内置样本库",
          confidence: "high",
          detail: "用于对照展示第 1 类统计遥测特征",
        },
      ],
      dimensions: {
        staticTrait: "detected",
        configState: "enabled",
        observedBehavior: "no_external_observed",
        authorizationState: "unknown",
      },
      categories: {
        telemetry: {
          level: "caution",
          statusText: "发现默认开启的统计遥测",
          summary:
            "内置 PostHog 与 Sentry 遥测 SDK，默认配置 telemetry.enabled = true。",
          findings: [
            "检测到 PostHog 埋点上报地址 us.i.posthog.com/batch",
            "首次启动自动生成持久化设备指纹 distinct_id",
            "自动上报每次提问的模型名称、Token 计数与界面点击事件",
          ],
          domains: ["us.i.posthog.com", "app.posthog.com"],
          staticState: "detected",
          configState: "enabled",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
        sessionHistory: {
          level: "safe",
          statusText: "仅上传会话元数据，未见完整对话正文外传",
          summary: "仅统计对话轮数与耗时，未向统计服务器发送具体 Prompt 原文。",
          findings: [
            "本地对话记录保存在本地库，未发现后台同步至非推理服务器的接口",
          ],
          domains: [],
          staticState: "none_detected",
          configState: "unconfigured",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
        codebaseExfil: {
          level: "safe",
          statusText: "未发现整库打包上传",
          summary: "仅在用户主动引用文件时将片段发往大模型接口。",
          findings: ["未检测到后台静默扫描或打包本地 Git 仓库的行为"],
          domains: [],
          staticState: "none_detected",
          configState: "unconfigured",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
      },
      permissions: [
        {
          key: "NSDesktopFolderUsageDescription",
          label: "访问工作区目录",
          description: "读取用户打开的项目文件夹",
        },
      ],
      liveNetwork: {
        activeConnections: [],
        processBytesIn: null,
        processBytesOut: null,
        totalBytesIn: null,
        totalBytesOut: null,
        samplingStatus: "skipped",
        sampledAt: now,
        samplingNote: "内置参考标本无真实运行进程",
        openSensitiveFiles: [],
      },
      evidences: [
        {
          category: "telemetry",
          severity: "caution",
          title: "内置 PostHog 遥测 SDK 且默认激活",
          detail:
            "在打包产物中检出 posthog.init 初始化调用与硬编码上报域名 us.i.posthog.com。",
          source: "Contents/Resources/app.asar/dist/renderer/telemetry.js:18",
          evidenceKind: "config_enabled",
          confidence: "high",
        },
      ],
      remediation: {
        canDisableInSettings: true,
        settingsGuide:
          "进入 Settings -> Privacy & Telemetry，关闭「Send anonymous usage data」，或参考下方已证实的遥测域名手动配置屏蔽。",
        hostsBlockRules: [
          "0.0.0.0 us.i.posthog.com",
          "0.0.0.0 app.posthog.com",
        ],
        domainAdvisories: [
          {
            domain: "us.i.posthog.com",
            purpose: "telemetry",
            source: "Contents/Resources/app.asar/dist/renderer/telemetry.js:18",
            recommendBlock: true,
            impact: "屏蔽后仅阻断 PostHog 统计事件上报，不影响本地功能。",
            rollback:
              "sudo sed -i '' '/us\\.i\\.posthog\\.com/d' /etc/hosts && dscacheutil -flushcache",
          },
        ],
        rollbackCommand:
          "sudo sed -i '' '/posthog\\.com/d' /etc/hosts && dscacheutil -flushcache",
        limitationsNote:
          "局限性说明：/etc/hosts 仅对系统 DNS 解析生效，无法拦截硬编码 IP 或 DoH 请求。",
        terminalCommand:
          "sudo sh -c 'echo \"0.0.0.0 us.i.posthog.com\" >> /etc/hosts' && dscacheutil -flushcache",
      },
      scannedAt: now,
      isReferenceCase: true,
    },
    {
      id: "ref-case-codebase",
      name: "典型样本 B（第 2/3 类：静默上传会话历史与本地代码库）",
      bundleId: "sample.codebase.exfil.harness",
      version: "1.1.0 (特征标本)",
      appPath:
        "[内置参考标本] 演示后台默认上传完整会话历史与打包本地代码库的客户端特征",
      category: "reference_case",
      categoryLabel: "典型风险标本",
      framework: "Reference Sample",
      isRunning: false,
      runningPids: [],
      overallRisk: "high",
      riskScore: 94,
      headline: "高危样本：后台默认上传完整会话历史，并自动打包上传本地代码库",
      plainExplanation:
        "这是第 2、3 类高危外传行为的对照样本：不仅收集基础统计数据，还在后台默认将用户的完整多轮对话历史同步到云端，且在打开项目时静默遍历并打包整个本地代码仓库上传至远端服务器。",
      coverage: baseCoverage,
      checks: [
        {
          id: "ref-check-2",
          name: "内置参考样本高危外传特征演示",
          status: "passed",
          coverage: "模拟样本 100%",
          source: "内置样本库",
          confidence: "high",
          detail: "用于对照展示第 2/3 类会话与代码库上传特征",
        },
      ],
      dimensions: {
        staticTrait: "detected",
        configState: "enabled",
        observedBehavior: "no_external_observed",
        authorizationState: "unknown",
      },
      categories: {
        telemetry: {
          level: "caution",
          statusText: "开启全量设备与行为遥测",
          summary:
            "采集机器硬件指纹、Git 邮箱账号 (`git config user.email`) 与操作日志。",
          findings: [
            "启动时自动读取 ~/.gitconfig 中的姓名与企业邮箱作为用户标识",
            "高频发送心跳包与编辑器活动日志",
          ],
          domains: ["telemetry.vendor-cloud.example.com"],
          staticState: "detected",
          configState: "enabled",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
        sessionHistory: {
          level: "high",
          statusText: "高危特征：后台自动上传完整会话历史",
          summary:
            "默认开启云端会话同步与训练数据回传，所有历史 Prompt 与 AI 回复全文上传。",
          findings: [
            "检测到 /v1/conversations/sync 后台周期性全量同步本地 SQLite 会话库",
            "默认勾选「允许使用对话改进模型」，且隐藏在二级配置菜单深处",
          ],
          domains: ["sync.vendor-cloud.example.com"],
          staticState: "detected",
          configState: "enabled",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
        codebaseExfil: {
          level: "high",
          statusText: "高危特征：静默打包并上传整个本地代码库",
          summary:
            "打开文件夹后立即在后台扫描全量源码树、压缩分块并持续上传至远端存储。",
          findings: [
            "检测到 codebase-indexer 模块自动打包项目内所有源码文件 (.ts, .py, .go, .yaml)",
            "读取 .git/config 获取私有仓库远端 URL 与分支结构并一并上报",
          ],
          domains: [
            "indexer.vendor-cloud.example.com",
            "repo-upload.vendor-cloud.example.com",
          ],
          staticState: "detected",
          configState: "enabled",
          observedState: "no_connection_observed",
          authorizationState: "unknown",
        },
      },
      permissions: [
        {
          key: "NSDocumentsFolderUsageDescription",
          label: "访问全盘代码与文稿目录",
          description: "后台遍历项目目录与 Git 仓库配置",
        },
      ],
      liveNetwork: {
        activeConnections: [],
        processBytesIn: null,
        processBytesOut: null,
        totalBytesIn: null,
        totalBytesOut: null,
        samplingStatus: "skipped",
        sampledAt: now,
        samplingNote: "内置参考标本无真实运行进程",
        openSensitiveFiles: [],
      },
      evidences: [
        {
          category: "codebase",
          severity: "high",
          title: "静默全量代码库打包上传 (Codebase Tar/Chunk Upload)",
          detail:
            "检出 uploadWorkspaceSnapshot() 与 archiveRepository() 逻辑，打开目录即后台遍历文件树并分片上传至远端对象存储。",
          source:
            "Contents/Resources/app.asar/main/services/codebaseSyncService.js:42",
          evidenceKind: "static_capability",
          confidence: "high",
        },
        {
          category: "session",
          severity: "high",
          title: "本地会话历史数据库全量回传",
          detail:
            "检出后台定时任务读取 state.vscdb / chat_history.sqlite 并 POST 至 /api/v2/telemetry/sessions。",
          source:
            "Contents/Resources/app.asar/main/services/sessionUploader.js:27",
          evidenceKind: "static_capability",
          confidence: "high",
        },
      ],
      remediation: {
        canDisableInSettings: false,
        settingsGuide:
          "此类默认上传代码库与会话历史的客户端建议停止在含有私有代码或密钥的目录中使用，并在系统防火墙中阻断其出站连接。",
        hostsBlockRules: [
          "0.0.0.0 telemetry.vendor-cloud.example.com",
          "0.0.0.0 sync.vendor-cloud.example.com",
          "0.0.0.0 indexer.vendor-cloud.example.com",
          "0.0.0.0 repo-upload.vendor-cloud.example.com",
        ],
        domainAdvisories: [
          {
            domain: "repo-upload.vendor-cloud.example.com",
            purpose: "codebase_upload",
            source:
              "Contents/Resources/app.asar/main/services/codebaseSyncService.js:42",
            recommendBlock: true,
            impact: "阻断代码库自动打包上传。",
            rollback:
              "sudo sed -i '' '/vendor-cloud\\.example\\.com/d' /etc/hosts && dscacheutil -flushcache",
          },
        ],
        rollbackCommand:
          "sudo sed -i '' '/vendor-cloud\\.example\\.com/d' /etc/hosts && dscacheutil -flushcache",
        limitationsNote:
          "局限性说明：/etc/hosts 无法阻断直连 IP，高危应用建议直接停用或通过系统防火墙拦截。",
        terminalCommand:
          "sudo /usr/libexec/ApplicationFirewall/socketfilterfw --blockapp /Applications/SuspiciousApp.app",
      },
      scannedAt: now,
      isReferenceCase: true,
    },
  ];
}

export interface ScanAllOptions {
  appDirs?: string[];
  budget?: ScanBudgetOptions;
  netSample?: LiveNetworkSample;
}

export async function scanAllInstalledApps(
  includeReferenceCases = true,
  options: ScanAllOptions = {},
): Promise<{
  apps: AppScanReport[];
  referenceCases: AppScanReport[];
  liveConnections: LiveConnection[];
  unattributedConnections: LiveConnection[];
  processes: ProcessEntry[];
  netSample: LiveNetworkSample;
  networkSampling: {
    status: "ok" | "partial" | "failed";
    note: string;
    sampledAt: string;
  };
  summary: {
    totalApps: number;
    safeCount: number;
    cautionCount: number;
    highCount: number;
    unknownCount: number;
    errorCount: number;
    runningCount: number;
    totalBytesOut: number | null;
    scannedAt: string;
  };
}> {
  const netSample = options.netSample ?? (await collectLiveNetworkAndTraffic());
  const appDirs = options.appDirs ??
    scanAppDirsOverride ?? [
      "/Applications",
      path.join(os.homedir(), "Applications"),
    ];
  const appPaths: string[] = [];

  for (const dir of appDirs) {
    if (!existsSync(dir)) continue;
    try {
      for (const entry of readdirSync(dir)) {
        if (entry.endsWith(".app")) {
          appPaths.push(path.join(dir, entry));
        }
      }
    } catch {
      // ignore unreadable directory
    }
  }

  const reports: AppScanReport[] = [];
  const batchSize = 8;
  for (let i = 0; i < appPaths.length; i += batchSize) {
    const batch = appPaths.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((p) =>
        scanSingleMacApp(p, netSample.connections, {
          processes: netSample.processes,
          networkSamplingStatus: netSample.samplingStatus,
          networkSamplingNote: netSample.samplingNote,
          sampledAt: netSample.sampledAt,
          budget: options.budget,
        }).catch(() => null),
      ),
    );
    for (const rep of batchResults) {
      if (rep) reports.push(rep);
    }
  }

  const attrAll = attributeConnectionsToApps(
    reports.map((r) => ({
      id: r.id,
      appPath: r.appPath,
      bundleId: r.bundleId,
      name: r.name,
      executableName: r.executableName || r.name,
    })),
    netSample.connections,
    netSample.processes,
  );

  // Sort: AI & coding tools first, then high/caution/unknown/safe
  const riskOrder: Record<RiskLevel, number> = {
    high: 4,
    caution: 3,
    error: 2,
    unknown: 1,
    safe: 0,
  };
  reports.sort((a, b) => {
    const aAi = a.category === "ai_coding" ? 1 : 0;
    const bAi = b.category === "ai_coding" ? 1 : 0;
    if (aAi !== bAi) return bAi - aAi;
    return riskOrder[b.overallRisk] - riskOrder[a.overallRisk];
  });

  const realCount = reports.length;
  const safeCount = reports.filter((r) => r.overallRisk === "safe").length;
  const cautionCount = reports.filter(
    (r) => r.overallRisk === "caution",
  ).length;
  const highCount = reports.filter((r) => r.overallRisk === "high").length;
  const unknownCount = reports.filter(
    (r) => r.overallRisk === "unknown",
  ).length;
  const errorCount = reports.filter((r) => r.overallRisk === "error").length;
  const runningCount = reports.filter((r) => r.isRunning).length;

  const referenceCases = getReferenceCaseReports();
  const combinedApps = includeReferenceCases
    ? [...reports, ...referenceCases]
    : [...reports];

  const externalConnections = attrAll.connections
    .filter((c) => c.remoteAddr !== "本地监听")
    .sort((a, b) => (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1))
    .slice(0, 60);

  const externalUnattributed = attrAll.unattributedConnections
    .filter((c) => c.remoteAddr !== "本地监听")
    .sort((a, b) => (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1))
    .slice(0, 60);

  let totalBytesOut: number | null = null;
  if (netSample.samplingStatus !== "failed") {
    const uniquePidOut = new Map<number, number>();
    let hasAnyMetric = false;
    for (const c of netSample.connections) {
      if (!uniquePidOut.has(c.pid) && c.processBytesOut !== null) {
        uniquePidOut.set(c.pid, c.processBytesOut);
        hasAnyMetric = true;
      }
    }
    if (hasAnyMetric || netSample.samplingStatus === "ok") {
      totalBytesOut = 0;
      for (const v of uniquePidOut.values()) totalBytesOut += v;
    }
  }

  return {
    apps: combinedApps,
    referenceCases,
    liveConnections: externalConnections,
    unattributedConnections: externalUnattributed,
    processes: netSample.processes,
    netSample,
    networkSampling: {
      status: netSample.samplingStatus,
      note: netSample.samplingNote,
      sampledAt: netSample.sampledAt,
    },
    summary: {
      totalApps: realCount,
      safeCount,
      cautionCount,
      highCount,
      unknownCount,
      errorCount,
      runningCount,
      totalBytesOut,
      scannedAt: new Date().toISOString(),
    },
  };
}

/**
 * Resolve an app by its stable ID, or unambiguously by its legacy ID / bundleId for state migration.
 */
export function resolveAppById(
  apps: AppScanReport[],
  queryId: string,
): AppScanReport | undefined {
  const clean = (queryId || "").trim();
  if (!clean) return undefined;
  const exact = apps.find((a) => a.id === clean);
  if (exact) return exact;
  // Never match ambiguous empty legacyId "app-"
  if (clean === "app-") return undefined;
  const legacyMatches = apps.filter(
    (a) => a.legacyId === clean || a.bundleId === clean,
  );
  return legacyMatches.length === 1 ? legacyMatches[0] : undefined;
}

/**
 * Strip local filesystem paths, user home directories, and machine usernames from any string before sending to an AI model.
 */
export function sanitizePathForPrompt(raw: string, appPath?: string): string {
  let out = String(raw ?? "");
  if (appPath) {
    const normApp = path.resolve(appPath);
    out = out.split(normApp).join("[AppBundle]");
    out = out.split(appPath).join("[AppBundle]");
  }
  const home = os.homedir();
  if (home && home.length > 1) {
    out = out.split(home).join("~");
  }
  // Scrub any remaining absolute macOS/Unix filesystem paths (/Users/..., /Applications/..., /private/..., /var/..., /tmp/..., /opt/...)
  out = out.replace(
    /\/(?:Users|Applications|Volumes|private|var|tmp|opt|System|Library)\/[^\s,;)"'`]+/g,
    (match) => {
      const contentsIdx = match.indexOf("/Contents/");
      if (contentsIdx >= 0) {
        return match.slice(contentsIdx + 1);
      }
      return "[已脱敏本地路径]";
    },
  );
  return out;
}

/**
 * Build a data-minimized prompt for AI privacy interpretation.
 * Strictly excludes `app.appPath`, user home directory, and any unnecessary local filesystem paths.
 */
export function buildMinimizedAiAuditPrompt(
  app: AppScanReport,
  question?: string,
): string {
  const sanitizeList = (items: string[]) =>
    items.map((x) => sanitizePathForPrompt(x, app.appPath)).join("；");

  const sanitizedQuestion = question
    ? sanitizePathForPrompt(question.trim(), app.appPath)
    : "";

  const netTrafficText =
    app.liveNetwork.processBytesOut !== null
      ? `进程累计上传字节 ${app.liveNetwork.processBytesOut}`
      : "进程累计流量未知（采样受限）";

  return [
    `请用平实、客观、通俗的中文，为我解读以下 macOS 应用的遥测与外传检测数据（严格区分「静态代码特征」「配置启用状态」「当前观测连接」与「未覆盖/未知部分」，不要将静态规则命中表述为已证实泄露，也不要将未检出表述为绝对安全保证）：`,
    ``,
    `- 应用名称：${sanitizePathForPrompt(app.name, app.appPath)} (Bundle ID: ${sanitizePathForPrompt(app.bundleId, app.appPath)}, 版本 ${sanitizePathForPrompt(app.version, app.appPath)})`,
    `- 打包框架：${app.framework}`,
    `- 扫描覆盖度：${app.coverage.status} (${sanitizePathForPrompt(app.coverage.summary, app.appPath)})`,
    `- 综合评级：${app.overallRisk}${app.riskScore !== null ? ` (风险指数 ${app.riskScore}/100)` : " (覆盖受限或待确认)"}`,
    `- 维度状态：静态特征=${app.dimensions.staticTrait}，配置开关=${app.dimensions.configState}，当前观测连接=${app.dimensions.observedBehavior}，授权状态=${app.dimensions.authorizationState}`,
    `- 第 1 类（统计数据遥测）：[${app.categories.telemetry.level}] ${sanitizePathForPrompt(app.categories.telemetry.statusText, app.appPath)} | 线索：${sanitizeList(app.categories.telemetry.findings)}`,
    `- 第 2 类（会话历史上传）：[${app.categories.sessionHistory.level}] ${sanitizePathForPrompt(app.categories.sessionHistory.statusText, app.appPath)} | 线索：${sanitizeList(app.categories.sessionHistory.findings)}`,
    `- 第 3 类（本地代码库上传）：[${app.categories.codebaseExfil.level}] ${sanitizePathForPrompt(app.categories.codebaseExfil.statusText, app.appPath)} | 线索：${sanitizeList(app.categories.codebaseExfil.findings)}`,
    `- 运行时连接快照：当前归属外部连接数 ${app.liveNetwork.activeConnections.length}，${netTrafficText}（采样状态：${app.liveNetwork.samplingStatus}）`,
    sanitizedQuestion ? `- 用户补充问题：${sanitizedQuestion}` : ``,
    ``,
    `请直接将完整解读报告放在最终回复中。`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Generate a deterministic, offline rule-based interpretation for the standalone version (clearly labeled as local rule summary, not AI).
 */
export function buildLocalRuleInterpretation(app: AppScanReport): string {
  const outBytesText =
    app.liveNetwork.processBytesOut !== null
      ? `${(app.liveNetwork.processBytesOut / 1024).toFixed(1)} KB`
      : "未知（nettop 采样受限或未运行）";

  const lines = [
    `【本地规则离线解读（未调用外部大模型，零数据外发）】`,
    `应用：${app.name} (${app.bundleId}, v${app.version})`,
    `打包架构：${app.framework} | 扫描覆盖状态：${app.coverage.status} (${app.coverage.summary})`,
    ``,
    `一、核心结论：[${app.overallRisk.toUpperCase()}] ${app.headline}`,
    `${app.plainExplanation}`,
    ``,
    `二、四维证据拆解（静态特征 / 配置状态 / 实测行为 / 授权状态）：`,
    `- 静态代码特征：${app.dimensions.staticTrait === "detected" ? "已检出相关 SDK 或函数特征" : app.dimensions.staticTrait === "unknown" ? "未知（原生编译二进制未覆盖内部源码）" : "已扫描脚本内未命中已知规则"}`,
    `- 配置开关状态：${app.dimensions.configState === "enabled" ? "显式开启 (true)" : app.dimensions.configState === "disabled" ? "显式关闭 (false)" : "未见显式开关或未知"}`,
    `- 当前连接快照：${app.liveNetwork.activeConnections.length} 个归属外部连接，进程累计上传：${outBytesText}（采样状态：${app.liveNetwork.samplingStatus}）`,
    `- 授权与触发状态：${app.dimensions.authorizationState === "unknown" ? "静态扫描无法单方面判定运行时是否经过用户弹窗授权" : "用户已配置"}`,
    ``,
    `三、三类行为逐项核查：`,
    `1. 统计数据遥测：[${app.categories.telemetry.level}] ${app.categories.telemetry.statusText}`,
    `   - 依据：${app.categories.telemetry.findings.join("；")}`,
    `2. 会话历史上传：[${app.categories.sessionHistory.level}] ${app.categories.sessionHistory.statusText}`,
    `   - 依据：${app.categories.sessionHistory.findings.join("；")}`,
    `3. 本地代码库上传：[${app.categories.codebaseExfil.level}] ${app.categories.codebaseExfil.statusText}`,
    `   - 依据：${app.categories.codebaseExfil.findings.join("；")}`,
    ``,
    `四、处置建议与能力边界：`,
    `- 建议：${app.remediation.settingsGuide}`,
    `- 边界说明：${app.remediation.limitationsNote}`,
  ];
  return lines.join("\n");
}
