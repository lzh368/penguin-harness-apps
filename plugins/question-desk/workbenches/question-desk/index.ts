import type {
  WorkbenchPackage,
  WorkbenchResponse,
} from "@prismshadow/penguin-server/plugin";

type Message = { role: "user" | "assistant"; text: string; at: string };
type Ticket = {
  id: string;
  title: string;
  status: "running" | "answered" | "resolved" | "open" | "failed";
  sessionId: string;
  pinned?: boolean;
  messages: Message[];
  error: string | null;
  /** A person stopped its last task (the main Session's abort record said so); absent otherwise. */
  stopped?: boolean;
  createdAt: string;
  updatedAt: string;
};
type State = { tickets: Ticket[] };

// The same versioned explanation powers the manual and the talk-only Session.
// Entries are deliberately short enough to check without waiting for a reply.
const revision = "78311ef72db2a5905256e9fa4c97485bcae50faf";
type Article = {
  page: string;
  terms: string[];
  zh: { title: string; steps: string[]; url: string };
  en: { title: string; steps: string[]; url: string };
};
function topic(
  page: string,
  line: number,
  aliases: string,
  zh: string,
  en: string,
  zhLine = line,
): Article {
  const base = `https://github.com/Prism-Shadow/penguin-harness/blob/${revision}/packages/docs/content/${page}`;
  function section(value: string, url: string) {
    const [title, ...steps] = value.split("|");
    return { title, steps, url };
  }
  return {
    page,
    terms: aliases.split(" "),
    zh: section(zh, base + ".zh.md#L" + zhLine),
    en: section(en, base + ".en.md#L" + line),
  };
}
const articles = [
  topic(
    "models",
    300,
    "默认模型 默认对话 新对话 default model",
    "如何设置默认对话模型？|从侧边栏打开「模型库」，点击页头的「默认模型设置」。|选择默认对话模型。选好后会自动保存，并用于这个项目的新对话。智能体本身不绑定模型。",
    "How do I set a default chat model?|Open Models and choose Default model settings in the page header.|Select the default chat model. The choice saves immediately and applies to new conversations in this project. The default belongs to the project.",
    299,
  ),
  topic(
    "skills",
    46,
    "安装 工作台 插件 扩展 install workbench plugin app",
    "在哪里安装工作台？|在「插件市场」打开插件卡片，选择「安装」。如果服务端尚未安装，需要管理员先安装到服务端。|在「安装到 Agent」选中要使用的智能体。安装会包含这个插件提供的工作台和其他组件。",
    "Where can I install a workbench?|Select Install on its card in Plugins. An administrator first installs it on the server if required.|Choose the target under Install on Agents. The package includes the workbench and any other components in that plugin.",
  ),
  topic(
    "chat",
    350,
    "继续 历史 对话列表 归档 上次 会话 resume previous archived conversation history",
    "怎么接着上次的会话继续聊？|打开原来的项目，在侧边栏找到该对话。可以按工作区、智能体或时间分组。|对话已归档时，在「设置」里打开已归档的对话列表。",
    "How do I resume a previous conversation?|Open the original project. Look for the conversation in the sidebar and group the list by workspace, Agent or time.|For archived conversations, open Archived chats in Settings.",
  ),
  topic(
    "chat",
    171,
    "换模型 切换模型 更换模型 switch change",
    "怎么切换当前对话的模型？|等正在运行的任务和上下文压缩结束。点击输入框工具栏上的模型名称，选择新模型。|确认「压缩并切换」。当前模型先压缩上下文，然后在同一对话中继续。",
    "How do I switch models in this conversation?|Wait until the task and any context compaction finish. Select the model name on the composer toolbar and choose another model.|Confirm the switch. The current model compacts the conversation before the new model takes over.",
  ),
  topic(
    "models",
    102,
    "添加模型 供应商 模型库 provider add endpoint",
    "怎么添加模型？|在模型库里找到对应供应商的分组。若没有分组，先创建一个。|在分组内添加模型，核对供应商提供的模型 ID 和端点。",
    "How do I add a model?|Find the provider group in Models. If it is missing, create the group first.|Add the model in that group. Check the model ID and endpoint against the provider's details.",
  ),
  topic(
    "models",
    218,
    "密钥 凭据 api key token",
    "在哪里设置 API key？|分组共用的密钥填在分组标题栏齿轮里的「分组设置」。|单独配置时，打开「模型配置」填写 API key。模型自己的密钥优先于分组密钥。请勿把密钥发到问答里。",
    "Where do I set an API key?|Open the gear on a model group to set a shared key in Group settings.|To override it for one model, enter its API key in Model settings. Keep keys out of the question text.",
  ),
  topic(
    "models",
    321,
    "连接 连通 测试 失败 connect test connection",
    "怎样测试模型能否连接？|项目所有者可以打开「模型配置」，点击「测试连通性」。|测试使用弹窗内当前的密钥、地址和协议。可以先检查结果，再决定是否保存。",
    "How do I test a model connection?|As the project owner, open Model settings and test the connection.|The test uses the current key, endpoint and protocol in the dialog, so you can check the result before saving.",
    320,
  ),
  topic(
    "skills",
    187,
    "导入 导出 tgz zip export import",
    "如何导入或导出插件包？|管理员可在「插件市场」选择「导入插件」，确认目标机器，再通过「文件」选择插件的 .tgz 或已构建的 .zip。|需要导出时，打开插件详情，点击「导出」下载可再次导入的 ZIP 文件。",
    "How do I import or export a plugin package?|As an administrator, open Import plugin in Plugins. Confirm the machine and choose a .tgz or built .zip package in the file tab.|Use Export on a plugin's details page to download its reusable ZIP archive.",
  ),
  topic(
    "skills",
    70,
    "升级 更新插件 版本 update upgrade",
    "怎样更新已安装的插件？|在插件市场找到已安装的插件，打开可用的更新。|确认目标版本及要更新的智能体，完成后再检查安装状态。",
    "How do I update a plugin?|Find the installed plugin and open the available update in Plugins.|Check the target version and affected Agents before updating. Confirm the installation status afterwards.",
  ),
  topic(
    "agents",
    60,
    "新建智能体 创建智能体 创建agent 新建agent create agent",
    "怎么手动创建智能体？|打开「智能体」页面，点击「手动创建」。如果连接了多台机器，先选创建位置。|填写名称，按需选择提供给这个智能体的插件，再确认创建。",
    "How do I create an Agent manually?|Open Agents and choose manual creation. Select a machine first if you have several connected.|Give the Agent a name, choose its plugins and confirm creation.",
  ),
  topic(
    "agents",
    328,
    "记忆 记住 memory memories",
    "如何查看智能体的记忆？|进入相应智能体的设置，打开「记忆」标签页。|用户记忆跨该智能体的会话生效。工作区记忆会按工作区分别保留。",
    "Where can I inspect an Agent’s memory?|Open the Memory tab in the Agent’s settings.|User memories apply across its sessions. Workspace memories are kept separately for each workspace.",
  ),
  topic(
    "schedules",
    50,
    "定时 计划任务 周期 schedule recurring",
    "怎么设置定时任务？|项目所有者可以在定时任务面板中选择「手动创建」。|选择执行任务的智能体，填写任务内容与执行时间，确认后检查任务是否启用。",
    "How do I schedule a task?|As project owner, open Scheduled tasks and choose manual creation.|Choose an Agent, enter the task and schedule, then confirm it is enabled.",
  ),
  topic(
    "files",
    151,
    "上传 upload",
    "怎么上传文件到工作区？|在「文件」面板的目录树里打开目标文件夹，点击目录树上方的「上传」。|选择文件。遇到同名文件时，先核对覆盖提示中的文件列表。",
    "How do I upload workspace files?|Open the destination folder in the Files panel and choose Upload above the file tree.|Select your files. Check the list of files before confirming any overwrite.",
  ),
  topic(
    "files",
    172,
    "下载 download",
    "怎么下载工作区文件？|在「文件」面板的目录树中选中要保存的文件。|打开文件预览，在预览顶部选择「下载」。",
    "How do I download a workspace file?|Select the file in the Files panel.|Choose Download from the toolbar at the top of the file preview.",
  ),
];
function questionPrompt(ticket: Ticket, text: string) {
  const current = text.toLowerCase();
  const context = ticket.messages
    .filter((m) => m.role === "user")
    .slice(-3, -1)
    .map((m) => m.text)
    .join("\n")
    .toLowerCase();
  const lang = /[\u3400-\u9fff]/.test(text) ? "zh" : "en";
  const documents = articles
    .map((article) => {
      const rank = (s: string) =>
        article.terms.reduce(
          (n, term) => n + (s.includes(term) ? term.length : 0),
          0,
        );
      const score = rank(current) * 10 + rank(context);
      return { note: article[lang], score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ note }, i) => `[${i + 1}](${note.url}) ${note.steps.join(" ")}`);
  return [
    "Answer the PenguinHarness question in the user's language. Give concrete steps.",
    "This is a talk-only session. Cite the relevant notes using their numbered Markdown links. Do not invent sources. Mention what cannot be checked against these notes.",
    ...documents,
    "Question",
    text,
  ].join("\n");
}

