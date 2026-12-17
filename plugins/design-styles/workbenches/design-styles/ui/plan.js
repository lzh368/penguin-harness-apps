// What installing or uninstalling styles on one Agent will do, worked out from that Agent's state
// of each style before anything is sent. The dialogs show it; confirming sends its request.

/** The states of a style copy this app made. */
export const OURS = ["installed", "outdated", "edited"];

const stateIn = (states, name) => states?.[name] ?? "absent";

/** Installing `names` on an Agent whose states are `states`. `request` is null when nothing would change. */
export function planInstall(states, names) {
  const with_ = (state) =>
    names.filter((name) => stateIn(states, name) === state);
  const copy = names.filter((name) => stateIn(states, name) !== "installed");
  const taken = with_("foreign");
  const edited = with_("edited");
  return {
    copy,
    already: with_("installed"),
    updates: with_("outdated"),
    taken,
    edited,
    request: copy.length
      ? { skills: copy, replace: [...taken, ...edited] }
      : null,
  };
}

/** The Agents holding a copy of `name` this app made, in listing order. */
export function uninstallTargets(agents, installs, name) {
  return agents.filter((agent) =>
    OURS.includes(stateIn(installs[agent.agentId], name)),
  );
}

/** Removing `name` from an Agent whose states are `states`. */
export function planUninstall(states, name) {
  const state = stateIn(states, name);
  if (!OURS.includes(state)) return { losesEdits: false, request: null };
  const losesEdits = state === "edited";
  return {
    losesEdits,
    request: { skills: [name], replace: losesEdits ? [name] : [] },
  };
}

/** The prompt a person sends an Agent to start working in a style. */
export function startupPrompt(name, zh) {
  return zh
    ? `请使用 ${name} 设计风格 Skill，按它的设计语言为我设计：（在这里描述要做的页面或组件）`
    : `Use the ${name} design style Skill and follow its design language to design: (describe the page or component here)`;
}
