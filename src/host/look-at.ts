import { randomUUID } from "node:crypto";
import { basename, extname } from "node:path";
import { ToolCallId, type ContentBlock } from "@deepseek-ai/dsh-llm";
import {
  defineTool,
  type ToolBatchInput,
  type ToolBatchResult,
} from "@deepseek-ai/dsh-tools";
import {
  normalizeLookAt,
  validateLookAt,
  buildLookAtPrompt,
  inferMimeTypeFromBase64,
  extractBase64Data,
  LOOK_AT_DESCRIPTION,
} from "@dsh-omo/upstream";

type Agent = NonNullable<ToolBatchInput["agent"]> & {
  ctx: { tools: { execute(input: ToolBatchInput): Promise<ToolBatchResult> } };
};
type Image = Extract<ContentBlock, { type: "image" }>;
type Input =
  | { type: "text"; text: string }
  | (Image & { encodedBytes: number })
  | { type: "image"; data: string; mediaType: string; name: string };
interface Attachments {
  imageLimits: {
    maxImagesPerMessage: number;
    maxMessageImageBytes: number;
    mediaTypes: readonly string[];
  };
  admitPromptContent(input: Input[]): Promise<ContentBlock[]>;
}
const renderable = /\.(?:docx?|odt|xlsx?|ods|pptx?|odp|pdf)$/i;
interface Rendered {
  images?: { page?: number; sheet?: string; range?: string }[];
}

async function run(
  agent: Agent,
  signal: AbortSignal,
  name: string,
  args: unknown,
  id = ToolCallId("omo-" + randomUUID()),
) {
  signal.throwIfAborted();
  const { results } = await agent.ctx.tools.execute({
    agent,
    signal,
    calls: [{ type: "tool-call", id, name, arguments: JSON.stringify(args) }],
  });
  signal.throwIfAborted();
  const result = results[0]?.result;
  if (!result || result.isError) {
    const reason = result?.content?.find(
      (b: ContentBlock) => b.type === "text",
    );
    throw Error(reason?.type === "text" ? reason.text : "DSH refused " + name);
  }
  return result;
}

