const state = {
  hasScanned: false,
  apps: [],
  referenceCases: [],
  liveConnections: [],
  unattributedConnections: [],
  networkSampling: null,
  summary: null,
  auditJobs: [],
  capabilities: {
    aiAdvisorMode: "penguin_agent",
    aiDataScopeNotice:
      "点击后仅向当前会话发送应用名称、Bundle ID 及包内相对特征摘要，不包含本机安装路径、用户名或家目录信息。",
  },
  activeView: "apps",
  activeFilter: "all",
  searchQuery: "",
  selectedAppId: null,
  lastTriggerEl: null,
  pollTimer: null,
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatBytesOrUnknown(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) {
    return "未知（采样受限）";
  }
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function riskLabel(level) {
  if (level === "high") return "红灯 · 高风险特征";
  if (level === "caution") return "黄灯 · 检出遥测线索";
  if (level === "error") return "错误 · 扫描失败";
  if (level === "unknown") return "未知 · 覆盖受限/待确认";
  return "绿灯 · 已扫范围未见异常";
}

function shortTierLabel(verdict, isTelemetry) {
  const level = verdict?.level || "unknown";
  if (level === "high") return "检出高风险特征";
  if (level === "caution") return isTelemetry ? "检出遥测特征" : "检出同步线索";
  if (level === "error") return "扫描失败";
  if (level === "unknown") return "未知/待确认";
  if (verdict?.configState === "disabled") return "配置已关闭(false)";
  return "已扫范围未命中";
}

function showToast(msg) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast-item";
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3200);
}

async function loadScanData(forceRefresh = false) {
  const idleStage = document.getElementById("idle-scan-stage");
  const toolbar = document.getElementById("apps-results-toolbar");
  const appsGrid = document.getElementById("apps-grid");
  const skeleton = document.getElementById("loading-skeleton");
  const errBanner = document.getElementById("error-banner");
  const refreshBtn = document.getElementById("btn-scan-refresh");
  const navBtnText = document.getElementById("nav-scan-btn-text");
  const heroBtn = document.getElementById("btn-hero-scan");
  const stageBtn = document.getElementById("btn-stage-scan");
  const heroBtnText = document.getElementById("hero-scan-btn-text");
  const heroStatus = document.getElementById("hero-scan-status");

  if (idleStage) idleStage.hidden = true;
  if (skeleton) skeleton.hidden = false;
  if (errBanner) errBanner.hidden = true;
  if (refreshBtn) refreshBtn.disabled = true;
  if (heroBtn) heroBtn.disabled = true;
  if (stageBtn) stageBtn.disabled = true;
  if (heroBtnText) heroBtnText.textContent = "正在扫描本机应用与网络...";

  try {
    const url = forceRefresh ? "../api/scan?refresh=1" : "../api/scan";
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.hasScanned = true;
    state.apps = data.apps || [];
    state.referenceCases =
      data.referenceCases || state.apps.filter((a) => a.isReferenceCase);
    state.liveConnections = data.liveConnections || [];
    state.unattributedConnections = data.unattributedConnections || [];
    state.networkSampling = data.networkSampling || null;
    state.summary = data.summary || null;
    state.auditJobs = data.auditJobs || [];
    if (data.capabilities) {
      state.capabilities = { ...state.capabilities, ...data.capabilities };
    }
    if (toolbar) toolbar.hidden = false;
    if (appsGrid) appsGrid.hidden = false;
    renderAll();
    if (heroStatus && state.summary) {
      const unk =
        (state.summary.unknownCount || 0) + (state.summary.errorCount || 0);
      heroStatus.innerHTML = `已扫描 <strong>${state.summary.totalApps}</strong> 款本机应用 · <strong>${state.summary.cautionCount}</strong> 款含遥测线索 · <strong>${state.summary.highCount}</strong> 款高风险 · <strong>${unk}</strong> 款未知/受限`;
    }
    if (navBtnText) navBtnText.textContent = "重新全面检测";
    showToast("已完成本机应用遥测与外传检测");
  } catch (err) {
    if (!state.hasScanned && idleStage) idleStage.hidden = false;
    if (errBanner) {
      errBanner.hidden = false;
      const errText = document.getElementById("error-text");
      if (errText)
        errText.textContent = `扫描数据加载失败：${err instanceof Error ? err.message : String(err)}`;
    }
  } finally {
    if (skeleton) skeleton.hidden = true;
    if (refreshBtn) refreshBtn.disabled = false;
    if (heroBtn) heroBtn.disabled = false;
    if (stageBtn) stageBtn.disabled = false;
    if (heroBtnText) {
      heroBtnText.textContent = state.hasScanned
        ? "重新扫描本机应用"
        : "立即一键扫描本机应用";
    }
  }
}

