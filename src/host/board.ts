import { z } from "zod";
import type { ToolDefinition, ToolRunContext } from "@deepseek-ai/dsh-tools";
import { defineDomain, domainTable } from "@deepseek-ai/dsh-storage-domain";

// Only the OmO-specific annotations are stored here. The host owns task IDs,
// revisions, permissions, owners, dependency resolution, deletion and history.
const annotations = z.object({
  thread_id: z.string().optional(),
  active_form: z.string().optional(),
  repo_url: z.string().optional(),
  parent_id: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  blocks: z.array(z.string()).optional(),
});
type Annotations = z.infer<typeof annotations>;
export const boardDomain = defineDomain({
  name: "dsh_omo_task_fields",
  version: 1,
  tables: {
    fields: domainTable<string, Annotations>(
      annotations as z.ZodType<Annotations>,
    ),
  },
});
interface Table {
  get(key: string): Annotations | undefined;
  put(key: string, value: Annotations): Promise<void>;
  update(
    key: string,
    transform: (current: Annotations) => Annotations,
  ): Promise<Annotations>;
  delete(key: string): Promise<boolean>;
}
interface Row {
  id: string;
  subject: string;
  status: string;
  blockedBy: string[];
}
interface Board {
  listTasks(agent: unknown): Row[];
  getTask(agent: unknown, id: string): Row;
  isEnabled(agent: unknown): boolean;
}
const extraFields = {
  active_form: {
    type: "string",
    description: "Present continuous description of the work.",
  },
  repo_url: { type: "string", description: "Repository URL for this task." },
  parent_id: {
    type: "string",
    description: "Optional logical parent task ID.",
  },
  metadata: {
    type: "object",
    additionalProperties: true,
    description: "Extra task fields. On edit, null removes a key.",
  },
};
const idList = { type: "array", items: { type: "string" } };
const returned = {
  ...extraFields,
  thread_id: { type: "string" },
  blocks: idList,
};
const updateFields = {
  ...extraFields,
  add_blocks: {
    ...idList,
    description:
      "Append references to tasks this work blocks. Set blocked_by on the dependent task to enforce readiness.",
  },
  add_blocked_by: {
    ...idList,
    description:
      "Append dependencies using set_dependencies instead of replacing blocked_by.",
  },
};
const createFields = {
  ...extraFields,
  blocks: {
    ...idList,
    description:
      "References to tasks this work blocks. DSH enforces the dependent task's blocked_by.",
  },
};
type Args = Record<string, unknown>;
type Page = { tasks: Row[]; nextCursor?: number };
function extendRow(schema: any) {
  return { ...schema, properties: { ...schema.properties, ...returned } };
}
function updated(old: Annotations, delta: Annotations) {
  const fields = { ...old, ...delta };
  if (delta.blocks)
    fields.blocks = [...new Set([...(old?.blocks ?? []), ...delta.blocks])];
  if (delta.metadata)
    fields.metadata = Object.fromEntries(
      Object.entries({ ...old.metadata, ...delta.metadata }).filter(
        ([, v]) => v !== null,
      ),
    );
  return fields;
}
const ids = z.array(z.string());
export function extendBoardTool(
  native: ToolDefinition,
  table: Table,
  board: Board,
  rootOf: (agent: unknown) => { id: string },
): ToolDefinition {
  const list = native.name === "team_task_list",
    create = native.name === "team_task_create",
    update = native.name === "team_task_update";
  const original = native.parameters as any;
  const output = native.output.schema as any;
  const schema = list
    ? {
        ...output,
        properties: {
          ...output.properties,
          tasks: {
            ...output.properties.tasks,
            items: extendRow(output.properties.tasks.items),
          },
        },
      }
    : extendRow(output);
  const fields = create ? createFields : update ? updateFields : {};
  return {
    ...native,
    description:
      native.description +
      (list
        ? " Without status, list only active tasks with unresolved blockers. Supply status=completed to review completed tasks."
        : update
          ? " Use edit to merge annotations. Read the latest revision first."
          : ""),
    parameters: {
      ...original,
      properties: { ...original.properties, ...fields },
      ...(create
        ? {
            required: (original.required ?? []).filter(
              (k: string) => k !== "description",
            ),
          }
        : {}),
    },
    output: { ...native.output, schema },
    async execute(input: unknown, exec: ToolRunContext) {
      const caller = exec.agent;
      if (!caller || !board.isEnabled(caller))
        throw Error("The DSH shared task board is not active.");
      const root = rootOf(caller).id;
      const key = (id: string) => JSON.stringify([root, id]);
      const view = (task: Row) => ({ ...task, ...table.get(key(task.id)) });
      const args = { ...(input as Args) };
      if (list) {
        if (args.status !== undefined) {
          const result = (await native.execute(args, exec)) as Page;
          return { ...result, tasks: result.tasks.map(view) };
        }
        // Let DSH validate paging and apply owner/readiness filters. Skip completed
        // rows before applying the exposed cursor so a full page stays reachable.
        const cursor = args.cursor ?? 0,
          limit = args.limit ?? 50;
        if (
          typeof cursor !== "number" ||
          !Number.isSafeInteger(cursor) ||
          cursor < 0 ||
          typeof limit !== "number" ||
          !Number.isSafeInteger(limit) ||
          limit < 1 ||
          limit > 100
        )
          throw Error("Invalid DSH task cursor or limit.");
        const active: Row[] = [];
        let offset = 0;
        while (true) {
          exec.signal.throwIfAborted();
          const page = (await native.execute(
            { ...args, cursor: offset, limit: 100 },
            exec,
          )) as Page;
          active.push(
            ...page.tasks.filter(
              (t) => t.status !== "completed" && t.status !== "deleted",
            ),
          );
          if (page.nextCursor === undefined || active.length > cursor + limit)
            break;
          if (page.nextCursor <= offset)
            throw Error("The DSH task cursor did not advance.");
          offset = page.nextCursor;
        }
        const complete = new Set(
          board
            .listTasks(caller)
            .filter((t) => t.status === "completed")
            .map((t) => t.id),
        );
        return {
          tasks: active.slice(cursor, cursor + limit).map((t) => ({
            ...view(t),
            blockedBy: t.blockedBy.filter((id) => !complete.has(id)),
          })),
          ...(active.length > cursor + limit
            ? { nextCursor: cursor + limit }
            : {}),
        };
      }
      if (!create && !update)
        return view((await native.execute(args, exec)) as Row);
      const extensions: Args = {};
      for (const name of Object.keys(fields)) {
        if (Object.hasOwn(args, name)) {
          extensions[name] = args[name];
          delete args[name];
        }
      }
      if (create) {
        args.description ??= args.subject;
        extensions.thread_id = caller.id;
      } else {
        const { add_blocked_by, add_blocks, ...edit } = extensions;
        if (add_blocks !== undefined) extensions.blocks = ids.parse(add_blocks);
        if (
          (Object.keys(edit).length || add_blocks !== undefined) &&
          args.action !== "edit"
        )
          throw Error("Task annotations require an edit action.");
        if (add_blocked_by !== undefined) {
          if (
            args.action !== "set_dependencies" ||
            args.blocked_by !== undefined
          )
            throw Error("Use add_blocked_by alone with set_dependencies.");
          const current = board.getTask(caller, z.string().parse(args.task_id));
          args.blocked_by = [
            ...new Set([...current.blockedBy, ...ids.parse(add_blocked_by)]),
          ];
        }
        if (
          args.action === "edit" &&
          Object.keys(extensions).length &&
          args.subject === undefined &&
          args.description === undefined &&
          args.write_scopes === undefined
        ) {
          // Keep metadata-only changes subject to native authorization and CAS.
          args.subject = board.getTask(
            caller,
            z.string().parse(args.task_id),
          ).subject;
        }
      }
      const delta = annotations.parse(extensions);
      const task = (await native.execute(args, exec)) as Row;
      const storeKey = key(task.id);
      try {
        if (task.status === "deleted") await table.delete(storeKey);
        else if (create) await table.put(storeKey, delta);
        else if (Object.keys(delta).length) {
          if (table.get(storeKey))
            await table.update(storeKey, (old) => updated(old, delta));
          else await table.put(storeKey, updated({}, delta));
        }
      } catch {
        throw Error(
          "DSH already recorded " +
            task.id +
            ". Its extra fields could not be saved. Inspect the task before retrying.",
        );
      }
      return view(task);
    },
  };
}
