// Test-only observer and legacy read tool for the two isolated profiles.
import { defineTool } from "@deepseek-ai/dsh-tools";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
export const name = "dsh-omo-skill-probe";
export const inject = ["skills", "agents", "tools"];
export function apply(ctx) {
  const home = process.env.DSH_HOME;
  if (home && /^dsh-omo-qa-work-[a-f0-9]{8}$/.test(basename(home))) {
    const once = new WeakSet();
    ctx.on("agent/pre-step", async ({ agent, signal }, next) => {
      const result = await next();
      if (
        agent.session.header.parentSession ||
        once.has(agent) ||
        result.kind !== "enter"
      )
        return result;
      once.add(agent);
      const op = process.env.OMO_QA_ATLAS;
      if (op === "REOPEN") return result;
      if (op === "SWITCH")
        await ctx
          .get("workingDirectory")
          .set(agent, join(home, "work", "alternate"), signal);
      const id = op === "SWITCH" ? "TREE" : op;
      const cmd =
        op === "STOPNOW"
          ? "/stop-continuation"
          : "/ulw-execute OMO_TEST_WORK_" +
            id +
            (id === "CHECKOUT"
              ? " --worktree qa"
              : id === "TREE"
                ? " --worktree ."
                : id === "BADTREE"
                  ? " --worktree no-test-checkout"
                  : "");
      const done = await ctx.get("commands").execute(agent, cmd, [], signal);
      if ((done?.result.kind === "success") === (op === "BADTREE"))
        throw Error(
          "Unexpected work command result " + JSON.stringify(done?.result),
        );
      await writeFile(
        join(home, "probe-" + op + ".json"),
        JSON.stringify({ id: agent.id, kind: done.result.kind }),
      );
      return result;
    });
    return;
  }
  if (home && /^dsh-omo-qa-atlas-[a-f0-9]{8}$/.test(basename(home))) {
    const once = new WeakSet();
    ctx.on("agent/pre-step", async ({ agent, signal }, next) => {
      const result = await next();
      if (
        agent.session.header.parentSession ||
        once.has(agent) ||
        result.kind !== "enter"
      )
        return result;
      once.add(agent);
      const id = process.env.OMO_QA_ATLAS;
      if (id === "TITLEUSER")
        ctx.get("sessionTitle").rename(agent.session, "Pinned QA title");
      if (
        !/^(?:COMMIT|NOCOMMIT|APPROVE|REJECT|MISSING|DOUBLE|DISABLE|BG[A-Z]+)$/.test(
          id,
        )
      )
        return result;
      const done = await ctx
        .get("commands")
        .execute(agent, "/ulw-execute OMO_TEST_AUDIT_" + id, [], signal);
      if (done?.result.kind !== "success")
        throw Error("Native Atlas plan command failed " + done?.result.text);
      return result;
    });
    return;
  }
  if (home && /^dsh-omo-qa-workflow-[a-f0-9]{8}$/.test(basename(home))) {
    ctx.tools.register(
      defineTool({
        name: "todo_read",
        host: "independent",
        description: "QA legacy read",
        parameters: {},
        output: {
          schema: { type: "string" },
          render: (_args, value) => [{ type: "text", text: value }],
        },
        async execute() {
          return "QA_LEGACY_READER";
        },
      }),
    );
    return;
  }
  if (!home || !/^dsh-omo-qa-skills-[a-f0-9]{8}$/.test(basename(home)))
    throw Error("Expected an isolated skill fixture.");
  ctx.on("agent/pre-step", async ({ agent, signal }, next) => {
    const result = await next();
    const skill = await ctx.skills.get("qa-check", {
      scope: agent,
      cwd: agent.session.header.cwd,
      signal,
    });
    if (skill?.provider === "dsh-omo" && skill.content === "QA_GESTURE_BODY") {
      const {
        argumentHint,
        license,
        compatibility,
        source,
        allowedTools,
        agent: role,
        model,
      } = skill.metadata ?? {};
      await writeFile(
        join(home, "meta-" + agent.id + ".json"),
        JSON.stringify({
          argumentHint,
          license,
          compatibility,
          source,
          allowedTools,
          role,
          model,
        }),
      );
    }
    return result;
  });
}
