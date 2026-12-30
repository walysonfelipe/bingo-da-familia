#!/bin/bash
# Mac e Linux: acha um Node.js que sirva ou baixa um portatil para a pasta .node, sem mexer no sistema.
set -u
cd "$(dirname "$0")/.." || exit 1

parar() { printf '\n  Não deu certo: %s\n\n' "$1" >&2; exit 1; }
serve() { "$1" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>=24||(a===22&&b>=18)?0:1)' >/dev/null 2>&1; }

versao=$(head -n 1 scripts/node-portatil.txt)
portatil=".node/$versao/bin/node"

if [ "${NODE_PORTATIL:-0}" != 1 ] && command -v node >/dev/null 2>&1 && serve node; then
  node=$(command -v node)
elif [ -x "$portatil" ] && serve "$portatil"; then
  node="$PWD/$portatil"
else
  case "$(uname -s)" in Darwin) so=darwin ;; Linux) so=linux ;; *) parar "este sistema não é aceito. Instale o Node.js 24 ou mais novo: https://nodejs.org" ;; esac
  case "$(uname -m)" in arm64|aarch64) cpu=arm64 ;; x86_64) cpu=x64 ;; *) parar "este processador não é aceito. Instale o Node.js 24 ou mais novo: https://nodejs.org" ;; esac
  arquivo="$so-$cpu.tar.gz"
  esperado=$(awk -v a="$arquivo" '$2 == a { print $1 }' scripts/node-portatil.txt)
  printf '\n  Baixando o Node.js %s (só na primeira vez)...\n' "$versao"
  rm -rf .node && mkdir -p .node/baixando || parar "não consegui escrever nesta pasta."
  curl -fL --progress-bar -o .node/node.tar.gz "https://nodejs.org/dist/$versao/node-$versao-$arquivo" || parar "o Node.js não baixou. Confira a internet e tente de novo."
  if command -v shasum >/dev/null 2>&1; then soma=$(shasum -a 256 .node/node.tar.gz); else soma=$(sha256sum .node/node.tar.gz); fi
  [ "${soma%% *}" = "$esperado" ] || { rm -rf .node; parar "o Node.js veio diferente do esperado. Tente de novo."; }
  tar -xzf .node/node.tar.gz -C .node/baixando --strip-components=1 || parar "não consegui abrir o Node.js baixado."
  mv .node/baixando ".node/$versao" && rm -f .node/node.tar.gz
  node="$PWD/$portatil"
  serve "$node" || parar "o Node.js baixado não roda neste computador."
fi

exec "$node" scripts/jogar.mjs
