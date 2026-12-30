# Windows: deixa os celulares da casa chegarem ao jogo. Pede a autorizacao do Windows.
# Libera so este Node.js, so nas portas do jogo e so para aparelhos da mesma rede.
# Sem acentos de proposito: o PowerShell 5 le este arquivo na codificacao antiga.
param([Parameter(Mandatory = $true)][string]$Node)
$ErrorActionPreference = 'Stop'
$nome = 'Bingo da Familia'

$eu = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $eu.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  try {
    $p = Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Node `"$Node`""
    exit $p.ExitCode
  } catch { exit 2 } # A pessoa clicou em Nao.
}

try {
  # Quem fechou a pergunta do firewall ficou com um bloqueio, e ele vale mais que a permissao.
  Get-NetFirewallApplicationFilter -Program $Node -ErrorAction SilentlyContinue | Get-NetFirewallRule |
    Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' } | Remove-NetFirewallRule
  Get-NetFirewallRule -DisplayName $nome -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName $nome -Direction Inbound -Action Allow -Program $Node -Protocol TCP -LocalPort '7575-7584' -RemoteAddress LocalSubnet -Profile Any | Out-Null
  exit 0
} catch { exit 1 }
