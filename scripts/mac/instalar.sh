#!/usr/bin/env bash
# Instala as extensões "Baixar Vídeos" (Instagram e Twitter / X) no macOS ou Linux.
# Copia as extensões para uma pasta fixa e abre a página de extensões do Chrome.
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
origem="$repo/extensions"
if [[ "$(uname)" == "Darwin" ]]; then
  destino="$HOME/Library/Application Support/BaixarVideos"
else
  destino="${XDG_DATA_HOME:-$HOME/.local/share}/BaixarVideos"
fi

echo
echo "== Baixar Vídeos — instalação"

if [[ ! -f "$origem/instagram/manifest.json" ]]; then
  echo "Não achei a pasta 'extensions' em $repo. Extraia o .zip inteiro antes de rodar." >&2
  exit 1
fi

for nome in instagram twitter; do
  rm -rf "${destino:?}/$nome"
  mkdir -p "$destino/$nome"
  cp -R "$origem/$nome/." "$destino/$nome/"
  versao="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$destino/$nome/manifest.json" | head -1)"
  printf '  OK  %-10s v%s  ->  %s\n' "$nome" "$versao" "$destino/$nome"
done

# SEM_ABRIR=1 só copia os arquivos, sem abrir o Chrome nem o Finder (usado no CI).
if [[ "$(uname)" == "Darwin" && -z "${SEM_ABRIR:-}" ]]; then
  printf '%s' "$destino/instagram" | pbcopy || true
  open -a "Google Chrome" "chrome://extensions" 2>/dev/null || echo "  Abra chrome://extensions manualmente."
  open "$destino"
fi

cat <<EOF

== Falta só um passo (feito uma vez, no Chrome)
  1. Em chrome://extensions, ligue o "Modo do desenvolvedor" (canto superior direito).
  2. Clique em "Carregar sem compactação" e escolha:
       $destino/instagram
     (no Mac, o caminho já está copiado: na janela de escolher pasta, aperte Cmd+Shift+G e cole)
  3. Repita com:
       $destino/twitter
  4. Recarregue (Cmd+R) as abas do Instagram e do X que já estavam abertas.

  Os vídeos vão para Downloads/Instagram e Downloads/Twitter.
EOF
