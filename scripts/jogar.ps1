# Windows: acha um Node.js que sirva ou baixa um portatil para a pasta .node, sem mexer no sistema.
# Sem acentos de proposito: o PowerShell 5 le este arquivo na codificacao antiga.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz

function Parar($mensagem) {
  Write-Host "`n  Nao deu certo: $mensagem`n" -ForegroundColor Red
  exit 1
}

function Serve($node) {
  try { $v = [version]((& $node --version) -replace '^v', '') } catch { return $false }
  return ($v.Major -ge 24) -or ($v.Major -eq 22 -and $v.Minor -ge 18)
}

$linhas = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'node-portatil.txt')
$versao = $linhas[0].Trim()
$pasta = Join-Path $raiz '.node'
$portatil = Join-Path (Join-Path $pasta $versao) 'node.exe'
$instalado = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1

if ($env:NODE_PORTATIL -ne '1' -and $instalado -and (Serve $instalado.Source)) {
  $node = $instalado.Source
} elseif ((Test-Path -LiteralPath $portatil) -and (Serve $portatil)) {
  $node = $portatil
} else {
  $cpu = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  $arquivo = "win-$cpu.zip"
  $esperado = ($linhas | Where-Object { $_.EndsWith(" $arquivo") }).Split(' ')[0]
  $zip = Join-Path $pasta 'node.zip'
  Write-Host "`n  Baixando o Node.js $versao (so na primeira vez, pode levar alguns minutos)..."
  try {
    if (Test-Path -LiteralPath $pasta) { Remove-Item -LiteralPath $pasta -Recurse -Force }
    New-Item -ItemType Directory -Path $pasta | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/$versao/node-$versao-$arquivo" -OutFile $zip
  } catch { Parar "o Node.js nao baixou. Confira a internet e tente de novo. ($($_.Exception.Message))" }
  if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $esperado) {
    Remove-Item -LiteralPath $pasta -Recurse -Force
    Parar 'o Node.js veio diferente do esperado. Tente de novo.'
  }
  try {
    Expand-Archive -LiteralPath $zip -DestinationPath $pasta
    Rename-Item -LiteralPath (Join-Path $pasta "node-$versao-win-$cpu") -NewName $versao
    Remove-Item -LiteralPath $zip
  } catch { Parar "nao consegui abrir o Node.js baixado. Mova a pasta do jogo para um caminho curto, como C:\bingo. ($($_.Exception.Message))" }
  $node = $portatil
  if (-not (Serve $node)) { Parar 'o Node.js baixado nao roda neste computador. O jogo precisa do Windows 10 ou mais novo.' }
}

& $node (Join-Path $PSScriptRoot 'jogar.mjs')
exit $LASTEXITCODE
