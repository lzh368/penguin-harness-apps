// Upgraded UI App Controller for "云上星球 · 心情栖息地"

const $ = (id) => document.getElementById(id);

// State
let records = [];
let selectedMood = null;
let selectedSubMood = null; // fine-grained feeling string
let selectedTags = [];
let selectedDayDate = null; // currently selected date in history grid
let currentRecordIdForAi = null;
let activeTab = "record";
let selectedDate = new Date(); // current selected Date object
let activeCalendarView = "month"; // year, month, week, day views

// Quiet Space State
let quietTimerInterval = null;
let quietSecondsLeft = 60;
let quietIsPaused = false;
let quietIsSoundOn = false;
let quietMode = "stay"; // "stay" or "breathe"

// Web Audio API Rain Synthesizer State
let audioCtx = null;
let rainSource = null;
let rainGainNode = null;

// Mood Configurations ( Body & Facial configurations for the 6 original soft custom vector clouds )
const moodMap = {
  calm: { label: "平静", class: "calm" },
  happy: { label: "开心", class: "happy" },
  tired: { label: "疲惫", class: "tired" },
  irritated: { label: "烦躁", class: "irritated" },
  depressed: { label: "低落", class: "depressed" },
  unsure: { label: "说不清", class: "unsure" },
};

// Submoods mapping ("更贴近一点" 细分词)
const subMoodsMap = {
  calm: ["惬意", "放空", "心安", "顺畅"],
  happy: ["欣喜", "满足", "有成就感", "被爱着"],
  tired: ["想睡觉", "空虚", "脑子转不动", "眼酸"],
  irritated: ["着急", "被打断", "脑子很乱", "压抑"],
  depressed: ["委屈", "孤单", "提不起劲", "悲伤"],
  unsure: ["迷茫", "空落落", "不知所措", "游离"],
};

// Host mode detector (running inside PenguinHarness)
const hostMode =
  location.pathname.includes("/workbenches/") ||
  location.pathname.includes("/api/");
const storageKey = "cloudy-planet.records.v1";

// Helper: Custom Vector Cloud SVG generator (Zero-Emoji Premium Visuals)
function getCloudSVG(mood, size = 60, classNames = "") {
  const config = {
    calm: {
      bodyColor: "var(--color-cream)",
      eyePath: `<path d="M 28 48 Q 33 42 38 48 M 62 48 Q 67 42 72 48" stroke="#3A4D62" stroke-width="4" stroke-linecap="round" fill="none" />`,
      blushColor: "#FFAEC9",
      blushOpacity: 0.8,
      mouthPath: `<path d="M 45 58 Q 50 63 55 58" stroke="#3A4D62" stroke-width="3" stroke-linecap="round" fill="none" />`,
    },
    happy: {
      bodyColor: "var(--color-apricot)",
      eyePath: `<path d="M 26 48 Q 32 40 38 48 M 62 48 Q 68 40 74 48" stroke="#664614" stroke-width="4" stroke-linecap="round" fill="none" />`,
      blushColor: "#FF8C9D",
      blushOpacity: 0.9,
      mouthPath: `<path d="M 44 55 Q 50 64 56 55 Z" fill="#664614" />`,
    },
    tired: {
      bodyColor: "var(--color-lavender)",
      eyePath: `<path d="M 28 44 L 38 48 M 62 48 L 72 44" stroke="#483D62" stroke-width="4" stroke-linecap="round" fill="none" />`,
      blushColor: "#C3B1E1",
      blushOpacity: 0.7,
      mouthPath: `<circle cx="50" cy="58" r="5" fill="#483D62" />`,
    },
    irritated: {
      bodyColor: "var(--color-pink)",
      eyePath: `<path d="M 28 42 L 36 50 M 36 42 L 28 50 M 64 42 L 72 50 M 72 42 L 64 50" stroke="#7A2D30" stroke-width="4.5" stroke-linecap="round" fill="none" />`,
      blushColor: "#FFAEC9",
      blushOpacity: 0.9,
      mouthPath: `<path d="M 42 60 Q 50 52 58 60" stroke="#7A2D30" stroke-width="3.5" stroke-linecap="round" fill="none" />`,
    },
    depressed: {
      bodyColor: "var(--color-mist-blue)",
      eyePath: `<path d="M 28 52 Q 33 58 38 52 M 62 52 Q 67 58 72 52" stroke="#2D3B4E" stroke-width="4" stroke-linecap="round" fill="none" />`,
      blushColor: "#93B4D8",
      blushOpacity: 0.6,
      mouthPath: `<path d="M 44 62 Q 50 56 56 62" stroke="#2D3B4E" stroke-width="3" stroke-linecap="round" fill="none" />`,
    },
    unsure: {
      bodyColor: "#FFF2FB",
      eyePath: `<circle cx="33" cy="46" r="3.5" fill="#5F2C5F" /><path d="M 60 48 Q 66 43 72 48" stroke="#5F2C5F" stroke-width="3.5" stroke-linecap="round" fill="none" />`,
      blushColor: "#FFAEC9",
      blushOpacity: 0.7,
      mouthPath: `<line x1="44" y1="58" x2="56" y2="58" stroke="#5F2C5F" stroke-width="3" stroke-linecap="round" />`,
    },
  };

  const active = config[mood] || config.calm;

  return `
    <svg viewBox="0 0 100 70" width="${size}" height="${size * 0.7}" class="cloud-svg-icon ${classNames}">
      <!-- Cloud Outline and Body -->
      <path d="M 20 52 
               A 18 18 0 0 1 18 24 
               A 22 22 0 0 1 50 14 
               A 24 24 0 0 1 84 28 
               A 18 18 0 0 1 80 52 
               Z" fill="${active.bodyColor}" stroke="rgba(60, 77, 107, 0.15)" stroke-width="2.5" />
      <!-- Eyes -->
      <g class="cloud-eyes">${active.eyePath}</g>
      <!-- Blush -->
      <ellipse cx="22" cy="50" rx="6" ry="3" fill="${active.blushColor}" opacity="${active.blushOpacity}" />
      <ellipse cx="78" cy="50" rx="6" ry="3" fill="${active.blushColor}" opacity="${active.blushOpacity}" />
      <!-- Mouth -->
      <g class="cloud-mouth">${active.mouthPath}</g>
    </svg>
  `;
}

// Global Toast Notifications
function showToast(text, duration = 2000) {
  const toast = $("toast");
  toast.textContent = text;
  toast.hidden = false;
  setTimeout(() => {
    toast.hidden = true;
  }, duration);
}

