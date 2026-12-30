#!/bin/bash
# Gera bingo-da-familia.zip, pronto para abrir sem instalar nada. Antes: npm ci && npm run build
set -euo pipefail
cd "$(dirname "$0")/.."
saida="$PWD/bingo-da-familia.zip"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
p="$tmp/Bingo da Familia"
mkdir -p "$p/apps/server/src" "$p/apps/web" "$p/scripts"
# O servidor e suas dependencias viram um arquivo so, sem node_modules.
npx --no-install rolldown apps/server/src/index.ts --platform node --format esm --file "$p/apps/server/src/index.mjs"
cp -R apps/web/dist "$p/apps/web/dist"
cp scripts/jogar.mjs scripts/jogar.sh scripts/node-portatil.txt "$p/scripts/"
cp "Jogar no Mac.command" jogar-no-linux.sh "$p/"
crlf() { awk '{ sub(/\r$/, ""); printf "%s\r\n", $0 }' "$1" > "$2"; }
crlf "Jogar no Windows.bat" "$p/Jogar no Windows.bat"
crlf scripts/jogar.ps1 "$p/scripts/jogar.ps1"
crlf scripts/leia-me.txt "$p/LEIA-ME.txt"
chmod +x "$p/Jogar no Mac.command" "$p/jogar-no-linux.sh" "$p/scripts/jogar.sh"
rm -f "$saida"
(cd "$tmp" && zip -qrX "$saida" "Bingo da Familia")
echo "$saida"
