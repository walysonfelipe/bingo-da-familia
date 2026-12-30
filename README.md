# Bingo da Família

Bingo B-I-N-G-O de 75 bolas para jogar em casa. O computador, ligado na TV, vira o **telão** que sorteia e canta as bolas; cada pessoa joga com a cartela no **celular**, pelo mesmo Wi-Fi e sem instalar nada.

> **Versão instável.** Funciona, mas ainda pode falhar e mudar sem aviso. Achou um problema? Abra uma *issue*.

## Jogar

**1. Baixe.** No GitHub, toque em **Code → Download ZIP** e extraia a pasta (ou use `git clone`).

**2. Abra o arquivo do seu sistema:**

| Sistema | Arquivo |
|---|---|
| Windows 10 ou 11 | dois cliques em `Jogar no Windows.bat` |
| Mac | dois cliques em `Jogar no Mac.command` |
| Linux | `./jogar-no-linux.sh` no terminal |

Na primeira vez ele baixa sozinho o que falta, inclusive o Node.js, e pode levar alguns minutos. Tudo fica dentro da pasta do jogo. Depois disso, abre sem internet.

**3. Jogue.** O telão abre no navegador. A janela mostra os endereços e um código QR:

- **Telão:** `http://localhost:7575/telao`, só neste computador.
- **Celulares:** aponte a câmera para o código QR.

Cada pessoa escreve o nome, escolhe um dos 8 personagens e toca em **Pronto**. Cabem até 20 pessoas; depois que os 8 estão em uso, eles podem repetir. Quem começa a partida é o telão. Deixe a janela aberta; para fechar, use Ctrl+C. O placar zera ao fechar.

## O sistema bloqueou?

- **Windows, "O Windows protegeu o computador":** clique em **Mais informações → Executar assim mesmo**.
- **Windows, aviso do firewall:** clique em **Permitir**, senão os celulares não entram.
- **Mac, "não foi possível verificar":** abra **Ajustes do Sistema → Privacidade e Segurança**, desça até o aviso e clique em **Abrir Mesmo Assim**. Ou, no Terminal, digite `bash `, arraste o arquivo para a janela e tecle Enter.

## Os celulares não abrem?

- Confira se estão no mesmo Wi-Fi do computador, e não na rede de visitantes nem no 4G/5G.
- Se a janela mostrar outros endereços, tente cada um.
- Para escolher o endereço ou a porta: `IP=192.168.0.10 PORTA=8080 npm run jogar`.

## Como se joga

Uma partida tem quatro prêmios, nesta ordem: **quadra** (4 na mesma linha), **quina** (a linha inteira), **L** (a coluna B e a linha de baixo) e **cartela cheia**. Linha vale na horizontal, na vertical e na diagonal. Você marca os números e grita **BINGO!** no botão; o jogo confere na hora.

É uma brincadeira com pontos simbólicos, sem dinheiro.

## Desenvolver

Precisa do Node.js 22.18 ou mais novo da linha 22, ou do 24 em diante.

```
npm ci
npm run build
npm test
npm run tipos
```

- `packages/regras`: cartelas, sorteio e conferência.
- `apps/server`: a sala e a rede.
- `apps/web`: telão e celular. Os personagens ficam em `public/personagens`. As falas estão em [docs/falas.md](docs/falas.md).
- `scripts`: o que os arquivos "Jogar" executam.