function renderSummary() {
  if (!state.summary) return;
  document.getElementById("stat-total").textContent = String(
    state.summary.totalApps,
  );
  document.getElementById("stat-safe").textContent = String(
    state.summary.safeCount,
  );
  document.getElementById("stat-caution").textContent = String(
    state.summary.cautionCount,
  );
  document.getElementById("stat-high").textContent = String(
    state.summary.highCount,
  );
  const unkTotal =
    (state.summary.unknownCount || 0) + (state.summary.errorCount || 0);
  const unkEl = document.getElementById("stat-unknown");
  if (unkEl) unkEl.textContent = String(unkTotal);
  document.getElementById("live-conn-badge").textContent = String(
    state.liveConnections.length,
  );
  const timeEl = document.getElementById("last-scan-time");
  if (timeEl && state.summary.scannedAt) {
    timeEl.textContent = `LAST SCAN: ${new Date(state.summary.scannedAt).toLocaleTimeString()}`;
  }
}

function createAppCardElement(app) {
  const article = document.createElement("article");
  article.className = "app-card";
  article.tabIndex = 0;
  article.setAttribute("role", "button");
  article.setAttribute("data-app-id", app.id);
  article.setAttribute("aria-label", `查看 ${app.name} 的详细检测报告`);

  const tVerdict = app.categories.telemetry;
  const sVerdict = app.categories.sessionHistory;
  const cVerdict = app.categories.codebaseExfil;
  const connCount = app.liveNetwork?.activeConnections?.length || 0;

  article.innerHTML = `
    <div class="app-card-top">
      <div class="app-title-group">
        <h3>${escapeHtml(app.name)}</h3>
        <div class="app-meta-row">
          <span class="mono-tag">${escapeHtml(app.categoryLabel)}</span>
          <span>v${escapeHtml(app.version)}</span>
          <span>·</span>
          <span>${escapeHtml(app.framework)}</span>
          ${app.isRunning ? `<span class="running-dot">运行中${connCount > 0 ? ` (外连 ${connCount})` : ""}</span>` : ""}
        </div>
      </div>
      <span class="risk-pill risk-${escapeHtml(app.overallRisk)}">${escapeHtml(riskLabel(app.overallRisk))}</span>
    </div>
    <p class="app-headline">${escapeHtml(app.headline)}</p>
    <div class="mini-three-rows">
      <div class="mini-tier">
        <span class="mini-tier-label">01 统计遥测</span>
        <span class="mini-tier-val val-${escapeHtml(tVerdict.level)}">${escapeHtml(shortTierLabel(tVerdict, true))}</span>
      </div>
      <div class="mini-tier">
        <span class="mini-tier-label">02 会话历史</span>
        <span class="mini-tier-val val-${escapeHtml(sVerdict.level)}">${escapeHtml(shortTierLabel(sVerdict, false))}</span>
      </div>
      <div class="mini-tier">
        <span class="mini-tier-label">03 本地代码库</span>
        <span class="mini-tier-val val-${escapeHtml(cVerdict.level)}">${escapeHtml(shortTierLabel(cVerdict, false))}</span>
      </div>
    </div>
    <div class="app-card-footer">
      <span>${escapeHtml(app.bundleId)} · 覆盖: ${escapeHtml(app.coverage?.status || "partial")}</span>
      <span class="card-action-link">查看证据与边界说明 →</span>
    </div>
  `;

  const openDetail = () => openAppModal(app.id, article);
  article.addEventListener("click", openDetail);
  article.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDetail();
    }
  });
  return article;
}

