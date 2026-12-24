# 待验收功能分组 · 0.6.2

[一对一验收清单](../FEATURE_CHECKLIST.md) 中尚未勾选的 112 项按后续工作分组，每个编号只出现一次。部分能力目前只覆盖了特定场景，原生能力限制和验证记录见[实测记录](NATIVE_VERIFICATION.md)。

## 模型请求参数（20 项）

DSH 的逐请求类型接口没有这些独立选项。V35 的编译检查可以在宿主升级时提示字段变化。

| 编号 | 对应功能 |
|---|---|
| CONFIG-054 | `agents.*.top_p` |
| CONFIG-065 | `agents.*.thinking` |
| CONFIG-067 | `agents.*.textVerbosity` |
| CONFIG-068 | `agents.*.providerOptions` |
| CONFIG-071 | `agents.*.thinking.type` |
| CONFIG-072 | `agents.*.thinking.budgetTokens` |
| CONFIG-087 | `categories.*.top_p` |
| CONFIG-089 | `categories.*.provider_options` |
| CONFIG-091 | `categories.*.thinking` |
| CONFIG-093 | `categories.*.textVerbosity` |
| CONFIG-100 | `categories.*.thinking.type` |
| CONFIG-101 | `categories.*.thinking.budgetTokens` |
| CONFIG-156 | `fallback_models.*.top_p` |
| CONFIG-158 | `fallback_models.*.thinking` |
| CONFIG-159 | `fallback_models.*.thinking.type` |
| CONFIG-160 | `fallback_models.*.thinking.budgetTokens` |
| CONFIG-277 | `fallback_models.entry.top_p` |
| CONFIG-279 | `fallback_models.entry.provider_options` |
| CONFIG-282 | `fallback_models.entry.thinking` |
| CONFIG-283 | `fallback_models.entry.textVerbosity` |

## 任务树、工具与子代理（19 项）

原生任务树会把部分失败和取消合并到已完成。后台超时与结果保留见 V49。团队负责人缺失处理见 V57。会话消失、非活跃任务过期和跨会话任务列表仍待完整验证。并发和深度由 DSH 决定。

| 编号 | 对应功能 |
|---|---|
| DSH-003 | `内置插件复用与依赖` |
| DSH-017 | `完成/失败/取消` |
| FEATURE-001 | `team-mode` |
| FEATURE-002 | `background-agent` |
| FEATURE-018 | `claude-tasks` |
| FEATURE-019 | `task-toast-manager` |
| CONFIG-001 | `new_task_system_enabled` |
| CONFIG-026 | `background_task` |
| CONFIG-033 | `team_mode` |
| CONFIG-041 | `sisyphus` |
| CONFIG-106 | `background_task.providerConcurrency` |
| CONFIG-107 | `background_task.modelConcurrency` |
| CONFIG-109 | `background_task.maxLiveDescendantsPerRoot` |
| CONFIG-112 | `background_task.taskTtlMs` |
| CONFIG-113 | `background_task.sessionGoneTimeoutMs` |
| CONFIG-150 | `experimental.disable_live_parent_wake_routing` |
| CONFIG-224 | `sisyphus.task_list_id` |
| CONFIG-226 | `sisyphus.tasks` |
| CONFIG-265 | `team_mode.mailbox_poll_interval_ms` |

## 终端和布局（15 项）

当前 Windows 终端的完整交互和关闭测试未通过，见 V17。tmux 布局与独立 TUI 的等效性仍需核对。

| 编号 | 对应功能 |
|---|---|
| TOOL-014 | `interactive_bash` |
| HOOK-021 | `interactive-bash-session` |
| FEATURE-004 | `tmux-subagent` |
| FEATURE-022 | `tui-sidebar` |
| CONFIG-039 | `tmux` |
| CONFIG-040 | `tui` |
| CONFIG-239 | `tmux.enabled` |
| CONFIG-240 | `tmux.layout` |
| CONFIG-241 | `tmux.main_pane_size` |
| CONFIG-242 | `tmux.main_pane_min_width` |
| CONFIG-243 | `tmux.agent_pane_min_width` |
| CONFIG-244 | `tmux.isolation` |
| CONFIG-245 | `tui.enabled` |
| CONFIG-246 | `tui.sidebar` |
| CONFIG-256 | `team_mode.tmux_visualization` |

