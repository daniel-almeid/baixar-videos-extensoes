#!/usr/bin/env bash
# Clique duas vezes para instalar no Mac (ou rode: bash Instalar-Mac.command)
cd "$(dirname "$0")" && bash scripts/mac/instalar.sh
read -n 1 -s -r -p "Aperte qualquer tecla para fechar…"
echo