function renderAppsGrid() {
  const grid = document.getElementById("apps-grid");
  const emptyBox = document.getElementById("empty-apps");
  if (!grid || !emptyBox) return;

  const q = state.searchQuery.trim().toLowerCase();
  const realApps = state.apps.filter((app) => !app.isReferenceCase);
  const filtered = realApps.filter((app) => {
    if (state.activeFilter === "ai_coding" && app.category !== "ai_coding")
      return false;
    if (
      state.activeFilter === "risk_only" &&
      app.overallRisk !== "caution" &&
      app.overallRisk !== "high"
    )
      return false;
    if (
      state.activeFilter === "unknown_only" &&
      app.overallRisk !== "unknown" &&
      app.overallRisk !== "error"
    )
      return false;
    if (state.activeFilter === "running" && !app.isRunning) return false;

    if (q) {
      const hay =
        `${app.name} ${app.bundleId} ${app.id} ${app.headline} ${app.plainExplanation} ${JSON.stringify(app.categories)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  grid.innerHTML = "";
  if (filtered.length === 0) {
    emptyBox.hidden = false;
    return;
  }
  emptyBox.hidden = true;
  for (const app of filtered) {
    grid.appendChild(createAppCardElement(app));
  }
}

function renderReferenceCases() {
  const refGrid = document.getElementById("reference-cards-grid");
  if (!refGrid) return;
  refGrid.innerHTML = "";
  const refs = state.apps.filter((a) => a.isReferenceCase);
  for (const app of refs) {
    refGrid.appendChild(createAppCardElement(app));
  }
}

function renderLiveNetwork() {
  const attrTbody = document.getElementById("network-attributed-tbody");
  const unattrTbody = document.getElementById("network-unattributed-tbody");
  const banner = document.getElementById("network-sampling-banner");

  if (banner && state.networkSampling) {
    banner.textContent = `采样状态: [${state.networkSampling.status.toUpperCase()}] (${new Date(state.networkSampling.sampledAt).toLocaleTimeString()}) · ${state.networkSampling.note}`;
  }

  if (attrTbody) {
    attrTbody.innerHTML = "";
    const attributed = state.liveConnections.filter((c) => c.attributedAppId);
    if (attributed.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="7">当前没有归属到已扫描应用的活跃外部连接（或采样受限）。</td>`;
      attrTbody.appendChild(tr);
    } else {
      for (const conn of attributed) {
        const tr = document.createElement("tr");
        const highOut =
          conn.processBytesOut !== null &&
          conn.processBytesOut > 10 * 1024 * 1024;
        const methodLabel =
          conn.attributionMethod === "bundle_exec_path"
            ? "包内可执行路径"
            : conn.attributionMethod === "parent_process_tree"
              ? "父子进程树"
              : "精确进程名";
        tr.innerHTML = `
          <td><strong>${escapeHtml(conn.processName)}</strong> <span class="mono-tag">PID ${conn.pid} · ${escapeHtml(methodLabel)}</span></td>
          <td>${escapeHtml(conn.protocol)} · ${escapeHtml(conn.state)}</td>
          <td>${escapeHtml(conn.localAddr)}</td>
          <td>${escapeHtml(conn.remoteAddr)}</td>
          <td class="val-unknown">未按单连接采样</td>
          <td class="${highOut ? "val-caution" : ""}"><strong>${escapeHtml(formatBytesOrUnknown(conn.processBytesOut))}</strong></td>
          <td>${escapeHtml(formatBytesOrUnknown(conn.processBytesIn))}</td>
        `;
        attrTbody.appendChild(tr);
      }
    }
  }

  if (unattrTbody) {
    unattrTbody.innerHTML = "";
    const unattr =
      state.unattributedConnections.length > 0
        ? state.unattributedConnections
        : state.liveConnections.filter((c) => !c.attributedAppId);
    if (unattr.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="5">当前无未归属的系统或独立进程外部连接。</td>`;
      unattrTbody.appendChild(tr);
    } else {
      for (const conn of unattr) {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${escapeHtml(conn.processName)}</strong> <span class="mono-tag">PID ${conn.pid}</span></td>
          <td>${escapeHtml(conn.executablePath || "路径未知")}</td>
          <td>${escapeHtml(conn.protocol)} · ${escapeHtml(conn.state)}</td>
          <td>${escapeHtml(conn.remoteAddr)}</td>
          <td>${escapeHtml(formatBytesOrUnknown(conn.processBytesOut))}</td>
        `;
        unattrTbody.appendChild(tr);
      }
    }
  }
}

