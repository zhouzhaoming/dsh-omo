import type { ToolDefinition } from "@deepseek-ai/dsh-tools";
import { z } from "zod";
import {
  computeLineHash,
  parseLineRef,
  applyHashlineEditsWithReport,
  normalizeHashlineEdits,
  HASHLINE_EDIT_DESCRIPTION,
} from "@dsh-omo/upstream";

const line = z.object({
  number: z.number().int().positive(),
  text: z.string(),
});
const windowSchema = z.object({
  offset: z.number().int().positive(),
  totalLines: z.number().int().nonnegative(),
  lines: z.array(line),
});
type Window = z.infer<typeof windowSchema>;
const editSchema = z
  .object({
    op: z.enum(["replace", "prepend", "append"]),
    pos: z.string().optional(),
    end: z.string().optional(),
    lines: z.union([z.string(), z.array(z.string()), z.null()]),
  })
  .strict();
const request = z
  .object({
    file_path: z.string().trim().min(1),
    edits: z.array(editSchema).min(1),
    sandbox_permissions: z.string().optional(),
    justification: z.string().optional(),
  })
  .strict();
const incomplete = (s: string) =>
  /\.\.\. \(line truncated to \d+ chars\)$/.test(s) || /[\r\n]/.test(s);
const ref = (n: number, text: string) => n + "#" + computeLineHash(n, text);

// Preserve the native read envelope, footer and UI metadata. Never substitute
// raw tool values into text that a DSH policy has already changed or redacted.
export function enhanceRead(body: string, raw: unknown) {
  const found = windowSchema.safeParse(raw);
  if (!found.success || !found.data.lines.length) return body;
  const rows = found.data.lines;
  const header = "\n<type>file</type>\n<content>\n";
  const index = body.indexOf(header);
  if (index < 0 || !body.startsWith("<path>")) return body;
  const start = index + header.length;
  const original = rows.map((row) => row.number + ": " + row.text).join("\n");
  if (!body.startsWith(original + "\n\n(", start)) return body;
  const anchored = rows
    .map(({ number, text }) =>
      incomplete(text) ? number + ": " + text : ref(number, text) + "|" + text,
    )
    .join("\n");
  return body.slice(0, start) + anchored + body.slice(start + original.length);
}

// Only the last successful DSH window for a path is eligible. No filesystem
// reads or writes occur here. Both host authorization and the recorded diff
// see the exact same literal replacement that the standard edit tool receives.
export class HashlineReads {
  private readonly windows = new Map<string, Window>();
  observe(path: unknown, value: unknown, body: string) {
    if (typeof path !== "string") return;
    this.windows.delete(path);
    const result = windowSchema.safeParse(value);
    if (!result.success || body.length > 512 * 1024) return;
    const { lines, offset, totalLines } = result.data;
    if (
      !lines.length ||
      offset + lines.length - 1 > totalLines ||
      lines.some((l, i) => l.number !== i + offset || incomplete(l.text))
    )
      return;
    const shown = lines
      .map(({ number, text }) => ref(number, text) + "|" + text)
      .join("\n");
    if (!body.includes("\n<content>\n" + shown + "\n\n(")) return;
    if (this.windows.size >= 16)
      this.windows.delete(this.windows.keys().next().value!);
    this.windows.set(path, result.data);
  }
  forget() {
    this.windows.clear();
  }
  translate(data: Record<string, unknown>) {
    if (!Object.hasOwn(data, "edits")) return;
    const parsed = request.safeParse(data);
    if (!parsed.success || parsed.data.file_path !== data.file_path)
      throw Error(
        "Use file_path and edits only. Do not combine LINE#ID with literal edit or file operations.",
      );
    const { edits, ...args } = parsed.data;
    const w = this.windows.get(args.file_path);
    if (!w)
      throw Error(
        "Read this exact file path first. Use a window without truncated lines.",
      );
    const end = w.offset + w.lines.length - 1;
    const anchor = (id: string) => {
      const { line, hash } = parseLineRef(id);
      const n = line - w.offset + 1;
      const row = w.lines[n - 1];
      if (!row)
        throw Error(
          "Anchor is outside the last read window. Re-read all affected lines.",
        );
      if (computeLineHash(line, row.text) !== hash)
        throw Error(
          "LINE#ID mismatch. Re-read before editing. Current anchor: " +
            ref(line, row.text),
        );
      // The hash seed for punctuation depends on its absolute line number.
      // Validate that number first, then map to the local view for OmO.
      return ref(n, row.text);
    };
    const operations = normalizeHashlineEdits(edits).map((e) => {
      if (
        !e.pos &&
        ((e.op === "prepend" && w.offset !== 1) ||
          (e.op === "append" && end !== w.totalLines))
      )
        throw Error("Read the file boundary before an unanchored insertion.");
      return {
        ...e,
        ...(e.pos ? { pos: anchor(e.pos) } : {}),
        ...(e.end ? { end: anchor(e.end) } : {}),
      };
    });
    const old = w.lines.map((l) => l.text).join("\n");
    if (!old) throw Error("Empty window. Read adjacent lines or use write.");
    const after = applyHashlineEditsWithReport(old, operations).content;
    if (after === old) throw Error("No changes. Re-read the file.");
    // Include one adjacent delimiter when a range vanishes. The native tool
    // refuses ambiguous matches and owns newline encoding and version checks.
    const prefix = w.offset > 1 ? "\n" : "";
    const suffix = end < w.totalLines ? "\n" : "";
    const removed =
      after === "" &&
      operations.some(
        (e) => e.op === "replace" && Array.isArray(e.lines) && !e.lines.length,
      );
    const before = prefix + old + suffix;
    const updated = removed
      ? prefix && suffix
        ? "\n"
        : ""
      : prefix + after + suffix;
    return { ...args, ...literalRange(before, updated) };
  }
}

