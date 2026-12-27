import * as React from "react";
import { roleRemote } from "../role-remote.ts";
import { connectionError, syncReader, type SyncState } from "./role-sync";
import { goalEditor, goalStrategy } from "../mode-prompts";
import {
  AUX_ROLES,
  MAIN_ROLES,
  LABELS,
  ROLE_DESCRIPTIONS,
  roleIds,
  primaryRole,
  auxiliaryRole,
  writerShortcut,
  roleMode,
  categoryIds,
  type Settings,
  type Definition,
  type ModelSelection,
} from "../config";
import { controlStyles, Dialog, Help, Original } from "./controls";
import { InsertVariable, VariablesDialog } from "./prompt-variables";
import { PromptArea, VariableHover } from "./variable-hover";
import {
  type Kind,
  type Editor,
  type Op,
  categoryInfo,
  roleInfo,
  editableRole,
  defaultsFor,
  custom,
  removeItem,
  references,
  itemChange,
} from "./settings";

type Context = any;
type Catalog = {
  groups: {
    id: string;
    name: string;
    models: {
      id: string;
      name: string;
      reasoning?: {
        efforts: { id: string; label?: string; name?: string }[];
        defaultEffort?: string;
      };
    }[];
  }[];
  failures?: { name: string; message: string }[];
};
type Descriptor = { ns: string; value: Settings; revision: number };
const blank: Settings = {
  roles: {},
  categories: {},
  keywords: ["ulw", "ultrawork"],
  auto: false,
  goal: true,
};
const activeSessions = new Map<string, string>();
let previewSession: string | undefined;
// Display order only. Keep the host's executor fallback order unchanged.
const primaryDescriptions: Record<string, string> = {
  sisyphus: "Ultraworker",
  prometheus: "Plan Builder",
  atlas: "Plan Executor",
  hephaestus: "Deep Agent",
};
function displayOrder(s: Settings) {
  return roleIds({
    ...s,
    agentOrder: [...(s.agentOrder ?? []), ...Object.keys(primaryDescriptions)],
  });
}
const css = `
.omo-picker{display:inline-flex;align-items:center;max-width:100%;min-width:0;white-space:nowrap}

.omo-picker .omo-composer{appearance:none;field-sizing:content;min-width:0;max-width:148px;height:28px;margin:0;padding:0 23px 0 8px;border:0;border-radius:7px;cursor:pointer;font:inherit;font-size:13px;color:var(--dsw-alias-text-secondary,#626974);background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='m2.5 4.5 3.5 3.5 3.5-3.5' fill='none' stroke='%23929aa6' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") right 6px center no-repeat;text-overflow:ellipsis;transition:background-color .15s,color .15s}
.omo-picker .omo-composer:is(:hover,:open){background-color:var(--dsw-alias-surface-secondary,#eff1f3);color:var(--dsw-alias-text-primary,inherit)}
.omo-picker .omo-composer:focus-visible{outline:2px solid var(--dsw-alias-text-brand,#366fe0);outline-offset:1px}
.omo-picker .omo-composer:disabled{opacity:.65;cursor:default}
@supports (appearance:base-select){
.omo-picker .omo-composer,.omo-picker .omo-composer::picker(select){appearance:base-select}
.omo-picker .omo-composer{align-items:center;overflow:hidden;gap:0}
.omo-composer::picker-icon{display:none}
.omo-composer::picker(select){width:min(238px,90vw);max-height:min(340px,55vh);margin-block:6px;padding:5px;border:1px solid var(--dsw-alias-border-secondary,#e4e7eb);border-radius:12px;background:var(--dsw-alias-surface-primary,Canvas);color:var(--dsw-alias-text-primary,CanvasText);box-shadow:0 6px 24px #16213a1a,0 1px 4px #16213a0a;font:inherit;font-size:13px}
.omo-composer option{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:7px;white-space:normal;overflow-wrap:anywhere;cursor:pointer}
.omo-composer option[data-label]::after{content:"- " attr(data-label);margin-inline-start:-4px}
.omo-composer option::checkmark{order:1;margin-inline-start:auto;color:var(--dsw-alias-text-brand,#366fe0)}
.omo-composer option:checked{color:var(--dsw-alias-text-brand,#366fe0);background:color-mix(in srgb,currentColor 8%,transparent)}
.omo-composer option:is(:hover,:focus-visible){background:var(--dsw-alias-surface-secondary,#eff1f3);outline:none}
}

.omo-sync{background:transparent;border:0;font:inherit;font-size:12px;color:var(--dsw-alias-text-brand,#3570d7);padding:3px;cursor:pointer}
.omo-sync:focus-visible{outline:2px solid currentColor;outline-offset:1px}

.omo-page{height:100%;overflow:auto;color:var(--dsw-alias-text-primary);background:var(--dsw-alias-surface-primary);font-size:13px;padding:42px clamp(18px,5vw,100px)}
.omo-content{max-width:1100px;margin:auto}.omo-heading{margin:0 0 8px;font-size:25px;font-weight:600}.omo-muted{opacity:.7;font-size:12px}.omo-tabs{display:flex;gap:24px;border-bottom:1px solid var(--dsw-alias-border-secondary);margin:28px 0 22px;flex-wrap:wrap}.omo-tab{padding:10px 0;background:transparent;border:0;color:inherit;cursor:pointer}.omo-tab[aria-selected=true]{border-bottom:2px solid var(--dsw-alias-text-brand,#3570d7);font-weight:600;color:var(--dsw-alias-text-brand,#3570d7)}
.omo-box{border:1px solid var(--dsw-alias-border-secondary,#dde1e7);border-radius:9px;overflow:hidden}.omo-row{display:grid;grid-template-columns:minmax(155px,1fr) minmax(220px,2fr);gap:12px;align-items:center;padding:13px 16px;border-bottom:1px solid var(--dsw-alias-border-secondary,#e8eaed)}.omo-row:last-child{border:0}.omo-group{display:flex;justify-content:space-between;align-items:center;padding:11px 16px;background:var(--dsw-alias-surface-secondary,#eff1f3);font-weight:550}.omo-input,.omo-button,.omo-select,.omo-textarea{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-primary,#d6dbe0);background:var(--dsw-alias-surface-primary,white);border-radius:7px;padding:7px 10px;min-width:0}.omo-button{cursor:pointer}.omo-button:hover{background:var(--dsw-alias-surface-secondary,#f4f5f6)}.omo-button:disabled{opacity:.5;cursor:default}.omo-select{width:100%}.omo-model{display:flex;gap:6px;align-items:center;min-width:0}.omo-model>select:first-child{flex:1;min-width:0}.omo-model>select:last-child{width:92px}.omo-textarea{width:100%;box-sizing:border-box;min-height:230px;resize:vertical;font-family:inherit;line-height:1.6}.omo-actions{display:flex;align-items:center;gap:8px;justify-content:flex-end}.omo-error{color:var(--dsw-alias-text-danger,#b53732);padding:8px 0;white-space:pre-wrap}.omo-setting{padding:14px 0;display:flex;justify-content:space-between;gap:18px;border-bottom:1px solid var(--dsw-alias-border-secondary,#dde1e7)}.omo-prompt-layout{display:grid;grid-template-columns:185px minmax(0,1fr);gap:16px}.omo-list{display:grid;align-content:start;gap:4px}.omo-list button{text-align:left}.omo-active{font-weight:bold;color:var(--dsw-alias-text-brand,#3570d7)}@media(max-width:740px){.omo-prompt-layout{grid-template-columns:1fr}.omo-tabs{gap:12px}}
.omo-group.omo-aux-header{gap:8px 16px;flex-wrap:wrap}
.omo-aux-header .omo-actions{margin-inline-start:auto;gap:14px;flex-wrap:wrap}
.omo-aux-header .omo-muted{font-weight:400;white-space:nowrap}
.omo-aux-header .omo-button{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;font-weight:500;white-space:nowrap}
.omo-aux-header .omo-button:hover{color:var(--dsw-alias-text-brand,#366fe0);border-color:currentColor}
`;
function result<T>(r: any): T {
  if (!r?.ok) throw Error(r?.error?.message ?? "DSH 请求失败");
  return r.value;
}
function ModelField({
  catalog,
  value,
  onChange,
  disabled = false,
}: {
  catalog: Catalog;
  value?: ModelSelection | null;
  onChange: (value?: ModelSelection) => void;
  disabled?: boolean;
}) {
  const groups = catalog.groups ?? [];
  const current = groups
    .find((g) => g.id === value?.provider)
    ?.models.find((m) => m.id === value?.model);
  const key = value ? JSON.stringify([value.provider, value.model]) : "";
  return (
    <div className="omo-model">
      <select
        aria-label="模型"
        disabled={disabled}
        className="omo-select"
        value={key}
        onChange={(e) => {
          if (!e.target.value) return onChange(undefined);
          const [provider, model] = JSON.parse(e.target.value);
          const entry = groups
            .find((g) => g.id === provider)
            ?.models.find((m) => m.id === model);
          onChange({
            provider,
            model,
            ...(entry?.reasoning?.defaultEffort
              ? { reasoningEffort: entry.reasoning.defaultEffort }
              : {}),
          });
        }}
      >
        <option value="">DSH 默认模型</option>
        {key && !current && (
          <option value={key}>
            {value?.provider}/{value?.model}（不可用）
          </option>
        )}
        {groups.map((group) => (
          <optgroup key={group.id} label={group.name}>
            {group.models.map((m) => (
              <option key={m.id} value={JSON.stringify([group.id, m.id])}>
                {m.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {value && current?.reasoning?.efforts?.length ? (
        <select
          aria-label="推理等级"
          disabled={disabled}
          className="omo-select"
          value={value.reasoningEffort ?? ""}
          onChange={(e) =>
            onChange({
              provider: value.provider,
              model: value.model,
              ...(e.target.value ? { reasoningEffort: e.target.value } : {}),
            })
          }
        >
          <option value="">默认等级</option>
          {current.reasoning.efforts.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label ?? e.name ?? e.id}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

function Panel({ ctx }: { ctx: Context }) {
  const [descriptor, setDescriptor] = React.useState<Descriptor>();
  const [catalog, setCatalog] = React.useState<Catalog>({ groups: [] });
  const [tab, setTab] = React.useState("models");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [editor, setEditor] = React.useState<Editor>();
  const [removal, setRemoval] =
    React.useState<Pick<Editor, "kind" | "id" | "revision">>();
  const promptFieldId = React.useId();
  const promptArea = React.useRef<HTMLTextAreaElement>(null);
  const editorArea = React.useRef<HTMLTextAreaElement>(null);
  const [variables, setVariables] = React.useState<Descriptor>();
  const [promptId, setPromptId] = React.useState("sisyphus");
  const isGoal = promptId === goalEditor;
  const [promptDraft, setPromptDraft] = React.useState("");
  const [promptRevision, setPromptRevision] = React.useState<number>();
  const [keyword, setKeyword] = React.useState("");
  const s = descriptor?.value ?? blank;
  const resolvePreview = React.useCallback(
    async (request: object) => {
      if (!previewSession) throw Error("缺少会话");
      const view = result<any>(
        await ctx.remote.commands.execute(
          previewSession,
          "/omo preview " + JSON.stringify(request),
          [],
        ),
      );
      if (view.result?.kind !== "success") throw Error("预览不可用");
      return JSON.parse(view.result.text);
    },
    [ctx],
  );
  const reload = React.useCallback(async () => {
    const view = result<{ namespaces: Descriptor[] }>(
      await ctx.remote.settings.describe(),
    );
    const row = view.namespaces.find((item) => item.ns === "dsh-omo");
    if (!row) throw Error("未找到 OMO 的 DSH 原生配置条目");
    // A settings event and the save callback can refresh concurrently.
    // Never replace the current model/effort with an older response.
    setDescriptor((current) =>
      current && current.revision > row.revision
        ? current
        : { ...row, value: { ...blank, ...row.value } },
    );
    return row;
  }, [ctx]);
  React.useEffect(() => {
    let alive = true;
    void reload().catch((e) => alive && setError(String(e)));
    void ctx.remote.models
      .catalog()
      .then((r: any) => {
        if (alive) setCatalog(result<Catalog>(r));
      })
      .catch((e: unknown) => alive && setError(String(e)));
    const stop = ctx.remote.$on?.("settings/document-updated", () => {
      void reload().catch((e) => alive && setError(String(e)));
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [ctx, reload]);
  const save = async (ops: Op[], revision?: number) => {
    if (!descriptor || busy) return false;
    setBusy(true);
    setError("");
    try {
      result(
        await ctx.remote.settings.mutate(
          descriptor.ns,
          ops,
          revision ?? descriptor.revision,
        ),
      );
      return await reload();
    } catch (e) {
      setError(
        /changed since it was read|expected revision/i.test(String(e))
          ? "配置已被其他窗口修改。当前草稿已保留，请复制需要保留的内容后重新载入。"
          : /overridden by a home patch or command-line overlay/i.test(
                String(e),
              )
            ? "此项已由 DSH 全局配置或命令行参数覆盖。请在对应的配置层修改。"
            : String(e),
      );
      try {
        await reload();
      } catch {}
      return false;
    } finally {
      setBusy(false);
    }
  };
  const changeModel = (
    kind: "roles" | "categories",
    id: string,
    model?: ModelSelection,
  ) =>
    void save([
      model
        ? { op: "set", path: [kind, id, "model"], value: model }
        : { op: "unset", path: [kind, id, "model"] },
    ]);
  const display = (kind: Kind, id: string) =>
    s[kind][id]?.name?.trim() || LABELS[id] || id;
  const defaultPrompt = (kind: Kind, id: string) =>
    kind === "roles"
      ? editableRole(id, s.roles[id], true)
      : defaultsFor(s, kind, id).source;
  const changePrompt = (text: string) => {
    setPromptRevision((old) => old ?? descriptor?.revision);
    setPromptDraft(text);
  };
  const desc = (kind: Kind, id: string) =>
    kind === "categories"
      ? categoryInfo(id, s[kind][id]).description
      : (s.roles[id]?.description ?? ROLE_DESCRIPTIONS[id] ?? "");
  const links = removal ? references(s, removal.kind, removal.id) : [];
  const editorPrompt =
    editor && !editor.creating
      ? defaultsFor(s, editor.kind, editor.id, editor.draft)
      : { source: "", zh: "" };
  const dismiss = () => {
    setEditor(undefined);
    setRemoval(undefined);
    setVariables(undefined);
    setError("");
  };
  const variablesButton = (
    <button
      type="button"
      className="omo-button"
      disabled={!descriptor || busy}
      onClick={() => {
        setError("");
        setVariables(descriptor);
      }}
    >
      全局变量
    </button>
  );
  const dialogError = error ? (
    <div role="alert" className="omo-error">
      {error}
    </div>
  ) : null;
  function updateDraft(value: Partial<Definition>) {
    setEditor((old) => old && { ...old, draft: { ...old.draft, ...value } });
  }
  React.useLayoutEffect(() => {
    if (descriptor && !isGoal && !roleIds(s).includes(promptId)) {
      setPromptId("sisyphus");
      setPromptRevision(undefined);
    }
  }, [descriptor, promptId]);
  React.useLayoutEffect(() => {
    if (promptRevision !== undefined) return;
    setPromptDraft(
      isGoal
        ? (s.goalPrompt ?? goalStrategy.source)
        : editableRole(promptId, s.roles[promptId]),
    );
  }, [promptId, descriptor, promptRevision]);
  const savePrompt = async (reset: boolean) => {
    const path = isGoal ? ["goalPrompt"] : ["roles", promptId, "prompt"];
    const original = isGoal
      ? goalStrategy.source
      : defaultPrompt("roles", promptId);
    if (
      await save(
        [
          reset || promptDraft === original
            ? { op: "unset", path }
            : { op: "set", path, value: promptDraft },
        ],
        promptRevision,
      )
    )
      setPromptRevision(undefined);
  };
  function open(kind: Kind, id?: string) {
    setError("");
    const item = id ? (s[kind][id] ?? {}) : {};
    setEditor({
      kind,
      id: id ?? "",
      creating: !id,
      revision: descriptor?.revision ?? 0,
      draft: {
        ...item,
        name: id ? display(kind, id) : "",
        description: id ? desc(kind, id) : "",
        prompt: id ? (item.prompt ?? defaultPrompt(kind, id)) : "",
      },
    });
  }
  const names = displayOrder(s);
  const defaults = names.filter(
    (id) => MAIN_ROLES.some((key) => key === id) && primaryRole(s, id),
  );
  const defaultRole =
    defaults.find((id) => id === (s.defaultRole ?? "sisyphus")) ?? "off";
  const mains = names.filter(
    (id) => roleMode(s, id) !== "subagent" && id !== "status",
  );
  const secondary = names.filter((id) => !mains.includes(id));
  function row(kind: Kind, id: string) {
    const item = s[kind][id],
      category = kind === "categories";
    const isCustom = custom(kind, id);
    const primary = !category && mains.includes(id);
    const editable = category || isCustom;
    const label = isCustom && !primary ? id : display(kind, id);
    const info = category
      ? categoryInfo(id, item)
      : roleInfo(id, item, primary);
    return (
      <div
        className={
          "omo-row" +
          (category ? " omo-category-row" : "") +
          (editable ? " omo-editable" : "")
        }
        key={id}
        data-id={id}
      >
        <div>
          <div className="omo-title">
            <strong style={!category ? accent(s.roles[id]?.color) : undefined}>
              {label}
            </strong>
            <Help name={label + (category ? " 分类说明" : " 智能体说明")}>
              {info.description || "此自定义分类尚未填写说明。"}
            </Help>
          </div>
          <div className="omo-muted">
            {info.name}
            {primary && roleMode(s, id) === "all" ? " · 可委派" : ""}
            {item?.disabled ? " · 已关闭" : ""}
          </div>
        </div>
        <ModelField
          catalog={catalog}
          value={item?.model}
          disabled={busy}
          onChange={(m) => changeModel(kind, id, m)}
        />
        {editable && (
          <div className="omo-controls">
            <button
              type="button"
              disabled={busy}
              className="omo-button"
              onClick={() => open(kind, id)}
            >
              设置
            </button>
            {isCustom && (
              <button
                type="button"
                disabled={busy}
                className="omo-button omo-delete"
                onClick={() => {
                  setError("");
                  setRemoval({ kind, id, revision: descriptor!.revision });
                }}
              >
                删除
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  const tabs = [
    ["models", "智能体模型"],
    ["categories", "分类模型"],
    ["prompts", "智能体提示词"],
    ["auto", "自动工作模式"],
  ];
  return (
    <div className="omo-page">
      <style>{css + controlStyles}</style>
      <VariableHover
        settings={s}
        role={promptId}
        editor={editor}
        resolve={resolvePreview}
      />
      <div className="omo-content">
        <h2 className="omo-heading">OMO</h2>
        <div className="omo-muted">
          移植自 oh-my-openagent。为主智能体和 DSH
          原生子代理选择模型，按角色或任务分类配置提示词。
        </div>
        <nav className="omo-tabs" role="tablist">
          {tabs.map(([key, title]) => (
            <button
              key={key}
              className="omo-tab"
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setEditor(undefined);
                setError("");
              }}
            >
              {title}
            </button>
          ))}
        </nav>
        {variables && (
          <VariablesDialog
            variables={variables.value.promptVariables}
            busy={busy}
            error={error}
            close={dismiss}
            save={async (op) => {
              const latest = await save([op], variables.revision);
              if (!latest) return;
              // Only rebase a local draft if no other edit changed its source.
              if (
                promptRevision === variables.revision &&
                (isGoal
                  ? variables.value.goalPrompt === latest.value.goalPrompt
                  : JSON.stringify(variables.value.roles[promptId]) ===
                    JSON.stringify(latest.value.roles[promptId]))
              )
                setPromptRevision(latest.revision);
              dismiss();
            }}
          />
        )}
        {error && !editor && !removal && !variables && (
          <div className="omo-error" role="alert">
            {error}{" "}
            <button
              className="omo-button"
              onClick={() => {
                setPromptRevision(undefined);
                setEditor(undefined);
                setError("");
                void reload().catch((e) => setError(String(e)));
              }}
            >
              重新载入
            </button>
          </div>
        )}
        {!descriptor && (
          <p>
            正在读取 DSH 配置…{" "}
            <button
              className="omo-button"
              onClick={() => void reload().catch((e) => setError(String(e)))}
            >
              重试
            </button>
          </p>
        )}
        {catalog.failures?.length ? (
          <p className="omo-muted">
            部分模型提供商不可用，请在 DSH 原生模型设置查看详情。
          </p>
        ) : null}
        {tab === "models" && (
          <>
            <h3>智能体模型绑定</h3>
            <div className="omo-box">
              <div className="omo-group">
                主智能体 <span>{mains.length} 个</span>
              </div>
              {mains.map((id) => row("roles", id))}
              <div className="omo-group omo-aux-header">
                辅助智能体
                <div className="omo-actions">
                  <span className="omo-muted">
                    {secondary.length} 个 · 按需调用
                  </span>
                  <button className="omo-button" onClick={() => open("roles")}>
                    <svg
                      aria-hidden="true"
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                    >
                      <path
                        d="M8 2v12M2 8h12"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    新建
                  </button>
                </div>
              </div>
              {secondary.map((id) => row("roles", id))}
            </div>
          </>
        )}
        {tab === "categories" && (
          <>
            <div className="omo-group">
              分类模型
              <div className="omo-actions">
                {variablesButton}
                <button
                  className="omo-button"
                  onClick={() => open("categories")}
                >
                  新建
                </button>
              </div>
            </div>
            <div className="omo-box">
              {categoryIds(s).map((id) => row("categories", id))}
            </div>
          </>
        )}
        {removal && (
          <Dialog
            key="delete"
            title={removal.kind === "roles" ? "删除辅助智能体" : "删除分类"}
            small
            busy={busy}
            onClose={dismiss}
          >
            <div className="omo-dialog-body">
              <p>
                确定删除「{display(removal.kind, removal.id)}
                」吗？该项的模型绑定和提示词将一并删除，DSH 中的模型会保留。
              </p>
              {links.length > 0 && (
                <p className="omo-muted">
                  以下配置仍引用此项，删除后需重新指定：{links.join("、")}。
                </p>
              )}
            </div>
            {dialogError}
            <footer>
              <button
                className="omo-button"
                type="button"
                disabled={busy}
                data-initial
                onClick={dismiss}
              >
                取消
              </button>
              <button
                className="omo-button omo-danger"
                type="button"
                disabled={busy || !descriptor}
                onClick={async () => {
                  const { kind, id, revision } = removal;
                  try {
                    if (await save(removeItem(s, kind, id), revision))
                      dismiss();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                确认删除
              </button>
            </footer>
          </Dialog>
        )}
        {editor && (
          <Dialog
            key="editor"
            title={
              editor.creating
                ? editor.kind === "categories"
                  ? "新建分类"
                  : "新建辅助智能体"
                : display(editor.kind, editor.id) + " 设置"
            }
            busy={busy}
            onClose={dismiss}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  if (await save([itemChange(s, editor)], editor.revision))
                    dismiss();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <div className="omo-dialog-body">
                <div className="omo-fields">
                  <label>
                    标识
                    <input
                      className="omo-input"
                      required
                      data-initial={editor.creating ? true : undefined}
                      readOnly={!editor.creating}
                      placeholder="小写英文、数字或连字符"
                      maxLength={32}
                      value={editor.id}
                      onChange={(e) => {
                        setError("");
                        setEditor({ ...editor, id: e.target.value });
                      }}
                    />
                  </label>
                  <label>
                    显示名称
                    <input
                      className="omo-input"
                      data-initial={editor.creating ? undefined : true}
                      placeholder="默认使用标识"
                      value={editor.draft.name ?? ""}
                      onChange={(e) => updateDraft({ name: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  说明
                  <input
                    className="omo-input"
                    placeholder="简述适合处理的任务"
                    value={editor.draft.description ?? ""}
                    onChange={(e) =>
                      updateDraft({ description: e.target.value })
                    }
                  />
                </label>
                <div className="omo-field">
                  <span>模型</span>
                  <ModelField
                    catalog={catalog}
                    value={editor.draft.model}
                    disabled={busy}
                    onChange={(model) => {
                      const { kind, id, draft, creating } = editor;
                      const prompt =
                        !creating && draft.prompt === editorPrompt.source
                          ? defaultsFor(s, kind, id, { ...draft, model }).source
                          : draft.prompt;
                      updateDraft({ model, prompt });
                    }}
                  />
                </div>
                <div className="omo-field">
                  <div className="omo-caption">
                    <label htmlFor={promptFieldId}>提示词</label>
                    {editor.kind === "categories" && (
                      <Help name="默认提示词（中文）" wide>
                        {editor.creating
                          ? editor.draft.originalPromptZh?.trim() ||
                            "首次保存的提示词将成为默认提示词，可在下方添加中文译文。"
                          : (editorPrompt.zh &&
                            !custom("categories", editor.id) &&
                            editor.draft.originalPrompt === undefined
                              ? "{{omo.default}}\n\n" + editorPrompt.zh
                              : editorPrompt.zh) ||
                            (editorPrompt.source
                              ? "此自定义分类尚无中文译文，可在下方填写。"
                              : "此分类未设置默认提示词。")}
                      </Help>
                    )}
                    <InsertVariable
                      target={editorArea}
                      variables={s.promptVariables}
                      builtin={
                        !editor.creating && !custom(editor.kind, editor.id)
                      }
                      core={false}
                      change={(prompt) => updateDraft({ prompt })}
                    />
                  </div>
                  <PromptArea
                    ref={editorArea}
                    id={promptFieldId}
                    className="omo-textarea"
                    spellCheck={false}
                    value={editor.draft.prompt ?? ""}
                    onChange={(e) => updateDraft({ prompt: e.target.value })}
                  />
                </div>
                {(editor.creating || custom(editor.kind, editor.id)) && (
                  <details>
                    <summary>原始提示词的中文译文（选填）</summary>
                    <PromptArea
                      aria-label="原始提示词的中文译文"
                      className="omo-textarea omo-translation"
                      placeholder="仅用于查看，不会发送给模型。"
                      value={editor.draft.originalPromptZh ?? ""}
                      onChange={(e) =>
                        updateDraft({ originalPromptZh: e.target.value })
                      }
                    />
                  </details>
                )}
                <label className="omo-checkbox">
                  <input
                    type="checkbox"
                    checked={!editor.draft.disabled}
                    onChange={(e) =>
                      updateDraft({ disabled: !e.target.checked })
                    }
                  />
                  启用
                </label>
              </div>
              {dialogError}
              <footer>
                {!editor.creating && (
                  <button
                    type="button"
                    className="omo-button omo-reset"
                    disabled={busy}
                    onClick={() => updateDraft({ prompt: editorPrompt.source })}
                  >
                    恢复默认
                  </button>
                )}
                <button
                  type="button"
                  className="omo-button"
                  disabled={busy}
                  onClick={dismiss}
                >
                  取消
                </button>
                <button
                  className="omo-button omo-primary"
                  type="submit"
                  disabled={busy || !descriptor}
                >
                  保存
                </button>
              </footer>
            </form>
          </Dialog>
        )}
        {tab === "prompts" && (
          <div className="omo-prompt-layout">
            <div className="omo-list">
              {[...names, goalEditor].map((id) => (
                <button
                  key={id}
                  className={
                    "omo-button " + (id === promptId ? "omo-active" : "")
                  }
                  onClick={() => {
                    if (id !== promptId) {
                      setPromptRevision(undefined);
                      setPromptId(id);
                      setError("");
                    }
                  }}
                >
                  {id === goalEditor ? "Goal 目标增强" : display("roles", id)}
                </button>
              ))}
            </div>
            <div>
              <div className="omo-caption omo-prompt-heading">
                <h3>{isGoal ? "Goal 目标增强" : display("roles", promptId)}</h3>
                {variablesButton}
              </div>
              <p className="omo-muted">
                {isGoal
                  ? "仅在 DSH 原生 Goal 执行时追加到当前主智能体。暂停或进入计划模式后暂时停用。"
                  : promptId === "prometheus"
                    ? "选择 Prometheus 或进入 DSH 原生计划模式时使用。计划交由 DSH 审阅，通过后恢复原主智能体。"
                    : custom("roles", promptId)
                      ? "恢复默认会还原此智能体的原始正文。"
                      : "中英文预览均显示模板变量。切换模型时沿用同一套基础指令。"}
                保存时保留变量，每次请求按实际模型和当前配置替换。
              </p>
              <Original
                roleId={promptId}
                {...(isGoal ? goalStrategy : defaultsFor(s, "roles", promptId))}
              />
              <div className="omo-caption omo-prompt-heading">
                <span className="omo-muted">
                  {(isGoal ? s.goalPrompt : s.roles[promptId]?.prompt) !==
                  undefined
                    ? "已自定义模板"
                    : "默认模板"}
                </span>
                <InsertVariable
                  target={promptArea}
                  variables={s.promptVariables}
                  builtin={!custom("roles", promptId)}
                  core={
                    !isGoal &&
                    defaultPrompt("roles", promptId).includes("{{omo.coreRef}}")
                  }
                  change={changePrompt}
                />
              </div>
              <PromptArea
                ref={promptArea}
                aria-label="系统提示词"
                className="omo-textarea"
                style={{ minHeight: 460 }}
                value={promptDraft}
                onChange={(e) => changePrompt(e.target.value)}
              />
              <div className="omo-actions">
                <button
                  className="omo-button"
                  disabled={busy}
                  onClick={() => void savePrompt(true)}
                >
                  恢复默认
                </button>
                <button
                  className="omo-button"
                  disabled={busy}
                  onClick={() => void savePrompt(false)}
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        )}
        {tab === "auto" && (
          <>
            <h3>OmO插件行为</h3>
            <div className="omo-setting">
              <div>
                <strong>默认智能体</strong>
                <div className="omo-muted">
                  仅对新会话生效，已有会话保留当前选择。
                </div>
              </div>
              <select
                aria-label="默认智能体"
                className="omo-select"
                style={{ width: "min(200px, 45%)", alignSelf: "center" }}
                value={defaultRole}
                disabled={!descriptor || busy}
                onChange={(e) =>
                  void save([
                    { op: "set", path: ["defaultRole"], value: e.target.value },
                  ])
                }
              >
                <option value="off">关闭 OMO</option>
                {defaults.map((id) => (
                  <option key={id} value={id}>
                    {display("roles", id)}
                  </option>
                ))}
              </select>
            </div>
            <div className="omo-setting">
              <div>
                <strong>自动工作模式</strong>
                <div className="omo-muted">
                  新 OMO 会话默认启用
                  Ultrawork。强烈建议优先使用 DSH 原生子代理，按任务需要分工，独立工作尽量并行。简单任务可直接完成，子代理分别计入模型用量。
                </div>
              </div>
              <input
                type="checkbox"
                checked={s.auto}
                onChange={(e) =>
                  void save([
                    { op: "set", path: ["auto"], value: e.target.checked },
                  ])
                }
              />
            </div>
            <div className="omo-setting">
              <div>
                <strong>自动创建 Goal</strong>
                <div className="omo-muted">
                  开启后，OMO
                  可根据关键词或任务需要创建目标。关闭后，仅可手动使用 /goal
                  创建，已有目标不受影响。关闭 OMO 时沿用 DSH 原生行为。
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="自动创建 Goal"
                checked={s.goal}
                onChange={(e) =>
                  void save([
                    { op: "set", path: ["goal"], value: e.target.checked },
                  ])
                }
              />
            </div>
            <h3>触发关键词</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {s.keywords.map((k) => (
                <button
                  key={k}
                  className="omo-button"
                  onClick={() =>
                    void save([
                      {
                        op: "set",
                        path: ["keywords"],
                        value: s.keywords.filter((w) => w !== k),
                      },
                    ])
                  }
                >
                  {k} ×
                </button>
              ))}
            </div>
            <form
              className="omo-actions"
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (keyword.trim() && !s.keywords.includes(keyword.trim()))
                  void save([
                    {
                      op: "set",
                      path: ["keywords"],
                      value: [...s.keywords, keyword.trim()],
                    },
                  ]);
                setKeyword("");
              }}
            >
              <input
                aria-label="关键词"
                className="omo-input"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
              <button className="omo-button">添加</button>
              <button
                type="button"
                className="omo-button"
                onClick={() => void save([{ op: "unset", path: ["keywords"] }])}
              >
                恢复默认
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function RoleSlot({ ctx, sessionId }: { ctx: Context; sessionId?: string }) {
  if (
    !sessionId ||
    ctx.sessions.subagentAddress(sessionId) !== undefined ||
    ctx.sessions.binding(sessionId)?.session.getSnapshot().subagent
  )
    return null;
  return <RolePicker ctx={ctx} sessionId={sessionId} key={sessionId} />;
}

// The accent is optional and never replaces the native text color.
function accent(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color)
    ? { borderInlineStart: "3px solid " + color, paddingInlineStart: 6 }
    : undefined;
}
function RolePicker({ ctx, sessionId }: { ctx: Context; sessionId: string }) {
  const [role, setRole] = React.useState<string>();
  const [available, setAvailable] = React.useState<Settings>(blank);
  const choices = displayOrder(available).filter((id) =>
    primaryRole(available, id),
  );
  const [roleState, setRoleState] = React.useState<SyncState>("ready");
  const [settingsState, setSettingsState] = React.useState<SyncState>("ready");
  const [switchError, setSwitchError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const actions = React.useRef<{
    select(id: string, expected: string): Promise<void>;
    retry(): void;
  } | null>(null);
  React.useEffect(() => {
    previewSession = sessionId;
    let disposed = false;
    let interruptSwitch: (() => void) | undefined;
    let unconfirmed: string | undefined;
    function confirm(id: string) {
      setRole(id);
      activeSessions.set(sessionId, id);
      if (unconfirmed) {
        setSwitchError(
          unconfirmed === id ? "" : "切换未确认，已同步当前角色。请重新选择",
        );
        unconfirmed = undefined;
      }
    }
    const settings = syncReader(
      async () => {
        const view = result<{ namespaces: Descriptor[] }>(
          await ctx.remote.settings.describe(),
        );
        return {
          ...blank,
          ...view.namespaces.find((ns) => ns.ns === "dsh-omo")?.value,
        };
      },
      setAvailable,
      setSettingsState,
    );
    const roles = syncReader(
      async () => {
        const list = result<{ name: string; definitionId?: string }[]>(
          await ctx.remote.commands.list(sessionId),
        );
        const id = list
          .find((item) => item.name === "omo")
          ?.definitionId?.split("/")[1];
        if (!id) throw Error("OMO 命令不可用");
        return id;
      },
      confirm,
      setRoleState,
    );
    function readRole() {
      if (
        !interruptSwitch &&
        ctx.sessions.subagentAddress(sessionId) === undefined
      )
        roles.refresh();
    }
    function refresh() {
      settings.refresh();
      readRole();
    }
    function recover() {
      if (document.visibilityState === "hidden") return;
      settings.recover();
      if (!interruptSwitch) roles.recover();
    }
    actions.current = {
      retry() {
        setSwitchError("");
        refresh();
      },
      async select(id, expected) {
        if (disposed || interruptSwitch || id === expected) return;
        const interrupted = new Promise<never>((_, reject) => {
          interruptSwitch = () => reject(new Error("connection reset"));
        });
        const deadline = setTimeout(() => interruptSwitch?.(), 15000);
        roles.invalidate();
        unconfirmed = undefined;
        setBusy(true);
        setSwitchError("");
        try {
          const outcome = result<any>(
            await Promise.race([
              ctx.get("remote.omoRole").select(sessionId, expected, id),
              interrupted,
            ]),
          );
          if (disposed) return;
          if (!outcome || outcome.kind === "error" || !outcome.text)
            throw Error(outcome?.text ?? "OMO 命令不可用");
          confirm(outcome.text);
          setRoleState("ready");
        } catch (error) {
          if (disposed) return;
          // A lost response does not tell us whether DSH applied the command.
          // Reconcile with the server, never replay a role mutation.
          if (connectionError(error)) {
            unconfirmed = id;
            setRoleState("retrying");
          } else {
            setSwitchError(error instanceof Error ? error.message : "切换失败");
          }
        } finally {
          clearTimeout(deadline);
          interruptSwitch = undefined;
          if (!disposed) {
            setBusy(false);
            readRole();
          }
        }
      },
    };
    const stopSettings = ctx.remote.$on(
      "settings/document-updated",
      settings.refresh,
    );
    const stop = ctx.remote.$on("commands/change", readRole);
    const stopReset = ctx.on("connection/reset", () => {
      interruptSwitch?.();
      refresh();
    });
    window.addEventListener("online", refresh);
    window.addEventListener("focus", recover);
    document.addEventListener("visibilitychange", recover);
    refresh();
    return () => {
      disposed = true;
      interruptSwitch?.();
      actions.current = null;
      roles.invalidate();
      settings.invalidate();
      stop?.();
      stopSettings?.();
      stopReset?.();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", recover);
      document.removeEventListener("visibilitychange", recover);
      activeSessions.delete(sessionId);
    };
  }, [ctx, sessionId]);
  const failed = roleState === "failed" || settingsState === "failed";
  const pending = roleState === "retrying" || settingsState === "retrying";
  const notice = failed
    ? roleState === "failed"
      ? "主智能体状态同步失败"
      : "角色设置同步失败"
    : switchError;
  const title = notice || (pending ? "正在重新同步 OMO" : "OMO 主智能体");
  return (
    <span className="omo-picker" title={title}>
      <style>{css}</style>
      <select
        aria-label="OMO 主智能体"
        aria-busy={busy || pending}
        className="omo-composer"
        style={
          role && role !== "off"
            ? accent(available.roles[role]?.color)
            : undefined
        }
        disabled={busy || !role}
        value={role ?? ""}
        onKeyDown={(e) => {
          // Navigation belongs to the native picker. A closed legacy select
          // would otherwise commit on every arrow or typeahead keystroke.
          if (e.key === "Enter" || e.key === " " || e.key === "F4") {
            if (e.repeat) e.preventDefault();
            return;
          }
          if (
            CSS.supports("selector(:open)") &&
            e.currentTarget.matches(":open")
          )
            return;
          if (e.ctrlKey || e.metaKey) return;
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            if (!CSS.supports("appearance: base-select")) {
              e.preventDefault();
              if (e.isTrusted && !e.repeat) e.currentTarget.showPicker?.();
            }
          } else if (
            e.key.length === 1 ||
            [
              "ArrowLeft",
              "ArrowRight",
              "Home",
              "End",
              "PageUp",
              "PageDown",
            ].includes(e.key)
          ) {
            e.preventDefault();
          }
        }}
        onChange={(e) => {
          // Ignore scripted selection changes and closed-select typeahead.
          // Chromium fires change while the base-select popup is still open.
          if (
            !role ||
            !e.isTrusted ||
            (CSS.supports("appearance: base-select") &&
              !e.currentTarget.matches(":open"))
          )
            return;
          void actions.current?.select(e.currentTarget.value, role);
        }}
      >
        {!role && (
          <option disabled value="">
            {failed ? "OMO" : "同步中…"}
          </option>
        )}
        <option value="off">关闭 OMO</option>
        {role && role !== "off" && !choices.includes(role) && (
          <option disabled value={role}>
            {available.roles[role]?.name || LABELS[role] || role}
          </option>
        )}
        {choices.map((id) => (
          <option
            value={id}
            key={id}
            data-label={
              primaryDescriptions[id] ??
              roleInfo(id, available.roles[id], true).name
            }
          >
            {available.roles[id]?.name || LABELS[id] || id}
          </option>
        ))}
      </select>
      {notice && (
        <button
          type="button"
          className="omo-sync"
          title={notice + "。点击重新同步"}
          aria-label={notice + "，重新同步 OMO"}
          disabled={busy}
          onClick={() => actions.current?.retry()}
        >
          {failed ? "重试" : "切换失败"}
        </button>
      )}
    </span>
  );
}

function OmoIcon({ size }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        justifyContent: "center",
        alignItems: "center",
        width: size ?? 18,
        height: size ?? 18,
        fontWeight: 650,
        fontSize: 13,
        color: "currentColor",
      }}
    >
      ◉
    </span>
  );
}
export const inject = [
  "slots",
  "sessions",
  "remote",
  "remote.settings",
  "remote.models",
  "remote.commands",
  "inputTriggers",
];
export async function apply(ctx: Context) {
  await ctx.remote.$mount(roleRemote);
  ctx.slots.inject("sidebar.panellist", () =>
    ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: "omo-settings",
        order: 10,
        label: () => "OMO",
      },
      OmoIcon,
    ),
  );
  ctx.slots.inject("main", () =>
    ctx.slots.register(
      { name: "main", key: "omo-settings", inject: () => ({ ctx }) },
      Panel,
    ),
  );
  ctx.slots.inject("conversation.input.right", () =>
    ctx.slots.register(
      {
        name: "conversation.input.right",
        id: "omo-role",
        order: -100,
        inject: (sessionId: string) => ({ ctx, sessionId }),
      },
      RoleSlot,
    ),
  );
  const hotRoles = new Set<string>([...AUX_ROLES, "writer"]);
  async function auxiliary() {
    const view = result<{ namespaces: Descriptor[] }>(
      await ctx.remote.settings.describe(),
    );
    const settings = {
      ...blank,
      ...view.namespaces.find((row) => row.ns === "dsh-omo")?.value,
    };
    const list = roleIds(settings)
      .filter((id) => auxiliaryRole(settings, id))
      .map((id) => ({
        id,
        name: settings.roles[id]?.name ?? LABELS[id] ?? id,
        description:
          settings.roles[id]?.description ?? ROLE_DESCRIPTIONS[id] ?? "",
      }));
    if (writerShortcut(settings)) {
      const writing = settings.categories.writing;
      list.push({
        id: "writer",
        name: writing?.name || "Writing · 写作",
        description:
          writing?.description ||
          "使用 Writing 分类的模型和提示词撰写报告、README 和技术文档。",
      });
    }
    hotRoles.clear();
    for (const row of list) hotRoles.add(row.id);
    return list;
  }
  const canWake = (sessionId: string) =>
    !!activeSessions.get(sessionId) && activeSessions.get(sessionId) !== "off";
  const claim = (sessionId: string, id: string) => ({
    name: "omo-wake",
    token: `@${id} `,
    hint: "子智能体任务",
    attachments: false,
    async submit(args: string, _context: unknown, attachments: unknown[]) {
      if (attachments.length)
        return { kind: "error", text: "请使用纯文本子智能体任务。" };
      try {
        const view = result<any>(
          await ctx.remote.commands.execute(
            sessionId,
            `/omo-wake ${id} ${args}`,
            [],
          ),
        );
        return view.result.kind === "error"
          ? { kind: "error", text: view.result.text }
          : { kind: "success" };
      } catch (e) {
        return { kind: "error", text: String(e) };
      }
    },
  });
  ctx.effect(() =>
    ctx.inputTriggers.registerSource({
      trigger: "@",
      name: "omo-agents",
      order: -10,
      warm() {
        void auxiliary().catch(() => {});
      },
      matchSpace(session: any, token: string) {
        const id = token.slice(1).toLowerCase();
        if (
          canWake(session.sessionId) &&
          token.startsWith("@") &&
          hotRoles.has(id)
        )
          return { claim: claim(session.sessionId, id) };
      },
      async candidates(session: any, req: any) {
        if (
          req.position !== "leading" ||
          req.quoted ||
          !canWake(session.sessionId)
        )
          return [];
        const q = req.query.toLowerCase();
        return (await auxiliary())
          .filter(
            (item) =>
              item.id.includes(q) || item.name.toLowerCase().includes(q),
          )
          .map((item) => ({
            name: item.id,
            label: item.name,
            description: item.description,
            section: "OMO 子智能体",
            value: item.id,
          }));
      },
      onPick(pick: any) {
        const id = pick.candidate.value;
        if (!canWake(pick.session.sessionId)) return undefined;
        return pick.position === "leading"
          ? { claim: claim(pick.session.sessionId, id) }
          : { text: `@${id} ` };
      },
      async matchEnter(
        session: any,
        line: string,
        signal: AbortSignal,
        envelope: any,
      ) {
        if (!canWake(session.sessionId)) return undefined;
        const match = line.match(/^@([a-z][a-z0-9-]*)\s+\S/i);
        if (!match) return undefined;
        const roles = await auxiliary();
        signal.throwIfAborted();
        if (!roles.some((r) => r.id === match[1].toLowerCase()))
          return undefined;
        if (envelope.attachments > 0) throw Error("请使用纯文本子智能体任务。");
        return { claim: claim(session.sessionId, match[1].toLowerCase()) };
      },
      async matchClaim(session: any, token: string, signal: AbortSignal) {
        if (!canWake(session.sessionId)) return undefined;
        const id = token.trim().replace(/^@/, "").toLowerCase();
        const roles = await auxiliary();
        signal.throwIfAborted();
        return roles.some((r) => r.id === id)
          ? claim(session.sessionId, id)
          : undefined;
      },
    }),
  );
}
