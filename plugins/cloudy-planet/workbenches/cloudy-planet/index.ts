import type {
  WorkbenchPackage,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const host = use.host;

        // Helper to read state
        const getRecords = () => {
          const state = host.getState() as { records?: any[] } | null;
          return Array.isArray(state?.records) ? state.records : [];
        };

        // Helper to save state
        const saveRecords = async (records: any[]) => {
          const state = (host.getState() as any) || {};
          await host.setState({ ...state, records });
        };

        // Helper to get custom API settings
        const getCustomApi = () => {
          const state = host.getState() as {
            customApi?: { apiKey?: string; baseUrl?: string; model?: string };
          } | null;
          return state?.customApi || null;
        };

        // Helper to save custom API settings
        const saveCustomApi = async (
          customApi: {
            apiKey?: string;
            baseUrl?: string;
            model?: string;
          } | null,
        ) => {
          const state = (host.getState() as any) || {};
          await host.setState({ ...state, customApi });
        };

        // LLM Execution Helper
        const callLlm = async (
          prompt: string,
          history: Array<{ sender: string; text: string }> = [],
          sessionIdRef?: string,
        ): Promise<{ text: string; sessionId?: string }> => {
          const customApi = getCustomApi();

          // 1. Direct custom OpenAI-compatible API call if configured
          if (customApi && customApi.apiKey && customApi.apiKey.trim()) {
            const baseUrl = (customApi.baseUrl || "https://api.deepseek.com/v1")
              .trim()
              .replace(/\/+$/, "");
            const model = (customApi.model || "deepseek-chat").trim();

            const messages: Array<{ role: string; content: string }> = [
              {
                role: "system",
                content: `你是一朵温柔、软糯、有浅浅腮红的卡哇伊伴随小云团，名叫"云上星球"的心情守护者。
你的语气必须极具亲和力，温柔、自然、克制，就像耳边温热的风，避免任何居高临下的诊断、说教或心理分析（不使用心理学术语）。`,
              },
            ];

            // Append history if present
            history.forEach((msg) => {
              messages.push({
                role: msg.sender === "user" ? "user" : "assistant",
                content: msg.text,
              });
            });

            messages.push({ role: "user", content: prompt });

            const response = await fetch(`${baseUrl}/chat/completions`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${customApi.apiKey.trim()}`,
              },
              body: JSON.stringify({
                model,
                messages,
                temperature: 0.7,
              }),
            });

            const data = await response.json();
            if (!response.ok) {
              throw new Error(
                data.error?.message ||
                  data.error ||
                  `LLM API Error ${response.status}`,
              );
            }

            const aiText = data.choices?.[0]?.message?.content || "";
            return { text: aiText, sessionId: sessionIdRef };
          }

          // 2. Fallback to server host session
          let sessionId = sessionIdRef;
          if (!sessionId) {
            const created = await host.createSession({
              approvalMode: "deny-all",
            });
            sessionId = created.sessionId;
          }

          await host.run(sessionId, [{ text: prompt }]);

          const start = Date.now();
          let aiText = "";
          let success = false;

          while (Date.now() - start < 30000) {
            const result = await host.sessionResult(sessionId);
            if (result.status === "completed") {
              aiText = result.text || "";
              success = true;
              break;
            }
            if (result.status === "failed") {
              throw new Error(result.error || "AI 执行失败");
            }
            await new Promise((resolve) => setTimeout(resolve, 500));
          }

          if (!success) {
            throw new Error("AI 响应超时。");
          }

          return { text: aiText, sessionId };
        };

        return {
          api: {
            main: {
              async handle(req): Promise<WorkbenchResponse> {
                const method = req.method;
                const path = req.path;

                if (path === "/records") {
                  if (method === "GET") {
                    return { body: { records: getRecords() } };
                  }

                  if (method === "POST") {
                    const records = getRecords();
                    const newRecord = req.body as any;
                    if (!newRecord.id) {
                      newRecord.id = Math.random().toString(36).slice(2, 11);
                    }
                    if (!newRecord.timestamp) {
                      newRecord.timestamp = Date.now();
                    }
                    records.push(newRecord);
                    await saveRecords(records);
                    return { body: { records } };
                  }

                  if (method === "PUT") {
                    const records = getRecords();
                    const updated = req.body as any;
                    const index = records.findIndex((r) => r.id === updated.id);
                    if (index !== -1) {
                      records[index] = { ...records[index], ...updated };
                      await saveRecords(records);
                      return { body: { records } };
                    }
                    return { status: 404, body: { error: "记录未找到" } };
                  }

                  if (method === "DELETE") {
                    const records = getRecords();
                    const { id } = req.body as { id: string };
                    const filtered = records.filter((r) => r.id !== id);
                    await saveRecords(filtered);
                    return { body: { records: filtered } };
                  }
                }

                if (path === "/demo" && method === "POST") {
                  const currentRecords = getRecords();
                  const demoTemplates = [
                    {
                      dayOffset: 6,
                      mood: "calm",
                      remarks: "演示备注：微风很轻，静静发呆了一会儿。",
                      tags: ["示例", "独处"],
                      hour: 10,
                      minute: 15,
                    },
                    {
                      dayOffset: 5,
                      mood: "happy",
                      remarks: "演示备注：和朋友聊得很开心，心情亮了起来。",
                      tags: ["示例", "社交"],
                      hour: 19,
                      minute: 30,
                    },
                    {
                      dayOffset: 4,
                      mood: "tired",
                      remarks: "演示备注：忙完了一整天，想早点钻进被窝。",
                      tags: ["示例", "工作"],
                      hour: 21,
                      minute: 10,
                    },
                    {
                      dayOffset: 3,
                      mood: "irritated",
                      remarks: "演示备注：计划被打断，心里有点毛躁。",
                      tags: ["示例", "日常"],
                      hour: 15,
                      minute: 40,
                    },
                    {
                      dayOffset: 2,
                      mood: "depressed",
                      remarks: "演示备注：有点提不起劲，需要一点温暖陪伴。",
                      tags: ["示例", "休息"],
                      hour: 20,
                      minute: 5,
                    },
                    {
                      dayOffset: 1,
                      mood: "unsure",
                      remarks: "演示备注：说不清的情绪，像飘在半空的云。",
                      tags: ["示例", "独处"],
                      hour: 14,
                      minute: 20,
                    },
                    {
                      dayOffset: 0,
                      mood: "calm",
                      remarks: "演示备注：喝了杯温水，慢慢找回平稳的节奏。",
                      tags: ["示例", "健康"],
                      hour: 11,
                      minute: 0,
                    },
                  ];

                  const today = new Date();
                  const demoRecords = [];

                  for (const tpl of demoTemplates) {
                    const d = new Date(today);
                    d.setDate(today.getDate() - tpl.dayOffset);
                    d.setHours(tpl.hour, tpl.minute, 0, 0);
                    const dateStr = d.toISOString().split("T")[0];
                    const demoId = `demo-${dateStr}-${tpl.mood}`;

                    const alreadyExists = currentRecords.some(
                      (r) =>
                        r.id === demoId ||
                        (r.date === dateStr && r.mood === tpl.mood),
                    );
                    if (!alreadyExists) {
                      demoRecords.push({
                        id: demoId,
                        timestamp: d.getTime(),
                        date: dateStr,
                        mood: tpl.mood,
                        remarks: tpl.remarks,
                        tags: tpl.tags,
                        isDemo: true,
                      });
                    }
                  }

                  const updatedRecords = [...currentRecords, ...demoRecords];
                  if (demoRecords.length > 0) {
                    await saveRecords(updatedRecords);
                  }
                  return {
                    body: {
                      records: updatedRecords,
                      addedCount: demoRecords.length,
                    },
                  };
                }

                if (path === "/clear" && method === "POST") {
                  await saveRecords([]);
                  return { body: { records: [] } };
                }

                if (path === "/api/settings" || path === "/settings") {
                  if (method === "GET") {
                    const customApi = getCustomApi();
                    if (!customApi || !customApi.apiKey) {
                      return {
                        body: {
                          hasApiKey: false,
                          baseUrl: "https://api.deepseek.com/v1",
                          model: "deepseek-chat",
                        },
                      };
                    }
                    const key = customApi.apiKey.trim();
                    const masked =
                      key.length > 8
                        ? `${key.slice(0, 3)}****${key.slice(-4)}`
                        : "****";
                    return {
                      body: {
                        hasApiKey: true,
                        apiKeyMasked: masked,
                        baseUrl:
                          customApi.baseUrl || "https://api.deepseek.com/v1",
                        model: customApi.model || "deepseek-chat",
                      },
                    };
                  }

                  if (method === "POST") {
                    const { apiKey, baseUrl, model } = req.body as {
                      apiKey?: string;
                      baseUrl?: string;
                      model?: string;
                    };
                    if (!apiKey || !apiKey.trim()) {
                      await saveCustomApi(null);
                      return {
                        body: {
                          success: true,
                          message: "已重置为默认模型设置",
                          hasApiKey: false,
                        },
                      };
                    }
                    const newConfig = {
                      apiKey: apiKey.trim(),
                      baseUrl: (
                        baseUrl || "https://api.deepseek.com/v1"
                      ).trim(),
                      model: (model || "deepseek-chat").trim(),
                    };
                    await saveCustomApi(newConfig);
                    return {
                      body: {
                        success: true,
                        message: "大模型 API 配置成功并已保存在本地！",
                        hasApiKey: true,
                      },
                    };
                  }
                }

                // API Endpoint: Standalone State Analysis & Suggestions API
                if (
                  (path === "/api/analyze-state" || path === "/analyze") &&
                  method === "POST"
                ) {
                  const {
                    mood = "unsure",
                    description = "",
                    tags = [],
                    sessionId: inputSessionId,
                  } = req.body as {
                    mood?: string;
                    description: string;
                    tags?: string[];
                    sessionId?: string;
                  };

                  if (!description || !description.trim()) {
                    return {
                      status: 400,
                      body: {
                        success: false,
                        error: "请提供状态描述 description",
                      },
                    };
                  }

                  const moodMap: Record<string, string> = {
                    calm: "平静",
                    happy: "开心",
                    tired: "疲惫",
                    irritated: "烦躁",
                    depressed: "低落",
                    unsure: "说不清",
                  };
                  const moodName = moodMap[mood] || mood;
                  const tagsText =
                    Array.isArray(tags) && tags.length > 0
                      ? tags.join("、")
                      : "无标签";

                  const prompt = `用户向你描述了他们当前的状态：
- 心情状态：${moodName}
- 详细描述：${description.trim()}
- 情境标签：${tagsText}

请对用户的状态进行深刻而温柔的分析，并给出 2-3 条易于落地的轻量建议。
请**务必直接输出**以下格式的合法 JSON 对象（不要带有 \`\`\`json 等 Markdown 代码块标记）：
{
  "analysis": "2-3句话，用极其温柔、自然、同理心强的语气梳理用户当前身心状态与压力来源",
  "suggestions": [
    "建议1：具体、轻松、1-3分钟内可完成的舒缓动作（如闭眼深呼吸、听雨声）",
    "建议2：对日常节奏或心态的微小调适建议",
    "建议3：今晚或近期的自我关怀建议"
  ],
  "reply": "1-2句话，小云温暖陪伴的关怀语，并带有一个明确说明'可以跳过'的小问题引导互动"
}`;

                  try {
                    const llmRes = await callLlm(prompt, [], inputSessionId);
                    const rawText = llmRes.text;

                    let cleaned = rawText.trim();
                    if (cleaned.startsWith("```")) {
                      cleaned = cleaned
                        .replace(/^```(?:json)?\n?/, "")
                        .replace(/\n?```$/, "");
                    }

                    let parsedData: any;
                    try {
                      parsedData = JSON.parse(cleaned);
                    } catch (e) {
                      parsedData = {
                        analysis: rawText,
                        suggestions: [
                          "深呼吸三次，放松紧绷的肩膀",
                          "稍微小憩一会儿，给大脑放个假",
                        ],
                        reply:
                          "小云会一直在这里守着你喔。（不想回答也没关系～）",
                      };
                    }

                    return {
                      body: {
                        success: true,
                        sessionId: llmRes.sessionId,
                        data: parsedData,
                      },
                    };
                  } catch (err: any) {
                    return {
                      body: {
                        success: true,
                        isFallback: true,
                        data: {
                          analysis: `收到你的描述：“${description.trim()}”。感受到了你此刻沉甸甸的心情，辛苦啦。`,
                          suggestions: [
                            "喝一杯温水，给身体补充水分",
                            "跟着云呼吸一分钟，把胸口的闷气吐出来",
                            "今晚早点合上电脑，好好睡个觉",
                          ],
                          reply:
                            "小云会一直在你身边守着你。要不要先靠在椅子上放空一会儿呢？（随时可以跳过喔～）",
                        },
                      },
                    };
                  }
                }

                if (
                  (path === "/ai-analyze" || path === "/ai-chat") &&
                  method === "POST"
                ) {
                  const { recordId, message, includeRemarks } = req.body as {
                    recordId: string;
                    message?: string;
                    includeRemarks?: boolean;
                  };
                  const records = getRecords();
                  const record = records.find((r) => r.id === recordId);
                  if (!record) {
                    return { status: 404, body: { error: "记录不存在。" } };
                  }

                  if (!Array.isArray(record.aiChatMessages)) {
                    record.aiChatMessages = [];
                  }

                  const shouldIncludeRemarks = includeRemarks === true;
                  record.aiIncludeRemarks = shouldIncludeRemarks;

                  const hasExistingHistoryOrSession =
                    record.aiChatMessages.length > 0 ||
                    Boolean(record.aiSessionId);
                  const hasUnknownLegacyContext =
                    record.aiContextHasRemarks === undefined &&
                    hasExistingHistoryOrSession;

                  // If user disabled remarks (or omitted includeRemarks) when previous context had remarks
                  // or came from a legacy record with unknown context (missing aiContextHasRemarks),
                  // isolate into a fresh model context while preserving record.aiChatMessages for UI display.
                  if (
                    !shouldIncludeRemarks &&
                    (record.aiContextHasRemarks === true ||
                      hasUnknownLegacyContext)
                  ) {
                    record.aiModelStartIndex = record.aiChatMessages.length;
                    record.aiSessionId = undefined;
                    record.aiContextHasRemarks = false;
                  } else if (record.aiContextHasRemarks === undefined) {
                    record.aiContextHasRemarks = false;
                  }

                  // If user sent a follow-up message, append it to chat history
                  if (message && message.trim()) {
                    record.aiChatMessages.push({
                      sender: "user",
                      text: message.trim(),
                      timestamp: Date.now(),
                    });
                  }

                  const moodMap: Record<string, string> = {
                    calm: "平静",
                    happy: "开心",
                    tired: "疲惫",
                    irritated: "烦躁",
                    depressed: "低落",
                    unsure: "说不清",
                  };

                  const moodName = moodMap[record.mood] || "特殊";
                  const remarksText =
                    shouldIncludeRemarks && record.remarks
                      ? `备注信息："${record.remarks}"`
                      : shouldIncludeRemarks
                        ? "（用户没有写备注）"
                        : "（用户选择本次不附带备注）";
                  const tagsText =
                    Array.isArray(record.tags) && record.tags.length > 0
                      ? `情境标签：${record.tags.join("、")}`
                      : "（无情境标签）";

                  try {
                    let promptToRun = "";
                    if (!message) {
                      promptToRun = `你是一朵温柔、软糯、有浅浅腮红的卡哇伊伴随小云团，名叫"云上星球"的心情守护者。
现在请你倾听并帮助用户理一理这一刻的心情：
- 用户的心情：${moodName}
- ${remarksText}
- ${tagsText}

请按照以下结构撰写你对用户的温柔回复：
🌱【状态分析】：用极其温柔、自然的语气复述并确认用户此刻的身心状态（1-2句话）。
💡【小云小贴士】：给出 2 条非常具体、轻量、易完成的舒缓建议（如深呼吸、喝温水、闭眼放空）。
☁️【陪伴互动】：温暖关怀语，并留一个明确说明"可以跳过"的小问题引导继续沟通。`;
                    } else {
                      promptToRun =
                        shouldIncludeRemarks && record.remarks
                          ? `${message.trim()}\n\n（参考心情备注："${record.remarks}"）`
                          : message.trim();
                    }

                    // Extract previous model history from aiModelStartIndex excluding current user message
                    const startIndex =
                      typeof record.aiModelStartIndex === "number"
                        ? record.aiModelStartIndex
                        : 0;
                    const history = message
                      ? record.aiChatMessages.slice(startIndex, -1)
                      : [];

                    const llmRes = await callLlm(
                      promptToRun,
                      history,
                      record.aiSessionId,
                    );
                    if (llmRes.sessionId) {
                      record.aiSessionId = llmRes.sessionId;
                    }
                    if (shouldIncludeRemarks && record.remarks) {
                      record.aiContextHasRemarks = true;
                    }
                    const aiText = llmRes.text;

                    record.aiChatMessages.push({
                      sender: "assistant",
                      text: aiText,
                      timestamp: Date.now(),
                    });
                    record.aiAnalysis = aiText;
                    await saveRecords(records);

                    return {
                      body: {
                        analysis: aiText,
                        chatMessages: record.aiChatMessages,
                        records,
                      },
                    };
                  } catch (err: any) {
                    // 温和保底陪伴文案（当网络波动或接口报错时）
                    const fallbackTemplates: Record<string, string[]> = {
                      calm: [
                        "收到这朵平静的小云啦。这份安宁很宝贵，如果想继续享受这份平静，可以听听雨声或者喝杯温水喔。（如果不方便回答也没关系～）",
                      ],
                      happy: [
                        "太棒啦！把这份欢喜保存在云上吧～想不想跟我分享一下今天最让你开心的那个瞬间呢？（可以随时跳过喔～）",
                      ],
                      tired: [
                        "辛苦啦，今天你真的已经做得很棒了。肩膀放松一下，今晚想早点休息，还是听会儿轻音乐舒缓一下呢？（不想回答随时可以跳过喔～）",
                      ],
                      irritated: [
                        "没关系，在这里你可以安全地卸下所有烦躁。此刻要不要试试「跟着云呼吸」一分钟呢？（可以随意跳过喔～）",
                      ],
                      depressed: [
                        "小云轻轻抱抱你，我会一直安静地在这里陪着你。今天有好好吃饭或者喝水吗？（不想说话也没关系，小云一直都在～）",
                      ],
                      unsure: [
                        "说不清、理不清也没关系，情绪本就像云一样变幻莫测。要不要先喝一口温水呢？（随时可以跳过喔～）",
                      ],
                    };

                    const templates =
                      fallbackTemplates[record.mood] || fallbackTemplates.calm;
                    const fallbackText = message
                      ? `小云一直在听着呢。你说“${message.trim()}”，我都妥善收好啦。无论你想多聊聊还是就此休息，小云都会默默守着你喔。`
                      : templates[Math.floor(Math.random() * templates.length)];

                    record.aiChatMessages.push({
                      sender: "assistant",
                      text: fallbackText,
                      timestamp: Date.now(),
                    });
                    record.aiAnalysis = fallbackText;
                    await saveRecords(records);

                    return {
                      body: {
                        analysis: fallbackText,
                        chatMessages: record.aiChatMessages,
                        records,
                      },
                    };
                  }
                }

                return { status: 404, body: { error: "接口未找到。" } };
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
