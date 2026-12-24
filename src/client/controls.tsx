import * as React from "react";
import { highlightVariables } from "./variable-hover";

export const controlStyles = `
.omo-code-area{position:relative;min-width:0}
.omo-code-area textarea{display:block}
.omo-code-area>div{position:absolute;inset:1px;box-sizing:border-box;overflow:hidden;pointer-events:none;user-select:none;color:transparent;white-space:pre-wrap;overflow-wrap:break-word;font:inherit;font-weight:400;line-height:1.6;padding:7px 10px}
.omo-token{border-radius:4px;color:var(--dsw-alias-text-brand,#235ecc);background:rgba(66,127,252,.16);cursor:help}
.omo-code-area .omo-token{color:transparent;background:rgba(66,127,252,.19)}
.omo-page .omo-value-tip pre{background:rgba(66,127,252,.12);color:var(--dsw-alias-text-brand,#235ecc);font-weight:550;border-left:3px solid currentColor}
.omo-value-tip{position:fixed;inset:auto;margin:0;padding:12px 15px;width:min(415px,calc(100vw - 20px));max-height:min(360px,45vh);box-sizing:border-box;overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere;user-select:text;background:var(--dsw-alias-surface-primary,#fff);color:var(--dsw-alias-text-primary,#20242b);border:1px solid var(--dsw-alias-border-secondary,#dde1e7);border-radius:10px;box-shadow:0 5px 26px #12234222;font-size:13px;line-height:1.6}
.omo-value-tip strong{color:var(--dsw-alias-text-brand,#3570d7)}
.omo-value-tip small{display:block;margin:8px 0 3px;opacity:.75}
.omo-value-tip pre{font:inherit;background:var(--dsw-alias-surface-secondary,#eff1f3);padding:7px 9px;border-radius:6px;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.omo-editable{grid-template-columns:minmax(155px,calc((100% - 12px) / 3)) minmax(0,1fr) auto}
.omo-row .omo-title,.omo-caption{display:flex;align-items:center;gap:6px}
.omo-prompt-heading{justify-content:space-between;flex-wrap:wrap;margin-bottom:8px}
.omo-prompt-heading h3{margin:0;overflow-wrap:anywhere}
.omo-caption .omo-insert{width:105px;padding:5px 8px}
.omo-field>.omo-caption>.omo-caption{margin-left:auto}
.omo-variable{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) auto;align-items:center;gap:8px}
.omo-variable textarea{resize:vertical}
@media(max-width:520px){.omo-variable{grid-template-columns:minmax(0,1fr) auto}.omo-variable textarea{grid-row:2;grid-column:1/-1}}
.omo-row .omo-title strong,.omo-row .omo-muted,.omo-dialog h3,.omo-dialog p{overflow-wrap:anywhere}
.omo-row .omo-muted{margin-top:3px}
.omo-controls{display:flex;align-items:center;gap:8px}
.omo-button.omo-primary{background:var(--dsw-alias-text-brand,#366fe0);border-color:transparent;color:white;padding-inline:18px}
.omo-button.omo-primary:hover,.omo-button.omo-danger:hover{filter:brightness(.94)}
.omo-button.omo-delete{color:var(--dsw-alias-text-danger,#ba3b39);border-color:transparent}
.omo-button.omo-danger{background:#bd3531;color:white;border-color:transparent}
.omo-help{display:inline-flex;align-items:center}
.omo-help>button,.omo-close{border:0;background:none;padding:2px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:inherit;opacity:.65;border-radius:5px}
.omo-help>button:hover,.omo-help>button[aria-expanded=true],.omo-close:hover{opacity:1;color:var(--dsw-alias-text-brand,#3570d7)}
.omo-help [popover]{position:fixed;inset:auto;margin:0;box-sizing:border-box;max-width:calc(100vw - 24px);color:var(--dsw-alias-text-primary,#1c2331);background:var(--dsw-alias-surface-primary,#fff);border:1px solid var(--dsw-alias-border-secondary,#dde1e7);border-radius:10px;padding:12px 14px;box-shadow:0 5px 26px #12234222;white-space:pre-wrap;overflow:auto;overflow-wrap:anywhere;line-height:1.65;font-size:13px;font-weight:400;text-align:left;overscroll-behavior:contain;user-select:text;cursor:text}
.omo-help [popover] strong{display:block;margin-bottom:6px;font-weight:600}
dialog.omo-dialog{position:fixed;inset:0;padding:0;box-sizing:border-box;margin:auto;width:min(650px,calc(100vw - 32px));max-height:calc(100dvh - 48px);color:var(--dsw-alias-text-primary,#20242b);background:var(--dsw-alias-surface-primary,#fff);border:1px solid var(--dsw-alias-border-secondary,#dde1e7);border-radius:14px;box-shadow:0 16px 56px #0a152c28;overflow:hidden;font-size:13px;line-height:1.5}
dialog.omo-dialog::backdrop{background:rgba(20,30,49,.36)}
dialog.omo-dialog[open]{display:flex;flex-direction:column}
dialog.omo-confirm{width:min(430px,calc(100vw - 32px))}
.omo-dialog header,.omo-dialog footer{display:flex;align-items:center;padding:16px 22px;gap:10px;flex-shrink:0}
.omo-dialog header{justify-content:space-between;border-bottom:1px solid var(--dsw-alias-border-secondary,#e5e8ef)}
.omo-dialog h3{font-size:16px;margin:0;font-weight:600}
.omo-dialog p{line-height:1.7;margin:0}
.omo-dialog footer{justify-content:end;border-top:1px solid var(--dsw-alias-border-secondary,#e5e8ef)}
.omo-dialog form{display:flex;flex-direction:column;min-height:0}
.omo-dialog-body{display:grid;grid-template-columns:minmax(0,1fr);padding:18px 22px;gap:15px;overflow-y:auto;overscroll-behavior:contain}
.omo-dialog-body .omo-fields{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.omo-dialog-body label,.omo-dialog-body .omo-field{min-width:0;display:grid;gap:6px;font-weight:500}
.omo-dialog-body .omo-input,.omo-dialog-body .omo-select,.omo-dialog-body .omo-textarea{font-weight:400;box-sizing:border-box}
.omo-dialog-body input:read-only:not([type=checkbox]){background:var(--dsw-alias-surface-secondary,#f3f6f9)}
.omo-dialog-body .omo-textarea{min-height:120px;height:clamp(130px,23vh,300px)}
.omo-dialog-body .omo-translation{min-height:72px;height:82px}
.omo-dialog-body details>summary,.omo-original>summary{cursor:pointer}
.omo-dialog-body details[open]>summary{margin-bottom:8px}
.omo-dialog-body label.omo-checkbox{display:flex;align-items:center;gap:7px}
.omo-dialog-body input[type=checkbox]{accent-color:var(--dsw-alias-text-brand,#3570d7)}
.omo-dialog footer .omo-reset{margin-right:auto}
.omo-dialog .omo-error{margin:0;padding:8px 22px;max-height:16vh;overflow:auto;overflow-wrap:anywhere}
.omo-original{margin-bottom:14px;border:1px solid var(--dsw-alias-border-secondary,#dde1e7);border-radius:9px;overflow:hidden}
.omo-original>summary{padding:11px 14px;font-weight:500}
.omo-original-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:0 14px 10px}
.omo-language{display:flex;align-items:center;gap:2px;border-radius:8px;background:var(--dsw-alias-surface-secondary,#eff1f3);padding:3px}
.omo-language button{font:inherit;background:transparent;border:0;border-radius:6px;color:inherit;padding:4px 16px;cursor:pointer}
.omo-language button[aria-selected=true]{font-weight:550;color:var(--dsw-alias-text-brand,#3570d7);background:var(--dsw-alias-surface-primary,#fff);box-shadow:0 1px 4px #17213214}
.omo-original pre{font:inherit;line-height:1.7;border-top:1px solid var(--dsw-alias-border-secondary,#dde1e7);margin:0;padding:14px;white-space:pre-wrap;user-select:text;overflow-wrap:anywhere;max-height:42vh;overflow:auto;overscroll-behavior:contain;tab-size:2}
.omo-page:has(dialog[open]){overflow:hidden}
@media(max-width:740px){.omo-row{grid-template-columns:minmax(0,1fr) minmax(0,1.35fr)}.omo-editable{grid-template-columns:minmax(0,1fr) auto}.omo-editable .omo-model{grid-column:1/-1;grid-row:2}.omo-controls{grid-column:2;grid-row:1}.omo-dialog header,.omo-dialog footer,.omo-dialog-body{padding:14px 16px}}
@media(max-width:480px){.omo-dialog-body .omo-fields{grid-template-columns:minmax(0,1fr)}.omo-dialog footer{gap:4px}.omo-controls{gap:2px}.omo-page .omo-button{padding:6px 8px}.omo-row:not(.omo-editable){grid-template-columns:minmax(0,1fr)}}
`;

