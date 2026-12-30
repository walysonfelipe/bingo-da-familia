#!/bin/bash
# Mac e Linux: acha um Node.js que sirva ou baixa um portatil para a pasta .node, sem mexer no sistema.
set -u
cd "$(dirname "$0")/.." || exit 1

parar() { printf '\n  Não deu certo: %s\n\n' "$1" >&2; exit 1; }
serve() { "$1" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>=24||(a===22&&b>=18)?0:1)' >/dev/null 2>&1; }

# Uma frase que troca a cada 3 segundos e uma fila de bolas que enche.
desenhar() {
  local cheias=$(($1 * 30 / 100)) fila='' i cores=(27 198 93 34 202)
  for ((i = 0; i < 30; i++)); do
    if ((i < cheias)); then fila+=$'\e[38;5;'"${cores[i % 5]}m● "; else fila+=$'\e[38;5;240m· '; fi
  done
  printf '\e[2A\r  %s\e[K\n  %s\e[0m%s%%\e[K\n' "${frases[2 + SECONDS / 3 % (${#frases[@]} - 2)]}" "$fila" "$1"
}

baixar() {
  local total chegou parte=0 frases=() linha curl_pid
  while IFS= read -r linha; do frases+=("$linha"); done < scripts/frases.txt
  if ! [ -t 1 ] || [ "$(tput colors 2>/dev/null || echo 0)" -lt 256 ] || [ "$(tput cols 2>/dev/null || echo 0)" -lt 68 ]; then
    printf '\n  %s\n  %s\n\n  Baixando o Node.js %s...\n' "${frases[0]}" "${frases[1]}" "$versao"
    curl -fsSL -o "$2" "$1"; return
  fi
  printf '\e[2J\e[3J\e[H\e[?25l'; cat scripts/logo.txt
  printf '\n  \e[1;38;5;220m%s\e[0m\n  %s\n\n\n\n' "${frases[0]}" "${frases[1]}"
  total=$(curl -fsSIL --max-time 15 "$1" 2>/dev/null | tr -d '\r' | awk 'tolower($1) == "content-length:" { n = $2 } END { print n + 0 }')
  SECONDS=0
  curl -fsSL -o "$2" "$1" & curl_pid=$!
  trap 'kill "$curl_pid" 2>/dev/null; printf "\e[?25h\n"; exit 130' INT TERM
  while kill -0 "$curl_pid" 2>/dev/null; do
    chegou=$(wc -c < "$2" 2>/dev/null || echo 0)
    if [ "$total" -gt 0 ]; then parte=$((chegou * 100 / total)); fi
    desenhar "$parte"
    sleep 0.2
  done
  trap - INT TERM
  printf '\e[?25h'
  wait "$curl_pid" || return 1
  desenhar 100
}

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
  rm -rf .node && mkdir -p .node/baixando || parar "não consegui escrever nesta pasta."
  baixar "https://nodejs.org/dist/$versao/node-$versao-$arquivo" .node/node.tar.gz || parar "o Node.js não baixou. Confira a internet e tente de novo."
  if command -v shasum >/dev/null 2>&1; then soma=$(shasum -a 256 .node/node.tar.gz); else soma=$(sha256sum .node/node.tar.gz); fi
  [ "${soma%% *}" = "$esperado" ] || { rm -rf .node; parar "o Node.js veio diferente do esperado. Tente de novo."; }
  tar -xzf .node/node.tar.gz -C .node/baixando --strip-components=1 || parar "não consegui abrir o Node.js baixado."
  mv .node/baixando ".node/$versao" && rm -f .node/node.tar.gz
  node="$PWD/$portatil"
  serve "$node" || parar "o Node.js baixado não roda neste computador."
fi

exec "$node" scripts/jogar.mjs