/**
 * `host.subscribe` as this handler uses it. A server from before it has no such method and its
 * `.harness/` types do not name it, so the handler reads it through this shape and, without
 * it, leaves every answer to GET /tickets.
 */
type Subscribe = (
  sessionId: string,
  listener: (record: {
    origin?: string[];
    payload: { type?: unknown; error_code?: unknown };
  }) => void,
) => () => void;

/** The abort codes of a person interrupting a task; the turn cap's `max_turns` is not one. */
const STOP_CODES: ReadonlySet<unknown> = new Set([
  "user_abort",
  "backoff_interrupted",
  "compaction_interrupted",
]);

/** How often, and how many times, a Session that sent its task_end is checked for idle. */
const IDLE_CHECK_MS = 50;
const IDLE_CHECKS = 40;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export default {
  modules: {
    Workbench: {
      create({ use }) {
        const host = use.host;
        let pending: Promise<unknown> = Promise.resolve();
        const locked = <T>(fn: () => Promise<T>): Promise<T> => {
          const result = pending.then(fn);
          pending = result.catch(() => undefined);
          return result;
        };
        const read = (): State => {
          const state = host.getState() as State | null;
          return state && Array.isArray(state.tickets)
            ? structuredClone(state)
            : { tickets: [] };
        };
        const save = (state: State) => host.setState(state);

        // The Sessions of running tickets, followed live so an answer is saved the moment its
        // task ends, whether or not the page is open. GET /tickets still reconciles: nothing is
        // followed across a server restart until the workbench loads again.
        const subscribe = (host as unknown as { subscribe?: unknown })
          .subscribe;
        const live =
          typeof subscribe === "function"
            ? (subscribe as Subscribe).bind(host)
            : null;
        const following = new Map<string, () => void>();
        /** Sessions whose current task a person stopped, until that task is reconciled. */
        const stopped = new Set<string>();
        const unfollow = (sessionId: string) => {
          following.get(sessionId)?.();
          following.delete(sessionId);
        };
        const idle = (sessionId: string) => {
          try {
            return host.sessionStatus(sessionId) === "idle";
          } catch {
            return true; // The Session is gone: reconciling marks the ticket failed.
          }
        };
        /** Moves a running ticket to its answer or failure; false while its Session still runs. */
        const reconcile = async (ticket: Ticket): Promise<boolean> => {
          try {
            const result = await host.sessionResult(ticket.sessionId);
            if (result.status === "running") return false;
            ticket.status =
              result.status === "completed" ? "answered" : "failed";
            ticket.error = result.error;
            if (result.status === "failed" && stopped.has(ticket.sessionId))
              ticket.stopped = true;
            ticket.updatedAt = new Date().toISOString();
            if (result.status === "completed")
              ticket.messages.push({
                role: "assistant",
                text: result.text,
                at: ticket.updatedAt,
              });
          } catch (e) {
            ticket.status = "failed";
            ticket.error = e instanceof Error ? e.message : String(e);
          }
          stopped.delete(ticket.sessionId);
          unfollow(ticket.sessionId);
          return true;
        };
        // A task_end arrives before its Session reads idle, and sessionResult answers `running`
        // until it does: wait for idle first. A Session still busy after that (a queued
        // follow-up started) stays followed for its next task_end.
        const settle = async (sessionId: string) => {
          for (let i = 0; i < IDLE_CHECKS && !idle(sessionId); i++)
            await sleep(IDLE_CHECK_MS);
          await locked(async () => {
            const state = read();
            const ticket = state.tickets.find(
              (t) => t.sessionId === sessionId && t.status === "running",
            );
            if (!ticket) unfollow(sessionId);
            else if (await reconcile(ticket)) await save(state);
          });
        };
        const follow = (sessionId: string) => {
          if (!live || following.has(sessionId)) return;
          try {
            const stop = live(sessionId, (record) => {
              // Only the main Session's own records decide; a subagent's carry `origin`.
              if (record.origin?.length) return;
              const { type, error_code } = record.payload;
              if (type === "abort" && STOP_CODES.has(error_code))
                stopped.add(sessionId);
              if (type !== "task_end") return;
              settle(sessionId).catch((e) =>
                host.log(
                  `Could not save the answer of ${sessionId}: ${String(e)}`,
                ),
              );
            });
            following.set(sessionId, stop);
          } catch {
            // A Session outside this Project: GET /tickets records the failure on the ticket.
          }
        };
        // Reloads and restarts end every subscription; take up the questions still running.
        for (const ticket of read().tickets)
          if (ticket.status === "running") follow(ticket.sessionId);

        const start = async (ticket: Ticket, text: string, state: State) => {
          ticket.status = "running";
          ticket.error = null;
          delete ticket.stopped;
          stopped.delete(ticket.sessionId);
          ticket.updatedAt = new Date().toISOString();
          await save(state);
          // Before run: a subscription replays nothing, and a short task could end first.
          follow(ticket.sessionId);
          try {
            await host.run(ticket.sessionId, [
              {
                text: questionPrompt(ticket, text),
              },
            ]);
            ticket.title = host.sessionTitle(ticket.sessionId) ?? ticket.title;
            await save(state);
          } catch (e) {
            unfollow(ticket.sessionId);
            ticket.status = "failed";
            ticket.error = e instanceof Error ? e.message : String(e);
            await save(state);
          }
        };
        return {
          api: {
            main: {
              async handle(req): Promise<WorkbenchResponse> {
                if (req.method === "GET" && req.path === "/handbook")
                  return { body: { articles } };
                return locked(async () => {
                  const state = read();
                  if (req.method === "GET" && req.path === "/tickets") {
                    let changed = false;
                    for (const ticket of state.tickets) {
                      // Session titles can arrive before the answer, or be edited afterwards.
                      // A missing/removed Session must not hide an already saved question.
                      try {
                        const title = host.sessionTitle(ticket.sessionId);
                        if (title && title !== ticket.title) {
                          ticket.title = title;
                          changed = true;
                        }
                      } catch {}
                    }
                    // The fallback for a task_end nobody heard: one that ended while the
                    // server restarted or the workbench reloaded.
                    for (const ticket of state.tickets.filter(
                      (t) => t.status === "running",
                    ))
                      if (await reconcile(ticket)) changed = true;
                    if (changed) await save(state);
                    return { body: state };
                  }
                  const body = req.body as Record<string, unknown> | null;
                  if (
                    req.method !== "POST" ||
                    !body ||
                    typeof body !== "object"
                  )
                    return {
                      status: 400,
                      body: { error: "Expected a JSON request." },
                    };
                  const text =
                    typeof body.text === "string" ? body.text.trim() : "";
                  if (text.length > 20000)
                    return {
                      status: 400,
                      body: {
                        error:
                          "Please keep the question under 20,000 characters.",
                      },
                    };
                  if (req.path === "/tickets") {
                    if (!text)
                      return {
                        status: 400,
                        body: { error: "A question is required." },
                      };
                    const session = await host.createSession({
                      approvalMode: "deny-all",
                    });
                    if (
                      !("approvalMode" in session) ||
                      session.approvalMode !== "deny-all"
                    )
                      return {
                        status: 409,
                        body: {
                          error:
                            "Update PenguinHarness to use Q&A Desk with restricted approvals.",
                        },
                      };
                    const { sessionId } = session;
                    const now = new Date().toISOString();
                    const ticket: Ticket = {
                      id: crypto.randomUUID(),
                      title: host.sessionTitle(sessionId) || text.slice(0, 90),
                      status: "open",
                      sessionId,
                      messages: [{ role: "user", text, at: now }],
                      error: null,
                      createdAt: now,
                      updatedAt: now,
                    };
                    state.tickets.unshift(ticket);
                    await start(ticket, text, state);
                    return { status: 201, body: ticket };
                  }
                  const ticket = state.tickets.find(
                    (t) => req.path === "/tickets/" + t.id,
                  );
                  if (!ticket)
                    return {
                      status: 404,
                      body: { error: "Question not found." },
                    };
                  if (body.action === "pin" || body.action === "unpin") {
                    ticket.pinned = body.action === "pin";
                    await save(state);
                    return { body: ticket };
                  }
                  if (ticket.status === "running")
                    return {
                      status: 409,
                      body: {
                        error: "This question is still being researched.",
                      },
                    };
                  if (body.action === "resolve" || body.action === "reopen") {
                    ticket.status =
                      body.action === "resolve" ? "resolved" : "open";
                    ticket.updatedAt = new Date().toISOString();
                    await save(state);
                  } else if (body.action === "retry") {
                    if (ticket.status !== "failed")
                      return {
                        status: 409,
                        body: {
                          error: "Only a failed question can be retried.",
                        },
                      };
                    const question = [...ticket.messages]
                      .reverse()
                      .find((m) => m.role === "user")!.text;
                    await start(ticket, question, state);
                  } else {
                    if (!text)
                      return {
                        status: 400,
                        body: { error: "A follow-up is required." },
                      };
                    ticket.messages.push({
                      role: "user",
                      text,
                      at: new Date().toISOString(),
                    });
                    await start(ticket, text, state);
                  }
                  return { body: ticket };
                });
              },
            },
          },
        };
      },
    },
  },
} satisfies WorkbenchPackage;
