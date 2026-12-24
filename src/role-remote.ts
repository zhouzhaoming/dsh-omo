import type { TypertRemoteContribution } from "@deepseek-ai/dsh-typert-protocol";

// A picker selection is a session operation, not a submitted chat command.
// The agent lookup uses DSH's own session resolution and access controls.
const text = {
  mode: "strict",
  typeSymbol: "dsh-omo#roleSelectionText",
  create: () => ({
    parse(value: unknown) {
      if (typeof value !== "string") throw new TypeError("Expected string");
      return value;
    },
  }),
} as const;

export const roleRemote = {
  package: "dsh-omo",
  descriptors: [
    {
      id: "dsh-omo#omoRole/select",
      service: "omoRole",
      namespace: "omoRole",
      method: "select",
      invocation: { kind: "direct" },
      scope: { context: "agent", wire: "agentId" },
      parameters: [
        {
          name: "agent",
          wire: "agentId",
          source: "lookup",
          lookup: "agent",
          codec: {
            ...text,
            typeSymbol: "@deepseek-ai/dsh-session/types#SessionId",
          },
        },
        { name: "expected", wire: "expected", source: "json", codec: text },
        { name: "target", wire: "target", source: "json", codec: text },
      ],
      result: { mode: "src-json" },
    },
  ],
} as const satisfies TypertRemoteContribution;
