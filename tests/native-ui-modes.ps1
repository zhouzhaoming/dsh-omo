[CmdletBinding()]
param([Parameter(Mandatory)][string]$Bundle,[switch]$Default, [switch]$SwitchModels, [switch]$PresetIsolation, [switch]$Editor, [switch]$PrimaryRoles)
$ErrorActionPreference='Stop'
$Bundle=(Get-Item -LiteralPath $Bundle).FullName
$dir=Join-Path $env:TEMP ('dsh-omo-qa-keys-'+[guid]::NewGuid().ToString('N').Substring(0,8))
$old=$env:DSH_HOME
$oldKey=$env:DSH_OMO_SMOKE_KEY
$oldElectron=$env:ELECTRON_RUN_AS_NODE
$server=$null
$fixture=$null
try{
  if(Get-NetTCPConnection -LocalPort 18742 -State Listen -ErrorAction SilentlyContinue){throw 'Web test port occupied'}
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-only-no-token'
  New-Item -ItemType Directory -Path "$dir/work"|Out-Null
  Write-Output $dir
  dsh --profile keyboard --from-default-profile web --dump-config |Out-Null
  if($LASTEXITCODE){throw 'Cannot initialize web profile'}
  dsh plugin --profile keyboard add $Bundle | Out-Null
  if($LASTEXITCODE){throw 'Cannot install bundle'}
  if('dsh-omo' -notin (Get-Content -LiteralPath "$dir/profiles/keyboard/package.json" -Raw | ConvertFrom-Json).dsh.profile.bundles){throw 'OMO bundle not active'}
  $bin=Split-Path (Get-Command dsh.cmd).Source
  $exe=(Resolve-Path "$bin\..\..\..\..\DeepSeek Harness.exe").Path
  $cli=(Resolve-Path "$bin\..\..\..").Path+'\app.asar\dsh\node_modules\@deepseek-ai\dsh-desktop-host\lib\cli.js'
  $arguments=@('--expose-internals',('"'+$cli+'"'),'--profile','keyboard','--patch',('"'+$PSScriptRoot+'\native-fixture.yml"'))
  if($SwitchModels -or $PresetIsolation -or $PrimaryRoles){
    if(Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue){throw 'Loopback model port occupied'}
    $fixture=Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"' + $PSScriptRoot + '\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
    if($PrimaryRoles){
      $arguments[-1]='"'+$PSScriptRoot+'\native-primary-fixture.yml"'
    }else{
      $arguments[-1]='"'+$PSScriptRoot+'\native-switch-fixture.yml"'
      $arguments+=@('--patch',('"'+$PSScriptRoot+'\..\review\release\omo-models.patch.yml"'))
    }
  }elseif(!$Default -and !$Editor){
    @(
      '- id: dsh-omo'
      '  config:'
      '    roles:'
      '      sisyphus: {mode: all, color: "#123456"}'
      '      oracle: {mode: primary, color: "#336699"}'
      '      atlas: {mode: subagent}'
      '      inspector: {mode: all, name: 资料核验, color: "#774411", prompt: QA_MODE_CUSTOM}'
    ) |Set-Content -LiteralPath "$dir\mode.yml" -Encoding utf8
    $arguments+=@('--patch',('"'+$dir+'\mode.yml"'))
  }
  $workspacePath=Join-Path $dir 'work'
  @('- id: workspace-controller','  config:',("    documentsDirectory: "+(ConvertTo-Json $workspacePath -Compress)))|Set-Content -LiteralPath "$dir\workspace.yml" -Encoding utf8
  $arguments+=@('--patch',('"'+$dir+'\workspace.yml"'))
  $arguments+=@('--host','127.0.0.1','--port','18742','--no-open')
  $env:ELECTRON_RUN_AS_NODE='1'
  $server=Start-Process -FilePath $exe -ArgumentList $arguments -PassThru -WindowStyle Hidden -WorkingDirectory "$dir/work" -RedirectStandardOutput "$dir/log.out" -RedirectStandardError "$dir/log.err"
  $env:ELECTRON_RUN_AS_NODE=$oldElectron
  for($i=0;$i -lt 90;$i++){
    if($server.HasExited){throw 'Web host exited'}
    if(Select-String -LiteralPath "$dir/log.out","$dir/log.err" -SimpleMatch '127.0.0.1:18742/?token=' -Quiet){break}
    Start-Sleep -Milliseconds 400
  }
  if($PrimaryRoles){python "$PSScriptRoot/ui-switch.py" --primary}elseif($Editor){python "$PSScriptRoot/ui-editor.py"}elseif($PresetIsolation){python "$PSScriptRoot/ui-isolation.py"}elseif($SwitchModels){python "$PSScriptRoot/ui-switch.py"}elseif($Default){python "$PSScriptRoot/ui-keyboard.py"}else{python "$PSScriptRoot/ui-modes.py"}
  if($LASTEXITCODE){throw 'Web role test failed'}
  if($SwitchModels){
    node "$PSScriptRoot/check-switch.mjs" $dir
    if($LASTEXITCODE){throw 'Model routing verification failed'}
  }
}finally{
  if($fixture -and !$fixture.HasExited){Stop-Process -Id $fixture.Id}
  if($server -and !$server.HasExited){ Stop-Process -Id $server.Id; $server.WaitForExit(5000)|Out-Null }
  $env:ELECTRON_RUN_AS_NODE=$oldElectron
  $env:DSH_HOME=$old
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}
