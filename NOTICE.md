# License, upstream attribution and modifications

**dsh-omo is a modified port of oh-my-openagent.** The project, including its DSH-specific changes, is licensed under the [Sustainable Use License 1.0](LICENSE) (SPDX `SUL-1.0`).

This project adapts the plugin portion of [code-yeongyu/oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent/tree/47bb0e9d769837029f81b6f54f094d7c3ff85bdd), previously named oh-my-opencode. The source snapshot is commit `47bb0e9d769837029f81b6f54f094d7c3ff85bdd`, release 5.1.164. The upstream [Sustainable Use License 1.0](LICENSE.upstream.md) and original notices apply to the upstream material. Third-party dependencies retain their respective licenses.

The source distribution retains the selected upstream TypeScript and Markdown files in `src/upstream/vendor`. The build resolves upstream workspace imports, replaces text import attributes with a Markdown loader, bundles prompt factories and command definitions, and generates preview text for DSH. The runtime scope, settings, role and category mappings, tool guards, subagent controls and interface target DeepSeek Harness 0.3.0-rc.4 and later. The DSH integration is maintained separately from both upstream projects.

The build keeps a subset of the pinned utility and model modules. DSH owns the model list. The port wraps the default role bodies with shared instructions where the upstream model core was used. Model-specific execution and Ultrawork presets are replaced with DSH guidance. The original common category texts are retained. The port adds localized previews and request-time variables to the editable prompt templates. The DSH integration instructions describe structured subagent calls and native completion notices.

The skill adapter registers named templates and metadata through DSH's skill service. The input adapter uses the pinned question label helper, shell quoting and non-interactive Git environment before tool approval. Ambiguous labels and command-specific permission rules keep their original inputs.

The task integration uses OmO's task-system prompt switch, the Todo format and legacy reader guidance with DSH's native tools. The plan alias uses the pinned plan context builder and task prompt helper. DSH supplies the active model and reasoning effort. Sisyphus keeps its role when the model changes.

OpenClaw notifications use the pinned gateway resolver, URL validation, event aliases and instruction interpolation. DSH executes a configured program with separate arguments through its own tool permissions. The build omits the original shell launcher, external reply daemon and filesystem registry.

Team mode uses the pinned team-core name normalizer, schemas, member eligibility rules, team validator and status injector text. The DSH adapter uses the native root session as lead, adapts the shared-task tool arguments and maps member activities and shutdown requests to DSH subagents, messages and storage domains.

The build extracts reminder constants and leaves planning, storage and file access to DSH. Monitoring reuses the pinned line decoder, filter, batcher, ring buffer, status hook and envelope with DSH job ownership, output events and inbox delivery. Fallback uses the upstream model error classifier and native DSH model selection. Hephaestus uses its original role body across model providers. Task examples in reminders use DSH's subagent tool name. The bundle reuses the pinned think-mode detector, Git prompt injection and background loop detector. It extracts the shell read warning and patterns for DSH, extends them to PowerShell, and removes the reference to hash anchors from that warning.

The optional tool cap uses the pinned tool-registry-trimming implementation with upstream global logging removed. Child supervision uses observable DSH activity timestamps. Duplicate tool recovery adapts OmO's normalized input matching to DSH surface replacement and native token metering.

DSH supplies the Plan review, approval history and Goal lifecycle. The adapter correlates native tool calls and results within each session and restores the execution role after approval. Atlas uses the approved plan in the current session. Momus reviews supplied drafts through native subagents.

The DSH adapter uses the pinned OmO hashline-core transformations, project rule matching, frontmatter parsing and injection text. DSH owns file operations, native session metadata and policy decisions.

## picomatch 4.0.7

The MIT License (MIT)

Copyright (c) 2017-present, Jon Schlinkert.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

This port removes file-based plan tracking, the upstream command loader and unused plan templates. It retains the refactor, remove-ai-slops, handoff and hyperplan command templates. DSH handles /goal and the adapter handles /stop-continuation.

The DSH bridge reuses the pinned OmO compaction context prompt, bounded TaskHistory formatter, and background poller decisions. The build substitutes DSH status and interruption callbacks for OpenCode I/O. Clocks are transient. DSH retains the native session history and issues all summary requests.

The media adapter uses the pinned look_at argument checks, MIME helpers and prompt builder with native DSH file tools, attachments and child activation. The over-limit adapter uses the original parser, threshold constants and target calculation. DSH owns all durable pruning and summarization.

The DSH port adds mandatory native ULW review assignments. It reuses the pinned comment-checker edit predicate, patch extraction and process protocol via DSH subprocess. The optional external comment-checker executable is not redistributed.

The DSH bridge maps OmO role mode and color overrides to the existing role selector and uses DSH section replacement when resuming a disabled role. Team-lead cleanup reconciles DSH session metadata without deleting native sessions or transcripts.

Version 0.7.0 bundles the pinned lsp-tools-mcp CLI, lsp-core and mcp-stdio-core. The build removes Codex configuration discovery and install decisions and limits the read-only catalog. The DSH MCP client handles scoped connections. Browser binaries and Playwright MCP are external dependencies.

## @noble/hashes 1.8.0

The MIT License (MIT)

Copyright (c) 2022 Paul Miller (https://paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the “Software”), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