// API Request Wrapper (supports Local Storage fallback for decoupled E2E sandbox execution)
async function apiRequest(path, options = {}) {
  if (hostMode) {
    try {
      const response = await fetch(`../api${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "请求失败");
      }
      return data;
    } catch (err) {
      console.error("API Error:", err);
      throw err;
    }
  } else {
    // Local storage mock mode
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        let stored = localStorage.getItem(storageKey);
        let currentRecords = stored ? JSON.parse(stored) : [];

        if (path === "/records") {
          if (options.method === "GET" || !options.method) {
            resolve({ records: currentRecords });
          } else if (options.method === "POST") {
            const body = JSON.parse(options.body);
            const newRecord = {
              id: Math.random().toString(36).slice(2, 11),
              timestamp: Date.now(),
              ...body,
            };
            currentRecords.push(newRecord);
            localStorage.setItem(storageKey, JSON.stringify(currentRecords));
            resolve({ records: currentRecords });
          } else if (options.method === "PUT") {
            const body = JSON.parse(options.body);
            const idx = currentRecords.findIndex((r) => r.id === body.id);
            if (idx !== -1) {
              currentRecords[idx] = { ...currentRecords[idx], ...body };
              localStorage.setItem(storageKey, JSON.stringify(currentRecords));
              resolve({ records: currentRecords });
            } else {
              reject(new Error("未找到记录"));
            }
          } else if (options.method === "DELETE") {
            const body = JSON.parse(options.body);
            currentRecords = currentRecords.filter((r) => r.id !== body.id);
            localStorage.setItem(storageKey, JSON.stringify(currentRecords));
            resolve({ records: currentRecords });
          }
        } else if (path === "/demo" && options.method === "POST") {
          const demo = generateLocalDemoRecords();
          const existingIds = new Set(currentRecords.map((r) => r.id));
          const merged = [...currentRecords];
          for (const item of demo) {
            const exists =
              existingIds.has(item.id) ||
              merged.some((r) => r.date === item.date && r.mood === item.mood);
            if (!exists) {
              merged.push(item);
            }
          }
          localStorage.setItem(storageKey, JSON.stringify(merged));
          resolve({ records: merged });
        } else if (path === "/clear" && options.method === "POST") {
          localStorage.setItem(storageKey, JSON.stringify([]));
          resolve({ records: [] });
        } else if (
          (path === "/ai-analyze" || path === "/ai-chat") &&
          options.method === "POST"
        ) {
          const body = JSON.parse(options.body);
          const record = currentRecords.find((r) => r.id === body.recordId);
          if (record) {
            if (!Array.isArray(record.aiChatMessages)) {
              record.aiChatMessages = [];
            }
            const shouldIncludeRemarks = body.includeRemarks === true;
            record.aiIncludeRemarks = shouldIncludeRemarks;
            if (!shouldIncludeRemarks && record.aiContextHasRemarks) {
              record.aiModelStartIndex = record.aiChatMessages.length;
              record.aiSessionId = undefined;
              record.aiContextHasRemarks = false;
            }
            if (body.message && body.message.trim()) {
              record.aiChatMessages.push({
                sender: "user",
                text: body.message.trim(),
                timestamp: Date.now(),
              });
            }
            const topic =
              shouldIncludeRemarks && record.remarks
                ? record.remarks
                : moodMap[record.mood].label;
            const ans =
              body.message && body.message.trim()
                ? `小云收到你说的“${body.message.trim()}”啦。${shouldIncludeRemarks && record.remarks ? `结合你提到的“${record.remarks}”，` : ""}无论你想多聊聊还是就此休息，小云都会默默守着你喔。`
                : `听见你说关于“${topic}”的事情，感觉这一刻你的内心承载着不少感受。在疲惫和生活琐碎之外，这朵云正安静地托起你的思绪。今天晚些时候，你想去喝一杯温热的水或者站在窗边发呆一分钟吗？（你可以轻松跳过这个问题喔）`;
            if (shouldIncludeRemarks && record.remarks) {
              record.aiContextHasRemarks = true;
            }
            record.aiChatMessages.push({
              sender: "assistant",
              text: ans,
              timestamp: Date.now(),
            });
            record.aiAnalysis = ans;
            localStorage.setItem(storageKey, JSON.stringify(currentRecords));
            resolve({
              analysis: ans,
              chatMessages: record.aiChatMessages,
              records: currentRecords,
            });
          } else {
            reject(new Error("未找到该记录。"));
          }
        } else {
          reject(new Error("未找到接口"));
        }
      }, 300);
    });
  }
}

// Decoupled Demo Data Generator (deterministic & idempotent)
function generateLocalDemoRecords() {
  const demoTemplates = [
    {
      dayOffset: 6,
      mood: "calm",
      remarks: "今天天气很好，坐在窗边看了一会儿书，心情很安宁。",
      tags: ["生活", "独处"],
      subMood: "惬意",
      hour: 10,
      minute: 15,
    },
    {
      dayOffset: 5,
      mood: "happy",
      remarks: "跟好久不见的朋友聚餐了！聊了好多开心的事。",
      tags: ["社交", "朋友"],
      subMood: "欣喜",
      hour: 19,
      minute: 30,
    },
    {
      dayOffset: 4,
      mood: "tired",
      remarks: "开了一整天的会，脑子嗡嗡的，晚上想早点休息。",
      tags: ["工作", "日常"],
      subMood: "想睡觉",
      hour: 21,
      minute: 10,
    },
    {
      dayOffset: 3,
      mood: "irritated",
      remarks: "有些事情沟通不顺畅，心里有点堵。",
      tags: ["工作", "日常"],
      subMood: "压抑",
      hour: 15,
      minute: 40,
    },
    {
      dayOffset: 2,
      mood: "depressed",
      remarks: "好像没什么特别的原因，就是觉得提不起劲来。",
      tags: ["健康", "休息"],
      subMood: "提不起劲",
      hour: 20,
      minute: 5,
    },
    {
      dayOffset: 1,
      mood: "unsure",
      remarks: "说不上来是什么感觉，脑子里乱乱的。",
      tags: ["生活", "独处"],
      subMood: "迷茫",
      hour: 14,
      minute: 20,
    },
    {
      dayOffset: 0,
      mood: "calm",
      remarks: "工作按时完成了，回家路上风很舒服。",
      tags: ["生活", "独处"],
      subMood: "心安",
      hour: 11,
      minute: 0,
    },
  ];

  const today = new Date();
  return demoTemplates.map((tpl) => {
    const d = new Date(today);
    d.setDate(today.getDate() - tpl.dayOffset);
    d.setHours(tpl.hour, tpl.minute, 0, 0);
    const dateStr = getLocalDateString(d);

    return {
      id: `demo-${dateStr}-${tpl.mood}`,
      timestamp: d.getTime(),
      date: dateStr,
      mood: tpl.mood,
      remarks: tpl.remarks,
      tags: tpl.tags,
      subMood: tpl.subMood,
      isDemo: true,
    };
  });
}

async function importDemoData() {
  try {
    const res = await apiRequest("/demo", { method: "POST" });
    records = res.records;
    showToast("成功导入演示数据！✨");

    // Re-render
    if (activeTab === "history") {
      renderCalendar();
      renderSelectedDayTimeline();
    } else if (activeTab === "record") {
      renderDesktopTimeline();
    }
  } catch (e) {
    showToast("导入数据失败，请重试");
  }
}

// Helpers: Time offsets
function getLocalDateString(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Sound Synthesizer via Web Audio API (Offline Ambient Soft Rain sound with Bandpass Filters)
function toggleRainSound(forceState) {
  const targetState = forceState !== undefined ? forceState : !quietIsSoundOn;

  if (targetState) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }

      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }

      // Synthesize noise buffer
      const bufferSize = 2 * audioCtx.sampleRate;
      const noiseBuffer = audioCtx.createBuffer(
        1,
        bufferSize,
        audioCtx.sampleRate,
      );
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = audioCtx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      // Setup Bandpass Biquad Filter to reshape white noise into soothing rain rumble
      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 850;
      filter.Q.value = 0.45;

      // Gain node for comfortable volume level
      rainGainNode = audioCtx.createGain();
      rainGainNode.gain.setValueAtTime(0.04, audioCtx.currentTime); // very low, comforting murmur

      whiteNoise.connect(filter);
      filter.connect(rainGainNode);
      rainGainNode.connect(audioCtx.destination);

      whiteNoise.start();
      rainSource = whiteNoise;
      quietIsSoundOn = true;
      showToast("🌸 舒缓环境雨声已开启...");
    } catch (e) {
      console.error("Web Audio Rain Init failed:", e);
      showToast("环境声初始化失败");
      quietIsSoundOn = false;
    }
  } else {
    // Terminate noise
    if (rainSource) {
      try {
        rainSource.stop();
        rainSource.disconnect();
      } catch (err) {}
      rainSource = null;
    }
    quietIsSoundOn = false;
    showToast("🎵 声音已静音");
  }

  // Update UI indicators
  updateQuietControlsUI();
}

// Navigation Tabs Switcher (Syncs desktop header tabs & mobile bottom tabs)
function switchTab(tabName) {
  activeTab = tabName;

  // Update both top header nav (desktop) & bottom nav items
  document
    .querySelectorAll(".desktop-nav .desktop-nav-btn, .app-nav .nav-item")
    .forEach((item) => {
      if (item.dataset.tab === tabName) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

  // Toggle views
  $("view-record").classList.add("hidden");
  $("view-history").classList.add("hidden");
  $("view-companion").classList.add("hidden");

  if (tabName === "record") {
    $("view-record").classList.remove("hidden");
    renderDesktopTimeline(); // widescreen side helper panel
  } else if (tabName === "history") {
    $("view-history").classList.remove("hidden");

    // Default select today's date on history view load if none selected
    if (!selectedDayDate) {
      selectedDayDate = getLocalDateString(new Date());
    }

    renderCalendar();
    renderSelectedDayTimeline();
  } else if (tabName === "companion") {
    $("view-companion").classList.remove("hidden");
  }
}

// Initialize Event listeners and load initial state
async function init() {
  // Setup mascot initially
  renderMascot("calm");

  // Render Homepage Mood Buttons Grid
  renderMoodGrid();

  // Bind Nav item click listeners
  document
    .querySelectorAll(".desktop-nav .desktop-nav-btn, .app-nav .nav-item")
    .forEach((item) => {
      item.addEventListener("click", () => {
        switchTab(item.dataset.tab);
      });
    });

  // Form tags
  document.querySelectorAll(".tags-selector .tag-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleTagSelection(btn);
    });
  });

  // Dropdown management content trigger
  $("btn-menu-trigger").addEventListener("click", (e) => {
    e.stopPropagation();
    $("dropdown-content").classList.toggle("hidden");
  });

  // Dismiss dropdown on window click
  window.addEventListener("click", () => {
    $("dropdown-content").classList.add("hidden");
  });

  // Bind secondary operations
  $("btn-demo").addEventListener("click", () => {
    if (
      confirm(
        "导入演示数据会往心情星球中填充示例记录。注意：导入后原有记录会保留，点击确定继续。",
      )
    ) {
      importDemoData();
    }
  });
  $("btn-clear").addEventListener("click", clearAllPlanetRecords);

  // Main buttons
  $("btn-save-mood").addEventListener("click", saveMoodRecord);

  // Confirm modal actions
  $("btn-sheet-close").addEventListener("click", () => {
    $("save-overlay").classList.add("hidden");
    resetRecordForm();
  });
  $("btn-sheet-quiet").addEventListener("click", () => {
    $("save-overlay").classList.add("hidden");
    enterQuietSpace("breathe"); // breathing mode as default from save
  });
  $("btn-sheet-ai").addEventListener("click", () => {
    $("save-overlay").classList.add("hidden");
    const lastRec = records[records.length - 1];
    if (lastRec) {
      openAiTidyDialog(lastRec.id);
    }
  });

  // Activity Cards & Companion Lobbies
  document.querySelectorAll(".activity-card").forEach((card) => {
    card.addEventListener("click", () => {
      startActivity(card.dataset.activity);
    });
  });
  if ($("btn-quick-companion")) {
    $("btn-quick-companion").addEventListener("click", () =>
      startActivity("stay"),
    );
  }

  // Quick Activities & Pet Trigger
  const petTrigger = $("pomeranian-pet-trigger");
  if (petTrigger) {
    petTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerPomeranianInteraction();
    });
    petTrigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerPomeranianInteraction();
      }
    });
  }
  window.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#pomeranian-pet-trigger")) return;
    hidePomeranianBubble();
  });
  if ($("btn-goto-today-history")) {
    $("btn-goto-today-history").addEventListener("click", () => {
      selectedDate = new Date();
      selectedDayDate = getLocalDateString(selectedDate);
      switchTab("history");
    });
  }
  if ($("btn-goto-all-activities")) {
    $("btn-goto-all-activities").addEventListener("click", () =>
      switchTab("companion"),
    );
  }
  document.querySelectorAll(".quick-act-item").forEach((item) => {
    item.addEventListener("click", () => {
      startActivity(item.dataset.actType);
    });
  });

  // Completion Dialog Actions
  if ($("btn-comp-back-quiet")) {
    $("btn-comp-back-quiet").addEventListener("click", () => {
      $("activity-completion-dialog").close();
      if (activitySourceTab === "record") {
        switchTab("record");
      } else {
        switchTab("companion");
      }
    });
  }
  if ($("btn-comp-record-mood")) {
    $("btn-comp-record-mood").addEventListener("click", () => {
      $("activity-completion-dialog").close();
      switchTab("record");
    });
  }

  // Quiet control actions
  $("btn-quiet-pause").addEventListener("click", toggleQuietPause);
  $("btn-quiet-sound").addEventListener("click", () => toggleRainSound());
  $("btn-quiet-exit").addEventListener("click", exitQuietSpace);

  // Calendar Navigation Toolbar
  $("btn-cal-prev").addEventListener("click", () => shiftCalendarCycle(-1));
  $("btn-cal-next").addEventListener("click", () => shiftCalendarCycle(1));
  $("btn-cal-today").addEventListener("click", () => {
    selectedDate = new Date();
    selectedDayDate = getLocalDateString(selectedDate);
    renderCalendar();
    renderSelectedDayTimeline();
  });

  // Segment Switcher Buttons
  document
    .querySelectorAll(".segmented-control .segment-btn")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        switchCalendarView(btn.dataset.viewType);
      });
    });

  // Edit dialog actions
  $("edit-record-form").addEventListener("submit", submitRecordEdits);
  $("btn-delete-record").addEventListener("click", deleteRecord);

  // AI Settings triggers
  if ($("btn-api-settings")) {
    $("btn-api-settings").addEventListener("click", openApiSettingsDialog);
  }
  if ($("api-settings-form")) {
    $("api-settings-form").addEventListener("submit", saveApiSettings);
  }
  if ($("btn-clear-api-settings")) {
    $("btn-clear-api-settings").addEventListener("click", clearApiSettings);
  }
  document.querySelectorAll(".btn-preset").forEach((btn) => {
    btn.addEventListener("click", () => applyApiPreset(btn.dataset.provider));
  });

  // AI triggers
  $("btn-ai-send").addEventListener("click", () => {
    const includeRemarks = $("checkbox-include-remarks").checked;
    triggerAiSettle(includeRemarks);
  });
  $("btn-ai-done").addEventListener("click", () => {
    $("ai-tidy-dialog").close();
  });
  if ($("btn-ai-chat-send")) {
    $("btn-ai-chat-send").addEventListener("click", sendAiChatMessage);
  }
  if ($("ai-chat-input")) {
    $("ai-chat-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendAiChatMessage();
      }
    });
  }

  // Dialog closures
  document.querySelectorAll(".btn-close, [data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dialogId = btn.dataset.close || btn.closest("dialog").id;
      $(dialogId).close();
    });
  });

  // Empty state forward button
  $("btn-empty-record").addEventListener("click", () => {
    switchTab("record");
  });

  // Load records
  try {
    const res = await apiRequest("/records");
    records = res.records;
    renderDesktopTimeline();
  } catch (e) {
    showToast("未能加载历史记录，处于断网/离线状态。");
  }
}

// Render dynamic mascot in container
function renderMascot(mood) {
  $("cloud-mascot").innerHTML = getCloudSVG(mood, 160, `mascot-cloud-${mood}`);
}

// Render the 6 compact cloud buttons in the homepage grid
function renderMoodGrid() {
  const container = $("homepage-mood-grid");
  container.innerHTML = "";

  Object.keys(moodMap).forEach((moodKey) => {
    const btn = document.createElement("button");
    btn.className = "mood-btn";
    btn.dataset.mood = moodKey;
    btn.type = "button";

    // Inject the elegant compact vector cloud SVG & Mood Text
    btn.innerHTML = `
      ${getCloudSVG(moodKey, 56, "mood-grid-svg")}
      <span class="mood-name">${moodMap[moodKey].label}</span>
    `;

    btn.addEventListener("click", () => {
      selectHomepageMood(moodKey);
    });

    container.appendChild(btn);
  });
}

// Selected Homepage Mood Toggler
function selectHomepageMood(moodKey) {
  selectedMood = moodKey;
  selectedSubMood = null; // reset fine-grained feeling

  // Highlight selected button
  document.querySelectorAll("#homepage-mood-grid .mood-btn").forEach((btn) => {
    if (btn.dataset.mood === moodKey) {
      btn.classList.add("selected");
    } else {
      btn.classList.remove("selected");
    }
  });

  // Set supportive mood prompt and change mascot expression
  renderMascot(moodKey);
  const prompts = {
    calm: "安宁的这一刻，值得好好记录。",
    happy: "真好！把这份欢喜存在星球上吧。",
    tired: "辛苦啦，今天你已经做得很棒了。",
    irritated: "没关系，在这里你可以安全地卸下烦躁。",
    depressed: "小云抱抱你，我会一直安静地陪着你。",
    unsure: "理不清也没关系，我们慢慢来整理。",
  };
  $("mood-prompt").textContent = prompts[moodKey] || "你现在感觉怎么样？";

  // Expand fine-grained feelings ("更贴近一点")
  const subContainer = $("submood-container");
  const subSelector = $("submood-selector");
  subSelector.innerHTML = "";

  const subs = subMoodsMap[moodKey];
  if (subs && subs.length > 0) {
    subs.forEach((word) => {
      const pill = document.createElement("button");
      pill.className = "submood-btn";
      pill.type = "button";
      pill.textContent = word;
      pill.addEventListener("click", () => {
        document
          .querySelectorAll("#submood-selector .submood-btn")
          .forEach((b) => b.classList.remove("active"));
        if (selectedSubMood === word) {
          selectedSubMood = null;
        } else {
          selectedSubMood = word;
          pill.classList.add("active");
        }
      });
      subSelector.appendChild(pill);
    });
    subContainer.removeAttribute("hidden");
  } else {
    subContainer.setAttribute("hidden", "");
  }

  // Reveal detailed comments & save panel
  $("mood-details-form").classList.remove("hidden");
  setTimeout(() => {
    $("mood-details-form").scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, 100);
}

// Toggle tag selection in forms
function toggleTagSelection(btn) {
  const tag = btn.dataset.tag;
  if (selectedTags.includes(tag)) {
    selectedTags = selectedTags.filter((t) => t !== tag);
    btn.classList.remove("active");
  } else {
    selectedTags.push(tag);
    btn.classList.add("active");
  }
}

// Reset Homepage Record Form back to blank
function resetRecordForm() {
  selectedMood = null;
  selectedSubMood = null;
  selectedTags = [];

  document
    .querySelectorAll("#homepage-mood-grid .mood-btn")
    .forEach((btn) => btn.classList.remove("selected"));
  document
    .querySelectorAll(".tags-selector .tag-btn")
    .forEach((btn) => btn.classList.remove("active"));

  $("input-remarks").value = "";
  $("mood-details-form").classList.add("hidden");
  $("submood-container").setAttribute("hidden", "");

  renderMascot("calm");
  $("mood-prompt").textContent = "你现在感觉怎么样？";
}

// Pomeranian Desk Pet Interactivity (Tail Wag, Speech Bubble)
let pomeranianLastIndex = -1;
let pomeranianBubbleTimer = null;

function showPomeranianBubble(text, duration = 3800) {
  const bubble = $("pomeranian-speech-bubble");
  const bubbleText = $("pomeranian-bubble-text");
  if (!bubble || !bubbleText) return;

  bubbleText.textContent = text;
  bubble.classList.remove("hidden");

  if (pomeranianBubbleTimer) clearTimeout(pomeranianBubbleTimer);
  pomeranianBubbleTimer = setTimeout(() => {
    hidePomeranianBubble();
  }, duration);
}

function hidePomeranianBubble() {
  const bubble = $("pomeranian-speech-bubble");
  if (bubble) bubble.classList.add("hidden");
}

function triggerPomeranianWag() {
  const tailImg = $("pomeranian-tail-img");
  if (!tailImg) return;

  tailImg.classList.remove("wagging");
  void tailImg.offsetWidth; // force reflow
  tailImg.classList.add("wagging");

  setTimeout(() => {
    tailImg.classList.remove("wagging");
  }, 1800);
}

function triggerPomeranianInteraction() {
  const phrases = [
    "你来啦，我给你留了个位置。",
    "今天的心情，慢慢说也行。",
    "汪，刚刚这一下算摸摸我。",
    "要不要一起歇一会儿？",
  ];

  let nextIdx;
  do {
    nextIdx = Math.floor(Math.random() * phrases.length);
  } while (nextIdx === pomeranianLastIndex && phrases.length > 1);

  pomeranianLastIndex = nextIdx;
  const text = phrases[nextIdx];

  showPomeranianBubble(text);
  triggerPomeranianWag();
}

// Save mood record to storage
async function saveMoodRecord() {
  if (!selectedMood) {
    showToast("请先选择一个心情");
    return;
  }

  const remarks = $("input-remarks").value.trim();
  const dateStr = getLocalDateString(new Date());

  const payload = {
    mood: selectedMood,
    remarks: remarks || undefined,
    tags: selectedTags.length > 0 ? selectedTags : undefined,
    subMood: selectedSubMood || undefined,
    date: dateStr,
  };

  const saveBtn = $("btn-save-mood");
  saveBtn.disabled = true;
  saveBtn.textContent = "正在收好小云...";

  try {
    const res = await apiRequest("/records", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    records = res.records;
    saveBtn.disabled = false;
    saveBtn.textContent = "保存这朵云";

    // Render side timelined rows for Desktop
    renderDesktopTimeline();

    // Pomeranian wags tail & shows bubble on save!
    triggerPomeranianWag();
    showPomeranianBubble("汪！小云存好啦，有我陪着你呢 ☁️✨");

    // Show overlay bottom sheet
    $("save-overlay").classList.remove("hidden");
  } catch (err) {
    showToast("保存记录失败，请重试");
    saveBtn.disabled = false;
    saveBtn.textContent = "保存这朵云";
  }
}

// Widescreen Desktop side panel today's history timeline
function renderDesktopTimeline() {
  renderHomepage7DaysGrid();

  const timeline = $("desktop-today-timeline");
  const countBadge = $("today-record-count-badge");
  if (!timeline) return;

  timeline.innerHTML = "";

  const todayStr = getLocalDateString(new Date());
  const todayRecs = records
    .filter((r) => r.date === todayStr)
    .sort((a, b) => b.timestamp - a.timestamp);

  if (countBadge) {
    countBadge.textContent = `${todayRecs.length} 条`;
  }

  if (todayRecs.length === 0) {
    timeline.innerHTML = `<p class="today-empty-prompt">今天还没有留下心情云喔，选一朵小云记下此刻吧~</p>`;
    return;
  }

  // Preview only recent 2 entries
  const previewRecs = todayRecs.slice(0, 2);

  previewRecs.forEach((rec) => {
    const row = document.createElement("div");
    row.className = "desktop-timeline-row";

    const time = new Date(rec.timestamp);
    const timeStr = `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;

    const details = rec.remarks
      ? rec.remarks.length > 12
        ? rec.remarks.slice(0, 12) + "..."
        : rec.remarks
      : rec.subMood
        ? `更贴近: ${rec.subMood}`
        : moodMap[rec.mood].label;

    row.innerHTML = `
      <div style="display:flex; align-items:center; gap:6px;">
        ${getCloudSVG(rec.mood, 20)}
        <span style="font-weight:700;">${moodMap[rec.mood].label}</span>
      </div>
      <span style="color:var(--color-navy-muted); font-size:12px; flex:1; text-align:center; padding:0 8px;">${escapeHtml(details)}</span>
      <span style="font-weight:600; color:var(--color-navy-muted); font-size:11px;">${timeStr}</span>
    `;

    // Click timeline row to jump and view the details card on History tab
    row.addEventListener("click", () => {
      selectedDate = new Date();
      selectedDayDate = todayStr;
      switchTab("history");
    });

    timeline.appendChild(row);
  });

  if (todayRecs.length > 2) {
    const hint = document.createElement("div");
    hint.style.cssText =
      "font-size:11px; text-align:center; color:var(--color-navy-muted); padding-top:2px;";
    hint.textContent = `（还有 ${todayRecs.length - 2} 条记录，点击『查看今天』查看全部）`;
    timeline.appendChild(hint);
  }
}

function renderHomepage7DaysGrid() {
  const container = $("homepage-7days-grid");
  if (!container) return;

  container.innerHTML = "";

  const today = new Date();
  const weekdayNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  for (let i = 6; i >= 0; i--) {
    const dayObj = new Date(today);
    dayObj.setDate(today.getDate() - i);
    const dayStr = getLocalDateString(dayObj);

    const cell = document.createElement("div");
    cell.className = "hp-7day-cell";
    if (dayStr === getLocalDateString(today)) {
      cell.classList.add("is-today");
    }

    const dayRecs = records.filter((r) => r.date === dayStr);

    let cloudHtml = `<div class="hp-7day-cloud" style="opacity:0.25; font-size:10px;">·</div>`;
    if (dayRecs.length > 0) {
      const firstMood = dayRecs[0].mood;
      let badgeHtml =
        dayRecs.length > 1
          ? `<span class="hp-7day-badge">+${dayRecs.length - 1}</span>`
          : "";
      cloudHtml = `<div class="hp-7day-cloud">${getCloudSVG(firstMood, 18)}${badgeHtml}</div>`;
    }

    cell.innerHTML = `
      <span class="hp-7day-name">${weekdayNames[dayObj.getDay()]}</span>
      <span class="hp-7day-num">${dayObj.getDate()}</span>
      ${cloudHtml}
    `;

    cell.addEventListener("click", () => {
      selectedDate = dayObj;
      selectedDayDate = dayStr;
      switchTab("history");
    });

    container.appendChild(cell);
  }
}

// Calendar Navigation Cycle shifting handler
function shiftCalendarCycle(offset) {
  const d = new Date(selectedDate);
  if (activeCalendarView === "year") {
    d.setFullYear(d.getFullYear() + offset);
  } else if (activeCalendarView === "month") {
    d.setMonth(d.getMonth() + offset);
  } else if (activeCalendarView === "week") {
    d.setDate(d.getDate() + offset * 7);
  } else if (activeCalendarView === "day") {
    d.setDate(d.getDate() + offset);
  }
  selectedDate = d;
  selectedDayDate = getLocalDateString(selectedDate);
  renderCalendar();
  renderSelectedDayTimeline();
}

// Calendar view type switching
function switchCalendarView(viewType) {
  activeCalendarView = viewType;

  // Highlight Segment button active state
  document
    .querySelectorAll(".segmented-control .segment-btn")
    .forEach((btn) => {
      if (btn.dataset.viewType === viewType) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

  // Update view mode layout class
  const hl = document.querySelector(".history-layout");
  if (viewType === "day") {
    hl.classList.add("is-day-view");
  } else {
    hl.classList.remove("is-day-view");
  }

  renderCalendar();
  renderSelectedDayTimeline();
}

// Render dynamic calendar container
function renderCalendar() {
  document.querySelector(".history-layout").classList.remove("is-empty");
  $("history-empty-state").classList.add("hidden");
  $("calendar-view-container")
    .closest(".planet-calendar-card")
    .classList.remove("hidden");
  $("history-details-column").classList.remove("hidden");

  const hl = document.querySelector(".history-layout");
  if (activeCalendarView === "day") {
    hl.classList.add("is-day-view");
  } else {
    hl.classList.remove("is-day-view");
  }

  if (activeCalendarView === "year") {
    renderYearView();
  } else if (activeCalendarView === "month") {
    renderMonthView();
  } else if (activeCalendarView === "week") {
    renderWeekView();
  } else if (activeCalendarView === "day") {
    renderDayView();
  }
}

// YEAR VIEW: 12 miniature month cards
function renderYearView() {
  const container = $("calendar-view-container");
  container.innerHTML = "";

  const currentYear = selectedDate.getFullYear();
  $("calendar-title-label").textContent = `${currentYear}年`;

  const yearGrid = document.createElement("div");
  yearGrid.className = "cal-year-grid";

  const monthNames = [
    "一月",
    "二月",
    "三月",
    "四月",
    "五月",
    "六月",
    "七月",
    "八月",
    "九月",
    "十月",
    "十一月",
    "十二月",
  ];

  for (let m = 0; m < 12; m++) {
    const card = document.createElement("div");
    card.className = "mini-month-card";

    if (m === selectedDate.getMonth()) {
      card.style.borderColor = "var(--color-accent)";
      card.style.background = "rgba(108, 91, 156, 0.04)";
    }

    const title = document.createElement("div");
    title.className = "mini-month-title";
    title.textContent = monthNames[m];
    card.appendChild(title);

    const daysGrid = document.createElement("div");
    daysGrid.className = "mini-month-days-grid";

    const firstDay = new Date(currentYear, m, 1).getDay();
    const startOffset = firstDay === 0 ? 6 : firstDay - 1;
    const totalDays = new Date(currentYear, m + 1, 0).getDate();

    for (let i = 0; i < 35; i++) {
      const dayNum = i - startOffset + 1;
      const cell = document.createElement("div");
      cell.className = "mini-day-cell";

      if (dayNum > 0 && dayNum <= totalDays) {
        cell.textContent = dayNum;

        const cellDateStr = `${currentYear}-${String(m + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
        const hasRec = records.some((r) => r.date === cellDateStr);
        if (hasRec) {
          cell.classList.add("has-record");
        }
      }
      daysGrid.appendChild(cell);
    }

    card.appendChild(daysGrid);

    card.addEventListener("click", (e) => {
      e.stopPropagation();
      selectedDate.setMonth(m);
      selectedDayDate = getLocalDateString(selectedDate);
      switchCalendarView("month");
    });

    yearGrid.appendChild(card);
  }

  container.appendChild(yearGrid);
}

// MONTH VIEW: Complete 7-column calendar
function renderMonthView() {
  const container = $("calendar-view-container");
  container.innerHTML = "";

  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  $("calendar-title-label").textContent = `${year}年${month + 1}月`;

  const monthGrid = document.createElement("div");
  monthGrid.className = "cal-month-grid";

  const headers = document.createElement("div");
  headers.className = "cal-week-headers";
  ["一", "二", "三", "四", "五", "六", "日"].forEach((w) => {
    const cell = document.createElement("div");
    cell.className = "cal-header-cell";
    cell.textContent = w;
    headers.appendChild(cell);
  });
  monthGrid.appendChild(headers);

  const daysGrid = document.createElement("div");
  daysGrid.className = "cal-days-grid";

  const firstDay = new Date(year, month, 1).getDay();
  const startDay = firstDay === 0 ? 6 : firstDay - 1;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const todayStr = getLocalDateString(new Date());

  for (let i = 0; i < 42; i++) {
    const cell = document.createElement("div");
    cell.className = "cal-day-cell";

    let dayNum, cellDate;
    if (i < startDay) {
      dayNum = prevMonthDays - startDay + i + 1;
      cell.classList.add("other-month");
      cellDate = new Date(year, month - 1, dayNum);
    } else if (i < startDay + totalDays) {
      dayNum = i - startDay + 1;
      cellDate = new Date(year, month, dayNum);
    } else {
      dayNum = i - startDay - totalDays + 1;
      cell.classList.add("other-month");
      cellDate = new Date(year, month + 1, dayNum);
    }

    const cellDateStr = getLocalDateString(cellDate);

    const numSpan = document.createElement("span");
    numSpan.className = "cal-day-num";
    numSpan.textContent = dayNum;
    cell.appendChild(numSpan);

    if (cellDateStr === todayStr) {
      cell.classList.add("is-today");
    }
    if (cellDateStr === selectedDayDate) {
      cell.classList.add("is-selected");
    }

    const dayRecords = records.filter((r) => r.date === cellDateStr);

    const cloudsWrapper = document.createElement("div");
    cloudsWrapper.className = "cal-day-clouds-container";

    if (dayRecords.length > 0) {
      dayRecords.sort((a, b) => a.timestamp - b.timestamp);

      const shown = dayRecords.slice(0, 2);
      shown.forEach((rec) => {
        const badge = document.createElement("div");
        badge.className = "cal-mini-badge";
        badge.innerHTML = getCloudSVG(rec.mood, 20);
        cloudsWrapper.appendChild(badge);
      });

      if (dayRecords.length > 2) {
        const plus = document.createElement("span");
        plus.className = "cal-plus-indicator";
        plus.textContent = `+${dayRecords.length - 2}`;
        cloudsWrapper.appendChild(plus);
      }
    }
    cell.appendChild(cloudsWrapper);

    cell.addEventListener("click", () => {
      selectedDate = cellDate;
      selectedDayDate = cellDateStr;

      if (cell.classList.contains("other-month")) {
        renderMonthView();
      } else {
        document
          .querySelectorAll(".cal-day-cell")
          .forEach((c) => c.classList.remove("is-selected"));
        cell.classList.add("is-selected");
      }

      renderSelectedDayTimeline();
    });

    daysGrid.appendChild(cell);
  }

  monthGrid.appendChild(daysGrid);
  container.appendChild(monthGrid);
}

// WEEK VIEW: 7 Detailed rows
function renderWeekView() {
  const container = $("calendar-view-container");
  container.innerHTML = "";

  const currentDay = selectedDate.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const mondayObj = new Date(selectedDate);
  mondayObj.setDate(selectedDate.getDate() + diffToMonday);

  const sundayObj = new Date(mondayObj);
  sundayObj.setDate(mondayObj.getDate() + 6);

  $("calendar-title-label").textContent =
    `${mondayObj.getMonth() + 1}月${mondayObj.getDate()}日 - ${sundayObj.getDate()}日`;

  const weekGrid = document.createElement("div");
  weekGrid.className = "cal-week-grid";

  const weekdayNames = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

  for (let i = 0; i < 7; i++) {
    const dayObj = new Date(mondayObj);
    dayObj.setDate(mondayObj.getDate() + i);
    const dayStr = getLocalDateString(dayObj);

    const row = document.createElement("div");
    row.className = "week-day-row";
    if (dayStr === selectedDayDate) {
      row.classList.add("is-selected");
    }

    const dateCol = document.createElement("div");
    dateCol.className = "week-date-col";

    const nameSpan = document.createElement("span");
    nameSpan.className = "week-day-name";
    nameSpan.textContent = weekdayNames[i];

    const numSpan = document.createElement("span");
    numSpan.className = "week-day-num";
    numSpan.textContent = dayObj.getDate();

    dateCol.appendChild(nameSpan);
    dateCol.appendChild(numSpan);
    row.appendChild(dateCol);

    const recordsCol = document.createElement("div");
    recordsCol.className = "week-records-col";

    const dayRecords = records
      .filter((r) => r.date === dayStr)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (dayRecords.length === 0) {
      recordsCol.innerHTML = `<span style="color:var(--color-navy-muted); font-style:italic; font-size:11px; opacity:0.4;">留白</span>`;
    } else {
      dayRecords.forEach((rec) => {
        const pill = document.createElement("div");
        pill.className = "week-record-preview-pill";

        const time = new Date(rec.timestamp);
        const timeStr = `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;

        const text = rec.remarks
          ? rec.remarks.length > 8
            ? rec.remarks.slice(0, 8) + "..."
            : rec.remarks
          : rec.subMood || moodMap[rec.mood].label;

        pill.innerHTML = `
          ${getCloudSVG(rec.mood, 20)}
          <span class="week-record-text">${text}</span>
          <span style="opacity:0.6; font-size:10px;">${timeStr}</span>
        `;

        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          selectedDate = dayObj;
          selectedDayDate = dayStr;
          renderCalendar();
          renderSelectedDayTimeline();
        });

        recordsCol.appendChild(pill);
      });
    }

    row.appendChild(recordsCol);

    row.addEventListener("click", () => {
      selectedDate = dayObj;
      selectedDayDate = dayStr;

      document
        .querySelectorAll(".week-day-row")
        .forEach((r) => r.classList.remove("is-selected"));
      row.classList.add("is-selected");

      renderSelectedDayTimeline();
    });

    weekGrid.appendChild(row);
  }

  container.appendChild(weekGrid);
}