function renderAll() {
  renderSummary();
  renderAppsGrid();
  renderReferenceCases();
  renderLiveNetwork();
  if (state.selectedAppId) {
    renderModalContent(state.selectedAppId);
  }
}

function openAppModal(appId, triggerEl) {
  state.selectedAppId = appId;
  state.lastTriggerEl = triggerEl || null;
  renderModalContent(appId);
  const dialog = document.getElementById("app-detail-dialog");
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
}

function renderModalContent(appId) {
  const app = state.apps.find((a) => a.id === appId);
  if (!app) return;

  document.getElementById("modal-framework").textContent = app.framework;
  document.getElementById("modal-bundle-id").textContent =
    `${app.bundleId} · v${app.version} · ID: ${app.id}`;
  const riskPill = document.getElementById("modal-risk-pill");
  riskPill.className = `risk-pill risk-${app.overallRisk}`;
  riskPill.textContent = riskLabel(app.overallRisk);

  document.getElementById("modal-app-name").textContent = app.name;
  document.getElementById("modal-app-path").textContent = app.appPath;
  document.getElementById("modal-risk-score").textContent =
    app.riskScore !== null && app.riskScore !== undefined
      ? String(app.riskScore)
      : "待确认";
  document.getElementById("modal-headline").textContent = app.headline;
  document.getElementById("modal-explanation").textContent =
    app.plainExplanation;

  const dimBar = document.getElementById("modal-dimensions-bar");
  if (dimBar) {
    const d = app.dimensions || {};
    const cov = app.coverage || {};
    dimBar.innerHTML = `
      <div class="dim-item">
        <span class="dim-label">01 / STATIC TRAIT · 静态特征</span>
        <span class="dim-val">${escapeHtml(d.staticTrait === "detected" ? "已检出代码/依赖特征" : d.staticTrait === "unknown" ? "未知 (未覆盖源码)" : "已扫范围未检出")}</span>
      </div>
      <div class="dim-item">
        <span class="dim-label">02 / CONFIG SWITCH · 配置开关</span>
        <span class="dim-val">${escapeHtml(d.configState === "enabled" ? "显式开启 (true)" : d.configState === "disabled" ? "显式关闭 (false)" : "未见显式开关/默认")}</span>
      </div>
      <div class="dim-item">
        <span class="dim-label">03 / OBSERVED SNAPSHOT · 当前实测连接</span>
        <span class="dim-val">${escapeHtml(d.observedBehavior === "active_external" ? `观测到外部连接 (${app.liveNetwork?.activeConnections?.length || 0})` : d.observedBehavior === "sampling_unavailable" ? "采样受限/未知" : "当前快照无外部连接")}</span>
      </div>
      <div class="dim-item">
        <span class="dim-label">04 / SCAN COVERAGE · 扫描覆盖度</span>
        <span class="dim-val">${escapeHtml(`${cov.status || "partial"} (${cov.scannedFilesCount ?? 0} 文件)`)}</span>
      </div>
    `;
  }

  const threeGrid = document.getElementById("modal-three-grid");
  const cols = [
    {
      idx: "01 / TELEMETRY",
      title: "1. 统计数据遥测",
      data: app.categories.telemetry,
    },
    {
      idx: "02 / SESSION HISTORY",
      title: "2. 会话历史上传",
      data: app.categories.sessionHistory,
    },
    {
      idx: "03 / CODEBASE EXFIL",
      title: "3. 本地代码库上传",
      data: app.categories.codebaseExfil,
    },
  ];
  threeGrid.innerHTML = cols
    .map(
      (c) => `
      <div class="verdict-col-card">
        <div class="stat-kicker">${escapeHtml(c.idx)}</div>
        <h4>${escapeHtml(c.title)}</h4>
        <div style="margin-bottom:8px;">
          <span class="risk-pill risk-${escapeHtml(c.data.level)}">${escapeHtml(c.data.statusText)}</span>
        </div>
        <p>${escapeHtml(c.data.summary)}</p>
        <ul class="verdict-findings">
          ${c.data.findings.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
        </ul>
      </div>
    `,
    )
    .join("");

  const evList = document.getElementById("modal-evidences-list");
  const checkHtml = (app.checks || [])
    .map(
      (chk) => `
      <div class="evidence-item">
        <strong>[检查项: ${escapeHtml(chk.status.toUpperCase())}] ${escapeHtml(chk.name)}</strong>
        <p>${escapeHtml(chk.detail)}（覆盖范围：${escapeHtml(chk.coverage)}）</p>
        <span class="evidence-source">来源：${escapeHtml(chk.source)} · 置信度：${escapeHtml(chk.confidence)}</span>
      </div>
    `,
    )
    .join("");

  const evHtml = (app.evidences || [])
    .map(
      (ev) => `
      <div class="evidence-item">
        <strong>${escapeHtml(ev.title)}</strong>
        <p>${escapeHtml(ev.detail)}</p>
        <span class="evidence-source">证据位置：${escapeHtml(ev.source)}${ev.confidence ? ` · 置信度：${escapeHtml(ev.confidence)}` : ""}</span>
      </div>
    `,
    )
    .join("");

  evList.innerHTML =
    evHtml + checkHtml ||
    `
      <div class="evidence-item">
        <strong>当前无额外命中记录</strong>
        <p>请参考上方扫描覆盖度说明判断未覆盖边界。</p>
      </div>
    `;

  document.getElementById("modal-remediation-guide").textContent =
    app.remediation.settingsGuide;

  const advBox = document.getElementById("modal-domain-advisories");
  if (advBox) {
    const advs = app.remediation.domainAdvisories || [];
    if (advs.length === 0) {
      advBox.innerHTML = `<div class="advisory-row">未在已扫描配置或脚本中提取到确切的第三方遥测上报域名（不生成猜测性域名规则）。</div>`;
    } else {
      advBox.innerHTML = advs
        .map(
          (a) => `
          <div class="advisory-row">
            <strong>${escapeHtml(a.domain)}</strong> <span class="mono-tag">${escapeHtml(a.purpose)}</span>
            <div>来源：<code>${escapeHtml(a.source)}</code></div>
            <div>影响说明：${escapeHtml(a.impact)}</div>
          </div>
        `,
        )
        .join("");
    }
  }

  const hostsPre = document.getElementById("modal-hosts-pre");
  hostsPre.textContent =
    app.remediation.hostsBlockRules.length > 0
      ? app.remediation.hostsBlockRules.join("\n")
      : "# 未提取到已证实的第三方统计遥测域名（不预设猜测域名）";
  document.getElementById("modal-cmd-pre").textContent =
    app.remediation.terminalCommand;

  const limEl = document.getElementById("modal-limitations-note");
  if (limEl) {
    limEl.textContent = app.remediation.limitationsNote || "";
  }

  renderAiJobForApp(app.id);
}

