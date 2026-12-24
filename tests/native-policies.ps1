# Exercise host-owned services in a disposable profile. No network credentials.
[CmdletBinding()]
param(
  [string]$Bundle = (Get-Location).Path
)
$ErrorActionPreference='Stop'
$oldHome=$env:DSH_HOME
$oldKey=$env:DSH_OMO_SMOKE_KEY
$dir=Join-Path ([IO.Path]::GetTempPath()) ("dsh-omo-qa-policies-"+[guid]::NewGuid().ToString('N').Substring(0,8))
$work=Join-Path $dir 'work'
$patch=Join-Path $dir 'policy.yml'
$fixture=$null
try {
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-only-no-token'
  New-Item -Path $work,"$dir\skills\policy-public","$dir\skills\policy-internal" -ItemType Directory -Force|Out-Null
  Set-Content -LiteralPath "$work\pressure.txt" -Value (1..1000 |ForEach-Object {"Line $_ OMO synthetic test record."}) -Encoding utf8
  Set-Content -LiteralPath "$work\shell.txt" -Value 'OMO_SHELL_READ_OK'
  Set-Content -LiteralPath "$dir\skills\policy-public\SKILL.md" -Value @('---','name: policy-public','description: POLICY_SKILL_DESCRIPTION','metadata: {origin: local-test}','---','POLICY_SKILL_BODY') -Encoding utf8
  Set-Content -LiteralPath "$dir\skills\policy-internal\SKILL.md" -Value @('---','name: policy-internal','description: Internal test only','disable-model-invocation: true','---','POLICY_INTERNAL_BODY') -Encoding utf8
  $skills="$dir\skills".Replace('\','/').Replace("'","''")
  if (Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue) {throw 'Fixture port in use.'}
  $fixture=Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"' + $PSScriptRoot + '\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
  Write-Output $dir
  dsh --profile policies --from-default-profile headless --dump-config |Out-Null
  if ($LASTEXITCODE) {throw 'Cannot create DSH profile'}
  dsh plugin --profile policies add $Bundle|Out-Null
  if ($LASTEXITCODE) {throw 'Cannot install test package'}
  if ($fixture.HasExited) {throw 'Fixture did not start.'}
  $base=Join-Path $PSScriptRoot 'native-fixture.yml'
  Push-Location -LiteralPath $work
  try {
    foreach($case in 'BREAK_REPEAT','BREAK_DISABLED','BREAK_TOTAL','THINK_NATIVE','THINK_EXPLICIT','THINK_DISABLED','THINK_CODE','THINK_UNSUPPORTED','GIT_CONFIG','GIT_DEFAULT','BROWSER_PROVIDER','BROWSER_UNSELECTED','SHELL_READ','SHELL_OFF','ROUTE_DENY','ROUTE_ONE','ROUTE_TWO','ROUTE_DISABLED','SKILL_POLICY_PUBLIC','SKILL_POLICY_INTERNAL','PRESSURE_OFF','PRESSURE','OVERFLOW') {
      @(
        '- id: llm-retry'
        '  disabled: true'
        '- id: skill-filesystem'
        '  config:'
        '    includeDefaultRoots: false'
        "    customSkillDirs: ['$skills']"
        '- id: dsh-omo'
        '  config:'
        '    defaultRole: sisyphus'
        if ($case -like 'THINK_*' -and $case -ne 'THINK_UNSUPPORTED') {
          if ($case -eq 'THINK_DISABLED') {'    disabledHooks: [think-mode]'}
          '    roles:'
          '      sisyphus:'
          if ($case -eq 'THINK_EXPLICIT') {'        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'}
          else {'        model: {provider: omo-fixture, model: omo-think}'}
        }
        if ($case -like 'BREAK_*') {
          $enabled=if($case -eq 'BREAK_DISABLED') {'false'} else {'true'}
          "    circuitBreaker: {enabled: $enabled, maxToolCalls: 10, consecutiveThreshold: 5}"
          '- id: subagent'
          '  config: {maxActiveSubagents: 1}'
        }
        if ($case -eq 'GIT_CONFIG') {'    gitMaster: {commitFooter: OMO_LOCAL_FOOTER, includeCoAuthoredBy: false, gitEnvPrefix: OMO_LOCAL_GIT=1}'}
        if ($case -like 'BROWSER_*') {'    browserProvider: dev-browser'}
        if ($case -eq 'SHELL_OFF') {'    disabledHooks: [bash-file-read-guard]'}
        if($case -like 'ROUTE_*') {
          if ($case -ne 'ROUTE_DISABLED') {'    runtimeFallback: true'}
          if ($case -eq 'ROUTE_DENY') {'    retryStatuses: [429]'} else {'    retryStatuses: [503]'}
          if ($case -eq 'ROUTE_ONE') {'    maxFallbackAttempts: 1'} else {'    maxFallbackAttempts: 2'}
          '    roles:'
          '      sisyphus:'
          '        model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}'
          '        fallbackModels:'
          '          - {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}'
          '          - {provider: omo-fixture, model: omo-fixture}'
        }
        if ($case -like 'PRESSURE*' -or $case -eq 'OVERFLOW') {
          '- id: compaction-basic'
          '  config:'
          if ($case -eq 'PRESSURE_OFF') {'    auto: false'} else {'    auto: true'}
          if ($case -eq 'OVERFLOW') {'    thresholdRatio: 0.90'} else {'    thresholdRatio: 0.015'}
          '    headroomTokens: 4096'
          '    retainTokens: 20'
          '    compactionRetries: 0'
          '    maxOverflowRetries: 1'
          '    summarizationProvider: omo-fixture'
          '    summarizationModel: omo-think'
          '- id: tool-result-pruner'
          '  config: {thresholdChars: 2048, headChars: 512, tailChars: 256}'
        }
      ) |Set-Content -LiteralPath $patch -Encoding utf8
      $message="OMO_TEST_$case"
      if ($case -like 'THINK_*') {$message=if($case -eq 'THINK_CODE') {'`think` '+$message} else {'请思考 '+$message}}
      $lines=dsh --profile policies --patch $base --patch $patch --json --permission-mode workspace-write --approval-policy never $message 2> "$dir\$case.err"
      $exit=$LASTEXITCODE
      $events=$lines|ForEach-Object {if ($_.StartsWith('{')){ConvertFrom-Json -InputObject $_}}
      $end=($events|Where-Object type -EQ 'final'|Select-Object -Last 1).reason.kind
      Write-Output "$case $end ($exit)"
      if (-not $end -or (Select-String -Path "$dir\$case.err" -SimpleMatch 'did not activate' -Quiet)) {throw "Host activation failed in $case."}
    }
  } finally {Pop-Location}
  node "$PSScriptRoot\check-policies.mjs" $dir
  if ($LASTEXITCODE) {throw 'Session assertions failed.'}
  node "$PSScriptRoot\check-pairs.mjs" $dir
  if ($LASTEXITCODE) {throw 'Unbalanced tool records.'}
  dsh plugin --profile policies remove dsh-omo|Out-Null
  if ($LASTEXITCODE) {throw 'Bundle removal failed'}
} finally {
  if ($fixture -and -not $fixture.HasExited) {Stop-Process -Id $fixture.Id}
  $env:DSH_HOME=$oldHome
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}

