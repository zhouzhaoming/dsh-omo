// Build the pinned language server tool only inside a disposable test home.
// It is not an OMO bundle dependency and is never installed in a DSH profile.
import { build } from "esbuild";
import { join, resolve, basename } from "node:path";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";

const packages = join(resolve(process.argv[2]), "packages");
const home = resolve(process.argv[3]);
if (
  !/^dsh-omo-qa-services-[0-9a-f]{8}$/.test(basename(home)) ||
  resolve(tmpdir(), basename(home)) !== home
)
  throw Error("Expected a disposable service profile");
const entry = join(packages, "lsp-tools-mcp/src/cli.ts");
if (!existsSync(entry))
  throw Error(
    "Supply a pinned OmO source checkout with packages/lsp-tools-mcp",
  );
await build({
  entryPoints: [entry],
  platform: "node",
  target: "node22",
  bundle: true,
  format: "esm",
  outfile: join(home, "lsp.mjs"),
  plugins: [
    {
      name: "lsp-source",
      setup(b) {
        b.onResolve(
          { filter: /^@oh-my-opencode\/(lsp-core|mcp-stdio-core)(\/|$)/ },
          (args) => {
            const [, pkg, ...path] = args.path.split("/");
            return {
              path: join(
                packages,
                pkg,
                "src",
                (path.join("/") || "index") + ".ts",
              ),
            };
          },
        );
      },
    },
  ],
});
