import * as React from "react";
import { promptFields, variableKey } from "../prompt-template.ts";
import { Dialog, Help } from "./controls";
import { variableChange, type Op } from "./settings";

export function InsertVariable({
  target,
  variables,
  builtin,
  core,
  change,
}: {
  target: React.RefObject<HTMLTextAreaElement | null>;
  variables?: Record<string, string>;
  builtin: boolean;
  core: boolean;
  change: (text: string) => void;
}) {
  const names = Object.keys(variables ?? {}).filter(variableKey);
  return (
    <span className="omo-caption">
      <select
        className="omo-select omo-insert"
        aria-label="插入变量"
        value=""
        onChange={(event) => {
          const area = target.current;
          const name = event.target.value;
          if (!area || !name) return;
          const { value, selectionStart: start, selectionEnd: end } = area;
          const token = "{{" + name + "}}";
          change(value.slice(0, start) + token + value.slice(end));
          requestAnimationFrame(() => {
            if (target.current !== area) return;
            area.focus({ preventScroll: true });
            area.setSelectionRange(start + token.length, start + token.length);
          });
        }}
      >
        <option value="" disabled>
          插入变量
        </option>
        {names.length > 0 && (
          <optgroup label="全局变量">
            {names.map((name) => (
              <option key={name} value={"var." + name}>
                {name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="内置变量">
          {Object.entries(promptFields).map(([key, label]) =>
            (key === "omo.default" && !builtin) ||
            key === "omo.modelCore" ||
            (key === "omo.coreRef" && !core) ? null : (
              <option key={key} value={key}>
                {label} · {key}
              </option>
            ),
          )}
        </optgroup>
      </select>
      <Help name="变量用法">
        {
          "在光标处插入变量，选中的内容会被替换。保存时保留变量，每次请求按实际模型和会话展开。\n\n如需沿用完整的内置提示词，可将正文替换为 {{omo.default}}，再追加要求。自定义值在「全局变量」中管理。未知变量保留原文。"
        }
      </Help>
    </span>
  );
}

export function VariablesDialog({
  variables,
  busy,
  error,
  save,
  close,
}: {
  variables?: Record<string, string>;
  busy: boolean;
  error: string;
  save: (op: Op) => void;
  close: () => void;
}) {
  const [rows, setRows] = React.useState(() => Object.entries(variables ?? {}));
  const [validation, setValidation] = React.useState("");
  const update = (index: number, key: string, value: string) => {
    const next = rows.slice();
    next[index] = [key, value];
    setRows(next);
    setValidation("");
  };
  return (
    <Dialog title="全局变量" busy={busy} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            save(variableChange(rows));
          } catch (err) {
            setValidation((err as Error).message);
          }
        }}
      >
        <div className="omo-dialog-body">
          <p className="omo-muted">
            {
              "在智能体和分类提示词中用 {{var.project}} 引用名为 project 的值。变量保存在当前 DSH 配置中，引用时会发送给模型。请勿填写密钥或密码。"
            }
          </p>
          {rows.map(([key, value], i) => (
            <div className="omo-variable" key={i}>
              <input
                className="omo-input"
                aria-label={"变量名 " + (i + 1)}
                required
                maxLength={64}
                placeholder="变量名"
                value={key}
                onChange={(e) => update(i, e.target.value, value)}
              />
              <textarea
                className="omo-input"
                aria-label={"变量值 " + (i + 1)}
                rows={2}
                placeholder="变量值"
                value={value}
                onChange={(e) => update(i, key, e.target.value)}
              />
              <button
                className="omo-button omo-delete"
                type="button"
                onClick={() => {
                  setRows(rows.filter((_, n) => n !== i));
                  setValidation("");
                }}
              >
                删除
              </button>
            </div>
          ))}
          <button
            type="button"
            className="omo-button"
            data-initial
            onClick={() => update(rows.length, "", "")}
          >
            添加变量
          </button>
        </div>
        {(validation || error) && (
          <div role="alert" className="omo-error">
            {validation || error}
          </div>
        )}
        <footer>
          <button
            type="button"
            className="omo-button"
            disabled={busy}
            onClick={close}
          >
            取消
          </button>
          <button
            type="submit"
            className="omo-button omo-primary"
            disabled={busy}
          >
            保存
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
