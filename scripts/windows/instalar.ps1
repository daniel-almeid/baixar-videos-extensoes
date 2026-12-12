<#
.SYNOPSIS
  Instala as extensões "Baixar Vídeos" (Instagram e Twitter / X) no Windows.

.DESCRIPTION
  Copia as extensões para uma pasta fixa (%LOCALAPPDATA%\BaixarVideos), para que
  você possa apagar o .zip baixado sem quebrar nada, e abre a página de extensões
  do Chrome (ou do Edge) já com o caminho da pasta copiado.

  Rode de novo sempre que baixar uma versão nova: as pastas são atualizadas no
  mesmo lugar e basta clicar em "Recarregar" em chrome://extensions.

.PARAMETER Navegador
  chrome (padrão), edge ou nenhum (só copia os arquivos, sem abrir janelas).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\instalar.ps1 -Navegador edge
#>
[CmdletBinding()]
param(
  [ValidateSet('chrome', 'edge', 'nenhum')]
  [string]$Navegador = 'chrome'
)

$ErrorActionPreference = 'Stop'

$repo    = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$origem  = Join-Path $repo 'extensions'
$destino = Join-Path $env:LOCALAPPDATA 'BaixarVideos'

function Escrever-Titulo([string]$texto) {
  Write-Host ''
  Write-Host "== $texto" -ForegroundColor Cyan
}

Escrever-Titulo 'Baixar Vídeos — instalação no Windows'

if (-not (Test-Path (Join-Path $origem 'instagram\manifest.json'))) {
  throw "Não achei a pasta 'extensions' em $repo. Extraia o .zip inteiro antes de rodar o instalador."
}

# 1. Copia (ou atualiza) as extensões
$instaladas = @{}
foreach ($nome in 'instagram', 'twitter') {
  $de   = Join-Path $origem $nome
  $para = Join-Path $destino $nome
  if (Test-Path $para) { Remove-Item $para -Recurse -Force }
  New-Item -ItemType Directory -Path $para -Force | Out-Null
  Copy-Item -Path (Join-Path $de '*') -Destination $para -Recurse -Force

  $manifest = Get-Content (Join-Path $para 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $instaladas[$nome] = $para
  Write-Host ("  OK  {0,-10} v{1}  ->  {2}" -f $nome, $manifest.version, $para) -ForegroundColor Green
}

# 2. Copia o caminho da primeira pasta para a área de transferência
try {
  Set-Clipboard -Value $instaladas['instagram']
  $copiado = $true
} catch {
  $copiado = $false
}

# 3. Abre a página de extensões do navegador
function Achar-Navegador([string]$qual) {
  $caminhos = switch ($qual) {
    'chrome' {
      "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
      "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
      "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    }
    'edge' {
      "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
      "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
    }
  }
  $caminhos | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}

$paginaExtensoes = if ($Navegador -eq 'edge') { 'edge://extensions' } else { 'chrome://extensions' }
if ($Navegador -ne 'nenhum') {
  $exe = Achar-Navegador $Navegador
  if ($exe) {
    Start-Process -FilePath $exe -ArgumentList $paginaExtensoes
  } else {
    Write-Host "  Aviso: não encontrei o $Navegador instalado. Abra $paginaExtensoes manualmente." -ForegroundColor Yellow
  }
}
if ($Navegador -ne 'nenhum') { Start-Process explorer.exe $destino }

# 4. Próximos passos
Escrever-Titulo 'Falta só um passo (feito uma vez, no navegador)'
Write-Host "  1. Em $paginaExtensoes, ligue o 'Modo do desenvolvedor' (canto superior direito)."
Write-Host "  2. Clique em 'Carregar sem compactação' e escolha a pasta:"
Write-Host "       $($instaladas['instagram'])" -ForegroundColor White
if ($copiado) { Write-Host '     (o caminho já está copiado: é só colar com Ctrl+V na janela de escolher pasta)' -ForegroundColor DarkGray }
Write-Host "  3. Repita com a pasta:"
Write-Host "       $($instaladas['twitter'])" -ForegroundColor White
Write-Host '  4. Recarregue (F5) as abas do Instagram e do X que já estavam abertas.'
Write-Host ''
Write-Host '  Os vídeos vão para Downloads\Instagram e Downloads\Twitter.' -ForegroundColor DarkGray
Write-Host '  Não apague a pasta BaixarVideos: o navegador lê as extensões direto dela.' -ForegroundColor DarkGray
Write-Host ''
