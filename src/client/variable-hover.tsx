import * as React from "react";
import { goalEditor } from "../mode-prompts";
import { LABELS, type Settings } from "../config";
import {
  promptFields,
  variableKey,
  type PromptField,
} from "../prompt-template";
import type { Editor } from "./settings";

type Preview = { value: string; source?: string; model?: string };
type Props = {
  settings: Settings;
  role: string;
  editor?: Editor;
  resolve: (request: object) => Promise<Preview>;
};
type Hit = { field: string; rect: DOMRect; token: HTMLElement };

export function highlightVariables(text: string) {
  const parts: React.ReactNode[] = [];
  let start = 0;
  for (const match of text.matchAll(
    /\\?\{\{\s*([a-z]+\.[A-Za-z][\w-]*)\s*\}\}/g,
  )) {
    if (match[0].startsWith("\\")) continue;
    parts.push(
      text.slice(start, match.index),
      <mark className="omo-token" key={match.index} data-field={match[1]}>
        {match[0]}
      </mark>,
    );
    start = match.index + match[0].length;
  }
  parts.push(text.slice(start));
  return parts;
}

// Leave native selection, IME and undo in the textarea. This layer only paints
// the background of variables, matching the visible text width and scroll.
export const PromptArea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>((props, ref) => {
  const layer = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const box = layer.current!;
    const area = box.previousElementSibling as HTMLTextAreaElement;
    const sync = () => {
      box.style.width = area.clientWidth + "px";
      box.scrollTop = area.scrollTop;
      box.scrollLeft = area.scrollLeft;
    };
    const resize = new ResizeObserver(sync);
    resize.observe(area);
    area.addEventListener("scroll", sync);
    sync();
    return () => {
      resize.disconnect();
      area.removeEventListener("scroll", sync);
    };
  }, []);
  return (
    <div className="omo-code-area">
      <textarea {...props} ref={ref} />
      <div aria-hidden="true" ref={layer}>
        {highlightVariables(String(props.value ?? ""))}
        {"\u200b"}
      </div>
    </div>
  );
});
async function preview(field: string, props: Props): Promise<Preview> {
  const { settings: s, editor, resolve } = props;
  const key = field.slice(4);
  if (field.startsWith("var.") && variableKey(key))
    return {
      value: Object.hasOwn(s.promptVariables ?? {}, key)
        ? s.promptVariables![key]
        : "未定义，保留原文",
      source: "全局变量",
    };
  if (!Object.hasOwn(promptFields, field)) return { value: "未定义，保留原文" };
  const byCategory = editor?.kind === "categories";
  const role = byCategory ? "sisyphus-junior" : (editor?.id ?? props.role);
  if (role === goalEditor) {
    try {
      return await resolve({ field, role });
    } catch {
      return { value: "在目标运行时按当前主智能体替换" };
    }
  }
  const category = byCategory ? editor.id : s.roles[role]?.category;
  if (field === "role.id") return { value: role };
  if (field === "category.id") return { value: category ?? "" };
  if (field === "role.name")
    return {
      value:
        (byCategory
          ? s.roles[role]
          : (editor?.draft ?? s.roles[role])
        )?.name?.trim() ||
        LABELS[role] ||
        role,
    };
  if (field === "category.name")
    return {
      value: category
        ? (byCategory ? editor.draft : s.categories[category])?.name?.trim() ||
          LABELS[category] ||
          category
        : "",
    };
  try {
    return await resolve({
      field,
      role,
      category: byCategory ? category : undefined,
      model: editor ? (editor.draft.model ?? null) : undefined,
    });
  } catch {
    const binding = editor
      ? (editor.draft.model ?? (byCategory ? s.roles[role]?.model : undefined))
      : s.roles[role]?.model;
    if (binding) {
      const values: Record<string, string> = {
        "model.full": binding.provider + "/" + binding.model,
        "model.provider": binding.provider,
        "model.id": binding.model,
        "model.reasoningEffort": binding.reasoningEffort ?? "default",
      };
      if (values[field])
        return { value: values[field], source: "按模型绑定预览" };
    }
    return { value: "无法读取会话，请先打开一个 DSH 对话再查看。" };
  }
}

