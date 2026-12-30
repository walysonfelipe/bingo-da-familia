# Windows: acha um Node.js que sirva ou baixa um portatil para a pasta .node, sem mexer no sistema.
# Sem acentos de proposito: o PowerShell 5 le este arquivo na codificacao antiga.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $raiz

$esc = [char]27
$cores = $false

function Parar($mensagem) {
  if ($cores) { [Console]::Write("$esc[?25h") }
  Write-Host "`n  Nao deu certo: $mensagem`n" -ForegroundColor Red
  exit 1
}

function Serve($node) {
  try { $v = [version]((& $node --version) -replace '^v', '') } catch { return $false }
  return ($v.Major -ge 24) -or ($v.Major -eq 22 -and $v.Minor -ge 18)
}

# Liga as cores da janela. Sem elas (janela antiga, saida para arquivo), tudo vira texto simples.
function LigarCores {
  try {
    [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
    if ($env:TESTAR_CORES -eq '1') { return $true }
    if ([Console]::IsOutputRedirected -or [Console]::WindowWidth -lt 68) { return $false }
    Add-Type -Namespace Bingo -Name Tela -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int n);
[DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr h, out uint m);
[DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr h, uint m);
'@
    $saida = [Bingo.Tela]::GetStdHandle(-11)
    [uint32]$modo = 0
    if (-not [Bingo.Tela]::GetConsoleMode($saida, [ref]$modo)) { return $false }
    return [Bingo.Tela]::SetConsoleMode($saida, [uint32]($modo -bor 4))
  } catch { return $false }
}

# Uma frase que troca a cada 3 segundos e uma fila de bolas que enche.
function Desenhar($parte, $segundos) {
  $frase = $frases[2 + [int][Math]::Floor($segundos / 3) % ($frases.Length - 2)]
  $cheias = [int][Math]::Floor($parte * 30)
  $fila = ''
  for ($i = 0; $i -lt 30; $i++) {
    if ($i -lt $cheias) { $fila += "$esc[38;5;$((27, 198, 93, 34, 202)[$i % 5])m$([char]0x25CF)" } else { $fila += "$esc[38;5;240m$([char]0x00B7)" }
    $fila += ' '
  }
  [Console]::Write("$esc[2A`r  $frase$esc[K`r`n  $fila$esc[0m$([int][Math]::Floor($parte * 100))%$esc[K`r`n")
}

function Baixar($endereco, $destino) {
  $pedido = [Net.HttpWebRequest]::Create($endereco)
  $pedido.Timeout = 30000
  $pedido.ReadWriteTimeout = 60000
  $resposta = $pedido.GetResponse()
  $sai = [IO.File]::Create($destino)
  try {
    $entra = $resposta.GetResponseStream()
    $total = $resposta.ContentLength
    $pedaco = New-Object byte[] 262144
    [long]$chegou = 0
    $relogio = [Diagnostics.Stopwatch]::StartNew()
    $proximo = 0
    while (($n = $entra.Read($pedaco, 0, $pedaco.Length)) -gt 0) {
      $sai.Write($pedaco, 0, $n)
      $chegou += $n
      if ($cores -and $total -gt 0 -and $relogio.ElapsedMilliseconds -ge $proximo) {
        Desenhar ($chegou / $total) $relogio.Elapsed.TotalSeconds
        $proximo = $relogio.ElapsedMilliseconds + 120
      }
    }
    if ($total -gt 0 -and $chegou -ne $total) { throw 'a conexao caiu no meio' }
    if ($cores) { Desenhar 1 $relogio.Elapsed.TotalSeconds }
  } finally { $sai.Dispose(); $resposta.Dispose() }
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
  $cores = LigarCores
  $frases = [IO.File]::ReadAllLines((Join-Path $PSScriptRoot 'frases.txt'), [Text.Encoding]::UTF8)
  if ($cores) {
    $logo = [IO.File]::ReadAllLines((Join-Path $PSScriptRoot 'logo.txt'), [Text.Encoding]::UTF8) -join "`r`n"
    [Console]::Write("$esc[2J$esc[3J$esc[H$esc[?25l$logo`r`n`r`n  $esc[1;38;5;220m$($frases[0])$esc[0m`r`n  $($frases[1])`r`n`r`n`r`n`r`n")
  } else {
    Write-Host "`n  BINGO DA FAMILIA`n`n  Preparando o jogo pela primeira vez. Pode levar alguns minutos."
    Write-Host "  Baixando o Node.js $versao..."
  }
  try {
    if (Test-Path -LiteralPath $pasta) { Remove-Item -LiteralPath $pasta -Recurse -Force }
    New-Item -ItemType Directory -Path $pasta | Out-Null
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Baixar "https://nodejs.org/dist/$versao/node-$versao-$arquivo" $zip
  } catch { Parar "o Node.js nao baixou. Confira a internet e tente de novo. ($($_.Exception.Message))" }
  if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $esperado) {
    Remove-Item -LiteralPath $pasta -Recurse -Force
    Parar 'o Node.js veio diferente do esperado. Tente de novo.'
  }
  try {
    if (Test-Path -LiteralPath (Join-Path $raiz 'apps\server\src\index.mjs')) {
      # O jogo ja vem montado: basta o node.exe, e extrair so ele leva segundos em vez de minutos.
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      New-Item -ItemType Directory -Path (Join-Path $pasta $versao) | Out-Null
      $aberto = [IO.Compression.ZipFile]::OpenRead($zip)
      try { [IO.Compression.ZipFileExtensions]::ExtractToFile($aberto.GetEntry("node-$versao-win-$cpu/node.exe"), $portatil) } finally { $aberto.Dispose() }
    } else {
      Expand-Archive -LiteralPath $zip -DestinationPath $pasta
      Rename-Item -LiteralPath (Join-Path $pasta "node-$versao-win-$cpu") -NewName $versao
    }
    Remove-Item -LiteralPath $zip
  } catch { Parar "nao consegui abrir o Node.js baixado. Mova a pasta do jogo para um caminho curto, como C:\bingo. ($($_.Exception.Message))" }
  $node = $portatil
  if ($cores) { [Console]::Write("$esc[?25h") }
  if (-not (Serve $node)) { Parar 'o Node.js baixado nao roda neste computador. O jogo precisa do Windows 10 ou mais novo.' }
}

& $node (Join-Path $PSScriptRoot 'jogar.mjs')
exit $LASTEXITCODE