function renderAiJobForApp(appId) {
  const outBox = document.getElementById("ai-advisor-output");
  const askBtn = document.getElementById("btn-ask-ai");
  const kicker = document.getElementById("advisor-kicker");
  const scopeNotice = document.getElementById("advisor-scope-notice");
  const questionInput = document.getElementById("ai-question-input");

  const isLocalMode =
    state.capabilities?.aiAdvisorMode === "local_rule_summary";

  if (kicker) {
    kicker.textContent = isLocalMode
      ? "LOCAL RULE INTERPRETATION · 本地规则离线解读（不调用外部模型）"
      : "PENGUIN HARNESS AI ADVISOR · 智能顾问解读（脱敏最小化发送）";
  }
  if (scopeNotice) {
    scopeNotice.textContent = isLocalMode
      ? "独立版默认使用本地规则模板离线生成结构化解读，不连接任何外部大模型服务，零数据外传。"
      : state.capabilities?.aiDataScopeNotice ||
        "点击后仅发送应用名、Bundle ID 及包内相对特征摘要，已剥离本机路径与家目录。";
  }
  if (questionInput) {
    questionInput.hidden = isLocalMode;
  }

  const defaultBtnLabel = isLocalMode
    ? "生成本地规则解读"
    : "请 AI 顾问解读（脱敏摘要）";

  const job = state.auditJobs.find((j) => j.appId === appId);
  if (!job) {
    outBox.hidden = true;
    outBox.textContent = "";
    askBtn.disabled = false;
    askBtn.textContent = defaultBtnLabel;
    return;
  }
  outBox.hidden = false;
  if (job.status === "running") {
    askBtn.disabled = true;
    askBtn.textContent = "正在生成解读...";
    outBox.textContent =
      "正在根据已脱敏的检测摘要生成解读，请稍候（约 5~15 秒）...";
    startAuditPolling();
  } else if (job.status === "completed") {
    askBtn.disabled = false;
    askBtn.textContent = isLocalMode ? "刷新本地规则解读" : "重新生成 AI 解读";
    outBox.textContent = job.answer || "解读生成完成。";
  } else {
    askBtn.disabled = false;
    askBtn.textContent = "重试解读";
    outBox.textContent = `未完成：${job.error || "未知原因"}`;
  }
}

