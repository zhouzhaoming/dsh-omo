# Read only the expected DSH plugin ids from disposable QA profiles.
param(
  [Parameter(Mandatory=$true)][string]$TestHome,
  [Parameter(Mandatory=$true)][string]$ProfileName,
  [ValidateSet('headless','web')][string]$Kind='headless'
)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path -LiteralPath $TestHome).Path
if (-not $dir.StartsWith([IO.Path]::GetTempPath(),[StringComparison]::OrdinalIgnoreCase) -or (Split-Path -Leaf $dir) -notlike 'dsh-omo-qa-*' -or $ProfileName -notmatch '^[a-z0-9-]+$') {throw 'Use an isolated OMO test profile.'}
if (-not (Test-Path -LiteralPath (Join-Path "$dir\profiles" $ProfileName))) {throw 'Test profile not found.'}
$old=$env:DSH_HOME
try {
  $env:DSH_HOME=$dir
  $version=(dsh --version | Out-String).Trim()
  $dump=dsh --profile $ProfileName --dump-config
  if($LASTEXITCODE) {throw 'Cannot read native DSH inventory.'}
  $ids=@('dsh-omo','agent','agent-loop','agent-preset-registry','system-prompt','tools','llm','agent-default-model','session','settings','config-editor','storage-domain','session-query-sqlite','subagent','tool-subagent','subagent-spawn-in-process','tool-subagent-control','goal','goal-round-driver','tool-todo','agent-team','tool-agent-team','agent-instructions','commands','skill','skill-filesystem','tool-skill','tool-fs','tool-fs-search','tool-pwsh','tool-jobs','jobs','compaction-basic','tool-result-pruner','spill-policy','attachment-local','mcp-manager','ui-sidebar','entry-customization','ui-settings','ui-conversation','ui-model-selection','ui-subagent','ui-agent-team','ui-settings-subagent','terminal-controller')
  $records=[ordered]@{}
  $nested=@{}
  $current=''
  foreach($line in $dump) {
    if($line -match '^- id: ([-a-z0-9]+)$'){
      $current=$Matches[1]
      if($current -in $ids){$records[$current]=$true}
    } elseif($line -match '^  disabled: true$' -and $current -in $ids) {
      $records[$current]=$false
    } elseif($line -match '^\s+- id: ([-a-z0-9]+)$' -and $Matches[1] -in $ids) {
      $nested[$Matches[1]]=$true
    }
  }
  if(-not $records['dsh-omo']) {throw 'OMO is not configured for this test profile.'}
  $result=[ordered]@{profile=$Kind;version=$version;rootConfigured=@($records.Keys|Where-Object {$records[$_]}|Sort-Object);rootDisabled=@($records.Keys|Where-Object {-not $records[$_]}|Sort-Object);nestedDefinitions=@($nested.Keys|Sort-Object)}
  $result|ConvertTo-Json -Depth 3
} finally {
  $env:DSH_HOME=$old
}
