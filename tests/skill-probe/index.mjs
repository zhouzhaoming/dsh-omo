// Test-only observer and legacy read tool for the two isolated profiles.
import { defineTool } from "@deepseek-ai/dsh-tools";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
export const name = "dsh-omo-skill-probe";
export const inject = ["skills", "agents", "tools", "commands"];
export function apply(ctx) {
  const home = process.env.DSH_HOME;
  if (home && /^dsh-omo-qa-search-[a-f0-9]{8}$/.test(basename(home))) {
    ctx.get("web").registerSearchProvider({
      id: "qa-search",
      available: () => true,
      async search({ query }) {
        if (query === "qa-auth")
          throw Error("DeepSeek API error (HTTP 401): Authentication Fails");
        return {
          sources: [{ title: "QA search", url: "https://example.org/" }],
          truncated: false,
        };
      },
    });
    ctx.on("agent/pre-step", async ({ agent, signal }, next) => {
      const result = await next();
      const catalog = async (scope) =>
        (await ctx.skills.list({ scope }))
          .filter((s) => s.provider === "dsh-omo")
          .map((s) => s.name)
          .sort();
      await writeFile(
        join(home, "catalog-" + agent.id + ".json"),
        JSON.stringify({
          global: await catalog(undefined),
          scoped: await catalog(agent),
          servers: ctx
            .get("mcpManager")
            .list()
            .filter((s) => s.configured)
            .map((s) => s.name),
          status: (await ctx.commands.execute(agent, "/omo status", [], signal))
            .result,
        }),
      );
      return result;
    });
    return;
  }
  if (home && /^dsh-omo-qa-atlas-[a-f0-9]{8}$/.test(basename(home))) {
    const once = new WeakSet();
    ctx.on("agent/pre-step", async ({ agent }, next) => {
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