// Helper: escape HTML strings
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// DAY VIEW: Focus Timeline as Main Content
function renderDayView() {
  const parts = selectedDayDate.split("-").map(Number);
  const selectedDateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  $("calendar-title-label").textContent =
    `${selectedDateObj.getFullYear()}年${selectedDateObj.getMonth() + 1}月${selectedDateObj.getDate()}日`;
}

// Render timeline of selected day on Column Right (or as main Day view)
function renderSelectedDayTimeline() {
  const timelineList = $("history-day-timeline-list");
  if (!timelineList) return;

  if (!selectedDayDate) {
    selectedDayDate = getLocalDateString(selectedDate || new Date());
  }

  const parts = selectedDayDate.split("-").map(Number);
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekdays = [
    "星期日",
    "星期一",
    "星期二",
    "星期三",
    "星期四",
    "星期五",
    "星期六",
  ];
  const weekDayStr = weekdays[dateObj.getDay()];

  $("history-selected-date-title").textContent =
    `${parts[1]}月${parts[2]}日 ${weekDayStr}`;

  // Week strip for Day View
  const weekStripContainer = $("day-view-week-strip");
  if (weekStripContainer) {
    if (activeCalendarView === "day") {
      weekStripContainer.classList.remove("hidden");
      renderDayViewWeekStrip(weekStripContainer, dateObj);
    } else {
      weekStripContainer.classList.add("hidden");
    }
  }

  timelineList.innerHTML = "";
  const dayRecords = records
    .filter((r) => r.date === selectedDayDate)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (dayRecords.length === 0) {
    timelineList.innerHTML = `
      <div class="day-empty-timeline">
        <div class="empty-cloud-icon">☁️</div>
        <p class="empty-text">这一天还没有留下小云</p>
        <div class="empty-actions">
          <button type="button" class="btn-secondary-small" id="btn-day-back-today">回到今天</button>
          <button type="button" class="btn-outline-small" id="btn-day-view-month">查看本月</button>
        </div>
      </div>
    `;

    const backTodayBtn = $("btn-day-back-today");
    if (backTodayBtn) {
      backTodayBtn.addEventListener("click", () => {
        selectedDate = new Date();
        selectedDayDate = getLocalDateString(selectedDate);
        renderCalendar();
        renderSelectedDayTimeline();
      });
    }

    const viewMonthBtn = $("btn-day-view-month");
    if (viewMonthBtn) {
      viewMonthBtn.addEventListener("click", () => {
        switchCalendarView("month");
      });
    }
    return;
  }

  dayRecords.forEach((rec) => {
    const card = document.createElement("div");
    card.className = "timeline-item-card";

    const timeObj = new Date(rec.timestamp);
    const timeStr = `${String(timeObj.getHours()).padStart(2, "0")}:${String(timeObj.getMinutes()).padStart(2, "0")}`;
    const moodConfig = moodMap[rec.mood] || { label: rec.mood };

    let tagsHtml = "";
    if (rec.subMood) {
      tagsHtml += `<span class="timeline-tag-badge submood">🎯 ${escapeHtml(rec.subMood)}</span>`;
    }
    if (rec.tags && rec.tags.length > 0) {
      rec.tags.forEach((t) => {
        tagsHtml += `<span class="timeline-tag-badge">${escapeHtml(t)}</span>`;
      });
    }

    let remarksHtml = rec.remarks
      ? `<p class="timeline-remarks">${escapeHtml(rec.remarks)}</p>`
      : "";
    let aiHtml = rec.aiAnalysis
      ? `<div class="timeline-ai-bubble"><strong>☁️ 小云梳理：</strong>${escapeHtml(rec.aiAnalysis)}</div>`
      : "";

    card.innerHTML = `
      <div class="timeline-item-header">
        <div class="timeline-mood-label" data-mood="${rec.mood}">
          ${getCloudSVG(rec.mood, 22)}
          <span>${moodConfig.label}</span>
        </div>
        <span class="timeline-time">${timeStr}</span>
      </div>
      ${tagsHtml ? `<div class="timeline-tags">${tagsHtml}</div>` : ""}
      ${remarksHtml}
      ${aiHtml}
      <div class="timeline-actions">
        <button type="button" class="btn-text-action btn-edit-rec">✍️ 详情 / 修改</button>
        <button type="button" class="btn-text-action btn-ai-rec">🧠 AI 理一理</button>
      </div>
    `;

    const editBtn = card.querySelector(".btn-edit-rec");
    if (editBtn) {
      editBtn.addEventListener("click", () => openEditDialog(rec));
    }

    const aiBtn = card.querySelector(".btn-ai-rec");
    if (aiBtn) {
      aiBtn.addEventListener("click", () => openAiTidyDialog(rec.id));
    }

    timelineList.appendChild(card);
  });
}

