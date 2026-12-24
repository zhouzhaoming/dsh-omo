# Extra native checks. -PublicMcp opts in to public test queries with no API keys.
[CmdletBinding()]
param(
  [string]$Bundle = (Get-Location).Path,
  [switch]$Terminal,
  [switch]$CheckTerminalDenial,
  [ValidateSet('workspace-write','danger-full-access')]
  [string]$TerminalPreset = 'workspace-write',
  [switch]$PublicMcp,
  [string]$LspSource
)
$ErrorActionPreference='Stop'
$oldHome=$env:DSH_HOME
$oldKey=$env:DSH_OMO_SMOKE_KEY
$dir=Join-Path ([IO.Path]::GetTempPath()) ("dsh-omo-qa-services-"+[guid]::NewGuid().ToString('N').Substring(0,8))
$work=Join-Path $dir 'work'
$patch=Join-Path $dir 'local.yml'
$fixture=$null
try {
  $env:DSH_HOME=$dir
  $env:DSH_OMO_SMOKE_KEY='local-only-no-token'
  New-Item -Path "$work\src" -ItemType Directory -Force|Out-Null
  Set-Content -LiteralPath "$work\public-check.txt" -Value 'fixed public MCP test'
  # A binary test pattern with a known 2:1 aspect ratio.
  @'
import sys,struct,zlib,pathlib
def chunk(kind,content):
    return struct.pack('>I',len(content))+kind+content+struct.pack('>I',zlib.crc32(kind+content))
w,h=1024,512
data=(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))
   +chunk(b'IDAT',zlib.compress((b'\0'+b'\x7f\x33\xe2'*w)*h))+chunk(b'IEND',b''))
