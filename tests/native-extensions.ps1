# Exercise host-owned services in a disposable profile. No network credentials.
[CmdletBinding()]
param(
  [string]$Bundle = (Get-Location).Path,
  [ValidateSet('monitor','routing','catalog','teams','skills','inputs','workflow','gateway','supervision','pruning','registry','atlas','reviews','adapters','board','hashline','rules','metadata','slash','lifetime','summaries','visual','analysis','ulw','comments','orphan','modes','wave','livepresets','presets','skillmcp','search','primary','primaryjobs')][string]$Suite='monitor',
  [ValidateSet('sisyphus','hephaestus','prometheus','atlas')][string]$PrimaryRole='sisyphus',
  [string[]]$Only
)
$ErrorActionPreference='Stop'
$oldHome=$env:DSH_HOME
$oldAtlas=$env:OMO_QA_ATLAS
$oldKey=$env:DSH_OMO_SMOKE_KEY
$dir=Join-Path ([IO.Path]::GetTempPath()) ("dsh-omo-qa-$Suite-"+[guid]::NewGuid().ToString('N').Substring(0,8))
$work=Join-Path $dir 'work'
$patch=Join-Path $dir 'monitor.yml'
$fixture=$null
try {
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-only-no-token'
  New-Item -Path $work -ItemType Directory -Force | Out-Null
  if($Suite -eq 'primaryjobs'){
    . "$PSScriptRoot/primary-profile.ps1"
    $jobs=(Get-Content "$PSScriptRoot/primary-cases.json" -Raw | ConvertFrom-Json -AsHashtable).cli
    Initialize-OmoPrimaryWork -Work $work
    Set-OmoPrimaryPatch -Path $patch -Role $PrimaryRole
    Set-Content "$dir/role.txt" -Value $PrimaryRole
  }
  if (Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue) {throw 'Fixture port in use.'}
  $fixture=Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"' + $PSScriptRoot + '\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
  Write-Output $dir
  dsh --profile monitor --from-default-profile headless --dump-config |Out-Null
  if ($LASTEXITCODE) {throw 'Cannot create DSH profile'}
  dsh plugin --profile monitor add $Bundle|Out-Null
  if ($LASTEXITCODE) {throw 'Cannot install test package'}
  if($Suite -in 'skills','workflow','atlas','search'){
    dsh plugin --profile monitor add (Join-Path $PSScriptRoot 'skill-probe') | Out-Null
    if($LASTEXITCODE){throw 'Cannot install the test skill metadata reader'}
  }
  if ($fixture.HasExited) {throw 'Fixture did not start.'}
  $base=Join-Path $PSScriptRoot 'native-fixture.yml'
  Push-Location -LiteralPath $work
  try {
    if($Suite -eq 'adapters'){
      Set-Content -LiteralPath "$dir\outside.txt" -Value 'QA_FIXTURE_EXTERNAL'
      Set-Content -LiteralPath "$work\inside.txt" -Value 'QA_FIXTURE_INTERNAL'
      Set-Content -LiteralPath "$work\pressure.txt" -Value (1..430|ForEach-Object {"Pressure data for native checkpoint $_"})
    }
    if($Suite -eq 'analysis'){
      @'
from docx import Document
from openpyxl import Workbook
doc = Document()
doc.add_paragraph("FIRST_PAGE")
doc.add_page_break()
doc.add_paragraph("WORD_EVIDENCE_2026")
doc.save("source.docx")
book = Workbook()
book.active.title = "Survey"
book.active["A1"] = "SHEET_EVIDENCE_2026"
book.create_sheet("Other")["A1"] = "OTHER_SHEET"
book.save("source.xlsx")
'@ | python -
      if($LASTEXITCODE){throw 'The analysis fixtures require python-docx and openpyxl'}
      Set-Content -LiteralPath "$work\probe.txt" -Value 'ORIGINAL_EVIDENCE' -NoNewline
      Copy-Item -LiteralPath 'source.docx' -Destination "$dir\outside.docx"
      $hashes=(Get-FileHash -LiteralPath 'source.docx','source.xlsx','probe.txt').Hash
    }
    if($Suite -in 'visual','analysis'){
      $sample=[Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
      [IO.File]::WriteAllBytes("$work\pixel.png",$sample)
      [IO.File]::WriteAllBytes("$work\pixel-wide.png",[Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAADUlEQVR4nGOoN34ERAAKTQMpVQDjGgAAAABJRU5ErkJggg=='))
      [IO.File]::WriteAllBytes("$dir\outside.png",$sample)
      [IO.File]::WriteAllBytes("$work\sample.pdf",[Convert]::FromBase64String((Get-Content (Join-Path $PSScriptRoot 'visual-sample.base64') -Raw)))
      Set-Content "$work\records.json" -Value '{"fixture":"VISUAL_SYNTHETIC_JSON"}'
      Set-Content "$work\broken.png" -Value "not a picture"
    }
    if($Suite -eq 'pruning'){
      Set-Content -LiteralPath "$work\larger.txt" -Value (1..470 |ForEach-Object {"Line $_ OMO synthetic test record."}) -Encoding utf8
    }
    if($Suite -in 'pruning','summaries'){
      Set-Content -LiteralPath "$work\pressure.txt" -Value (1..350 |ForEach-Object {"Line $_ OMO synthetic test record."}) -Encoding utf8
    }
    if($Suite -eq 'reviews'){
      Set-Content -LiteralPath "$work\AGENTS.md" -Encoding utf8 -Value 'OMO_ROOT_INSTRUCTIONS_UNIQUE'
    }
    if($Suite -eq 'rules'){
      $rules=@{
        '.cursor/rules/root.mdc'="---`nalwaysApply: true`n---`nQA_RULE_COMMON"
        '.cursor/rules/deep/other.md'="---`nglobs: '*.ts'`n---`nQA_RULE_COMMON"
        '.github/copilot-instructions.md'='QA_RULE_COPILOT'
        '.github/instructions/bad.md'="---`nalwaysApply: true`n---`nQA_RULE_BAD"
        '.github/instructions/ts.instructions.md'="---`napplyTo: '**/*.ts'`n---`nQA_RULE_TYPED"
        '.claude/rules/ts.md'="---`npaths: ['src/*.ts', '!src/bad.ts']`n---`nQA_RULE_SOURCE"
        'src/.cursor/rules/sub.mdc'="---`nalwaysApply: true`n---`nQA_RULE_SUB"
        '.omo/rules/old.md'="---`nalwaysApply: true`n---`nQA_RULE_LEGACY"
        '.sisyphus/rules/old.md'="---`nalwaysApply: true`n---`nQA_RULE_LEGACY"
        'src/nested/package.json'='{}'
        'src/nested/.cursor/rules/inner.md'="---`nalwaysApply: true`n---`nQA_RULE_INNER"
        'src/nested/code.ts'='example'
        'src/good.ts'='good'
        'src/bad.ts'='skip'
        'src/text.txt'='plain'
      }
      foreach($path in $rules.Keys){
        $target=Join-Path $work $path
        New-Item -ItemType Directory -Force -Path (Split-Path $target)|Out-Null
        Set-Content -LiteralPath $target -Value $rules[$path] -Encoding utf8 -NoNewline
      }
    }
    $orphanCases=@{}
    $cases=if($Only){$Only}elseif($Suite -eq 'wave'){'NEWS','ARCH','SLOTS','MIX','GAP','RETRY','DUP','EMPTY','ONE','OFF'}elseif($Suite -eq 'search'){'IMPLICIT','CUSTOM','AUTH','RATE','OFF','DISABLED'}elseif($Suite -eq 'livepresets'){'EXA','DOCS','GREP'}elseif($Suite -eq 'presets'){'LSP','CHILD','DENY','OFF','BROWSER','DEFAULT','CLI','DEV','TEAM','NOTEAM','LIBRARY','DISABLED'}elseif($Suite -eq 'skillmcp'){'TOOL','STRING','RESOURCE','PROMPT','NOADAPTER','GREP','NOMATCH','INVALID','DOT','ERROR','OBJECT','MULTI','UNBOUND','PERMISSION','DISABLED','EXCLUDED','SKILL','ROLE','DENY','LIMIT','CDP','FOREIGN','OFF','CHILD','READONLY','UNKNOWN','REOPEN'}elseif($Suite -eq 'modes'){'CHILD','ALL','PRIMARY','ENFORCE','READONLY','ULW','REOPEN','OFF'}elseif($Suite -eq 'orphan'){'KEEP','GONE','PEER','EMPTY'}elseif($Suite -eq 'ulw'){
      'PAIR','ONLINE','MIRROR','NEGATIVE','SERIAL','CUSTOM','AUTO','DOUBLE','DUP','OFF','NORMAL','NOHOOK','NOKEY','BACKUP','FEW','DENY','LIMIT','PLANNER','CODE','MODELS','FAILED'
    }elseif($Suite -eq 'comments'){
      'CUSTOM','DEFAULT','BUILTIN','UNCHANGED','REPEAT','CLEAN','FAIL','OFF','NOHOOK','DISABLED','DENY'
    }elseif($Suite -eq 'analysis'){
      'SCRIPT','LIBRARIAN','LIBDOC','DOC','CSV','LOOKER','VISUAL','WORKBOOK','ORACLE','RESTRICTED','BLOCK','PDF'
    }elseif($Suite -eq 'visual'){
      'FILE','INLINE','MULTI','JSON','BROKEN','MISSING','INVALID','REMOTE','AMBIGUOUS','DENY','DENYREAD','DENYTASK','TEXTMODEL','NOCHILD','NOTOOL','OFF','PDFNONE','PDF','MIXED','LIMIT','INLINEBAD','DENYJSON','DENYPDF','CHILDFAIL'
    }elseif($Suite -eq 'summaries'){
      'DEFAULT','ROUTE','EFFORT','BAD','UNKNOWN','HOOK','OFF','CHILD','REOPEN','MODEL'
    }elseif($Suite -eq 'lifetime'){
      'TIMERS','FAST','CANCEL','REOPEN','ERROR','OFF'
    }elseif($Suite -eq 'slash'){
      'DIRECT','DUPLICATE','REOPEN','UNKNOWN','HOOK','OFF','EXCLUDED','NATIVE','FENCED','WRAPPED','CHILD','CHILDOFF','TOOL','SKIPLOAD'
    }elseif($Suite -eq 'metadata'){
      'SYNC','BG','FORBIDDEN'
    }elseif($Suite -eq 'rules'){
      'MATCH','EXCLUDE','PLAIN','NESTED','WRITE','PATCH','DENY','HOOK','OFF'
    }elseif($Suite -eq 'hashline'){
      'BATCH','WINDOW','STALE','GUESS','MIXED','PARTIAL','LONG','WRITE','DENY','READONLY','LITERAL','HOOK','OFF','DEFAULT'
    }elseif($Suite -eq 'board'){
      'FIELDS','SEPARATE','LIST','INVALID','DELETE','NATIVE','OFF','DENY','MEMBER'
    }elseif($Suite -eq 'adapters'){
      'WEB','WEBLIMIT','WEBTEN','WEBOFF','WEBCROSS','WEBMISSING','LOOP','LOOPASK','LOOPALLOW','LOOPOFF','LOOPCHANGE','EXTERNAL','EXTERNALASK','EXTERNALALLOW','INTERNAL','MOVE','TODO','TODOHOOK','TODOOFF','TODOCHANGE','TODOEMPTY'
    }elseif($Suite -eq 'reviews'){
      'OKAY','REJECT','OTHER','MISSING','FORGE'
    }elseif($Suite -eq 'atlas'){
      'TITLE','TITLEOFF','TITLEUSER','ENV','NOENV','FORGE','LIB','LIBOFF','OTHER'
    }elseif($Suite -eq 'primaryjobs'){
      $jobs.Keys
    }elseif($Suite -eq 'primary'){
      foreach($role in 'SISYPHUS','HEPHAESTUS','PROMETHEUS','ATLAS'){
        foreach($action in 'BASIC','READ','WRITE','LOCAL','REMOTE','CATEGORY','PLAN','DISABLED','REOPEN','BOARD'){
          "${role}_$action"
        }
      }
    }elseif($Suite -eq 'registry'){
      'FULL','ONE','THREE','FILTER','LIMITED','GOAL','HOOK','NATIVE','OFF'
    }elseif($Suite -eq 'pruning'){
      'ON','REUSE','DISABLED','DETAILED','MINIMAL','SILENT','PROTECTED','RECENT','UNPROTECTED','STRATEGY','HOOK','OFF','AGGRESSIVE','ALL','NORMAL','TRUNCATOR','REPEAT','BIGGEST','PARTIAL','MISSING','ANTHROPIC','BYPASS','EQUAL','WIRE','WIREUNKNOWN','WIREHOOK','WIREOFF','WIREREPEAT'
    }elseif($Suite -eq 'supervision'){
      'ON','AUTO','FALSE','HOOK','DEFAULT','SYNC','PLAIN','DEADLINE'
    }elseif($Suite -eq 'gateway'){
      'ALIAS','DIRECT','TWICE','TIMEOUT','REJECT','DISABLED','HOOK','OFF','MISSING','INVALID','COMMAND','GUARD','UNKNOWN'
    }elseif($Suite -eq 'workflow'){
      'BOARD','NATIVE','STANDARD','OFF','HOOK','PERMISSION','PLAN','NOTDD','REPLACE','DISABLE','ROLE','CUSTOM','SELF','MAIN','RESUME','MENTION','SWITCH','STAY','UNBOUND','GPTDISABLED','VARIANT','HIGH','SIX','UNSUPPORTED'
    }elseif($Suite -eq 'inputs'){
      'ASK','LABEL','COLLIDE','GIT','NOENV','PLAIN','POLICY','OFF','CHAIN','MULTILINE','TEXT','ALLOW','BLOCK','STRICT','WARNING','MUTED','CHAINOFF'
    }elseif($Suite -eq 'skills'){
      'DIRECT','CHILD','DENY','GATED','MODEL','DISABLE','OVERRIDE','ALLOW','NATIVE','UNKNOWN','MISMATCH','ARGS','OFF','EXCLUDED','EMPTY','FREE','BACKGROUND','CATEGORY','NOROUTE','NOSKILL'
    }elseif($Suite -eq 'teams'){
      'FLOW','NAMED','MEMBER','KEYWORD','FAILED','FORCE','CAPACITY','ROUTE','DENIED','LIMIT','HOOK','TOOL','DEFAULT','OFF','READONLY','MAIL','GUARD'
    }elseif($Suite -eq 'catalog'){
      'LEVEL','BASIC','EXPLICIT','QUICK','FILTER'
    }elseif($Suite -eq 'routing'){
      'MODEL','DISABLED','PRECEDENCE','SILENT','WAIT','WAIT_OFF','WAIT_NO_ROUTE','CHILD','CHILD_OFF','MISSING','DISABLED_PROVIDER','BUILTIN'
    } else {
      'MATCH','STOP','LIMIT','TIMEOUT','LIVE','DEFAULT','OFF','READONLY','DENY','NATIVE','ALLOW','REJECT','BAD','PATTERN','HOOK','TEARDOWN','DISABLED'
    }
    if($Suite -eq 'wave' -and -not $Only){$cases += @('HISTORY','STACK','SOURCES','PROMISE','CHAIN','SINGLE','ASYNC','STILL','BOTH','DELTA','FOLD','SHARE','REVISION','OWNER','LENGTH','OFFICE','PARTITION','ECHO')}
    foreach($case in $cases) {
      if($Suite -eq 'wave'){
        if($case -eq 'FOLD'){
          $item='{"title":"QA_INDEX","data":"' + ('x' * 1900) + '"}'
          Set-Content -LiteralPath (Join-Path $work 'long-lines.jsonl') -Value (@($item)*10) -Encoding utf8
        }
        $prompt=switch($case){
          'ECHO' {'ulw 只读核对 Word 和 Excel，各自独立取证。'}
          'PARTITION' {'ulw 四个独立来源，每个来源各派一名代理并发核对，返回各自证据。'}
          'OWNER' {'@explore 定位当前目录下的入口函数。'}
          'LENGTH' {'分析并发测试，限 360 字。'}
          'OFFICE' {'对照本地 Word 和 Excel，只读，离线，禁止外部转换。'}
          {$_ -in 'SINGLE','ASYNC','STILL'} {'排查本地资料来源'}
          'SHARE' {'联网调研四个行业，生成报告 share.md，保留各条原文链接。'}
          'REVISION' {'在本地核对接口修订与调用方兼容性，检查更新后的契约。'}
          'STACK' {'ulw 按已确认接口并行开发前后端及独立契约测试，统一做集成验证。'}
          'SOURCES' {'ulw 从本地项目筛选文档并独立查证官方资料。'}
          'DELTA' {'ulw 我补一个消息来源，重要事项汇总目录。'}
          'HISTORY' {'ulw 总结最近 7 个工作日的工作内容，按每日日志、OpenCode 会话、Codex 会话、DeepSeek Harness 会话四个来源分别核对。'}
          'GAP' {'ulw 深度检索今日AI热点新闻'}
          'EMPTY' {'ulw 全面分析当前项目的代码架构'}
          'NEWS' {'帮我深度检索，获取今日AI热点新闻，并放到桌面 ulw'}
          'ARCH' {'ulw 分析当前项目的代码架构，找出值得优化的地方。 ulw'}
          default {'ulw 评估交付范围并给出建议'}
        }
        $message="$prompt OMO_TEST_WAVE_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          # This fixture ends after the first wave. Goal continuation has its own suite.
          '    goal: false'
          if($case -eq 'OWNER'){'    auto: true'}
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          '    roles:'
          '      inspector: {name: 专项核验, prompt: QA_INSPECTOR}'
          '      librarian: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}}'
          '    categories:'
          '      writing: {model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}}'
          '- id: subagent'
          if($case -eq 'SLOTS'){'  config: {maxActiveSubagents: 2}'}else{'  config: {maxActiveSubagents: 6}'}
        ) | Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'search'){
        $message="OMO_TEST_SEARCH_$case"
        $node=(Get-Command node.exe).Source.Replace('\','/').Replace("'","''")
        $mcp=(Join-Path $PSScriptRoot 'mcp-fixture.mjs').Replace('\','/').Replace("'","''")
        @(
          '- insert:'
          '    - id: mcp-manager'
          "      name: '@deepseek-ai/dsh-mcp-manager'"
          '      config:'
          '        servers:'
          '          exa:'
          '            transport: stdio'
          "            command: '$node'"
          "            args: ['$mcp', 'websearch']"
          '- id: web-search-deepseek'
          '  disabled: true'
          '- id: web-deepseek-api'
          '  disabled: true'
          if($case -in 'AUTH','CUSTOM'){
            '- id: web'
            '  config: {searchProvider: qa-search}'
          }
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'DISABLED'){'    disabledMcps: [websearch, context7, grep_app]'}else{'    disabledMcps: [context7, grep_app]'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -in 'presets','livepresets'){
        $message="OMO_TEST_PRESET_$case"
        @('export const answer = 42;', 'console.log(answer);', 'const mismatch: string = answer;')|Set-Content -LiteralPath "$work/probe.ts" -Encoding utf8
        '{"compilerOptions":{"strict":true}}'|Set-Content -LiteralPath "$work/tsconfig.json" -Encoding utf8
        @(
            if($Suite -eq 'livepresets'){
              '- insert:'
              '    - id: mcp-manager'
              "      name: '@deepseek-ai/dsh-mcp-manager'"
            }
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {omo_mcp: deny}}}'}
          if($case -eq 'DISABLED'){'    disabledMcps: [lsp]'}
          if($case -eq 'CLI'){'    browserProvider: playwright-cli'}
          if($case -eq 'DEV'){'    browserProvider: dev-browser'}
          if($case -eq 'TEAM'){'    teamMode: {enabled: true}'}
          if($case -eq 'BROWSER'){
            if($env:DSH_OMO_PLAYWRIGHT_CLI){'    playwrightMcpCli: '+(ConvertTo-Json $env:DSH_OMO_PLAYWRIGHT_CLI -Compress)}
            '    playwrightMcpArgs: ["--isolated","--headless","--browser","msedge"]'
          }
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'skillmcp'){
        $message="OMO_TEST_SKILLMCP_$case"
        $node=(Get-Command node.exe).Source.Replace('\','/').Replace("'","''")
        $mcp=(Join-Path $PSScriptRoot 'skill-mcp-fixture.mjs').Replace('\','/').Replace("'","''")
        $journal=(Join-Path $dir 'operations.jsonl').Replace('\','/').Replace("'","''")
        @(
          '- insert:'
          '    - id: mcp-manager'
          "      name: '@deepseek-ai/dsh-mcp-manager'"
          '      config:'
          '        servers:'
          '          context7:'
          '            transport: stdio'
          "            command: '$node'"
          "            args: ['$mcp', '$journal', '$case']"
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'SKILL'){'    disabledSkills: [qa-query]'}
          if($case -eq 'DISABLED'){'    disabledMcps: [websearch, grep_app, context7]'}else{'    disabledMcps: [websearch, grep_app]'}
          if($case -eq 'PERMISSION'){'    roles: {sisyphus: {permission: {mcp__context7__query-docs: deny}}}'}
          if($case -eq 'DENY'){'    disabledTools: [mcp__context7__query-docs]'}
          '    skillDefinitions:'
          '      qa-query:'
          '        description: Test MCP routes'
          '        template: QA_SKILL_DOCS'
          if($case -eq 'ROLE'){'        agent: oracle'}
          if($case -eq 'LIMIT'){'        allowedTools: [skill_mcp]'}
          '        mcp:'
          '          docs:'
          if($case -eq 'UNKNOWN'){'            server: missing'}else{'            server: context7'}
          if($case -ne 'NOADAPTER'){'            promptTool: prompt-lookup'}
          '            cdpServers: {"http://127.0.0.1:18730": context7}'
          if($case -eq 'EXCLUDED'){'- id: tool-skill';'  config: {excludedSkills: [qa-query]}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'primaryjobs'){
        $message=$jobs[$case]
        if(!$message){throw "Unknown primary job $case"}
      }elseif($Suite -eq 'primary'){
        $role=$case.Split('_')[0].ToLowerInvariant()
        $message="OMO_TEST_DSH_LEAD_$case"
        Set-Content -LiteralPath "$work\input.txt" -Value 'PRIMARY_INPUT_OK'
        @(
          '- id: dsh-omo'
          '  config:'
          '    auto: false'
          "    defaultRole: $role"
          if($case.EndsWith('_BOARD')){'    taskSystem: true'}
          '    roles:'
          '      sisyphus: {promptAppend: QA_LEAD_SISYPHUS, model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}'
          '      hephaestus: {promptAppend: QA_LEAD_HEPHAESTUS, model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}}'
          '      prometheus: {promptAppend: QA_LEAD_PROMETHEUS, model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}}'
          '      atlas: {promptAppend: QA_LEAD_ATLAS, model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: high}}'
          '      explore: {model: {provider: omo-fixture, model: omo-fixture}}'
          '      librarian: {model: {provider: omo-fixture, model: omo-fixture}}'
          '      oracle: {disabled: true}'
          '    categories:'
          '      quick: {model: {provider: omo-fixture, model: omo-fixture}}'
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'modes'){
        $message=if($case -eq 'ULW'){"ulw OMO_TEST_MODE_$case"}else{"OMO_TEST_MODE_$case"}
        @(
          '- id: dsh-omo'
          '  config:'
          '    goal: false'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          '    roles:'
          if($case -eq 'ENFORCE'){'      sisyphus: {mode: subagent}'}else{'      sisyphus: {mode: all, color: "#123456"}'}
          if($case -eq 'READONLY'){'      oracle: {mode: all, prompt: QA_MODE_ORACLE}'}else{'      oracle: {mode: primary, prompt: QA_MODE_ORACLE}'}
          '      atlas: {mode: subagent, prompt: QA_MODE_ATLAS}'
          '      inspector: {mode: all, prompt: QA_MODE_CUSTOM, model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}'
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'comments'){
        $message="OMO_TEST_COMMENTS_$case"
        Set-Content -LiteralPath "$work\$case.ts" -NoNewline -Value "// original line`nconst value = 1;" -Encoding utf8
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -ne 'DEFAULT'){
            '    commentChecker:'
            if($case -ne 'BUILTIN'){'      customPrompt: "QA-CUSTOM {{comments}}"'}
            if($case -eq 'DISABLED'){'      enabled: false'}else{'      enabled: true'}
          }
          if($case -eq 'NOHOOK'){'    disabledHooks: [comment-checker]'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {edit: deny}}}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'ulw'){
        $prefix=switch($case){
          'ONLINE' {'ulw 在线检索'}
          'MIRROR' {'ulw 在线检索。为离线镜像核对 npm 元数据'}
          'NEGATIVE' {'ulw 禁止联网，仅解释在线检索一词'}
          'CUSTOM' {'急速'}
          'AUTO' {''}
          'NORMAL' {''}
          'DUP' {'ulw ULW ultrawork'}
          'SERIAL' {'ultrawork'}
          'CODE' {'`ulw`'}
          default {'ulw'}
        }
        $message="$prefix OMO_TEST_ULW_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          '    goal: false'
          if($case -eq 'OFF'){'    defaultRole: off'}elseif($case -eq 'PLANNER'){'    defaultRole: prometheus'}else{'    defaultRole: sisyphus'}
          if($case -eq 'AUTO'){'    auto: true'}
          if($case -eq 'CUSTOM'){'    keywords: [急速]'}
          if($case -eq 'NOHOOK'){'    disabledHooks: [keyword-detector]'}
          if($case -eq 'NOKEY'){'    disabledKeywords: [ultrawork]'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {task: deny}}}'}
          if($case -eq 'FEW'){'    roles: {oracle: {disabled: true}, metis: {disabled: true}}'}
          if($case -eq 'BACKUP'){'    roles: {oracle: {disabled: true}}'}
          if($case -eq 'LIMIT'){'    disabledTools: [subagent]'}
          if($case -eq 'MODELS'){
            '    roles:'
            '      explore: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}}'
            '      oracle: {model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}}'
          }
          if($case -eq 'SERIAL'){'- id: subagent';'  config: {maxActiveSubagents: 1}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'analysis'){
        $message="OMO_TEST_ANALYSIS_$case"
        if($case -in 'DOC','CSV'){$message="核对本地 Word 和 Excel。只读，离线。 $message"}
        @(
          '- insert:'
          '    - id: skill-office'
          "      name: '@deepseek-ai/dsh-skill-office'"
          '    - id: office-kit'
          "      name: '@deepseek-ai/dsh-office-kit'"
          '    - id: tool-document'
          "      name: '@deepseek-ai/dsh-tool-document'"
          '- id: dsh-omo'
          '  config:'
          '    defaultRole: sisyphus'
          '    goal: false'
          if($case -eq 'DOC'){'    roles: {explore: {model: {provider: omo-fixture, model: omo-think}}}'}
          if($case -eq 'RESTRICTED'){'    roles: {explore: {permission: {externalDirectory: deny}}}'}
          if($case -eq 'BLOCK'){'    roles: {explore: {disabledTools: [document_render, document_convert]}}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'visual'){
        $message="OMO_TEST_VISUAL_$case"
        @(
          if($case -in 'PDF','DENYPDF'){
            '- insert:'
            '    - id: skill-office'
            "      name: '@deepseek-ai/dsh-skill-office'"
            '    - id: office-kit'
            "      name: '@deepseek-ai/dsh-office-kit'"
            '    - id: tool-document'
            "      name: '@deepseek-ai/dsh-tool-document'"
          }
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'NOTOOL'){'    disabledTools: [look_at]'}
          '    roles:'
          if($case -eq 'DENY'){'      sisyphus: {permission: {externalDirectory: deny}}'}
          if($case -eq 'DENYJSON'){'      sisyphus: {permission: {read: deny}}'}
          if($case -eq 'DENYPDF'){'      sisyphus: {disabledTools: [document_render]}'}
          if($case -eq 'DENYTASK'){'      sisyphus: {permission: {task: deny}}'}
          if($case -eq 'DENYREAD'){'      sisyphus: {permission: {read_image: deny}}'}
          '      multimodal-looker:'
          if($case -eq 'NOCHILD'){'        disabled: true'}
          if($case -eq 'TEXTMODEL'){'        model: {provider: omo-fixture, model: omo-think}'}
          else{'        model: {provider: omo-fixture, model: omo-fixture}'}
          '        promptAppend: QA_VISUAL_ROLE'
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'summaries'){
        $message="OMO_TEST_SUMMARY_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'HOOK'){'    disabledHooks: [compaction-context-injector]'}
          if($case -ne 'DEFAULT'){
            '    roles:'
            '      sisyphus:'
            if($case -eq 'UNKNOWN'){'        compaction: {provider: missing-fixture, model: absent}'}
            elseif($case -eq 'MODEL'){'        compaction: {provider: omo-fixture, model: gemini-local-fixture}'}
            else{
              $effort=if($case -eq 'EFFORT'){'low'}elseif($case -eq 'BAD'){'impossible'}else{'high'}
              "        compaction: {provider: omo-fixture, model: omo-think, reasoningEffort: $effort}"
            }
            '      oracle:'
            '        compaction: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}'
          }
          '- id: compaction-basic'
          '  config:'
          '    auto: true'
          '    thresholdRatio: 0.90'
          '    headroomTokens: 4096'
          '    retainTokens: 20'
          '    compactionRetries: 0'
          '    maxOverflowRetries: 1'
          '    summarizationProvider: omo-fixture'
          '    summarizationModel: omo-fixture'
          '- id: tool-result-pruner'
          '  config: {thresholdChars: 2048, headChars: 512, tailChars: 256}'
        ) |Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'lifetime'){
        $message="OMO_TEST_LIFE_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          '    extendedSessionTools: true'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'TIMERS'){
            '    backgroundTask:'
            '      staleTimeoutMs: 60000'
            '      messageStalenessTimeoutMs: 60000'
            '      sessionGoneTimeoutMs: 10000'
            '      taskTtlMs: 300000'
            '      taskCleanupDelayMs: 60000'
          }
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'slash'){
        $marker="OMO_TEST_SLASH_$case"
        $message=switch ($case) {
          'DUPLICATE' {"/qa-slash /qa-slash $marker"}
          'UNKNOWN' {"/qa-missing $marker"}
          'FENCED' {"~~~ /qa-slash $marker ~~~"}
          'WRAPPED' {"<auto-slash-command> /qa-slash $marker </auto-slash-command>"}
          'NATIVE' {"/qa-real /qa-slash $marker"}
          'TOOL' {$marker}
          'SKIPLOAD' {$marker}
          default {"/qa-slash $marker"}
        }
        if($case -eq 'NATIVE'){
          New-Item -ItemType Directory -Force -Path "$work\.dsh\skills\qa-real"|Out-Null
          Set-Content -LiteralPath "$work\.dsh\skills\qa-real\SKILL.md" -Value @('---','name: qa-real','description: Real native skill','---','NATIVE_PRIORITY_OK') -Encoding utf8
        }
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -in 'HOOK','CHILDOFF','NATIVE','TOOL'){'    disabledHooks: [auto-slash-command]'}
          '    skillDefinitions:'
          '      qa-slash:'
          '        template: QA_GESTURE_BODY'
          '        description: Local slash test'
          if($case -in 'CHILD','CHILDOFF'){'        agent: oracle';'        subtask: true'}
          if($case -in 'EXCLUDED','HOOK','DIRECT'){'        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'}
          if($case -in 'EXCLUDED','SKIPLOAD'){'- id: tool-skill';'  config: {excludedSkills: [qa-slash]}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'metadata'){
        $message="OMO_TEST_META_$case"
        @('- id: dsh-omo','  config: {defaultRole: sisyphus, extendedSessionTools: true}')|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'rules'){
        $message="OMO_TEST_RULES_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'HOOK'){'    disabledHooks: [rules-injector]'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {read: deny}}}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'hashline'){
        $message="OMO_TEST_HASH_$case"
        $body=if($case -eq "LONG"){'A'*10000}else{"first`r`nsecond`r`n}`r`nlast`r`n"}
        Set-Content -LiteralPath "$work\$case.txt" -Value $body -NoNewline -Encoding utf8
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}elseif($case -eq 'READONLY'){'    defaultRole: prometheus'}else{'    defaultRole: sisyphus'}
          if($case -ne 'DEFAULT'){'    hashlineEdit: true'}
          if($case -eq 'HOOK'){'    disabledHooks: [hashline-read-enhancer]'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {edit: deny}}}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'board'){
        $message="OMO_TEST_BOARD_$case"
        @(
          if($case -in 'NATIVE','OFF'){'- id: agent-team';'  config: {defaultEnabled: true}'}
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -ne 'NATIVE'){'    taskSystem: true'}
          if($case -eq 'DENY'){'    roles: {sisyphus: {permission: {team_task_update: deny}}}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'adapters'){
        $message="OMO_TEST_ADAPTER_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -like '*OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'TODOHOOK'){'    disabledHooks: [compaction-todo-preserver]'}
          if($case -like 'LOOP*' -or $case -like 'EXTERNAL*' -or $case -in 'INTERNAL','MOVE'){
            $policy=if($case -like '*ASK'){'ask'}elseif($case -like '*ALLOW'){'allow'}else{'deny'}
            '    roles:'
            '      sisyphus:'
            "        permission: {doomLoop: $policy, externalDirectory: $policy}"
          }
          if($case -eq 'WEBTEN'){'- id: web-fetch-http'; '  config: {maxRedirects: 10}'}
          if($case -like 'TODO*'){
            '- id: compaction-basic'
            '  config:'
            '    auto: true'
            '    thresholdRatio: 0.90'
            '    headroomTokens: 4096'
            '    retainTokens: 20'
            '    compactionRetries: 0'
            '    maxOverflowRetries: 1'
            '    summarizationProvider: omo-fixture'
            '    summarizationModel: omo-think'
          }
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'reviews'){
        $message="OMO_TEST_REVIEW_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          '    extendedSessionTools: true'
          if($case -eq 'FORGE'){
            '    defaultRole: hephaestus'
            '    roles: {hephaestus: {model: {provider: omo-fixture, model: gpt-5.5-omo-test}}}'
          }else{
            '    defaultRole: sisyphus'
            '    roles: {momus: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}}'
          }
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'atlas'){
        $env:OMO_QA_ATLAS=$case
        $message="OMO_TEST_AUDIT_$case"
        @(
          '- id: llm-retry'
          '  disabled: true'
          '- id: dsh-omo'
          '  config:'
          if($case -like 'TITLE*'){
            '    modelFallback: true'
            if($case -ne 'TITLEOFF'){'    modelFallbackTitle: true'}
            '    roles:'
            '      sisyphus:'
            '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'
            '        fallbackModels: [{provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}]'
          }elseif($case -eq 'FORGE'){
            '    defaultRole: hephaestus'
            '    roles: {hephaestus: {model: {provider: omo-fixture, model: gpt-5.5-omo-test}}}'
          }elseif($case -in 'ENV','NOENV','LIB','LIBOFF','OTHER'){
            '    defaultRole: sisyphus'
            if($case -in 'NOENV','LIBOFF'){'    disableOmoEnv: true'}
          }
        ) | Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'registry'){
        $message=if($case -in 'GOAL','HOOK','NATIVE','OFF'){"ulw OMO_TEST_REGISTRY_$case"}else{"OMO_TEST_REGISTRY_$case"}
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -in 'ONE','FILTER','OFF'){'    maxTools: 1'}
          if($case -eq 'THREE'){'    maxTools: 3'}
          if($case -eq 'LIMITED'){'    maxTools: 4';'    monitor: {enabled: true}'}
          # Exercise the extended tool pool independently of the preset MCP loader.
          if($case -in 'FULL','ONE','THREE','FILTER','LIMITED'){
            '    extendedSessionTools: true'
            if($case -eq 'FILTER'){'    disabledTools: [omo_mcp, subagent]'}else{'    disabledTools: [omo_mcp]'}
          }
          if($case -in 'HOOK','GOAL','NATIVE','OFF'){'    goal: true';'    maxGoalRounds: 1'}
          if($case -in 'GOAL','OFF'){'    goalTools: false'}
          if($case -eq 'HOOK'){'    disabledHooks: [goal]'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'pruning'){
        $message="OMO_TEST_PRUNE_$case"
        @(
          if($case -like 'WIRE*'){
            foreach ($line in Get-Content -LiteralPath $base -Encoding utf8) {
              if ($line -eq '- id: agent-default-model') { break }
              $line
            }
            '      qa-messages:'
            '        displayName: Local Messages test'
            '        apiKeyEnv: DSH_OMO_SMOKE_KEY'
            '        api: anthropic-messages'
            '        baseURL: http://127.0.0.1:18733'
            '        models:'
            '          - {id: omo-wire, name: Local Messages, contextWindow: 262144, maxTokens: 4096}'
            '- id: agent-default-model'
            '  config: {provider: qa-messages, model: omo-wire}'
            '- id: llm-retry'
            '  disabled: true'
          }
          '- id: dsh-omo'
          '  config:'
          if($case -in 'OFF','WIREOFF'){'    defaultRole: off'}
          if($case -like 'WIRE*'){'    aggressiveTruncation: true'}
          # Exercise full duplicate bodies and the early-reuse case independently.
          if($case -in 'WIREHOOK','HOOK','BYPASS'){'    disabledHooks: [recent-result-reuse, anthropic-context-window-limit-recovery]'}
          elseif($case -eq 'TRUNCATOR'){'    disabledHooks: [recent-result-reuse, tool-output-truncator]'}
          elseif($case -ne 'REUSE'){'    disabledHooks: [recent-result-reuse]'}
          if($case -in 'AGGRESSIVE','BIGGEST','PARTIAL','MISSING','ANTHROPIC','BYPASS','EQUAL'){'    aggressiveTruncation: true'}
          if($case -in 'ALL','TRUNCATOR'){'    truncateAllToolOutputs: true'}
          '    dynamicContextPruning:'
          if($case -like 'WIRE*' -or $case -in 'DISABLED','AGGRESSIVE','BIGGEST','PARTIAL','MISSING','ANTHROPIC','BYPASS','EQUAL'){'      enabled: false'}else{'      enabled: true'}
          if($case -eq 'PROTECTED'){'      protectedTools: [read]'}
          if($case -eq 'STRATEGY'){'      strategies: {deduplication: {enabled: false}}'}
          if($case -eq 'RECENT'){'      turnProtection: {enabled: true, turns: 3}'}
          if($case -eq 'UNPROTECTED'){'      turnProtection: {enabled: false, turns: 3}'}
          if($case -eq 'ON'){'      turnProtection: {enabled: true, turns: 1}'}
          if($case -eq 'SILENT'){'      notification: off'}
          if($case -eq 'MINIMAL'){'      notification: minimal'}
          if($case -eq 'DETAILED'){'      notification: detailed'}
          '- id: compaction-basic'
          '  config:'
          '    auto: true'
          '    thresholdRatio: 0.90'
          '    headroomTokens: 4096'
          '    retainTokens: 20'
          '    compactionRetries: 0'
          '    maxOverflowRetries: 1'
          '    summarizationProvider: omo-fixture'
          '    summarizationModel: omo-think'
          '- id: tool-result-pruner'
          '  config: {thresholdChars: 2048, headChars: 512, tailChars: 256}'
        ) |Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'supervision'){
        $message="OMO_TEST_SUPERVISE_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -ne 'DEFAULT'){'    babysittingTimeoutMs: 200'}
          if($case -eq 'DEADLINE'){'    syncPollTimeoutMs: 60000'}
          if($case -eq 'HOOK'){'    disabledHooks: [unstable-agent-babysitter]'}
          '    categories:'
          '      quick:'
          if($case -eq 'FALSE') {'        unstableAgent: false'}elseif($case -notin 'AUTO','PLAIN'){'        unstableAgent: true'}
          if($case -in 'AUTO','FALSE') {'        model: {provider: omo-fixture, model: gemini-local-fixture}'}
          else{'        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'}
        ) | Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'gateway'){
        $message="OMO_TEST_GATEWAY_$case"
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}
          if($case -eq 'GUARD'){'    roles: {sisyphus: {permission: {pwsh: deny, bash: deny}}}'}
          '    openClaw:'
          if($case -eq 'DISABLED'){'      enabled: false'}else{'      enabled: true'}
          '      gateways:'
          '        qa:'
          if($case -in 'COMMAND','GUARD'){
            '          type: command'
            '          timeout: 30000'
            "          command: [node, qa-probe.cjs, '$case', '{{sessionId}}', '{{instruction}}']"
            "require('node:fs').writeFileSync(process.argv[2]+'.out', JSON.stringify(process.argv.slice(3)))" |Set-Content -LiteralPath "$work\qa-probe.cjs" -Encoding utf8
          }else{
            '          type: http'
            if($case -eq 'INVALID'){'          url: "file:///rejected"'}else{"          url: http://127.0.0.1:18733/qa-hook/$case"}
            if($case -eq 'DIRECT'){'          method: PUT'}
            if($case -eq 'TIMEOUT'){'          timeout: 125'}
            '          headers: {X-QA: synthetic}'
          }
          '      hooks:'
          if($case -eq 'DIRECT'){
            '        session.created: {gateway: qa, instruction: "direct {{event}}"}'
          }
          if($case -eq 'TWICE'){
            '        stop: {gateway: qa, instruction: "finished {{event}}"}'
          }
          if($case -eq 'UNKNOWN'){
            '        unrelated: {gateway: qa, instruction: "wrong event"}'
          }else{
            '        session-start:'
            if($case -eq 'HOOK'){'          enabled: false'}
            if($case -eq 'MISSING'){'          gateway: missing'}else{'          gateway: qa'}
            '          instruction: "start {{event}} in {{projectName}} for {{sessionId}}"'
          }
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'workflow'){
        $message="OMO_TEST_WORKFLOW_$case"
        if($case -eq 'MENTION'){$message="@plan $message"}
        @(
          if($case -in 'SWITCH','STAY','UNBOUND','GPTDISABLED','VARIANT','HIGH','SIX','UNSUPPORTED'){
            foreach ($line in Get-Content -LiteralPath $base -Encoding utf8) {
              if ($line -eq '- id: agent-default-model') { break }
              $line
            }
            '          - {id: gpt-5.2, name: QA legacy, contextWindow: 262144, maxTokens: 4096}'
            '          - {id: gpt-6, name: QA six, contextWindow: 262144, maxTokens: 4096, reasoningEfforts: {high: high, low: low}}'
            '          - {id: gpt-6-disabled, name: QA limited, contextWindow: 262144, maxTokens: 4096, reasoningEfforts: {medium: medium, low: low}}'
          }
          if($case -eq 'NATIVE'){'- id: agent-team';'  config: {defaultEnabled: true}'}
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}elseif($case -in 'SELF','MAIN'){'    defaultRole: prometheus'}else{'    defaultRole: sisyphus'}
          if($case -in 'BOARD','NATIVE','OFF','HOOK','PERMISSION'){'    taskSystem: true'}
          if($case -eq 'HOOK'){'    disabledHooks: [todo-description-override, tasks-todowrite-disabler]'}
          if($case -eq 'GPTDISABLED'){'    disabledHooks: [no-sisyphus-gpt]'}
          '    planning:'
          if($case -eq 'NOTDD'){'      tdd: false'}else{'      tdd: true'}
          if($case -eq 'REPLACE'){'      replacePlan: false'}
          if($case -eq 'DISABLE'){'      enabled: false'}
          '    roles:'
          if($case -eq 'PERMISSION'){'      sisyphus: {permission: {team_task_create: deny}}'}
          if($case -eq 'CUSTOM'){'      plan: {prompt: QA_CUSTOM_PLAN_ROLE}'}
          if($case -in 'SWITCH','STAY','UNBOUND','GPTDISABLED'){
            '      sisyphus: {model: {provider: omo-fixture, model: gpt-5.2}}'
            if($case -ne 'UNBOUND'){
              '      hephaestus:'
              '        model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: high}'
              if($case -eq 'STAY'){'        disabled: true'}
            }
          }
          if($case -eq 'VARIANT'){'      sisyphus: {model: {provider: omo-fixture, model: gpt-5.5-omo-test}}'}
          if($case -eq 'HIGH'){'      sisyphus: {model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: high}}'}
          if($case -eq 'SIX'){'      sisyphus: {model: {provider: omo-fixture, model: gpt-6}}'}
          if($case -eq 'UNSUPPORTED'){'      sisyphus: {model: {provider: omo-fixture, model: gpt-6-disabled}}'}
          '      prometheus:'
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'
          if($case -eq 'ROLE'){'        disabled: true'}
        ) |Set-Content -LiteralPath $patch -Encoding utf8
      }elseif($Suite -eq 'inputs'){
        $message="OMO_TEST_INPUT_$case"
        @(
          if($case -in 'ASK','LABEL','COLLIDE'){
            '- insert:'
            '    - id: user-questions'
            "      name: '@deepseek-ai/dsh-user-questions'"
            '    - id: tool-ask-user'
            "      name: '@deepseek-ai/dsh-tool-ask-user'"
            '      config: {mode: timed, timeout: 1}'
          }
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'LABEL'){'    disabledHooks: [question-label-truncator]'}
          if($case -in 'NOENV','MUTED','CHAINOFF'){'    disabledHooks: [non-interactive-env]'}
          if($case -eq 'POLICY'){"    roles: {sisyphus: {permission: {bash: {'git *': deny}}}}"}
          if($case -eq 'BLOCK'){"    roles: {sisyphus: {permission: {pwsh: {'Write-Output *': deny}}}}"}
          if($case -eq 'ALLOW'){"    roles: {sisyphus: {permission: {bash: {'*': allow, 'other *': deny}}}}"}
          if($case -eq 'STRICT'){"    roles: {sisyphus: {permission: {bash: {'*': deny, 'git --version*': allow}}}}"}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif ($Suite -eq 'skills') {
        $message="/qa-check OMO_TEST_GESTURE_$case"
        if($case -in 'DISABLE','OVERRIDE','ALLOW','ARGS','NATIVE','BACKGROUND','CATEGORY','NOROUTE','NOSKILL'){$message="OMO_TEST_GESTURE_$case"}
        if($case -in 'NATIVE','BACKGROUND'){
          New-Item -ItemType Directory -Force -Path "$work\.dsh\skills\qa-other"|Out-Null
          Set-Content -LiteralPath "$work\.dsh\skills\qa-other\SKILL.md" -Value @('---','name: qa-other','description: Native priority','---','NATIVE_PRIORITY_OK') -Encoding utf8
        }
        @(
          '- id: dsh-omo'
          '  config:'
          if($case -eq 'OFF'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
          if($case -eq 'ALLOW'){'    enabledSkills: [qa-check]'}
          if($case -eq 'GATED'){'    roles: {sisyphus: {permission: {subagent: deny}}}'}
          if($case -in 'OVERRIDE','NOSKILL'){'    disabledSkills: [qa-check]'}
          '    skillDefinitions:'
          '      qa-other: {description: Other, template: OMO_SHADOW_BODY}'
          '      qa-check:'
          '        template: QA_GESTURE_BODY'
          '        description: QA_GESTURE_DESCRIPTION'
          '        argumentHint: QA_GESTURE_HINT'
          '        license: MIT'
          '        compatibility: DSH'
          '        metadata: {source: QA}'
          if($case -eq 'DISABLE'){'        disabled: true'}
          if($case -in 'CHILD','GATED','EXCLUDED'){
            '        agent: oracle'
            '        subtask: true'
          }
          if($case -eq 'MISMATCH'){'        agent: atlas'}
          if($case -eq 'UNKNOWN'){'        agent: mystery'}
          if($case -in 'CHILD','MODEL','NATIVE'){'        model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}'}
          if($case -eq 'DENY'){'        allowedTools: [read]'}
          if($case -eq 'EMPTY'){'        allowedTools: []'}
          if($case -eq 'EXCLUDED'){'- id: tool-skill';'  config: {excludedSkills: [qa-check]}'}
        )|Set-Content -LiteralPath $patch -Encoding utf8
      }elseif ($Suite -in 'teams','orphan') {
        $message="OMO_TEST_CREW_$case"
        if($case -eq 'KEYWORD'){$message="team mode $message"}
        @(
          if ($case -eq 'NAMED') {'- id: agent-team';'  config: {defaultEnabled: true}'}
          if ($case -eq 'CAPACITY') {'- id: subagent';'  config: {maxActiveSubagents: 1}'}
          '- id: dsh-omo'
          '  config:'
          if ($case -eq 'OFF') {'    defaultRole: off'}
          elseif ($case -eq 'READONLY') {'    defaultRole: prometheus'}
          else {'    defaultRole: sisyphus'}
          # The one-turn CLI disposes a queued native Goal on exit. Exercise
          # keyword team activation alone here. Goal rounds have a separate suite.
          '    goal: false'
          if ($case -eq 'TOOL') {'    disabledTools: [team_create]'}
          if ($case -eq 'HOOK') {'    disabledHooks: [team-mode-status-injector]'}
          if ($case -eq 'DENIED') {'    roles: {sisyphus: {permission: {subagent: deny}}}'}
          if ($case -eq 'GUARD') {'    roles: {sisyphus: {permission: {send_message: deny}}}'}
          '    categories: {quick: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}}'
          '    teamMode:'
          if($case -in 'NAMED','DEFAULT','KEYWORD'){'      enabled: false'}else{'      enabled: true'}
          if($case -eq 'LIMIT'){'      maxMembers: 1'}
          if($case -eq 'MAIL'){
            '      messagePayloadMaxBytes: 2048'
            '      recipientUnreadMaxBytes: 1024'
            '      maxWallClockMinutes: 17'
            '      maxMemberTurns: 27'
            '      maxMessagesPerRun: 42'
          }
          '      teams:'
          '        - name: reviews'
          '          scope: user'
          '          members:'
          '            - {name: analyst, subagentType: atlas, prompt: OMO_TEST_PEER_NAMED}'
        )|Set-Content -LiteralPath $patch -Encoding utf8
      } elseif ($Suite -in 'routing','catalog') {
        $message=if($Suite -eq 'catalog'){"OMO_TEST_CATALOG_$case"}else{"OMO_TEST_CHAIN_$case"}
        @(
          '- id: llm-retry'
          '  disabled: true'
          if ($case -eq 'BUILTIN' -or $Suite -eq 'catalog') {
            # Catalog identities only. Both use the same loopback endpoint.
            # DSH replaces the entire provider dictionary on patch.
            foreach ($line in Get-Content -LiteralPath $base -Encoding utf8) {
              if ($line -eq '- id: agent-default-model') { break }
              $line
            }
            '      openai:'
            '        displayName: Local catalog fixture'
            '        apiKeyEnv: DSH_OMO_SMOKE_KEY'
            '        api: openai-completions'
            '        baseURL: http://127.0.0.1:18733/v1'
            '        compat: {supportsReasoningEffort: true}'
            '        models:'
            '          - {id: gpt-6-sol, name: Local A, contextWindow: 262144, maxTokens: 4096}'
            if($Suite -eq 'catalog' -and $case -ne 'BASIC'){
              '          - {id: gpt-5.6-sol, name: Local B, contextWindow: 262144, maxTokens: 4096, reasoningEfforts: {low: low, medium: medium, xhigh: xhigh}}'
              '          - {id: gpt-6-luna-fast, name: Local C, contextWindow: 262144, maxTokens: 4096, reasoningEfforts: {low: low, medium: medium}}'
            } else {
              '          - {id: gpt-5.6-sol, name: Local B, contextWindow: 262144, maxTokens: 4096, reasoningEfforts: {low: low, medium: medium}}'
            }
          }
          '- id: dsh-omo'
          '  config:'
          '    defaultRole: sisyphus'
          if($Suite -eq 'catalog'){
            if($case -eq 'EXPLICIT'){'    roles: {oracle: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}}'}
            if($case -eq 'FILTER'){'    allowedTaskProviders: [omo-fixture]'}
          } else {
          if ($case -notlike 'WAIT*' -and $case -notlike 'CHILD*') {'    modelFallback: true'}
          if ($case -eq 'DISABLED') {'    disabledHooks: [model-fallback]'}
          if ($case -eq 'PRECEDENCE') {'    runtimeFallback: true'; '    retryStatuses: [429]'}
          if ($case -eq 'DISABLED_PROVIDER') {'    disabledProviders: [hidden-route]'}
          if ($case -eq 'SILENT') {'    notifyOnFallback: false'}
          if ($case -like 'WAIT*' -or $case -like 'CHILD*') {
            '    runtimeFallback: true'
            if($case -eq 'WAIT_OFF' -or $case -like 'CHILD*') {'    fallbackTimeoutSeconds: 0'}
            else {'    fallbackTimeoutSeconds: 0.6'}
            if($case -eq 'CHILD_OFF') {'    firstPromptTimeoutSeconds: 0'} else {'    firstPromptTimeoutSeconds: 0.6'}
          }
          '    roles:'
          if($case -like 'CHILD*') {'      oracle:'} else {'      sisyphus:'}
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'
          if ($case -ne 'BUILTIN') {'        fallbackModels:'}
          if($case -in 'MISSING','WAIT_NO_ROUTE') {'          - {provider: missing-provider, model: missing-model}'}
          if($case -eq 'DISABLED_PROVIDER') {'          - {provider: hidden-route, model: hidden}'}
          if($case -notin 'WAIT_NO_ROUTE','BUILTIN') {
            if($case -eq 'MODEL') {'          - {provider: omo-fixture, model: omo-think, reasoningEffort: high}'}
            '          - {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium, maxTokens: 835}'
            '          - {provider: omo-fixture, model: omo-fixture}'
          }
          }
        ) | Set-Content -LiteralPath $patch -Encoding utf8
      } else {
      @(
        '- id: dsh-omo'
        '  config:'
        if ($case -eq 'OFF') {'    defaultRole: off'}
        elseif ($case -eq 'READONLY') {'    defaultRole: prometheus'}
        else {'    defaultRole: sisyphus'}
        if ($case -eq 'DENY') {'    roles: {sisyphus: {permission: {bash: deny}}}'}
        if ($case -eq 'NATIVE') {'    roles: {sisyphus: {permission: {pwsh: deny}}}'}
        if ($case -eq 'HOOK') {'    disabledHooks: [monitor-status-injector]'}
        if ($case -eq 'DISABLED') {'    disabledTools: [monitor_start]'}
        if ($case -ne 'DEFAULT') {
          '    monitor:'
          '      enabled: true'
          if ($case -in 'MATCH','LIVE','ALLOW') {'      liveModeEnabled: true'}
          if ($case -eq 'LIMIT') {'      maxMonitorsPerSession: 1'}
          if ($case -eq 'TIMEOUT') {'      maxRuntimeMs: 1100'}
          if ($case -eq 'REJECT') {"      allowedCommands: ['Get-ChildItem']"}
          if ($case -eq 'PATTERN') {'      patternMaxLength: 5'}
          if ($case -in 'ALLOW','MATCH') {
            "      allowedCommands: ['Write-Output', ""Write-Output 'SKIP_A'; Write-Output 'KEEP_B'; Write-Output 'KEEP_C'; Write-Output 'KEEP_D'""]"
          }
          if ($case -eq 'MATCH') {
            '      ringMaxLines: 2'
            '      batchMaxLines: 2'
            '      batchMaxBytes: 1024'
            '      lineMaxBytes: 256'
          }
          '      flushIntervalMs: 250'
        }
      ) |Set-Content -LiteralPath $patch -Encoding utf8
      $message="OMO_TEST_MON_$case"
      }
      $lines=dsh --profile monitor --patch $base --patch $patch --json --permission-mode workspace-write --approval-policy never $message 2> "$dir\$case.err"
      $exit=$LASTEXITCODE
      $events=$lines|ForEach-Object {if ($_.StartsWith('{')){ConvertFrom-Json -InputObject $_}}
      $end=($events|Where-Object type -EQ 'final'|Select-Object -Last 1).reason.kind
      Write-Output "$case $end ($exit)"
      if($Suite -eq 'primary' -and $case.EndsWith('_REOPEN')){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(!$id){throw 'Missing primary session ID'}
        $restored=$message.Replace('_REOPEN','_RESTORED')
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never $restored 2> "$dir\reopen-$case.err" | Out-Null
        if($LASTEXITCODE){throw "Cannot reopen $case"}
      }
      if($Suite -eq 'wave' -and $case -eq 'LENGTH'){
        $id=($events | Where-Object type -EQ 'session' | Select-Object -First 1).sessionId
        if(!$id){throw 'Missing answer-length session ID'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_CHECK_RESUME" 2> "$dir\resume-length.err" |Out-Null
        if($LASTEXITCODE){throw 'Tools did not recover on the next request.'}
      }
      if (-not $end -or (Select-String -Path "$dir\$case.err" -SimpleMatch 'did not activate' -Quiet)) {throw "Host activation failed in $case."}
      if($Suite -eq 'skillmcp' -and $case -eq 'REOPEN'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(!$id){throw 'Missing skill MCP session ID'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_SKILLMCP_RETURN" 2> "$dir\return.err"|Out-Null
        if($LASTEXITCODE){throw 'MCP resume failed'}
      }
      if($Suite -eq 'modes' -and $case -eq 'REOPEN'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(!$id){throw 'Missing mode session ID'}
        (Get-Content -LiteralPath $patch -Raw).Replace('sisyphus: {mode: all','sisyphus: {mode: subagent')|Set-Content -LiteralPath $patch -Encoding utf8
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_MODE_RETURN" 2> "$dir\return.err"|Out-Null
        if($LASTEXITCODE){throw 'Role mode resume failed'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_MODE_NEXT" 2> "$dir\next.err"|Out-Null
        if($LASTEXITCODE){throw 'Second role mode resume failed'}
      }
      if($Suite -eq 'orphan'){
        $orphanCases[$case]=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if($exit -or -not $orphanCases[$case]){ throw "Missing team $case" }
      }
      if($Suite -eq 'ulw' -and $case -eq 'DOUBLE'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        foreach($next in 'OMO_TEST_ULW_PLAIN','ulw OMO_TEST_ULW_AGAIN'){
          dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never $next 2> "$dir\again.err"|Out-Null
          if($LASTEXITCODE){throw "Repeat ULW turn failed"}
        }
      }
      if($Suite -eq 'summaries' -and $case -eq 'REOPEN'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw 'Missing summary session'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_SUMMARY_AGAIN" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Cannot resume summary'}
      }
      if($Suite -eq 'lifetime' -and $case -in 'REOPEN','TIMERS'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw 'Missing lifetime session'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_COLD_$case" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Cannot resume background task'}
      }
      if($Suite -eq 'slash' -and $case -eq 'REOPEN'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw 'Missing slash session'}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never $message 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Cannot repeat slash request'}
      }
      if($Suite -eq 'metadata' -and $case -ne 'FORBIDDEN'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw "Missing parent session"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_META_RESUME$case" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Parent session failed to reopen'}
      }
      if($Suite -eq 'rules' -and $case -eq 'MATCH'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw "Missing rules session"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_RULES_REOPEN" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Rules session failed to reopen'}
      }
      if($Suite -eq 'hashline' -and $case -in 'BATCH','HOOK','OFF'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw "Missing edit session"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_ANCHORS_$case" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Edit session failed to reopen'}
      }
      if($Suite -eq 'board' -and $case -in 'FIELDS','DELETE','DENY'){
        $id=($events|Where-Object type -EQ 'session'|Select-Object -First 1).sessionId
        if(-not $id){throw "Missing board session"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_BOARD_RETURN$case" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Board session failed to reopen'}
      }
      if($Suite -eq 'pruning' -and $case -in 'ON','REUSE'){
        $id=($events | Where-Object type -EQ 'session' | Select-Object -First 1).sessionId
        if(-not $id){throw "No pruning session ID"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_CONTEXT_REOPEN" 2> "$dir\reopen.err" |Out-Null
        if($LASTEXITCODE){throw 'Pruning session failed to reopen'}
      }
      if($Suite -eq 'reviews' -and $case -in 'OKAY','FORGE'){
        $id=($events | Where-Object type -EQ 'session' | Select-Object -First 1).sessionId
        if(-not $id){throw "No review session ID"}
        dsh --profile monitor --patch $base --patch $patch --json --session-id $id --permission-mode workspace-write --approval-policy never "OMO_TEST_FOLLOW_$case" 2> "$dir\reopen-$case.err" |Out-Null
        if($LASTEXITCODE){throw 'Review session failed to reopen'}
      }
    }
    if($Suite -eq 'analysis' -and (Compare-Object $hashes (Get-FileHash -LiteralPath 'source.docx','source.xlsx','probe.txt').Hash)){
      throw 'A read-only analysis changed its source!'
    }
    if($Suite -eq 'orphan' -and -not $Only){. "$PSScriptRoot\orphan-probe.ps1"}
  } finally {Pop-Location}
  if(-not $Only) {
    node "$PSScriptRoot\check-$Suite.mjs" $dir
    if ($LASTEXITCODE) {throw 'Session assertions failed.'}
  }
  if($Suite -in 'skills','workflow','atlas','search'){
    dsh plugin --profile monitor remove dsh-omo-skill-probe | Out-Null
    if($LASTEXITCODE){throw 'Cannot remove the test skill reader'}
  }
  dsh plugin --profile monitor remove dsh-omo|Out-Null
  if ($LASTEXITCODE) {throw 'Bundle removal failed'}
} finally {
  if ($fixture -and -not $fixture.HasExited) {Stop-Process -Id $fixture.Id}
  $env:DSH_HOME=$oldHome
  $env:OMO_QA_ATLAS=$oldAtlas
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}