export function VariableHover(props: Props) {
  const root = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const page = root.current!.closest(".omo-page")!;
    const tip = document.createElement("div");
    tip.className = "omo-value-tip";
    tip.popover = "manual";
    tip.setAttribute("role", "tooltip");
    let current: Hit | undefined;
    let timer: number, leaveTimer: number;
    function hide() {
      window.clearTimeout(timer);
      window.clearTimeout(leaveTimer);
      current = undefined;
      tip.remove();
    }
    function invalidate(e: Event) {
      if (e.target instanceof Node && tip.contains(e.target)) return;
      // A delayed scroll event can arrive after the pointer already hit the
      // token at its new location in a long prompt.
      if (e.type === "scroll" && current) {
        const { token, rect } = current;
        if (
          Array.from(token.getClientRects()).some(
            (r) => r.left === rect.left && r.top === rect.top,
          )
        )
          return;
      }
      hide();
    }
    function leave() {
      window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(hide, 200);
    }
    function place(rect: DOMRect) {
      const w = tip.offsetWidth,
        h = tip.offsetHeight;
      tip.style.left =
        Math.max(10, Math.min(rect.left, innerWidth - w - 10)) + "px";
      tip.style.top =
        (innerHeight - rect.bottom >= h + 10
          ? rect.bottom + 6
          : Math.max(8, rect.top - h - 6)) + "px";
    }
    async function show(hit: Hit, target: HTMLElement) {
      if (!target.isConnected || current !== hit) return;
      const title = document.createElement("strong");
      title.textContent = "{{" + hit.field + "}}";
      const desc = document.createElement("div");
      desc.textContent =
        promptFields[hit.field as PromptField] ??
        (hit.field.startsWith("var.") ? "自定义全局变量" : "未知变量");
      const label = document.createElement("small");
      label.textContent = "正在读取当前值…";
      const value = document.createElement("pre");
      tip.replaceChildren(title, desc, label, value);
      (target.closest("dialog") ?? page).appendChild(tip);
      tip.showPopover();
      place(hit.rect);
      const result = await preview(hit.field, props);
      if (current !== hit || !tip.isConnected) return;
      label.textContent = ["当前值", result.source, result.model]
        .filter(Boolean)
        .join(" · ");
      value.textContent = result.value || "（空）";
      place(hit.rect);
    }
    function move(e: Event) {
      if (!(e instanceof PointerEvent) || !(e.target instanceof Element))
        return;
      if (tip.contains(e.target)) {
        window.clearTimeout(leaveTimer);
        return;
      }
      const target = e.target;
      const tokens =
        target instanceof HTMLTextAreaElement
          ? target.nextElementSibling?.querySelectorAll<HTMLElement>(
              ".omo-token",
            )
          : [target.closest<HTMLElement>(".omo-token")];
      for (const el of Array.from(tokens ?? [])) {
        if (!el) continue;
        const rect = Array.from(el.getClientRects()).find(
          (r) =>
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom,
        );
        if (!rect) continue;
        window.clearTimeout(leaveTimer);
        if (
          current &&
          current.rect.left === rect.left &&
          current.rect.top === rect.top &&
          current.field === el.dataset.field
        )
          return;
        hide();
        const hit = { field: el.dataset.field!, rect, token: el };
        current = hit;
        timer = window.setTimeout(() => void show(hit, el), 180);
        return;
      }
      if (current) leave();
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && tip.isConnected) {
        e.preventDefault();
        e.stopPropagation();
        hide();
      }
    };
    tip.onpointerleave = leave;
    page.addEventListener("pointermove", move);
    page.addEventListener("pointerleave", leave);
    for (const name of ["scroll", "input", "pointerdown", "resize"])
      window.addEventListener(name, invalidate, true);
    window.addEventListener("keydown", key, true);
    return () => {
      hide();
      page.removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", leave);
      for (const name of ["scroll", "input", "pointerdown", "resize"])
        window.removeEventListener(name, invalidate, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [props.settings, props.role, props.editor, props.resolve]);
  return <span hidden ref={root} />;
}