function renderDayViewWeekStrip(container, selectedDateObj) {
  container.innerHTML = "";

  const currentDay = selectedDateObj.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const mondayObj = new Date(selectedDateObj);
  mondayObj.setDate(selectedDateObj.getDate() + diffToMonday);

  const weekdayNames = ["一", "二", "三", "四", "五", "六", "日"];
  const todayStr = getLocalDateString(new Date());

  for (let i = 0; i < 7; i++) {
    const dayObj = new Date(mondayObj);
    dayObj.setDate(mondayObj.getDate() + i);
    const dayStr = getLocalDateString(dayObj);

    const dayCell = document.createElement("button");
    dayCell.type = "button";
    dayCell.className = "week-strip-day";

    if (dayStr === selectedDayDate) {
      dayCell.classList.add("is-selected");
    }
    if (dayStr === todayStr) {
      dayCell.classList.add("is-today");
    }

    const dayRecs = records.filter((r) => r.date === dayStr);
    let cloudIconHtml = "";
    if (dayRecs.length > 0) {
      const firstMood = dayRecs[0].mood;
      cloudIconHtml = `<div class="week-strip-cloud">${getCloudSVG(firstMood, 16)}</div>`;
    } else {
      cloudIconHtml = `<div class="week-strip-cloud" style="opacity:0.25; font-size:10px;">·</div>`;
    }

    dayCell.innerHTML = `
      <span class="week-strip-name">周${weekdayNames[i]}</span>
      <span class="week-strip-num">${dayObj.getDate()}</span>
      ${cloudIconHtml}
    `;

    dayCell.addEventListener("click", () => {
      selectedDate = dayObj;
      selectedDayDate = dayStr;
      renderCalendar();
      renderSelectedDayTimeline();
    });

    container.appendChild(dayCell);
  }
}