## 扩展与外部服务（34 项）

已有回环通知和本机 MCP 场景。仍需核对授权、凭据隔离、扩展加载、消息回复及浏览器和搜索服务。

| 编号 | 对应功能 |
|---|---|
| TOOL-012 | `skill_mcp` |
| FEATURE-006 | `skill-mcp-manager` |
| FEATURE-008 | `mcp-oauth` |
| FEATURE-009 | `claude-code-agent-loader` |
| FEATURE-010 | `claude-code-mcp-loader` |
| FEATURE-017 | `claude-code-command-loader` |
| FEATURE-020 | `claude-code-session-state` |
| HOOK-028 | `claude-code-hooks` |
| CONFIG-011 | `mcp_env_allowlist` |
| CONFIG-017 | `claude_code` |
| CONFIG-030 | `openclaw` |
| CONFIG-037 | `browser_automation_engine` |
| CONFIG-038 | `websearch` |
| CONFIG-119 | `browser_automation_engine.playwright_mcp_args` |
| CONFIG-120 | `claude_code.mcp` |
| CONFIG-121 | `claude_code.commands` |
| CONFIG-122 | `claude_code.skills` |
| CONFIG-123 | `claude_code.agents` |
| CONFIG-124 | `claude_code.hooks` |
| CONFIG-125 | `claude_code.plugins` |
| CONFIG-126 | `claude_code.plugins_override` |
| CONFIG-127 | `claude_code.anthropic_provider` |
| CONFIG-193 | `openclaw.discordBotToken` |
| CONFIG-194 | `openclaw.discordChannelId` |
| CONFIG-195 | `openclaw.discordMention` |
| CONFIG-196 | `openclaw.authorizedDiscordUserIds` |
| CONFIG-197 | `openclaw.telegramBotToken` |
| CONFIG-198 | `openclaw.telegramChatId` |
| CONFIG-199 | `openclaw.pollIntervalMs` |
| CONFIG-200 | `openclaw.rateLimitPerMinute` |
| CONFIG-201 | `openclaw.maxMessageLength` |
| CONFIG-202 | `openclaw.includePrefix` |
| CONFIG-205 | `openclaw.replyListener` |
| CONFIG-248 | `websearch.provider` |

## 待补齐的工具与事件（14 项）

继续补齐审查、通知、上下文、命令处理和工具保护的运行分支，逐项复测停用路径。

| 编号 | 对应功能 |
|---|---|
| FEATURE-003 | `btw-side` |
| HOOK-002 | `session-notification` |
| HOOK-015 | `auto-update-checker` |
| HOOK-016 | `ast-grep-sg-provision` |
| HOOK-017 | `startup-toast` |
| HOOK-053 | `fsync-skip-warning` |
| HOOK-057 | `context-injector-messages-transform` |
| CONFIG-013 | `telemetry` |
| CONFIG-020 | `experimental` |
| CONFIG-021 | `auto_update` |
| CONFIG-028 | `notification` |
| CONFIG-144 | `experimental.plugin_load_timeout_ms` |
| CONFIG-145 | `experimental.safe_hook_creation` |
| CONFIG-183 | `notification.force_enable` |

## 角色与模型配置（10 项）

角色用途与颜色见 V58。仍需验证能力目录、语言与额外默认构建角色。原生模型和凭据由 DSH 管理。

| 编号 | 对应功能 |
|---|---|
| CONFIG-018 | `sisyphus_agent` |
| CONFIG-029 | `model_capabilities` |
| CONFIG-031 | `i18n` |
| CONFIG-099 | `categories.*.warn_unavailable` |
| CONFIG-167 | `i18n.locale` |
| CONFIG-168 | `model_capabilities.*.enabled` |
| CONFIG-169 | `model_capabilities.*.auto_refresh_on_start` |
| CONFIG-170 | `model_capabilities.*.refresh_timeout_ms` |
| CONFIG-171 | `model_capabilities.*.source_url` |
| CONFIG-219 | `sisyphus_agent.default_builder_enabled` |