// The public subagent schema accepts text only. Keep references private to
// one authorized nested invocation. The model never supplies attachment IDs.
export class VisualDelegation {
  private readonly waiting = new Map<
    string,
    { parent: Agent; parts: ContentBlock[] }
  >();
  take(parent: Agent, id: string) {
    const item = this.waiting.get(id);
    if (!item || item.parent !== parent) return;
    this.waiting.delete(id);
    return item.parts;
  }
  tool(
    parent: Agent,
    store: Attachments,
    available: (name: string) => boolean,
    canLoadOffice: () => boolean,
  ) {
    return defineTool({
      name: "look_at",
      description:
        LOOK_AT_DESCRIPTION +
        " Use DSH images, JSON, PDF or Office documents. Prefer selected pages or sheet ranges for large files. Delegates to Multimodal-Looker.",
      parameters: {
        file_path: { type: "string" },
        file_paths: { type: "array", items: { type: "string" } },
        image_data: { type: "string" },
        image_data_list: { type: "array", items: { type: "string" } },
        pages: {
          type: "array",
          items: { type: "integer" },
          description: "One-based document pages or slides.",
        },
        sheet: { type: "string", description: "Exact worksheet name." },
        range: { type: "string", description: "A1 range within sheet." },
        dpi: {
          type: "integer",
          description: "Document render resolution, 24–600.",
        },
        goal: { type: "string", required: true },
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            text: { type: "string", required: true },
            sessionId: { type: "string", required: true },
          },
        },
        render: (_args, value) => [{ type: "text", text: value.text }],
        presentationMeta: (_args, value) => ({
          sessionId: value.sessionId,
          taskId: value.sessionId,
          agent: "multimodal-looker",
        }),
      },
      isConcurrencySafe: () => true,
      execute: async (raw, exec) => {
        const args = normalizeLookAt(raw);
        const error = validateLookAt(args);
        if (error) throw Error(error);
        if (!available("subagent")) throw Error("当前会话不可委派子任务。");
        const input: Input[] = [],
          labels: { filename: string }[] = [],
          locations: string[] = [];
        const paths = args.file_paths ?? [],
          encoded = args.image_data_list ?? [];
        const limits = store.imageLimits;
        if (paths.length + encoded.length > limits.maxImagesPerMessage)
          throw Error("输入数量超过 DSH 单条消息的限制。");
        const read = async (name: string, args: unknown) => {
          if (!available(name)) throw Error("DSH 工具不可用或已停用：" + name);
          return run(parent, exec.signal, name, args);
        };
        const { pages, sheet, range, dpi } = raw;
        const documents = paths.filter((path) => renderable.test(path));
        if (
          !documents.length &&
          [pages, sheet, range, dpi].some((v) => v !== undefined)
        )
          throw Error("渲染参数仅适用于 Office 文件或 PDF。");
        if (
          documents.length &&
          !available("document_render") &&
          canLoadOffice() &&
          available("skill")
        )
          await read("skill", { name: "office" });
        for (const file of paths) {
          const extension = extname(file).toLowerCase();
          const filename = basename(file);
          if (extension === ".json") {
            const output = await read("read", { file_path: file });
            const text = output.content
              .flatMap((b: ContentBlock) => (b.type === "text" ? [b.text] : []))
              .join("\n");
            if (!text) throw Error("DSH 未返回可读的 JSON 内容。");
            input.push({
              type: "text",
              text: "Attached JSON file (" + filename + "):\n\n" + text,
            });
            labels.push({ filename });
            continue;
          }
          const document = renderable.test(file);
          const output = document
            ? await read("document_render", {
                input: file,
                pages,
                sheet,
                range,
                dpi,
              })
            : await read("read_image", { file_path: file });
          const imgs = output.content.filter(
            (b: ContentBlock): b is Image => b.type === "image",
          );
          if (!imgs.length) throw Error("DSH 未返回可用的图像。");
          if (
            input.length + imgs.length + encoded.length >
            limits.maxImagesPerMessage
          )
            throw Error(
              "渲染图片超过 DSH 单条消息的限制，请缩小页码或表格区域。",
            );
          for (const [i, img] of imgs.entries()) {
            input.push({ ...img, encodedBytes: img.attachment.bytes });
            const source = document
              ? (output.value as Rendered)?.images?.[i]
              : undefined;
            const location = source?.page
              ? "page " + source.page
              : [source?.sheet, source?.range].filter(Boolean).join(" ");
            labels.push({ filename });
            if (location)
              locations.push(
                "Attachment " + labels.length + " " + JSON.stringify(location),
              );
          }
        }
        for (const [i, source] of encoded.entries()) {
          const mediaType = inferMimeTypeFromBase64(source);
          if (!limits.mediaTypes.includes(mediaType))
            throw Error("DSH 不支持此图像格式。");
          const data = extractBase64Data(source);
          const filename = "image-" + (i + 1) + "." + mediaType.split("/")[1];
          input.push({ type: "image", name: filename, data, mediaType });
          labels.push({ filename });
        }
        if (!input.length) throw Error("缺少输入文件或图像。");
        exec.signal.throwIfAborted();
        const parts = await store.admitPromptContent(input);
        const prompt = [
          buildLookAtPrompt(args.goal, labels),
          ...locations,
        ].join("\n");
        const id = ToolCallId("omo-" + randomUUID());
        this.waiting.set(id, { parent, parts });
        try {
          const child = await run(
            parent,
            exec.signal,
            "subagent",
            {
              subagent_type: "multimodal-looker",
              description: args.goal.slice(0, 100),
              prompt,
              run_in_background: false,
            },
            id,
          );
          const value = child.value as { session_id?: string; output?: string };
          if (!value.session_id || !value.output)
            throw Error("子代理未返回原生会话结果。");
          const result = JSON.parse(value.output);
          if (result.stopReason !== "completed")
            throw Error("Multimodal-Looker: " + String(result.stopReason));
          const blocks = Array.isArray(result.output)
            ? result.output
            : result.output?.content;
          const text =
            typeof result.output === "string"
              ? result.output
              : blocks
                  ?.filter((b: ContentBlock) => b.type === "text")
                  .map((b: { text: string }) => b.text)
                  .join("\n");
          if (!text?.trim()) throw Error("Multimodal-Looker 未返回文本结果。");
          return { text, sessionId: value.session_id };
        } finally {
          this.waiting.delete(id);
        }
      },
    });
  }
}
