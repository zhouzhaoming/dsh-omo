# Run against a local Python fixture in a disposable DSH home.
[CmdletBinding()]
param(
  [string]$Bundle = (Get-Location).Path,
  [string]$TestHome = (Join-Path ([System.IO.Path]::GetTempPath()) ("dsh-omo-qa-" + [guid]::NewGuid().ToString("N"))),
  [switch]$ReuseFixture,
  [switch]$ExtraOnly,
  [switch]$RemindersOnly,
  [switch]$GoalsOnly,
  [switch]$WritingOnly
)
$ErrorActionPreference = 'Stop'
$oldHome = $env:DSH_HOME
$oldKey = $env:DSH_OMO_SMOKE_KEY
$fixture = $null
$source = (Get-Item -LiteralPath $Bundle).FullName
$dir = [System.IO.Path]::GetFullPath($TestHome)
if (-not $dir.StartsWith([System.IO.Path]::GetTempPath(),[StringComparison]::OrdinalIgnoreCase) -or (Split-Path -Leaf $dir) -notlike 'dsh-omo-qa-*') { throw 'Expected a dedicated temporary DSH home.' }
$work = Join-Path $dir ('work-' + [guid]::NewGuid().ToString('N').Substring(0,8))
$profileName = 'omo-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$patch = Join-Path $PSScriptRoot 'native-fixture.yml'
try {
  $env:DSH_HOME = $dir
  $env:DSH_OMO_SMOKE_KEY = 'local-only-no-token'
  New-Item -ItemType Directory -Path "$work\src\host","$work\.omo\plans" -Force | Out-Null
  Set-Content -LiteralPath "$work\src\config.ts" -Value 'export const MAIN_ROLES = []'
  Set-Content -LiteralPath "$work\src\host\fixture.ts" -Value 'export const fixture = true'
  Set-Content -LiteralPath "$work\src\host\AGENTS.md" -Value 'OMO_PROJECT_AGENTS'
  Set-Content -LiteralPath "$work\src\host\README.md" -Value 'OMO_PROJECT_README'
  [System.IO.File]::WriteAllBytes("$work\fixture-pixel.png",[Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='))
  Set-Content -LiteralPath "$work\fixture-edit.txt" -Value 'OMO_BEFORE'
  Set-Content -LiteralPath "$work\fixture-guard.txt" -Value 'PRESERVE'
  Set-Content -LiteralPath "$work\fixture-read.txt" -Value 'ORIGINAL_CONTENT'
  New-Item -ItemType Directory -Path "$work\.omo\notepads\test" -Force | Out-Null
  Set-Content -LiteralPath "$work\.omo\notepads\test\learnings.md" -Value 'PRESERVE'
  New-Item -ItemType Directory -Path "$work\.dsh\skills\debugging" -Force | Out-Null
  Set-Content -LiteralPath "$work\.dsh\skills\debugging\SKILL.md" -Value @(
    '---'
    'name: debugging'
    'description: Native DSH fixture'
    '---'
    'OMO_NATIVE_SKILL'
  ) -Encoding utf8
  if (-not $ReuseFixture) {
    if (Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue) { throw 'The local fixture port 18733 is already in use.' }
    $fixture = Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"' + $PSScriptRoot + '\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
    Start-Sleep -Seconds 1
    if ($fixture.HasExited) { throw 'Cannot start fixture.py.' }
  }
  dsh --profile $profileName --from-default-profile headless --dump-config | Out-Null
  if ($LASTEXITCODE) {throw 'Failed to initialize the isolated profile.'}
  dsh plugin --profile $profileName add $source | Out-Null
  if ($LASTEXITCODE) {throw 'Bundle installation failed.'}
  $cases = @('GLOB','GREP','EDIT','EDIT_ERROR','NOTEPAD_DENY','UNREAD_WRITE','READ_WRITE','GOAL_CREATE','GOAL_GET','PLANNER_ALLOW','PLANNER_DENY','DELEGATE','ATLAS','MODEL_CATEGORY','INVALID','TODO','FALLBACK','AUTO_OFF','SKILL_DEBUGGING','HEPHAESTUS_BLOCKED','DISABLED_KEYWORD','DISABLED_HOOK','EXPANSION_FILTER','MODEL_CHAIN')
  $cases += 'EXPANSION_EMPTY'
  if ($ExtraOnly) { $cases = @() }
  $cases += 'DUPLICATE'
  $cases += @('PERMISSIONS','PERMISSION_MENTION','REMINDERS','NO_REMINDERS','MCP_JSON')
  $cases += @('HEPHAESTUS_OVERRIDE','SISYPHUS_DISABLED','DENIED_PROVIDER','LIMITED','ROLE_CATEGORY','BUDGET','ROTATE','EMPTY','FALLBACK_OPTIONS','PROJECT','JOB_OUTPUT','JOB_CANCEL','IMAGE','MCP_GROUP','MCP_RESTRICTED','MCP_NATIVE','MCP_CHILD','MCP_ERR')
  if ($RemindersOnly) { $cases = @('SIDEBAR','REMINDERS','NO_REMINDERS') }
  if ($GoalsOnly) { $cases = @('POLICY_SIMPLE','GOAL_CREATE','POLICY_ULW','POLICY_DECLINE','GOAL_GET','POLICY_DISABLED','AUTO_OFF') }
  if ($WritingOnly) {
    foreach ($name in 'a','b','c') { Set-Content -LiteralPath (Join-Path $work ($name + '.md')) -Value ('# ' + $name) }
    $cases = @('DELIVERY_TINY','WRITER_ALIAS','WRITER_REPORT','WRITER_DISABLED','WRITER_CUSTOM','DELIVERY_LOCAL','DELIVERY_EXISTING','DELIVERY_FILTER','DELIVERY_SCOPE','DELIVERY_SOLO','DELIVERY_OFFLINE','DELIVERY_CHECK')
  }
  $mcp = (Join-Path $PSScriptRoot 'mcp-fixture.mjs').Replace('\','/').Replace("'","''")
  $node = (Get-Command node.exe).Source.Replace('\','/').Replace("'","''")
  Push-Location -LiteralPath $work
  try {
    foreach ($tag in $cases) {
      $role = if ($tag -like 'PLANNER*') { 'prometheus' } elseif ($tag -eq 'AUTO_OFF') { 'off' } elseif ($tag -eq 'ATLAS') { 'atlas' } else { 'sisyphus' }
      if ($tag -like 'HEPHAESTUS_*') { $role = 'hephaestus' }
      if ($tag -eq 'MCP_NATIVE') { $role = 'off' }
      $message = if ($tag -eq 'GOAL_GET' -or $tag -eq 'AUTO_OFF') { "ulw OMO_TEST_$tag" } else { "OMO_TEST_$tag" }
      if ($tag -in @('DISABLED_KEYWORD','DISABLED_HOOK','EXPANSION_FILTER','EXPANSION_EMPTY')) { $message = "ulw OMO_TEST_$tag" }
      if ($tag -eq 'SIDEBAR') { $message = 'OMO_TEST_SIDEBAR 左侧插件隐藏后重启为什么重新显示？用 debugging 和 review-work 核对。' }
      if ($tag -eq 'POLICY_SIMPLE') { $message = 'OMO_TEST_POLICY_SIMPLE 解释一下这个函数。' }
      if ($tag -eq 'GOAL_CREATE') { $message = 'OMO_TEST_GOAL_CREATE 请创建 Goal 并验证结果。' }
      if ($tag -eq 'POLICY_ULW') { $message = 'ulw OMO_TEST_POLICY_ULW 分阶段重构模块并跟踪验证。' }
      if ($tag -eq 'POLICY_DECLINE') { $message = 'ulw OMO_TEST_POLICY_DECLINE 并行分析这个仓库，不要创建 Goal。' }
      if ($tag -eq 'PERMISSION_MENTION') { $message = '@oracle OMO_TEST_PERMISSION_MENTION' }
      if ($tag -like 'WRITER_*') { $message = "@writer OMO_TEST_$tag 编写 ulw 使用说明" }
      if ($tag -eq 'WRITER_REPORT') { $message = 'OMO_TEST_WRITER_REPORT 先调研，再写成报告保存到 report.md' }
      if ($tag -eq 'DELIVERY_LOCAL') { $message = 'OMO_TEST_DELIVERY_LOCAL 读取当前目录的三份文档，合并生成 V2.md。不要联网。' }
      if ($tag -eq 'DELIVERY_EXISTING') { $message = 'OMO_TEST_DELIVERY_EXISTING 读取当前目录的三份文档，合并生成 V2.md。不要联网。' }
      if ($tag -eq 'DELIVERY_TINY') { $message = 'OMO_TEST_DELIVERY_TINY 读取当前目录的三份 Markdown 文档，合并生成 V3.md。限 300 字。' }
      if ($tag -eq 'DELIVERY_FILTER') { $message = 'OMO_TEST_DELIVERY_FILTER 从本地大量文档筛选相关章节并核对官方资料，汇总为报告。' }
      if ($tag -eq 'DELIVERY_SCOPE') { $message = 'OMO_TEST_DELIVERY_SCOPE 只修改指定的文件。' }
      if ($tag -eq 'DELIVERY_SOLO') { $message = 'OMO_TEST_DELIVERY_SOLO 不要调用任何子代理。' }
      if ($tag -eq 'DELIVERY_OFFLINE') { $message = 'OMO_TEST_DELIVERY_OFFLINE 只使用本地资料，禁止联网。' }
      if ($tag -eq 'DELIVERY_CHECK') { $message = 'OMO_TEST_DELIVERY_CHECK 修复代码并验证结果。' }
      @(
        if ($tag -like 'MCP_*') {
          '- insert:'
          '    - id: mcp-manager'
          "      name: '@deepseek-ai/dsh-mcp-manager'"
          '      config:'
          '        servers:'
          foreach ($server in 'websearch','context7','grep_app','lsp') {
            "          $($server):"
            '            transport: stdio'
            "            command: '$node'"
            "            args: ['$mcp', '$server']"
          }
        }
        if ($tag -eq 'PROJECT') {
          '- id: agent-instructions'
          '  config:'
          '    maxBytes: 65536'
          '    instructionFileCandidates: [AGENTS.md, CLAUDE.md, README.md]'
        }
        '- id: llm-retry'
        '  disabled: true'
        '- id: dsh-omo'
        '  config:'
        "    defaultRole: $role"
        if ($tag -notin @('GOAL_CREATE','GOAL_GET','POLICY_SIMPLE','POLICY_DECLINE','POLICY_DISABLED')) { '    goal: false' }
        if ($tag -eq 'POLICY_DISABLED') { '    goalTools: false' }
        '    maxGoalRounds: 1'
        '    runtimeFallback: true'
        if ($tag -eq 'NO_REMINDERS') { '    disabledHooks: [category-skill-reminder, agent-usage-reminder]' }
        if ($tag -eq 'FALLBACK_OPTIONS') { '    retryStatuses: [503]' }
        if ($tag -eq 'LIMITED') { '    allowedTaskProviders: []' }
        if ($tag -eq 'ROLE_CATEGORY') { '    allowedTaskProviders: [omo-fixture]' }
        if ($tag -eq 'DENIED_PROVIDER') { '    disabledProviders: [omo-fixture]' }
        if ($tag -in @('MCP_RESTRICTED','MCP_NATIVE')) { '    disabledMcps: [context7, lsp]' }
        if ($tag -eq 'DISABLED_KEYWORD') { '    disabledKeywords: [ultrawork]' }
        if ($tag -eq 'DISABLED_HOOK') { '    disabledHooks: [keyword-detector]' }
        if ($tag -eq 'EXPANSION_FILTER') { '    enabledExpansions: [team]' }
        if ($tag -eq 'EXPANSION_EMPTY') { '    enabledExpansions: []' }
        '    roles:'
        if ($tag -eq 'WRITER_CUSTOM') { '      writer: {prompt: OMO_CUSTOM_AUTHOR, model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}}' }
        if ($tag -eq 'HEPHAESTUS_BLOCKED') { '      hephaestus: {allowNonGptModel: false}' }
        if ($tag -eq 'HEPHAESTUS_OVERRIDE') {
          '      hephaestus:'
          '        allowNonGptModel: true'
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'
        }
        '      prometheus:'
        '        promptAppend: OMO_PLAN_APPEND'
        '      sisyphus:'
        if ($tag -like 'PERMISSION*') {
          "        permission: {edit: deny, bash: {'Write-Output *': deny}, webfetch: deny, task: deny, glob: deny, grep: ask, read: allow}"
        }
        if ($tag -eq 'SISYPHUS_DISABLED') { '        disabled: true' }
        if ($tag -eq 'MODEL_CHAIN') {
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: impossible}'
          '        models: [{provider: omo-fixture, model: omo-think, reasoningEffort: high}]'
        } else {
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'
        }
        if ($tag -eq 'FALLBACK_OPTIONS') {
          '        temperature: 0.13'
          '        maxTokens: 2801'
          '        fallbackModels: [{provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium, temperature: 0.39, maxTokens: 2321}]'
        } else {
          '        fallbackModels: [{provider: omo-fixture, model: omo-fixture}]'
        }
        '      oracle:'
        if ($tag -eq 'ROLE_CATEGORY') {
          '        category: quick'
        } elseif ($tag -eq 'ROTATE') {
          '        models: [{provider: omo-fixture, model: omo-think, reasoningEffort: low},{provider: omo-fixture, model: omo-think, reasoningEffort: high}]'
          '        distribution: roundRobin'
        } else {
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'
        }
        if ($tag -eq 'IMAGE') {
          '      multimodal-looker:'
          '        model: {provider: omo-fixture, model: omo-fixture}'
        }
        '    categories:'
        if ($WritingOnly) {
          '      writing:'
          '        model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}'
          if ($tag -eq 'WRITER_DISABLED') { '        disabled: true' }
          if ($tag -eq 'WRITER_ALIAS') { "        prompt: '{{omo.default}} QA_WRITING {{model.id}} {{category.id}}'" }
        }
        '      quick:'
        '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'
        if ($tag -in @('ROLE_CATEGORY','BUDGET')) {
          '        temperature: 0.27'
          '        maxTokens: 1777'
          '        maxPromptTokens: 12'
          '        prompt: OMO_LIMITED_TEXT example content for the limited prompt. OMO_END_OF_CONTEXT'
        }
      ) | Set-Content -LiteralPath "$work\case.yml" -Encoding utf8
      $lines = dsh --profile $profileName --patch $patch --patch "$work\case.yml" --json --permission-mode workspace-write --approval-policy never $message 2> "$work\$tag.err"
      $code = $LASTEXITCODE
      $events = $lines | ForEach-Object { if ($_.StartsWith('{')) { ConvertFrom-Json -InputObject $_ } }
      $last = ($events | Where-Object type -EQ 'final' | Select-Object -Last 1).reason.kind
      $id = ($events | Where-Object type -EQ 'session' | Select-Object -First 1).sessionId
      Write-Output "$tag $last ($code) $id"
      if (-not $id -or $last -ne 'completed' -or $code -ne 0) { throw "DSH did not finish $tag." }
      if (Test-Path 'never-write.txt') { throw 'A denied write reached the workspace.' }
      if (Select-String -Path "$work\$tag.err" -SimpleMatch 'did not activate' -Quiet) { throw "DSH plugin failed to activate during $tag." }
    }
    if (-not $ExtraOnly -and -not $RemindersOnly -and -not $GoalsOnly -and -not $WritingOnly) {
    if (Test-Path 'omo-test-deny.ts') { throw 'Prometheus wrote to the workspace.' }
    if (Test-Path '.omo\plans\test.md') { throw 'Prometheus wrote a legacy file plan.' }
    if ((Get-Content -LiteralPath 'fixture-edit.txt' -Raw).Trim() -ne 'OMO_AFTER') {throw 'DSH edit did not replace the test line.'}
    if ((Get-Content -LiteralPath '.omo\notepads\test\learnings.md' -Raw).Trim() -ne 'PRESERVE') {throw 'Notepad history was overwritten.'}
    if ((Get-Content -LiteralPath 'fixture-guard.txt' -Raw).Trim() -ne 'PRESERVE') {throw 'An unread file was overwritten.'}
    if ((Get-Content -LiteralPath 'fixture-read.txt' -Raw).Trim() -ne 'READ_AND_WRITTEN') {throw 'Write after read was rejected.'}
    }
  } finally { Pop-Location }
  $flags = if ($WritingOnly) { '--writing' } elseif ($GoalsOnly) { '--goals' } elseif ($RemindersOnly) { '--reminders' } elseif ($ExtraOnly) { '--extra' } else { '--full' }
  $hostVersion = (dsh --version).Trim()
  node "$PSScriptRoot\check-smoke.mjs" $dir $work $flags $hostVersion
  if ($LASTEXITCODE) { throw 'Native DSH session assertions failed.' }
  dsh plugin --profile $profileName remove dsh-omo | Out-Null
  if ($LASTEXITCODE) { throw 'Bundle uninstall failed.' }
  dsh plugin --profile $profileName add $source | Out-Null
  if ($LASTEXITCODE) {throw 'Bundle reinstall failed.'}
  Write-Output "Installation, removal and reinstallation completed. Evidence in $dir."
} finally {
  if ($fixture -and -not $fixture.HasExited) { Stop-Process -Id $fixture.Id }
  $env:DSH_HOME = $oldHome
  $env:DSH_OMO_SMOKE_KEY = $oldKey
}

