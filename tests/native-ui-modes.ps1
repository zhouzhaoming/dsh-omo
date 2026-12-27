[CmdletBinding()]
param([Parameter(Mandatory)][string]$Bundle,[switch]$Default, [switch]$SwitchModels, [switch]$PresetIsolation, [switch]$Editor, [switch]$PrimaryRoles, [switch]$Templates, [switch]$NativeModes, [switch]$GoalSwitch, [switch]$Writer, [switch]$Reconnect,
  [ValidateSet('sisyphus','hephaestus','prometheus','atlas')][string]$Journey)
$ErrorActionPreference='Stop'
$Bundle=(Get-Item -LiteralPath $Bundle).FullName
$oldTemp=$env:TEMP
$python=if($IsWindows){'python.exe'}else{'python3'}
$startOptions=if($IsWindows){@{WindowStyle='Hidden'}}else{@{}}
function Test-OmoPort([int]$Port) {
  return $Port -in [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
}
$dir=Join-Path ([IO.Path]::GetTempPath()) ('dsh-omo-qa-keys-'+[guid]::NewGuid().ToString('N').Substring(0,8))
$old=$env:DSH_HOME
$oldKey=$env:DSH_OMO_SMOKE_KEY
$oldElectron=$env:ELECTRON_RUN_AS_NODE
$server=$null
$fixture=$null
try{
  if(Test-OmoPort 18742){throw 'Web test port occupied'}
  $env:TEMP=Split-Path $dir
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-only-no-token'
  New-Item -ItemType Directory -Path "$dir/work"|Out-Null
  Write-Output $dir
  dsh --profile keyboard --from-default-profile web --dump-config |Out-Null
  if($LASTEXITCODE){throw 'Cannot initialize web profile'}
  dsh plugin --profile keyboard add $Bundle | Out-Null
  if($LASTEXITCODE){throw 'Cannot install bundle'}
  if('dsh-omo' -notin (Get-Content -LiteralPath "$dir/profiles/keyboard/package.json" -Raw | ConvertFrom-Json).dsh.profile.bundles){throw 'OMO bundle not active'}
  if($IsWindows){
    $bin=Split-Path (Get-Command dsh.cmd).Source
    $exe=(Resolve-Path "$bin\..\..\..\..\DeepSeek Harness.exe").Path
    $cli=(Resolve-Path "$bin\..\..\..").Path+'\app.asar\dsh\node_modules\@deepseek-ai\dsh-desktop-host\lib\cli.js'
    $arguments=@('--expose-internals',('"'+$cli+'"'))
  }else{
    $exe=(Get-Command dsh -CommandType Application).Source
    $arguments=@()
  }
  $arguments+=@('--profile','keyboard','--patch',('"'+$PSScriptRoot+'/native-fixture.yml"'))
  if($Journey -or $SwitchModels -or $PresetIsolation -or $PrimaryRoles -or $Templates -or $NativeModes -or $GoalSwitch -or $Writer){
    if(Test-OmoPort 18733){throw 'Loopback model port occupied'}
    $fixture=Start-Process -FilePath (Get-Command $python).Source -ArgumentList '-u',('"' + $PSScriptRoot + '/fixture.py"') @startOptions -PassThru -RedirectStandardOutput "$dir/fixture.jsonl" -RedirectStandardError "$dir/fixture.err"
    if($Journey){
      . "$PSScriptRoot/primary-profile.ps1"
      # DSH Web creates its default workspace below documentsDirectory.
      $webWork=New-Item -ItemType Directory -Path "$dir/work/deepseek-harness/default-workspace" -Force
      Initialize-OmoPrimaryWork -Work $webWork.FullName
      Set-OmoPrimaryPatch -Path "$dir/journey.yml" -Role sisyphus
      Set-Content "$dir/role.txt" -Value $Journey
      $arguments+=@('--patch',('"'+$dir+'/journey.yml"'))
    }elseif($NativeModes -or $GoalSwitch){
      @(
        '- id: goal'
        '  config: {defaultMaxGoalRounds: 2}'
      ) | Set-Content -LiteralPath "$dir/plan-goal.yml" -Encoding utf8
      $arguments+=@('--patch',('"'+$dir+'/plan-goal.yml"'))
    }elseif($Writer){
      @(
        '- id: dsh-omo'
        '  config:'
        '    categories:'
        '      writing:'
        '        model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}'
      ) | Set-Content -LiteralPath "$dir/writer.yml" -Encoding utf8
      $arguments+=@('--patch',('"'+$dir+'/writer.yml"'))
    }elseif($PrimaryRoles){
      $arguments[-1]='"'+$PSScriptRoot+'/native-primary-fixture.yml"'
    }elseif(!$Templates){
      $arguments[-1]='"'+$PSScriptRoot+'/native-switch-fixture.yml"'
      $arguments+=@('--patch',('"'+$PSScriptRoot+'/../review/release/omo-models.patch.yml"'))
    }
  }elseif(!$Default -and !$Editor -and !$Reconnect){
    @(
      '- id: dsh-omo'
      '  config:'
      '    roles:'
      '      sisyphus: {mode: all, color: "#123456"}'
      '      oracle: {mode: primary, color: "#336699"}'
      '      atlas: {mode: subagent}'
      '      inspector: {mode: all, name: 资料核验, color: "#774411", prompt: QA_MODE_CUSTOM}'
    ) |Set-Content -LiteralPath "$dir/mode.yml" -Encoding utf8
    $arguments+=@('--patch',('"'+$dir+'/mode.yml"'))
  }
  $workspacePath=Join-Path $dir 'work'
  @('- id: workspace-controller','  config:',("    documentsDirectory: "+(ConvertTo-Json $workspacePath -Compress)))|Set-Content -LiteralPath "$dir/workspace.yml" -Encoding utf8
  $arguments+=@('--patch',('"'+$dir+'/workspace.yml"'))
  $arguments+=@('--host','127.0.0.1','--port','18742','--no-open')
  $startWeb={
    if($IsWindows){$env:ELECTRON_RUN_AS_NODE='1'}
    $server=Start-Process -FilePath $exe -ArgumentList $arguments -PassThru @startOptions -WorkingDirectory "$dir/work" -RedirectStandardOutput "$dir/log.out" -RedirectStandardError "$dir/log.err"
    $env:ELECTRON_RUN_AS_NODE=$oldElectron
    for($i=0;$i -lt 90;$i++){
      if($server.HasExited){throw 'Web host exited'}
      if(Select-String -LiteralPath "$dir/log.out","$dir/log.err" -SimpleMatch '127.0.0.1:18742/?token=' -Quiet){break}
      Start-Sleep -Milliseconds 400
    }
  }
  . $startWeb
  if($Journey){& $python "$PSScriptRoot/ui-primary-jobs.py" $Journey}
  elseif($NativeModes){& $python "$PSScriptRoot/ui-plan-goal.py"}
  elseif($GoalSwitch){& $python "$PSScriptRoot/ui-plan-goal.py" --goal-switch}
  elseif($Writer){& $python "$PSScriptRoot/ui-writing.py"}
  elseif($Reconnect){& $python "$PSScriptRoot/ui-reconnect.py"}
  elseif($Templates){& $python "$PSScriptRoot/ui-templates.py"}elseif($PrimaryRoles){& $python "$PSScriptRoot/ui-switch.py" --primary}elseif($Editor){& $python "$PSScriptRoot/ui-editor.py"}elseif($PresetIsolation){& $python "$PSScriptRoot/ui-isolation.py"}elseif($SwitchModels){& $python "$PSScriptRoot/ui-switch.py"}elseif($Default){& $python "$PSScriptRoot/ui-keyboard.py"}else{& $python "$PSScriptRoot/ui-modes.py"}
  if($LASTEXITCODE){throw 'Web role test failed'}
  if($Journey){
    node "$PSScriptRoot/check-primaryjobs.mjs" $dir
    if($LASTEXITCODE){throw 'Web primary trace verification failed'}
  }
  if($NativeModes){
    Stop-Process -Id $server.Id
    if(!$server.WaitForExit(5000)){throw 'Test host did not stop'}
    . $startWeb
    & $python "$PSScriptRoot/ui-plan-goal.py" --resume
    if($LASTEXITCODE){throw 'Native Atlas restore failed'}
  }
  if($SwitchModels){
    node "$PSScriptRoot/check-switch.mjs" $dir
    if($LASTEXITCODE){throw 'Model routing verification failed'}
  }
}finally{
  if($fixture -and !$fixture.HasExited){Stop-Process -Id $fixture.Id}
  if($server -and !$server.HasExited){ Stop-Process -Id $server.Id; $server.WaitForExit(5000)|Out-Null }
  $env:ELECTRON_RUN_AS_NODE=$oldElectron
  $env:TEMP=$oldTemp
  $env:DSH_HOME=$old
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}