// Open Dialog for editing records
function openEditDialog(rec) {
  $("edit-id").value = rec.id;
  $("edit-remarks").value = rec.remarks || "";

  // Render compact mood buttons for edit
  const editMoodContainer = $("edit-mood-selector-container");
  editMoodContainer.innerHTML = "";

  Object.keys(moodMap).forEach((moodKey) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "edit-mood-btn";
    if (moodKey === rec.mood) b.classList.add("active");
    b.innerHTML = `${moodMap[moodKey].emoji || ""} ${moodMap[moodKey].label}`;

    b.addEventListener("click", () => {
      document
        .querySelectorAll(".edit-mood-btn")
        .forEach((btn) => btn.classList.remove("active"));
      b.classList.add("active");
      setupEditSubmoods(moodKey, null);
    });
    editMoodContainer.appendChild(b);
  });

  setupEditSubmoods(rec.mood, rec.subMood);

  // Active edit tags
  const activeTags = rec.tags || [];
  document.querySelectorAll(".edit-tags-selector .tag-btn").forEach((btn) => {
    const tag = btn.dataset.tag;
    if (activeTags.includes(tag)) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }

    btn.onclick = () => {
      btn.classList.toggle("active");
    };
  });

  $("edit-record-dialog").showModal();
}

function setupEditSubmoods(moodKey, selectedSub) {
  const subContainer = $("edit-submood-container");
  const subSelector = $("edit-submood-selector");
  subSelector.innerHTML = "";

  const subs = subMoodsMap[moodKey];
  if (subs && subs.length > 0) {
    subs.forEach((word) => {
      const pill = document.createElement("button");
      pill.className = "submood-btn";
      pill.type = "button";
      pill.textContent = word;
      if (word === selectedSub) pill.classList.add("active");

      pill.addEventListener("click", () => {
        document
          .querySelectorAll("#edit-submood-selector .submood-btn")
          .forEach((b) => b.classList.remove("active"));
        if (selectedSub === word) {
          selectedSub = null;
        } else {
          selectedSub = word;
          pill.classList.add("active");
        }
      });
      subSelector.appendChild(pill);
    });
    subContainer.removeAttribute("hidden");
  } else {
    subContainer.setAttribute("hidden", "");
  }
}

