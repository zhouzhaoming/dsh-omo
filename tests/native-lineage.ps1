[CmdletBinding()]
param([string]$Bundle=(Get-Location).Path)
$ErrorActionPreference='Stop'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('dsh-omo-qa-lineage-'+[guid]::NewGuid().ToString('N').Substring(0,8))
$oldHome=$env:DSH_HOME
$oldKey=$env:DSH_OMO_SMOKE_KEY
$fixture=$null
try {
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-fixture'
  $work=Join-Path $dir work
  New-Item -ItemType Directory -Path "$work\src\host" -Force|Out-Null
  'export {};'|Set-Content "$work\src\host\fixture.ts" -Encoding utf8
  Write-Output $dir
  if(Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue){throw 'Fixture port occupied.'}
  $fixture=Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"'+$PSScriptRoot+'\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
  dsh --profile lineage --from-default-profile headless --dump-config | Out-Null
  if($LASTEXITCODE){throw 'Cannot create profile'}
  dsh plugin --profile lineage add $Bundle|Out-Null
  if($LASTEXITCODE -or $fixture.HasExited){throw 'Profile startup failed'}
  $common=@('--profile','lineage','--patch',"$PSScriptRoot\native-fixture.yml",'--json','--permission-mode','workspace-write','--approval-policy','never')
  $patch=Join-Path $dir 'lineage.yml'
  @(
    '- id: subagent'
    '  config: {maxDepth: 2, maxActiveSubagents: 4}'
    '- id: dsh-omo'
    '  config:'
    '    roles:'
    '      oracle: {model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}'
    '      reviewer: {prompt: "QA intermediary"}'
  )|Set-Content -LiteralPath $patch -Encoding utf8
  $common=@('--patch',$patch)+$common
  Push-Location -LiteralPath $work
  try{
    dsh @common OMO_TEST_LINK_ROOT 2> "$dir\root.err"|Out-Null
    if($LASTEXITCODE){throw 'Error creating linked tasks'}
    $map=node "$PSScriptRoot\check-lineage.mjs" $dir inspect
    if($LASTEXITCODE){throw 'Error identifying tasks'}
    $ids=$map|ConvertFrom-Json
    foreach($stage in 'RESUME','RETRY','FOREIGN','DUPLICATE'){
      $target=if($stage -eq 'RETRY'){$ids.failed}elseif($stage -eq 'DUPLICATE'){$ids.second}else{$ids.first}
      $route=if($stage -eq 'FOREIGN'){@()}else{@('--session-id',$ids.root)}
      dsh @common @route "QA_TARGET_$target OMO_TEST_LINK_$stage" 2> "$dir\$stage.err"|Out-Null
      if($LASTEXITCODE){throw "Error in $stage"}
    }
    node "$PSScriptRoot\check-lineage.mjs" $dir verify
    if($LASTEXITCODE){throw 'Unexpected subagent history'}
  }finally{Pop-Location}
  dsh plugin --profile lineage remove dsh-omo |Out-Null
  if($LASTEXITCODE){throw 'Bundle removal failed'}
}finally{
  if($fixture -and !$fixture.HasExited){Stop-Process -Id $fixture.Id}
  $env:DSH_HOME=$oldHome
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}