function startAuditPolling() {
  if (state.pollTimer) return;
  state.pollTimer = setInterval(async () => {
    try {
      const res = await fetch("../api/ai-audit");
      if (!res.ok) return;
      const data = await res.json();
      state.auditJobs = data.jobs || [];
      if (state.selectedAppId) {
        renderAiJobForApp(state.selectedAppId);
      }
      const anyRunning = state.auditJobs.some((j) => j.status === "running");
      if (!anyRunning && state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
      }
    } catch {
      // ignore poll error
    }
  }, 2500);
}

function closeAppModal() {
  const dialog = document.getElementById("app-detail-dialog");
  if (dialog && dialog.open) {
    dialog.close();
  }
  state.selectedAppId = null;
  if (state.lastTriggerEl && typeof state.lastTriggerEl.focus === "function") {
    state.lastTriggerEl.focus();
  }
}

function wireEvents() {
  for (const btn of document.querySelectorAll(".view-tab")) {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-view") || "apps";
      state.activeView = view;
      for (const b of document.querySelectorAll(".view-tab")) {
        b.classList.toggle("active", b === btn);
      }
      document.getElementById("view-apps").hidden = view !== "apps";
      document.getElementById("view-network").hidden = view !== "network";
      document.getElementById("view-cases").hidden = view !== "cases";
      if ((view === "network" || view === "cases") && !state.hasScanned) {
        void loadScanData(false);
      }
    });
  }

  for (const chip of document.querySelectorAll(".chip")) {
    chip.addEventListener("click", () => {
      state.activeFilter = chip.getAttribute("data-filter") || "all";
      for (const c of document.querySelectorAll(".chip")) {
        c.classList.toggle("active", c === chip);
      }
      renderAppsGrid();
    });
  }

  const searchInput = document.getElementById("search-input");
  searchInput?.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    renderAppsGrid();
  });

  const customForm = document.getElementById("custom-scan-form");
  const customInput = document.getElementById("custom-path-input");
  customInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) {
      e.preventDefault();
    }
  });
  customForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const appPath = (customInput?.value || "").trim();
    if (!appPath) {
      showToast("请先输入要检测的 .app 完整路径");
      return;
    }
    const btn = document.getElementById("btn-custom-scan");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("../api/scan-custom", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appPath }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "专项检测失败");
        return;
      }
      await loadScanData(true);
      if (data.report?.id) {
        openAppModal(data.report.id, btn);
      }
    } catch (err) {
      showToast(
        `请求出错：${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  const startAndShowApps = () => {
    const appsTab = document.querySelector('.view-tab[data-view="apps"]');
    if (appsTab) appsTab.click();
    void loadScanData(true);
  };
  document
    .getElementById("btn-scan-refresh")
    ?.addEventListener("click", startAndShowApps);
  document
    .getElementById("btn-hero-scan")
    ?.addEventListener("click", startAndShowApps);
  document
    .getElementById("btn-stage-scan")
    ?.addEventListener("click", startAndShowApps);
  document
    .getElementById("btn-error-retry")
    ?.addEventListener("click", startAndShowApps);

  document
    .getElementById("btn-refresh-network")
    ?.addEventListener("click", async () => {
      try {
        const res = await fetch("../api/live-network");
        if (!res.ok) return;
        const data = await res.json();
        state.liveConnections = data.liveConnections || [];
        state.unattributedConnections = data.unattributedConnections || [];
        if (data.networkSampling) state.networkSampling = data.networkSampling;
        renderLiveNetwork();
        document.getElementById("live-conn-badge").textContent = String(
          state.liveConnections.length,
        );
        showToast("已刷新实时套接字与进程流量快照");
      } catch {
        showToast("刷新实时流量失败");
      }
    });

  const dialog = document.getElementById("app-detail-dialog");
  const innerBox = document.getElementById("modal-inner-box");
  document
    .getElementById("btn-close-modal")
    ?.addEventListener("click", closeAppModal);

  let pointerDownOutside = false;
  dialog?.addEventListener("pointerdown", (e) => {
    pointerDownOutside = innerBox ? !innerBox.contains(e.target) : false;
  });
  dialog?.addEventListener("pointerup", (e) => {
    const pointerUpOutside = innerBox ? !innerBox.contains(e.target) : false;
    if (pointerDownOutside && pointerUpOutside) {
      closeAppModal();
    }
    pointerDownOutside = false;
  });
  dialog?.addEventListener("close", () => {
    state.selectedAppId = null;
    if (
      state.lastTriggerEl &&
      typeof state.lastTriggerEl.focus === "function"
    ) {
      state.lastTriggerEl.focus();
    }
  });

  document
    .getElementById("btn-copy-hosts")
    ?.addEventListener("click", async () => {
      const text =
        document.getElementById("modal-hosts-pre")?.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        showToast("已复制参考规则到剪贴板");
      } catch {
        showToast("复制失败，请手动选中复制");
      }
    });
  document
    .getElementById("btn-copy-cmd")
    ?.addEventListener("click", async () => {
      const text = document.getElementById("modal-cmd-pre")?.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        showToast("已复制参考命令到剪贴板");
      } catch {
        showToast("复制失败，请手动选中复制");
      }
    });

  const aiQuestionInput = document.getElementById("ai-question-input");
  aiQuestionInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) {
      e.preventDefault();
    }
  });

  document.getElementById("btn-ask-ai")?.addEventListener("click", async () => {
    const requestedAppId = state.selectedAppId;
    if (!requestedAppId) return;
    const askBtn = document.getElementById("btn-ask-ai");
    const question = (aiQuestionInput?.value || "").trim();
    if (askBtn) askBtn.disabled = true;
    try {
      const res = await fetch("../api/ai-audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appId: requestedAppId,
          ...(question ? { question } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "生成解读失败");
        if (askBtn && state.selectedAppId === requestedAppId)
          askBtn.disabled = false;
        return;
      }
      const existingIdx = state.auditJobs.findIndex(
        (j) => j.appId === requestedAppId,
      );
      if (existingIdx >= 0) state.auditJobs.splice(existingIdx, 1);
      state.auditJobs.unshift(data.job);
      if (state.selectedAppId === requestedAppId) {
        renderAiJobForApp(requestedAppId);
      }
      if (data.job.status === "running") {
        startAuditPolling();
      }
    } catch (err) {
      showToast(
        `调用失败：${err instanceof Error ? err.message : String(err)}`,
      );
      if (askBtn && state.selectedAppId === requestedAppId)
        askBtn.disabled = false;
    }
  });
}

wireEvents();
// Idle until the user clicks scan
