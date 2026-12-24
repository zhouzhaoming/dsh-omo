# Run from native-extensions.ps1. Copy selected synthetic sessions to a
# second disposable DSH profile so that no existing log is ever removed.
$copyHome=Join-Path $dir 'partial'
$storeName='storages\dsh_omo_team.json'
function Read-TeamSnapshot([string]$homeDir){
  (Get-Content -Raw -LiteralPath (Join-Path $homeDir $storeName) | ConvertFrom-Json -AsHashtable).tables.runs
}
$runs=Read-TeamSnapshot $dir
$skipIds=@($orphanCases.GONE, $orphanCases.EMPTY, $runs[$orphanCases.PEER].members[1].sessionId, $runs[$orphanCases.EMPTY].members[1].sessionId)
$files=Get-ChildItem -LiteralPath "$dir\sessions" -File -Recurse -Filter 'session.v4.jsonl.zstd'
if($runs.Count -ne 4 -or $files.Count -ne 8 -or ($skipIds|Sort-Object -Unique).Count -ne 4){throw 'Bad orphan fixtures'}
$checks=[ordered]@{}
function Measure-TeamSnapshot([string]$homeDir){
  $items=Read-TeamSnapshot $homeDir
  $stats=[ordered]@{}
  foreach($key in $orphanCases.Keys){
    $run=$items[$orphanCases[$key]]
    if(!$run -or $run.members.Count -ne 2){throw "Lost membership $key"}
    $hashes=foreach($member in $run.members){
      $file=@($files|Where-Object {$_.Directory.Name -ceq $member.sessionId})
      if($file.Count -ne 1){throw 'Missing source log'}
      $target=Join-Path $homeDir ([IO.Path]::GetRelativePath($dir, $file[0].FullName))
      if(Test-Path -LiteralPath $target){(Get-FileHash -LiteralPath $target).Hash}else{'missing'}
    }
    $stats[$key]=[ordered]@{team=$run.teamRunId;state=$run.state;owned=$run.owned;at=$run.orphanedAt;members=$run.members.sessionId;logs=$hashes}
  }
  $stats
}
$checks.original=Measure-TeamSnapshot $dir
try{
  $env:DSH_HOME=$copyHome
  dsh --profile monitor --from-default-profile headless --dump-config |Out-Null
  if($LASTEXITCODE){throw 'Cannot create snapshot profile'}
  dsh plugin --profile monitor add $Bundle | Out-Null
  if($LASTEXITCODE){throw 'Cannot install snapshot bundle'}
  New-Item -Path "$copyHome\storages" -ItemType Directory -Force | Out-Null
  Get-ChildItem -LiteralPath "$dir\storages" -File -Filter '*.json' | Copy-Item -Destination "$copyHome\storages"
  foreach($file in $files){
    if($skipIds -contains $file.Directory.Name){continue}
    $dest=Join-Path $copyHome ([IO.Path]::GetRelativePath($dir, $file.FullName))
    New-Item -Path (Split-Path $dest) -ItemType Directory -Force|Out-Null
    Copy-Item -LiteralPath $file.FullName -Destination $dest
  }
  foreach($phase in 'hookOff','teamOff','roleOff','enabled','reopen'){
    @(
      '- id: dsh-omo'
      '  config:'
      if($phase -eq 'roleOff'){'    defaultRole: off'}else{'    defaultRole: sisyphus'}
      if($phase -eq 'teamOff'){'    teamMode: {enabled: false}'}else{'    teamMode: {enabled: true}'}
      if($phase -eq 'hookOff'){'    disabledHooks: [team-lead-orphan-handler]'}
    )|Set-Content -LiteralPath $patch -Encoding utf8
    $resumeArgs=@()
    if($phase -eq 'reopen'){$resumeArgs=@('--session-id',$orphanCases.KEEP)}
    $result=dsh --profile monitor --patch $base --patch $patch --json @resumeArgs --permission-mode workspace-write --approval-policy never "OMO_TEST_ORPHAN_$phase" 2> "$dir\$phase.err"
    if($LASTEXITCODE -or !($result -match '"type":\s*"final"')){throw "Cannot run $phase"}
    $checks[$phase]=Measure-TeamSnapshot $copyHome
  }
  $checks.after=Measure-TeamSnapshot $dir
  $checks|ConvertTo-Json -Depth 9|Set-Content -LiteralPath "$dir\orphan.json" -Encoding utf8
  dsh plugin --profile monitor remove dsh-omo|Out-Null
  if ($LASTEXITCODE){throw 'Snapshot bundle removal failed'}
}finally{
  $env:DSH_HOME=$dir
}