export function Dialog({
  title,
  busy,
  small,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  small?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const element = React.useRef<HTMLDialogElement>(null);
  const id = React.useId();
  React.useLayoutEffect(() => {
    const dlg = element.current!;
    dlg.showModal();
    dlg
      .querySelector<HTMLElement>("[data-initial]")
      ?.focus({ preventScroll: true });
    return () => dlg.close();
  }, []);
  return (
    <dialog
      ref={element}
      aria-labelledby={id}
      className={"omo-dialog" + (small ? " omo-confirm" : "")}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h3 id={id}>{title}</h3>
        <button
          type="button"
          className="omo-close"
          aria-label="关闭"
          disabled={busy}
          onClick={onClose}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 20 20"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M5 5l10 10M5 15L15 5" />
          </svg>
        </button>
      </header>
      {children}
    </dialog>
  );
}

// Use the browser top layer so that long help text can be scrolled inside a modal too.
let hidePrevious: (() => void) | undefined;
export function Help({
  name,
  children,
  wide = false,
}: {
  name: string;
  children: string;
  wide?: boolean;
}) {
  const target = React.useRef<HTMLButtonElement>(null);
  const bubble = React.useRef<HTMLSpanElement>(null);
  const id = React.useId();
  const [shown, setShown] = React.useState(false);
  const timer = React.useRef<number>(undefined);
  const stay = () => window.clearTimeout(timer.current);
  const hide = () => {
    stay();
    setShown(false);
  };
  const leave = () => {
    stay();
    timer.current = window.setTimeout(hide, 210);
  };
  const show = () => {
    stay();
    setShown(true);
  };
  React.useLayoutEffect(() => {
    const button = target.current!,
      box = bubble.current!;
    if (!shown) return;
    hidePrevious?.();
    hidePrevious = hide;
    box.showPopover();
    const place = () => {
      const rect = button.getBoundingClientRect();
      const maxW = window.innerWidth,
        maxH = window.innerHeight;
      const right = maxW - rect.right,
        left = rect.left;
      const side = Math.max(right, left) >= (wide ? 380 : 300);
      const below = maxH - rect.bottom >= rect.top;
      const space = side
        ? maxH - 28
        : (below ? maxH - rect.bottom : rect.top) - 22;
      box.style.width =
        Math.min(
          wide ? 515 : 320,
          side ? Math.max(right, left) - 24 : maxW - 24,
        ) + "px";
      box.style.maxHeight =
        Math.min(wide ? 520 : 220, Math.max(space, 80)) + "px";
      const x = side
        ? right >= left
          ? rect.right + 8
          : left - box.offsetWidth - 8
        : Math.max(12, Math.min(rect.left - 14, maxW - box.offsetWidth - 12));
      const y = side
        ? rect.top - 12
        : below
          ? rect.bottom + 8
          : rect.top - box.offsetHeight - 8;
      box.style.left = x + "px";
      box.style.top =
        Math.max(12, Math.min(y, maxH - box.offsetHeight - 12)) + "px";
    };
    place();
    const outside = (e: Event) => {
      if (
        e.target instanceof Node &&
        !box.contains(e.target) &&
        !button.contains(e.target)
      )
        hide();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        hide();
      } else if (
        document.activeElement === button &&
        ["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(e.key)
      ) {
        e.preventDefault();
        box.scrollBy(
          0,
          (e.key.endsWith("Down") ? 1 : -1) *
            (e.key.startsWith("Page") ? box.clientHeight - 20 : 42),
        );
      }
    };
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", outside, true);
    document.addEventListener("keydown", key, true);
    return () => {
      stay();
      if (hidePrevious === hide) hidePrevious = undefined;
      box.hidePopover();
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", outside, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [shown, children, wide]);
  return (
    <span className="omo-help" onMouseEnter={show} onMouseLeave={leave}>
      <button
        ref={target}
        type="button"
        aria-label={name}
        aria-describedby={shown ? id : undefined}
        aria-expanded={shown}
        onFocus={show}
        onBlur={leave}
        onClick={show}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8.1" />
          <path d="M7.7 7.6a2.35 2.35 0 0 1 4.68.25c0 1.95-2.38 1.97-2.38 3.5m0 2.5v.1" />
        </svg>
      </button>
      <span
        role="tooltip"
        id={id}
        ref={bubble}
        popover="manual"
        onMouseEnter={stay}
        onMouseLeave={leave}
        onMouseDown={(e) => e.preventDefault()}
      >
        {wide && <strong>{name}</strong>}
        {highlightVariables(children)}
      </span>
    </span>
  );
}

export function Original({
  source,
  zh,
  roleId,
}: {
  source: string;
  zh?: string;
  roleId: string;
}) {
  const [chinese, setChinese] = React.useState(false);
  const id = React.useId();
  return (
    <details className="omo-original">
      <summary>查看原始提示词</summary>
      <div className="omo-original-bar">
        <div
          role="tablist"
          className="omo-language"
          aria-label="原始提示词语言"
        >
          {["英文", "中文"].map((label, i) => {
            const selected = chinese === !!i;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={selected}
                id={id + i}
                aria-controls={id}
                tabIndex={selected ? 0 : -1}
                onClick={() => setChinese(!!i)}
                onKeyDown={(e) => {
                  if (
                    !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const to =
                    e.key === "Home"
                      ? false
                      : e.key === "End"
                        ? true
                        : !chinese;
                  setChinese(to);
                  document.getElementById(id + Number(to))?.focus();
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
        <span className="omo-muted">
          仅供查看，切换语言不会修改运行时提示词。
        </span>
      </div>
      <pre
        key={roleId + chinese}
        id={id}
        tabIndex={0}
        role="tabpanel"
        aria-labelledby={id + Number(chinese)}
        lang={chinese ? "zh-CN" : "en"}
      >
        {highlightVariables(
          !source
            ? "尚未设置原始提示词。"
            : chinese
              ? zh || "尚未提供中文译文，可在自定义智能体设置中填写。"
              : source,
        )}
      </pre>
    </details>
  );
}