// Submit Edits
async function submitRecordEdits(e) {
  e.preventDefault();

  const id = $("edit-id").value;
  const remarks = $("edit-remarks").value.trim();

  const activeMoodBtn = document.querySelector(".edit-mood-btn.active");
  if (!activeMoodBtn) return;
  const mood =
    activeMoodBtn.textContent.split(" ")[1] || activeMoodBtn.textContent;

  // Lookup correct key
  let finalMoodKey = "calm";
  Object.keys(moodMap).forEach((k) => {
    if (moodMap[k].label === mood) finalMoodKey = k;
  });

  // Selected sub-mood
  const activeSubBtn = document.querySelector(
    "#edit-submood-selector .submood-btn.active",
  );
  const subMood = activeSubBtn ? activeSubBtn.textContent : undefined;

  const tags = [];
  document
    .querySelectorAll(".edit-tags-selector .tag-btn.active")
    .forEach((b) => {
      tags.push(b.dataset.tag);
    });

  const payload = {
    id,
    mood: finalMoodKey,
    remarks: remarks || undefined,
    subMood: subMood || undefined,
    tags: tags.length > 0 ? tags : undefined,
  };

  try {
    const res = await apiRequest("/records", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    records = res.records;
    $("edit-record-dialog").close();
    showToast("心情云已成功更新");

    renderCalendar();
    renderSelectedDayTimeline();
  } catch (err) {
    showToast("更新心情失败，请重试");
  }
}

// Delete Record
async function deleteRecord() {
  const id = $("edit-id").value;
  if (!confirm("确定要永久将这朵心情云从星球上抹去吗？")) return;

  try {
    const res = await apiRequest("/records", {
      method: "DELETE",
      body: JSON.stringify({ id }),
    });
    records = res.records;
    $("edit-record-dialog").close();
    showToast("小云已被吹散...");

    renderCalendar();
    renderSelectedDayTimeline();
  } catch (err) {
    showToast("吹散心情云失败");
  }
}

// Render Multi-Turn AI Chat History Stream
function renderAiChatHistory(messages = [], isThinking = false) {
  const container = $("ai-chat-history");
  if (!container) return;

  container.innerHTML = "";

  messages.forEach((msg) => {
    const bubble = document.createElement("div");
    bubble.className = `ai-chat-bubble ${msg.sender === "user" ? "user-msg" : ""}`;

    const avatar = document.createElement("div");
    avatar.className = "ai-avatar";
    avatar.textContent = msg.sender === "user" ? "👤" : "☁️";

    const textContent = document.createElement("div");
    textContent.className = "ai-text-content";
    textContent.textContent = msg.text;

    bubble.appendChild(avatar);
    bubble.appendChild(textContent);
    container.appendChild(bubble);
  });

  if (isThinking) {
    const thinkingBubble = document.createElement("div");
    thinkingBubble.className = "ai-chat-bubble";
    thinkingBubble.innerHTML = `
      <div class="ai-avatar">☁️</div>
      <div class="ai-text-content" style="opacity: 0.7; font-style: italic;">
        小云正在轻拍思绪...
      </div>
    `;
    container.appendChild(thinkingBubble);
  }

  container.scrollTop = container.scrollHeight;
}

// Ensure follow-up remarks checkbox exists in Step 3 and stays synced per record
function ensureFollowupRemarksControl() {
  let container = $("ai-followup-include-remarks-container");
  if (!container) {
    const stepResponse = $("ai-step-response");
    const inputRow = stepResponse
      ? stepResponse.querySelector(".ai-chat-input-row")
      : null;
    if (stepResponse && inputRow) {
      container = document.createElement("div");
      container.id = "ai-followup-include-remarks-container";
      container.className = "form-group checkbox-group";
      container.style.margin = "8px 0 6px";
      container.innerHTML = `
        <label class="checkbox-label">
          <input type="checkbox" id="checkbox-followup-include-remarks" checked> 追问时包含备注信息发送给 AI
        </label>
      `;
      stepResponse.insertBefore(container, inputRow);
    }
  }

  const previewCb = $("checkbox-include-remarks");
  const followupCb = $("checkbox-followup-include-remarks");

  const syncCheckboxState = (checked) => {
    if (previewCb) previewCb.checked = checked;
    if (followupCb) followupCb.checked = checked;
    const rec = records.find((r) => r.id === currentRecordIdForAi);
    if (rec) {
      rec.aiIncludeRemarks = checked;
      apiRequest("/records", {
        method: "PUT",
        body: JSON.stringify({ id: rec.id, aiIncludeRemarks: checked }),
      }).catch(() => {});
    }
  };

  if (previewCb && !previewCb.dataset.boundSync) {
    previewCb.dataset.boundSync = "1";
    previewCb.addEventListener("change", () =>
      syncCheckboxState(previewCb.checked),
    );
  }
  if (followupCb && !followupCb.dataset.boundSync) {
    followupCb.dataset.boundSync = "1";
    followupCb.addEventListener("change", () =>
      syncCheckboxState(followupCb.checked),
    );
  }
}

// Open AI Consultation Dialog
function openAiTidyDialog(recordId) {
  currentRecordIdForAi = recordId;
  const rec = records.find((r) => r.id === recordId);
  if (!rec) return;

  ensureFollowupRemarksControl();
  const savedInclude =
    rec.aiIncludeRemarks !== undefined ? Boolean(rec.aiIncludeRemarks) : true;
  if ($("checkbox-include-remarks")) {
    $("checkbox-include-remarks").checked = savedInclude;
  }
  if ($("checkbox-followup-include-remarks")) {
    $("checkbox-followup-include-remarks").checked = savedInclude;
  }

  // Set preview cards (Replace raw emojis with vector SVGs)
  $("ai-preview-mood-cloud").innerHTML = `
    ${getCloudSVG(rec.mood, 48, "ai-preview-cloud-svg")}
    <strong style="margin-left:8px; font-size:16px;">${moodMap[rec.mood].label}</strong>
  `;

  const remarksContainer = $("ai-preview-remarks");
  const followupRemarksContainer = $("ai-followup-include-remarks-container");
  if (rec.remarks) {
    remarksContainer.textContent = rec.remarks;
    $("ai-include-remarks-container").removeAttribute("hidden");
    if (followupRemarksContainer)
      followupRemarksContainer.removeAttribute("hidden");
  } else {
    remarksContainer.textContent = "（无备注）";
    $("ai-include-remarks-container").setAttribute("hidden", "");
    if (followupRemarksContainer)
      followupRemarksContainer.setAttribute("hidden", "");
  }

  const tagsContainer = $("ai-preview-tags");
  tagsContainer.innerHTML = "";
  if (rec.subMood) {
    const sBadge = document.createElement("span");
    sBadge.className = "timeline-tag-badge submood";
    sBadge.textContent = `🎯 ${rec.subMood}`;
    tagsContainer.appendChild(sBadge);
  }
  if (rec.tags && rec.tags.length > 0) {
    rec.tags.forEach((t) => {
      const b = document.createElement("span");
      b.className = "timeline-tag-badge";
      b.textContent = t;
      tagsContainer.appendChild(b);
    });
  }

  // If record already has chat messages, go directly to Step 3 chat view!
  if (Array.isArray(rec.aiChatMessages) && rec.aiChatMessages.length > 0) {
    $("ai-step-preview").classList.add("hidden");
    $("ai-step-loading").classList.add("hidden");
    $("ai-step-response").classList.remove("hidden");
    renderAiChatHistory(rec.aiChatMessages);
  } else {
    // Show preview step first
    $("ai-step-preview").classList.remove("hidden");
    $("ai-step-loading").classList.add("hidden");
    $("ai-step-response").classList.add("hidden");
  }

  $("ai-tidy-dialog").showModal();
}

// Call AI Model to analyze and settle emotions
async function triggerAiSettle(includeRemarks) {
  const rec = records.find((r) => r.id === currentRecordIdForAi);
  if (!rec) return;

  const shouldInclude = Boolean(includeRemarks);
  rec.aiIncludeRemarks = shouldInclude;
  if ($("checkbox-include-remarks"))
    $("checkbox-include-remarks").checked = shouldInclude;
  if ($("checkbox-followup-include-remarks"))
    $("checkbox-followup-include-remarks").checked = shouldInclude;

  $("ai-step-preview").classList.add("hidden");
  $("ai-step-loading").classList.remove("hidden");

  try {
    const res = await apiRequest("/ai-chat", {
      method: "POST",
      body: JSON.stringify({
        recordId: currentRecordIdForAi,
        includeRemarks: shouldInclude,
      }),
    });

    records = res.records;

    $("ai-step-loading").classList.add("hidden");
    $("ai-step-response").classList.remove("hidden");
    renderAiChatHistory(res.chatMessages || []);

    if (activeTab === "history") {
      renderSelectedDayTimeline();
    }
  } catch (err) {
    $("ai-step-loading").classList.add("hidden");
    $("ai-step-response").classList.remove("hidden");
    renderAiChatHistory([
      {
        sender: "assistant",
        text: `🌱【状态分析】：收到这朵心情云啦。感受到了你此刻沉甸甸的身心状态，辛苦啦～\n\n💡【小云小贴士】：\n1. 闭眼深呼吸 3 次，放松紧绷的肩膀。\n2. 喝一杯温水，给大脑放个假。\n\n☁️【小云的话】：无论什么时候，小云都会在这里默默守着你喔。（不方便回答也没关系～）`,
      },
    ]);
  }
}

// Send user follow-up message in AI Chat
async function sendAiChatMessage() {
  const input = $("ai-chat-input");
  const sendBtn = $("btn-ai-chat-send");
  if (!input || !sendBtn) return;

  const text = input.value.trim();
  if (!text) return;

  const rec = records.find((r) => r.id === currentRecordIdForAi);
  if (!rec) return;

  const followupCb = $("checkbox-followup-include-remarks");
  const previewCb = $("checkbox-include-remarks");
  const includeRemarks = Boolean(
    followupCb ? followupCb.checked : previewCb && previewCb.checked,
  );
  rec.aiIncludeRemarks = includeRemarks;
  const currentMsgs = Array.isArray(rec.aiChatMessages)
    ? [...rec.aiChatMessages]
    : [];
  currentMsgs.push({ sender: "user", text, timestamp: Date.now() });

  input.value = "";
  input.disabled = true;
  sendBtn.disabled = true;

  renderAiChatHistory(currentMsgs, true);

  try {
    const res = await apiRequest("/ai-chat", {
      method: "POST",
      body: JSON.stringify({
        recordId: currentRecordIdForAi,
        message: text,
        includeRemarks,
      }),
    });

    records = res.records;
    renderAiChatHistory(res.chatMessages || []);

    if (activeTab === "history") {
      renderSelectedDayTimeline();
    }
  } catch (e) {
    currentMsgs.push({
      sender: "assistant",
      text: `小云收到啦：“${text}”。无论你想多聊聊还是就此休息，小云都会默默守着你喔。`,
    });
    renderAiChatHistory(currentMsgs);
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

// ENTER QUIET ACCOMPANIMENT PLANET (静一静)
let breatheTime = 0;
let breatheCycle = 8000; // 8 seconds cycle (4s inhaling, 4s exhaling)
let breatheInterval = null;

function enterQuietSpace(mode) {
  quietMode = mode;
  $("quiet-overlay").classList.remove("hidden");

  // Initial states
  quietSecondsLeft = 60;
  quietIsPaused = false;

  updateQuietTimerDisplay();
  updateQuietControlsUI();

  // Set appropriate mascot
  const qCloud = $("quiet-cloud-element");
  qCloud.className = "quiet-cloud animate-float";

  // Determine mascot expression inside space
  const recMood =
    records.length > 0 ? records[records.length - 1].mood : "calm";
  qCloud.innerHTML = getCloudSVG(recMood, 220, "space-main-cloud");

  const breatheCircle = $("breathing-circle-container");
  const guideText = $("quiet-guide-text");

  if (mode === "breathe") {
    breatheCircle.classList.remove("hidden");
    guideText.textContent = "跟着云慢慢呼吸...";

    // Start synchronized circular breathing progression loop
    startBreatheProgression();
  } else {
    breatheCircle.classList.add("hidden");
    guideText.textContent = "吸气... 呼气... 听风的呢喃";
  }

  // Start countdown
  startQuietCountdown();
}

function startQuietCountdown() {
  if (quietTimerInterval) clearInterval(quietTimerInterval);

  quietTimerInterval = setInterval(() => {
    if (!quietIsPaused) {
      quietSecondsLeft--;
      if (quietSecondsLeft <= 0) {
        clearInterval(quietTimerInterval);
        quietSecondsLeft = 0;
        updateQuietTimerDisplay();
        showToast("🌟 陪伴已圆满结束，感谢您的安静停留。");
        exitQuietSpace();
      } else {
        updateQuietTimerDisplay();

        // If simple Stay mode, provide rotating text
        if (quietMode === "stay") {
          const guides = [
            "吸气... 呼气... 听风的呢喃",
            "小云会一直静静陪着你...",
            "深呼吸，让繁杂的思绪沉淀下来",
            "这一分钟，你只属于你自己",
          ];
          $("quiet-guide-text").textContent =
            guides[Math.floor(quietSecondsLeft / 15) % guides.length];
        }
      }
    }
  }, 1000);
}

function startBreatheProgression() {
  if (breatheInterval) clearInterval(breatheInterval);
  breatheTime = 0;

  breatheInterval = setInterval(() => {
    if (quietIsPaused) return;

    breatheTime = (breatheTime + 50) % breatheCycle;
    const isInhaling = breatheTime < 4000;
    const phaseProgress = (breatheTime % 4000) / 4000; // 0.0 to 1.0

    let percent, scale;
    if (isInhaling) {
      percent = phaseProgress;
      scale = 0.85 + 0.33 * phaseProgress; // scale from 0.85 to 1.18
      $("quiet-guide-text").textContent = "缓缓吸气... 身体渐渐轻盈 💨";
    } else {
      percent = 1.0 - phaseProgress;
      scale = 1.18 - 0.33 * phaseProgress; // scale from 1.18 back to 0.85
      $("quiet-guide-text").textContent = "慢慢呼气... 卸下胸口沉重 💤";
    }

    // Animate circular ring path stroke-dashoffset (283 circumference)
    const offset = 283 * (1.0 - percent);
    $("breathing-progress-bar").style.strokeDashoffset = offset;

    // Update central cloud scale directly
    $("quiet-cloud-element").style.transform = `scale(${scale})`;
  }, 50);
}

function updateQuietTimerDisplay() {
  const min = String(Math.floor(quietSecondsLeft / 60)).padStart(2, "0");
  const sec = String(quietSecondsLeft % 60).padStart(2, "0");
  $("quiet-timer").textContent = `${min}:${sec}`;
}

function updateQuietControlsUI() {
  const pauseBtn = $("btn-quiet-pause");
  pauseBtn.querySelector(".icon").textContent = quietIsPaused ? "▶️" : "⏸️";
  pauseBtn.querySelector(".label").textContent = quietIsPaused
    ? "继续"
    : "暂停";

  const soundBtn = $("btn-quiet-sound");
  soundBtn.querySelector(".icon").textContent = quietIsSoundOn ? "🔊" : "🔇";
  soundBtn.querySelector(".label").textContent = quietIsSoundOn
    ? "环境声开"
    : "环境声关";
}

function toggleQuietPause() {
  quietIsPaused = !quietIsPaused;
  updateQuietControlsUI();

  if (quietIsPaused) {
    $("quiet-cloud-element").style.transform = "scale(1.0)";
  }
}

function setRainVolume(percent) {
  if (rainGainNode && audioCtx) {
    const vol = (percent / 100) * 0.12;
    rainGainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
  }
}

let activeActivityType = null;
let activityTimerInterval = null;
let activitySecondsLeft = 0;
let groundingStepIndex = 0;

let activitySourceTab = "companion";

function startActivity(type) {
  activitySourceTab = activeTab;
  activeActivityType = type;
  hideAllActivityOverlays();

  if (type === "stay" || type === "breathe") {
    enterQuietSpace(type);
  } else if (type === "rain") {
    startRainActivity();
  } else if (type === "grounding") {
    startGroundingActivity();
  } else if (type === "unload") {
    startUnloadActivity();
  } else if (type === "moment") {
    startMomentActivity();
  }
}

function hideAllActivityOverlays() {
  if (activityTimerInterval) clearInterval(activityTimerInterval);
  if (quietTimerInterval) clearInterval(quietTimerInterval);
  if (breatheInterval) clearInterval(breatheInterval);

  activityTimerInterval = null;
  quietTimerInterval = null;
  breatheInterval = null;

  toggleRainSound(false);

  $("quiet-overlay").classList.add("hidden");
  if ($("rain-overlay")) $("rain-overlay").classList.add("hidden");
  if ($("grounding-overlay")) $("grounding-overlay").classList.add("hidden");
  if ($("unload-overlay")) $("unload-overlay").classList.add("hidden");
  if ($("moment-overlay")) $("moment-overlay").classList.add("hidden");
}

function openActivityCompletionSheet() {
  hideAllActivityOverlays();
  if ($("activity-completion-dialog")) {
    $("activity-completion-dialog").showModal();
  }
}

// Activity 3: 听一会儿雨
function startRainActivity() {
  $("rain-overlay").classList.remove("hidden");
  activitySecondsLeft = 180; // 3 minutes
  updateRainTimerDisplay();

  const playBtn = $("btn-rain-play");
  playBtn.textContent = "▶️ 开始听雨";

  const volSlider = $("rain-volume");
  volSlider.value = 50;

  volSlider.oninput = () => {
    setRainVolume(volSlider.value);
  };

  playBtn.onclick = () => {
    if (quietIsSoundOn) {
      toggleRainSound(false);
      playBtn.textContent = "▶️ 开始听雨";
      if (activityTimerInterval) clearInterval(activityTimerInterval);
    } else {
      toggleRainSound(true);
      setRainVolume(volSlider.value);
      playBtn.textContent = "⏸️ 暂停雨声";
      startRainTimer();
    }
  };

  const muteBtn = $("btn-rain-mute");
  muteBtn.onclick = () => {
    if (volSlider.value > 0) {
      volSlider.dataset.prevVol = volSlider.value;
      volSlider.value = 0;
    } else {
      volSlider.value = volSlider.dataset.prevVol || 50;
    }
    setRainVolume(volSlider.value);
  };

  $("btn-rain-exit").onclick = () => {
    openActivityCompletionSheet();
  };
}

function startRainTimer() {
  if (activityTimerInterval) clearInterval(activityTimerInterval);

  activityTimerInterval = setInterval(() => {
    activitySecondsLeft--;
    if (activitySecondsLeft <= 0) {
      clearInterval(activityTimerInterval);
      activitySecondsLeft = 0;
      updateRainTimerDisplay();
      showToast("🌸 雨声陪伴圆满结束");
      openActivityCompletionSheet();
    } else {
      updateRainTimerDisplay();
    }
  }, 1000);
}

function updateRainTimerDisplay() {
  const min = String(Math.floor(activitySecondsLeft / 60)).padStart(2, "0");
  const sec = String(activitySecondsLeft % 60).padStart(2, "0");
  if ($("rain-timer")) $("rain-timer").textContent = `${min}:${sec}`;
}

// Activity 4: 看看身边 (感官锚定)
const groundingSteps = [
  {
    num: "步骤 1 / 3",
    icon: "👀",
    text: "看看身边 3 样东西，观察它们的颜色或形状。",
  },
  {
    num: "步骤 2 / 3",
    icon: "👂",
    text: "听听附近的声音，不管是微风吹过还是键盘声。",
  },
  {
    num: "步骤 3 / 3",
    icon: "🦶",
    text: "留意脚掌踩在地面上的感觉，感受双脚被稳稳承托的沉静。",
  },
  { num: "完成", icon: "🌿", text: "太棒了，你已经重新接纳了此时此刻的平静。" },
];

function startGroundingActivity() {
  $("grounding-overlay").classList.remove("hidden");
  groundingStepIndex = 0;
  renderGroundingStep();

  $("btn-grounding-next").onclick = () => {
    groundingStepIndex++;
    if (groundingStepIndex >= groundingSteps.length) {
      openActivityCompletionSheet();
    } else {
      renderGroundingStep();
    }
  };

  $("btn-grounding-skip").onclick = () => {
    openActivityCompletionSheet();
  };
}

function renderGroundingStep() {
  const step = groundingSteps[groundingStepIndex];
  $("grounding-step-num").textContent = step.num;
  $("grounding-step-icon").textContent = step.icon;
  $("grounding-step-text").textContent = step.text;

  const nextBtn = $("btn-grounding-next");
  if (groundingStepIndex === groundingSteps.length - 1) {
    nextBtn.textContent = "完成 🌟";
  } else {
    nextBtn.textContent = "下一步 ➔";
  }
}

// Activity 5: 把烦恼放一放
function startUnloadActivity() {
  $("unload-overlay").classList.remove("hidden");
  $("unload-input").value = "";

  $("btn-unload-fold").onclick = () => {
    $("unload-input").value = "";
    showToast("便笺已轻轻收起");
    openActivityCompletionSheet();
  };

  $("btn-unload-save").onclick = async () => {
    const text = $("unload-input").value.trim();
    if (!text) {
      showToast("便笺还是空的喔");
      return;
    }

    const payload = {
      mood: "unsure",
      remarks: text,
      tags: ["独处", "卸载"],
      subMood: "放下一会儿",
      date: getLocalDateString(new Date()),
    };

    try {
      const res = await apiRequest("/records", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      records = res.records;
      showToast("心事已存进心情星球");
      renderDesktopTimeline();
      openActivityCompletionSheet();
    } catch (e) {
      showToast("保存记录失败");
    }
  };

  $("btn-unload-exit").onclick = () => {
    openActivityCompletionSheet();
  };
}

// Activity 6: 收下一件小事
function startMomentActivity() {
  $("moment-overlay").classList.remove("hidden");
  $("moment-input").value = "";

  $("btn-moment-think").onclick = () => {
    $("moment-input").value = "";
    showToast("小确幸已珍藏在心里");
    openActivityCompletionSheet();
  };

  $("btn-moment-save").onclick = async () => {
    const text = $("moment-input").value.trim();
    if (!text) {
      showToast("还没写下小片段喔");
      return;
    }

    const payload = {
      mood: "happy",
      remarks: text,
      tags: ["生活", "微光"],
      subMood: "温暖小事",
      date: getLocalDateString(new Date()),
    };

    try {
      const res = await apiRequest("/records", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      records = res.records;
      showToast("美好片段已存进心情星球 ✨");
      renderDesktopTimeline();
      openActivityCompletionSheet();
    } catch (e) {
      showToast("保存记录失败");
    }
  };

  $("btn-moment-exit").onclick = () => {
    openActivityCompletionSheet();
  };
}

function exitQuietSpace() {
  openActivityCompletionSheet();
}

// Data management utilities
async function clearAllPlanetRecords() {
  if (!confirm("确定要永久格式化整座星球吗？清除后所有云朵都会消失。")) return;

  try {
    const res = await apiRequest("/clear", { method: "POST" });
    records = res.records;
    showToast("心情星球已恢复最初面貌。");

    if (activeTab === "history") {
      renderCalendar();
      renderSelectedDayTimeline();
    } else if (activeTab === "record") {
      resetRecordForm();
      renderDesktopTimeline();
    }
  } catch (e) {
    showToast("清空星球失败");
  }
}

// AI Model Custom API Settings Handler
async function openApiSettingsDialog() {
  const dialog = $("api-settings-dialog");
  if (!dialog) return;

  try {
    const res = await apiRequest("/settings");
    const keyInput = $("setting-api-key");
    const urlInput = $("setting-base-url");
    const modelInput = $("setting-model-name");
    const statusBadge = $("setting-status-badge");

    if (res.hasApiKey) {
      keyInput.placeholder = `已配置: ${res.apiKeyMasked}（留空表示不修改）`;
      keyInput.value = "";
      urlInput.value = res.baseUrl || "https://api.deepseek.com/v1";
      modelInput.value = res.model || "deepseek-chat";

      statusBadge.innerHTML = `✅ <strong>已绑定自定义 API Key</strong><br>• 当前通道：${res.baseUrl}<br>• 模型：${res.model}`;
      statusBadge.classList.remove("hidden");
    } else {
      keyInput.placeholder = "如 sk-xxxxxxxx...";
      keyInput.value = "";
      urlInput.value = "https://api.deepseek.com/v1";
      modelInput.value = "deepseek-chat";

      statusBadge.innerHTML = `ℹ️ <strong>当前使用系统默认设置</strong><br>填入 Key 保存后，小云将直接调用您配置的大模型。`;
      statusBadge.classList.remove("hidden");
    }
  } catch (e) {
    showToast("读取设置失败");
  }

  dialog.showModal();
}

function applyApiPreset(provider) {
  const presets = {
    deepseek: {
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
    },
    siliconflow: {
      baseUrl: "https://api.siliconflow.cn/v1",
      model: "deepseek-ai/DeepSeek-V3",
    },
    openrouter: {
      baseUrl: "https://openrouter.ai/api/v1",
      model: "deepseek/deepseek-chat",
    },
    openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  };

  const p = presets[provider];
  if (!p) return;

  $("setting-base-url").value = p.baseUrl;
  $("setting-model-name").value = p.model;
  $("setting-api-key").focus();
}

async function saveApiSettings(e) {
  e.preventDefault();

  const apiKey = $("setting-api-key").value.trim();
  const baseUrl = $("setting-base-url").value.trim();
  const model = $("setting-model-name").value.trim();

  try {
    const res = await apiRequest("/settings", {
      method: "POST",
      body: JSON.stringify({ apiKey, baseUrl, model }),
    });

    showToast("✨ AI 大模型设置保存成功！");
    $("api-settings-dialog").close();
  } catch (err) {
    showToast("保存 AI 设置失败");
  }
}

async function clearApiSettings() {
  if (!confirm("确定要清空自定义 API Key 恢复系统默认设置吗？")) return;

  try {
    await apiRequest("/settings", {
      method: "POST",
      body: JSON.stringify({ apiKey: "", baseUrl: "", model: "" }),
    });

    showToast("已恢复默认 AI 设置");
    $("api-settings-dialog").close();
  } catch (err) {
    showToast("重置设置失败");
  }
}

// Hot-boot
window.addEventListener("DOMContentLoaded", init);
