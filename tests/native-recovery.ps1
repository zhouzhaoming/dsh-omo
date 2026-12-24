[CmdletBinding()]
param([string]$Bundle=(Get-Location).Path)
$ErrorActionPreference='Stop'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('dsh-omo-qa-recovery-'+[guid]::NewGuid().ToString('N').Substring(0,8))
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
  dsh --profile repair --from-default-profile headless --dump-config | Out-Null
  if($LASTEXITCODE){throw 'Cannot create profile'}
  dsh plugin --profile repair add $Bundle|Out-Null
  if($LASTEXITCODE -or $fixture.HasExited){throw 'Profile startup failed'}
  $common=@('--profile','repair','--patch',"$PSScriptRoot\native-fixture.yml",'--json','--permission-mode','workspace-write','--approval-policy','never')
  Push-Location -LiteralPath $work
  try{
    foreach($stage in 'BEFORE','AFTER','BALANCED'){
      dsh @common "QA_REPAIR_$stage OMO_TEST_GLOB" 2> "$dir\$stage.err" |Out-Null
      if($LASTEXITCODE){throw "Cannot create $stage"}
    }
    $ids=node "$PSScriptRoot\check-recovery.mjs" $dir prepare
    if($LASTEXITCODE -or $ids.Count -ne 3){throw 'Unexpected recovery fixture'}
    foreach($id in $ids){
      dsh @common --session-id $id OMO_TEST_AFTER_RECOVERY 2> "$dir\$id.err"|Out-Null
      if($LASTEXITCODE){throw "Cannot resume $id"}
    }
    node "$PSScriptRoot\check-recovery.mjs" $dir verify
    if($LASTEXITCODE){throw 'Unexpected repaired history'}
  }finally{Pop-Location}
  dsh plugin --profile repair remove dsh-omo |Out-Null
  if($LASTEXITCODE){throw 'Bundle removal failed'}
}finally{
  if($fixture -and !$fixture.HasExited){Stop-Process -Id $fixture.Id}
  $env:DSH_HOME=$oldHome
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}

