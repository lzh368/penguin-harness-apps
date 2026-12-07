import { createRoot } from "react-dom/client";
import { ModelSelect } from "@prismshadow/penguin-ui";

export function mountChatModel(slot: HTMLElement, choose: () => void) {
  const root = createRoot(slot);
  const variant = slot.closest("dialog") ? "form" : "pill";
  return (
    model: { provider: string } | null | undefined,
    label: string,
    disabled: boolean,
    expanded: boolean,
  ) => {
    const title = model ? `选择模型：${label}` : "选择模型";
    slot.title = title;
    root.render(
      <ModelSelect
        variant={variant}
        label={label}
        provider={model?.provider ?? null}
        muted={!model}
        ariaLabel={title}
        tooltip={title}
        disabled={disabled}
        expanded={expanded}
        onClick={choose}
      />,
    );
  };
}
