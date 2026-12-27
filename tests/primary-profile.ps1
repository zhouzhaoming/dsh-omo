# Shared by the CLI and Web primary-role suites. Only used inside their new temporary profiles.
function Initialize-OmoPrimaryWork([string]$Work) {
  $data=@{
    'invoice.txt'='INV-2026-0042'
    'service.log'="first`nE429`nthird"
    'stage.env.example'='STAGE=dev'
    'settings.py'='MAX_RETRIES = 3'
    'dev.ini'='timeout=20'
    'prod.ini'='timeout=60'
    '发布 说明.md'='灰度开始日期 2026-01-15'
    'sales.csv'="shop,total`nA,20`nB,35"
    'payload.json'='{"orderStatus":"open"}'
    'shipping.js'='module.exports = (price,fee) => price - fee;'
    'announcement.txt'='V1'
    'archive.md'='ORIGINAL'
    'product.txt'='CHANNEL=stable'
    'acceptance.txt'='ACCEPTANCE_READY'
  }
  foreach($file in $data.Keys){Set-Content -LiteralPath (Join-Path $Work $file) -Value $data[$file] -Encoding utf8}
}
function Set-OmoPrimaryPatch([string]$Path,[string]$Role) {
  @(
    '- id: dsh-omo'
    '  config:'
    '    auto: false'
    "    defaultRole: $Role"
    '    roles:'
    '      sisyphus: {promptAppend: QA_LEAD_SISYPHUS, model: {provider: omo-fixture, model: omo-think, reasoningEffort: high}}'
    '      hephaestus: {promptAppend: QA_LEAD_HEPHAESTUS, model: {provider: omo-fixture, model: omo-think, reasoningEffort: low}}'
    '      prometheus: {promptAppend: QA_LEAD_PROMETHEUS, model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: medium}}'
    '      atlas: {promptAppend: QA_LEAD_ATLAS, model: {provider: omo-fixture, model: gpt-5.5-omo-test, reasoningEffort: high}}'
    foreach ($key in 'explore','librarian','oracle','metis','momus','sisyphus-junior'){
      "      $($key): {model: {provider: omo-fixture, model: omo-fixture}}"
    }
    '      access-review: {mode: subagent, prompt: Review accessibility, model: {provider: omo-fixture, model: omo-fixture}}'
    '    categories:'
    '      legacy-quick: {disabled: true}'
    '      visual-engineering: {model: {provider: omo-fixture, model: omo-fixture}}'
    '      writing: {model: {provider: omo-fixture, model: omo-fixture}}'
  )|Set-Content -LiteralPath $Path -Encoding utf8
}