// Limit replay cost for large reads. Keep complete adjacent lines and let
// the native unique-match and stale-file checks reject ambiguous edits.
function literalRange(before: string, after: string) {
  if (before.length > 2048) {
    const a = before.split("\n"),
      b = after.split("\n");
    let start = 0,
      end = 0;
    while (start < Math.min(a.length, b.length) && a[start] === b[start])
      start++;
    while (
      end < Math.min(a.length, b.length) - start &&
      a.at(-1 - end) === b.at(-1 - end)
    )
      end++;
    start = Math.max(0, start - 2);
    end = Math.max(0, end - 2);
    const slice = (lines: string[]) =>
      (start ? "\n" : "") +
      lines.slice(start, lines.length - end).join("\n") +
      (end ? "\n" : "");
    const old = slice(a);
    if (old && before.indexOf(old) === before.lastIndexOf(old))
      return { old_string: old, new_string: slice(b) };
  }
  return { old_string: before, new_string: after };
}

export function hashlineTool(
  native: ToolDefinition,
  reads: HashlineReads,
): ToolDefinition {
  const schema = native.parameters as any;
  const description = HASHLINE_EDIT_DESCRIPTION.split("FILE MODES:")[0].replace(
    " (also creates missing files)",
    "",
  );
  return {
    ...native,
    description:
      native.description +
      "\nAlternatively provide file_path and edits instead of old_string/new_string. Read all affected lines in ONE window first. Use write for new files. No file deletion or rename.\n" +
      description,
    parameters: {
      ...schema,
      required: (schema.required ?? []).filter(
        (k: string) => k !== "old_string" && k !== "new_string",
      ),
      properties: {
        ...schema.properties,
        edits: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["op", "lines"],
            properties: {
              op: { type: "string", enum: ["replace", "append", "prepend"] },
              pos: { type: "string" },
              end: { type: "string" },
              lines: {
                anyOf: [
                  { type: "string" },
                  { type: "array", items: { type: "string" } },
                  { type: "null" },
                ],
              },
            },
          },
        },
      },
    },
    presentCall(args: any) {
      return typeof args?.old_string === "string" &&
        typeof args?.new_string === "string"
        ? native.presentCall?.(args)
        : undefined;
    },
    async execute(args: any, exec) {
      if (Object.hasOwn(args, "edits")) {
        // Only valid model calls converted BEFORE approval may reach edit.
        // Show the exact validation error for rejected raw input.
        reads.translate(args);
        throw Error(
          "LINE#ID must be submitted as an individual model edit call. Re-read the file.",
        );
      }
      if (
        typeof args.old_string !== "string" ||
        typeof args.new_string !== "string"
      )
        throw Error("Use old_string and new_string, or supply edits.");
      return native.execute(args, exec);
    },
  };
}
