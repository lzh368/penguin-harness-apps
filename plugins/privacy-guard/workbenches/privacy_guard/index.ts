import { existsSync } from "node:fs";
import path from "node:path";
import type {
  WorkbenchPackage,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";
import {
  attributeConnectionsToApps,
  buildMinimizedAiAuditPrompt,
  collectLiveNetworkAndTraffic,
  getReferenceCaseReports,
  resolveAppById,
  scanAllInstalledApps,
  scanSingleMacApp,
  type AppScanReport,
  type LiveNetworkSample,
} from "./scanner.js";

interface AiAuditJob {
  id: string;
  appId: string;
  appName: string;
  sessionId: string;
  status: "running" | "completed" | "failed";
  answer: string;
  error: string | null;
  createdAt: string;
  mode?: "penguin_agent" | "local_rule_summary";
}

interface PersistedWorkbenchState {
  customAppPaths: string[];
  auditJobs: AiAuditJob[];
}

function readPersistedState(raw: unknown): PersistedWorkbenchState {
  if (!raw || typeof raw !== "object") {
    return { customAppPaths: [], auditJobs: [] };
  }
  const obj = raw as Record<string, unknown>;
  return {
    customAppPaths: Array.isArray(obj.customAppPaths)
      ? obj.customAppPaths.filter((x): x is string => typeof x === "string")
      : [],
    auditJobs: Array.isArray(obj.auditJobs)
      ? (obj.auditJobs as AiAuditJob[])
      : [],
  };
}

export async function scanCustomAppWithSample(
  appPath: string,
  netSample: LiveNetworkSample,
  prev?: AppScanReport,
): Promise<AppScanReport> {
  return scanSingleMacApp(appPath, netSample.connections, {
    processes: netSample.processes,
    networkSamplingStatus: netSample.samplingStatus,
    networkSamplingNote: netSample.samplingNote,
    sampledAt: netSample.sampledAt,
    previousId: prev?.id,
    previousBundleId: prev?.bundleId,
  });
}

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const host = use.host;
        let cachedScan: Awaited<
          ReturnType<typeof scanAllInstalledApps>
        > | null = null;
        const customReportsByPath = new Map<string, AppScanReport>();
        let stateLock: Promise<unknown> = Promise.resolve();
        let jobSeq = 0;

        function withStateLock<T>(
          fn: (state: PersistedWorkbenchState) => Promise<T> | T,
        ): Promise<T> {
          const next = stateLock.then(async () => {
            const current = readPersistedState(host.getState());
            const result = await fn(current);
            await host.setState(current);
            return result;
          });
          stateLock = next.then(
            () => undefined,
            () => undefined,
          );
          return next;
        }

        function recomputeSummaryCounts(
          scan: NonNullable<typeof cachedScan>,
        ): void {
          const real = scan.apps.filter((a) => !a.isReferenceCase);
          scan.summary.totalApps = real.length;
          scan.summary.safeCount = real.filter(
            (r) => r.overallRisk === "safe",
          ).length;
          scan.summary.cautionCount = real.filter(
            (r) => r.overallRisk === "caution",
          ).length;
          scan.summary.highCount = real.filter(
            (r) => r.overallRisk === "high",
          ).length;
          scan.summary.unknownCount = real.filter(
            (r) => r.overallRisk === "unknown",
          ).length;
          scan.summary.errorCount = real.filter(
            (r) => r.overallRisk === "error",
          ).length;
          scan.summary.runningCount = real.filter((r) => r.isRunning).length;
          scan.summary.scannedAt = new Date().toISOString();

          if (scan.netSample) {
            const attrAll = attributeConnectionsToApps(
              real.map((r) => ({
                id: r.id,
                appPath: r.appPath,
                bundleId: r.bundleId,
                name: r.name,
                executableName: r.executableName || r.name,
              })),
              scan.netSample.connections,
              scan.netSample.processes,
            );
            scan.liveConnections = attrAll.connections
              .filter((c) => c.remoteAddr !== "本地监听")
              .sort(
                (a, b) => (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1),
              )
              .slice(0, 60);
            scan.unattributedConnections = attrAll.unattributedConnections
              .filter((c) => c.remoteAddr !== "本地监听")
              .sort(
                (a, b) => (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1),
              )
              .slice(0, 60);
          }
        }

        async function runFullScan(): Promise<NonNullable<typeof cachedScan>> {
          const base = await scanAllInstalledApps(true);
          const snapshotState = readPersistedState(host.getState());
          const customPaths = Array.from(
            new Set([
              ...snapshotState.customAppPaths,
              ...customReportsByPath.keys(),
            ]),
          );

          // Always re-scan all registered customAppPaths on full scan / refresh using the same network sample
          for (const customPath of customPaths) {
            try {
              const prev = customReportsByPath.get(customPath);
              const customReport = await scanCustomAppWithSample(
                customPath,
                base.netSample,
                prev,
              );
              customReportsByPath.set(customPath, customReport);
              const existingIdx = base.apps.findIndex(
                (a) =>
                  !a.isReferenceCase &&
                  path.resolve(a.appPath) === path.resolve(customPath),
              );
              if (existingIdx >= 0) {
                base.apps[existingIdx] = customReport;
              } else {
                base.apps.unshift(customReport);
              }
            } catch {
              // ignore unexpected error
            }
          }

          recomputeSummaryCounts(base);

          // Migrate legacy auditJob appIds atomically under lock if unambiguous
          await withStateLock((state) => {
            for (const job of state.auditJobs) {
              const matched = resolveAppById(base.apps, job.appId);
              if (matched && matched.id !== job.appId) {
                job.appId = matched.id;
              }
            }
          });

          cachedScan = base;
          return base;
        }

        async function reconcileAuditJobs(): Promise<AiAuditJob[]> {
          const initial = readPersistedState(host.getState());
          const runningSnapshots = initial.auditJobs.filter(
            (j) => j.status === "running" && j.sessionId,
          );
          if (runningSnapshots.length === 0) {
            return initial.auditJobs;
          }

          const updates = new Map<
            string,
            {
              status: "completed" | "failed";
              answer: string;
              error: string | null;
            }
          >();

          for (const job of runningSnapshots) {
            try {
              const snap = await host.sessionResult(job.sessionId);
              if (snap.status === "completed") {
                updates.set(job.id, {
                  status: "completed",
                  answer: snap.text,
                  error: null,
                });
              } else if (snap.status === "failed") {
                updates.set(job.id, {
                  status: "failed",
                  answer: "",
                  error: snap.error || "分析会话执行失败",
                });
              }
            } catch (err) {
              updates.set(job.id, {
                status: "failed",
                answer: "",
                error: err instanceof Error ? err.message : "无法读取会话状态",
              });
            }
          }

          if (updates.size === 0) {
            return readPersistedState(host.getState()).auditJobs;
          }

          return withStateLock((state) => {
            for (const job of state.auditJobs) {
              const u = updates.get(job.id);
              if (u) {
                job.status = u.status;
                if (u.status === "completed") job.answer = u.answer;
                else job.error = u.error;
              }
            }
            return state.auditJobs;
          });
        }

        return {
          api: {
            main: {
              async handle(req): Promise<WorkbenchResponse> {
                if (req.path === "/scan" && req.method === "GET") {
                  const forceRefresh = req.query.refresh === "1" || !cachedScan;
                  const data = forceRefresh ? await runFullScan() : cachedScan!;
                  const jobs = await reconcileAuditJobs();
                  return {
                    body: {
                      ok: true,
                      ...data,
                      auditJobs: jobs,
                      capabilities: {
                        aiAdvisorMode: "penguin_agent",
                        aiDataScopeNotice:
                          "点击后仅向当前 PenguinHarness 会话发送应用名称、Bundle ID 及包内相对特征摘要，已剥离本机安装路径、用户名与家目录信息，不会自动外发。",
                      },
                    },
                  };
                }

                if (req.path === "/live-network" && req.method === "GET") {
                  const netSample = await collectLiveNetworkAndTraffic();
                  const realApps = (cachedScan?.apps ?? []).filter(
                    (a) => !a.isReferenceCase,
                  );
                  const attr = attributeConnectionsToApps(
                    realApps.map((r) => ({
                      id: r.id,
                      appPath: r.appPath,
                      bundleId: r.bundleId,
                      name: r.name,
                      executableName: r.executableName || r.name,
                    })),
                    netSample.connections,
                    netSample.processes,
                  );
                  const external = attr.connections
                    .filter((c) => c.remoteAddr !== "本地监听")
                    .sort(
                      (a, b) =>
                        (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1),
                    )
                    .slice(0, 60);
                  const unattributed = attr.unattributedConnections
                    .filter((c) => c.remoteAddr !== "本地监听")
                    .sort(
                      (a, b) =>
                        (b.processBytesOut ?? -1) - (a.processBytesOut ?? -1),
                    )
                    .slice(0, 60);
                  return {
                    body: {
                      ok: true,
                      liveConnections: external,
                      unattributedConnections: unattributed,
                      networkSampling: {
                        status: netSample.samplingStatus,
                        note: netSample.samplingNote,
                        sampledAt: netSample.sampledAt,
                      },
                      sampledAt: netSample.sampledAt,
                    },
                  };
                }

                if (req.path === "/scan-custom" && req.method === "POST") {
                  const body = (req.body ?? {}) as { appPath?: string };
                  const rawPath = (body.appPath ?? "").trim();
                  if (!rawPath) {
                    return {
                      status: 400,
                      body: {
                        ok: false,
                        error:
                          "请输入有效的应用路径（例如 /Applications/xxx.app）",
                      },
                    };
                  }
                  if (!existsSync(rawPath)) {
                    return {
                      status: 404,
                      body: { ok: false, error: `找不到路径：${rawPath}` },
                    };
                  }
                  const prev = customReportsByPath.get(rawPath);
                  const netSample = await collectLiveNetworkAndTraffic();
                  const report = await scanCustomAppWithSample(
                    rawPath,
                    netSample,
                    prev,
                  );
                  await withStateLock((state) => {
                    if (!state.customAppPaths.includes(rawPath)) {
                      state.customAppPaths.unshift(rawPath);
                    }
                  });
                  customReportsByPath.set(rawPath, report);
                  if (cachedScan) {
                    cachedScan.netSample = netSample;
                    cachedScan.processes = netSample.processes;
                    cachedScan.networkSampling = {
                      status: netSample.samplingStatus,
                      note: netSample.samplingNote,
                      sampledAt: netSample.sampledAt,
                    };
                    const existingIdx = cachedScan.apps.findIndex(
                      (a) =>
                        !a.isReferenceCase &&
                        path.resolve(a.appPath) === path.resolve(rawPath),
                    );
                    if (existingIdx >= 0) {
                      cachedScan.apps[existingIdx] = report;
                    } else {
                      cachedScan.apps.unshift(report);
                    }
                    recomputeSummaryCounts(cachedScan);
                  }
                  return {
                    body: {
                      ok: true,
                      report,
                    },
                  };
                }

                if (req.path === "/ai-audit" && req.method === "POST") {
                  const body = (req.body ?? {}) as {
                    appId?: string;
                    question?: string;
                  };
                  const appId = (body.appId ?? "").trim();
                  if (!appId) {
                    return {
                      status: 400,
                      body: { ok: false, error: "缺少 appId 参数" },
                    };
                  }
                  const fastPool = [
                    ...customReportsByPath.values(),
                    ...(cachedScan?.apps ?? []),
                    ...getReferenceCaseReports(),
                  ];
                  let app = resolveAppById(fastPool, appId);
                  if (!app && !cachedScan) {
                    const scanData = await runFullScan();
                    app = resolveAppById(scanData.apps, appId);
                  }
                  if (!app) {
                    return {
                      status: 404,
                      body: {
                        ok: false,
                        error:
                          "未找到对应的应用检测记录（ID 不存在或存在冲突）",
                      },
                    };
                  }

                  const targetApp = app;
                  const jobId = `audit-${Date.now()}-${++jobSeq}`;
                  const prompt = buildMinimizedAiAuditPrompt(
                    targetApp,
                    body.question,
                  );

                  try {
                    const { sessionId } = await host.createSession({
                      approvalMode: "deny-all",
                    });
                    const job: AiAuditJob = {
                      id: jobId,
                      appId: targetApp.id,
                      appName: targetApp.name,
                      sessionId,
                      status: "running",
                      answer: "",
                      error: null,
                      createdAt: new Date().toISOString(),
                      mode: "penguin_agent",
                    };
                    await withStateLock((state) => {
                      const prevIdx = state.auditJobs.findIndex(
                        (j) => j.appId === targetApp.id,
                      );
                      if (prevIdx >= 0) {
                        state.auditJobs.splice(prevIdx, 1);
                      }
                      state.auditJobs.unshift(job);
                    });
                    try {
                      await host.run(sessionId, [{ text: prompt }]);
                    } catch (runErr) {
                      const errMsg =
                        runErr instanceof Error
                          ? runErr.message
                          : "执行分析会话失败";
                      await withStateLock((state) => {
                        const target = state.auditJobs.find(
                          (j) => j.id === job.id,
                        );
                        if (target) {
                          target.status = "failed";
                          target.error = errMsg;
                        }
                      });
                      job.status = "failed";
                      job.error = errMsg;
                    }
                    return { body: { ok: true, job } };
                  } catch (err) {
                    return {
                      status: 500,
                      body: {
                        ok: false,
                        error:
                          err instanceof Error
                            ? err.message
                            : "启动 AI 顾问会话失败",
                      },
                    };
                  }
                }

                if (req.path === "/ai-audit" && req.method === "GET") {
                  const jobs = await reconcileAuditJobs();
                  return { body: { ok: true, jobs } };
                }

                if (req.path === "/export-report" && req.method === "GET") {
                  const scanData = cachedScan ?? (await runFullScan());
                  const badgeFor = (r: AppScanReport["overallRisk"]) => {
                    if (r === "high") return "[红灯·高风险特征]";
                    if (r === "caution") return "[黄灯·检出遥测特征]";
                    if (r === "error") return "[错误·扫描失败]";
                    if (r === "unknown") return "[未知·覆盖受限/待确认]";
                    return "[绿灯·已扫范围未见异常]";
                  };
                  const lines: string[] = [
                    `# macOS 遥测与外传检测报告 (Telemetry Inspector)`,
                    ``,
                    `- 生成时间：${scanData.summary.scannedAt}`,
                    `- 扫描本机应用总数：${scanData.summary.totalApps}（不含内置教学标本）`,
                    `- 绿灯（已扫描范围内未见异常）：${scanData.summary.safeCount}`,
                    `- 黄灯（检出统计遥测或配置线索）：${scanData.summary.cautionCount}`,
                    `- 红灯（检出高风险会话/代码库外传特征）：${scanData.summary.highCount}`,
                    `- 未知/覆盖受限（含原生二进制及未定性特征）：${scanData.summary.unknownCount}`,
                    `- 扫描错误/不可读：${scanData.summary.errorCount}`,
                    `- 网络采样状态：${scanData.networkSampling.status} (${scanData.networkSampling.note})`,
                    ``,
                    `> 声明：静态规则命中仅代表代码或配置特征存在，不等于已证实发生未授权泄露；静态未检出或单次快照无外连也不代表对未来运行或加密流量的绝对安全保证。`,
                    ``,
                    `---`,
                    ``,
                  ];
                  for (const app of scanData.apps.filter(
                    (a) => !a.isReferenceCase,
                  )) {
                    const badge = badgeFor(app.overallRisk);
                    lines.push(`## ${badge} ${app.name} (${app.version})`);
                    lines.push(`- 应用 ID: \`${app.id}\``);
                    lines.push(`- Bundle ID: \`${app.bundleId}\``);
                    lines.push(`- 架构: ${app.framework}`);
                    lines.push(
                      `- 扫描覆盖度: ${app.coverage.status} (${app.coverage.summary})`,
                    );
                    lines.push(`- 结论摘要: ${app.headline}`);
                    lines.push(
                      `- 四维状态: 静态特征=${app.dimensions.staticTrait} | 配置状态=${app.dimensions.configState} | 观测连接=${app.dimensions.observedBehavior} | 授权状态=${app.dimensions.authorizationState}`,
                    );
                    lines.push(
                      `- 1. 统计数据遥测: [${app.categories.telemetry.level}] ${app.categories.telemetry.statusText} (${app.categories.telemetry.findings.join("；")})`,
                    );
                    lines.push(
                      `- 2. 会话历史上传: [${app.categories.sessionHistory.level}] ${app.categories.sessionHistory.statusText} (${app.categories.sessionHistory.findings.join("；")})`,
                    );
                    lines.push(
                      `- 3. 本地代码库上传: [${app.categories.codebaseExfil.level}] ${app.categories.codebaseExfil.statusText} (${app.categories.codebaseExfil.findings.join("；")})`,
                    );
                    if (app.remediation.hostsBlockRules.length > 0) {
                      lines.push(
                        `- 已提取遥测域名参考规则 (Hosts): \`${app.remediation.hostsBlockRules.join(" | ")}\``,
                      );
                      lines.push(
                        `- 规则撤销命令: \`${app.remediation.rollbackCommand}\``,
                      );
                    }
                    lines.push(``);
                  }
                  return {
                    status: 200,
                    headers: {
                      "content-type": "text/markdown; charset=utf-8",
                      "content-disposition":
                        'attachment; filename="telemetry-inspector-report.md"',
                    },
                    body: lines.join("\n"),
                  };
                }

                return {
                  status: 404,
                  body: { ok: false, error: "未找到对应的接口路径" },
                };
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