pathlib.Path(sys.argv[1],'fixture-wide.png').write_bytes(data)
'@ | python - $work
  if ($LASTEXITCODE) {throw 'Could not create test pattern.'}
  if (Get-NetTCPConnection -LocalPort 18733 -State Listen -ErrorAction SilentlyContinue) {throw 'Fixture port in use.'}
  $fixture=Start-Process -FilePath (Get-Command python.exe).Source -ArgumentList '-u',('"' + $PSScriptRoot + '\fixture.py"') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$dir\fixture.jsonl" -RedirectStandardError "$dir\fixture.err"
  dsh --profile services --from-default-profile headless --dump-config |Out-Null
  if ($LASTEXITCODE) {throw 'Cannot create DSH profile'}
  dsh plugin --profile services add $Bundle|Out-Null
  if ($LASTEXITCODE) {throw 'Cannot install test package'}
  if ($fixture.HasExited) {throw 'Fixture did not start.'}
  Write-Output $dir
  $cfg=(Get-Content -LiteralPath "$PSScriptRoot\native-fixture.yml" -Raw -Encoding utf8).Replace('        displayName: OMO integration fixture',"        requestImageMaxDimension: 256"+[Environment]::NewLine+"        displayName: OMO integration fixture")
  $cases=@('LARGE_FRAME','TASK_BOARD')
  if ($Terminal -or $CheckTerminalDenial) {
    $shell=(Get-Command powershell.exe).Source.Replace('\','/').Replace("'","''")
    $cases+='TERMINAL_DENIED'
    if ($Terminal) {$cases+='TERMINAL_FLOW'}
  }
  if ($PublicMcp) { $cases += 'CONNECTED_READ' }
  if ($LspSource) {
    node "$PSScriptRoot\build-lsp-test.mjs" $LspSource $dir
    if ($LASTEXITCODE) {throw 'Cannot build reference stdio language server.'}
    $cases += 'LSP_PARENT','LSP_READER'
    $node = (Get-Command node.exe).Source.Replace('\','/').Replace("'","''")
    $lsp = "$dir\lsp.mjs".Replace('\','/').Replace("'","''")
    $workspace = $work.Replace('\','/').Replace("'","''")
    Set-Content -LiteralPath "$work\tsconfig.json" -Value '{"compilerOptions":{"strict":true,"target":"es2022","module":"NodeNext","noEmit":true}}' -Encoding utf8
    Set-Content -LiteralPath "$work\sample.ts" -Value @('const testString: string = 32;','export const testValue = testString;') -Encoding utf8
  }
  Push-Location -LiteralPath $work
  try {
    foreach($case in $cases) {
      @(
        $cfg
        '- id: dsh-omo'
        '  config:'
        '    defaultRole: sisyphus'
        if ($case -like 'TERMINAL_*') {
          if($case -eq 'TERMINAL_DENIED') {'    roles: {sisyphus: {permission: {bash: deny}}}'}
          '- insert:'
          '    - id: terminal'
          "      name: '@deepseek-ai/dsh-terminal'"
          '    - id: terminal-controller'
          "      name: '@deepseek-ai/dsh-api-terminal-controller'"
          "      config: {shell: {name: powershell, path: '$shell', args: ['-NoLogo','-NoProfile']}}"
          '    - id: terminal-panel'
          "      name: '@deepseek-ai/dsh-terminal-panel'"
          "      config: {readUserTerminals: false, timeoutMs: 15000}"
          '    - id: tool-terminal'
          "      name: '@deepseek-ai/dsh-tool-terminal'"
        }
        if ($case -eq 'TASK_BOARD') {
          '- id: agent-team'
          '  config:'
          '    defaultEnabled: true'
        }
        if ($case -eq 'CONNECTED_READ') {
          '- insert:'
          '    - id: mcp-manager'
          "      name: '@deepseek-ai/dsh-mcp-manager'"
          '      config:'
          '        servers:'
          "          websearch: {transport: streamable-http, url: 'https://mcp.exa.ai/mcp?tools=web_search_exa'}"
          "          context7: {transport: streamable-http, url: 'https://mcp.context7.com/mcp'}"
          "          grep_app: {transport: streamable-http, url: 'https://mcp.grep.app'}"
        }
        if ($case -like 'LSP_*') {
          '- insert:'
          '    - id: mcp-manager'
          "      name: '@deepseek-ai/dsh-mcp-manager'"
          '      config:'
          '        servers:'
          '          lsp:'
          '            transport: stdio'
          '            toolCallTimeoutMs: 95000'
          "            cwd: '$workspace'"
          "            command: '$node'"
          "            args: ['$lsp', mcp]"
          "            env: {USERPROFILE: '$workspace', HOME: '$workspace'}"
        }
      ) |Set-Content -LiteralPath $patch -Encoding utf8
      # Limit this separate preset test to two fixed commands from fixture.py.
      $preset=if ($case -like 'TERMINAL_*') {$TerminalPreset} else {'workspace-write'}
      $lines=dsh --profile services --patch $patch --json --permission-mode $preset --approval-policy never "OMO_TEST_$case" 2> "$dir\$case.err"
      $exit=$LASTEXITCODE
      $events=$lines|ForEach-Object {if ($_.StartsWith('{')){ConvertFrom-Json -InputObject $_}}
      $end=($events|Where-Object type -EQ 'final'|Select-Object -Last 1).reason.kind
      Write-Output "$case $end"
      if ($exit -ne 0 -or $end -ne 'completed') {throw "DSH case $case failed."}
      if (Select-String -Path "$dir\$case.err" -SimpleMatch 'did not activate' -Quiet) {throw "A plugin failed to load in $case."}
    }
  } finally {Pop-Location}
  $mode=if ($PublicMcp) {'--public'} else {'--local'}
  $language = if ($LspSource) {'--lsp'} else {'--none'}
  $term=if ($Terminal) {'--terminal'} elseif ($CheckTerminalDenial) {'--terminal-denial'} else {'--none'}
  node "$PSScriptRoot\check-services.mjs" $dir $mode $language $term
  if ($LASTEXITCODE) {throw 'Native service verification failed.'}
  dsh plugin --profile services remove dsh-omo|Out-Null
  if ($LASTEXITCODE) {throw 'Service smoke removal failed'}
} finally {
  if ($fixture -and -not $fixture.HasExited) {Stop-Process -Id $fixture.Id}
  $env:DSH_HOME=$oldHome
  $env:DSH_OMO_SMOKE_KEY=$oldKey
}
