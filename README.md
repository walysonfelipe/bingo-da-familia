![Bingo da Família: oito bichinhos rindo juntos em volta da mesa, com cartelas, pipoca e bolo](docs/capa.jpg)

# Bingo da Família

**Chama todo mundo para a sala: hoje tem bingo!**

Feito para a noite de Ano-Novo, enquanto a meia-noite não chega, e bom em qualquer reunião de família.

Sabe aquela noite em que a vó grita antes da hora, o tio jura que faltava só uma e as crianças pedem "mais uma"? É para ela que este jogo existe. As bolas saem na TV, cada um cuida da sua cartela no celular e a casa inteira ri junto.

Tem bordão que todo brasileiro conhece, suspense quando alguém está por uma e festa para quem ganha. Dos netos aos avós, todo mundo joga. É de graça e sem dinheiro envolvido: aqui só se aposta quem lava a louça.

<p align="center">
  <a href="https://github.com/walysonfelipe/bingo-da-familia/releases/latest/download/bingo-da-familia.zip"><img src="docs/baixar.png" width="640" alt="Baixar e jogar o Bingo da Família. Disponível para Windows, macOS e Linux"></a>
</p>

> **Ainda estamos arrumando a mesa.** Esta é uma versão instável: funciona, mas pode falhar. Se algo der errado na sua noite, conte para a gente em uma [*issue*](https://github.com/walysonfelipe/bingo-da-familia/issues).

## Jogar

**1. Baixe o zip** no botão acima e extraia a pasta. O mesmo zip serve para Windows, Mac e Linux.

**2. Abra o arquivo do seu sistema:**

| Sistema | Arquivo |
|---|---|
| Windows 10 ou 11 | dois cliques em `Jogar no Windows.bat` |
| Mac | dois cliques em `Jogar no Mac.command` |
| Linux | `./jogar-no-linux.sh` no terminal |

**No Windows não precisa instalar nada**, e no Mac e no Linux também não. Nem Node.js, nem Git, nem outro programa: se faltar alguma peça, o jogo baixa sozinho na primeira vez e guarda dentro da própria pasta. Para desinstalar, apague a pasta. Depois da primeira vez, abre até sem internet.

**Ele se atualiza sozinho.** Sempre que você abre, o jogo procura uma versão nova aqui no GitHub, baixa e confere antes de trocar. Sem internet, abre com a que você já tem. Para desligar isso, defina a variável `ATUALIZAR=0`.

**3. Jogue.** O telão abre no navegador e já mostra **Antes de começar**, um passo a passo com tudo o que falta para a partida. A janela mostra os endereços e um código QR:

- **Telão:** `http://localhost:7575/telao`, só neste computador.
- **Celulares:** aponte a câmera para o código QR.

Cada pessoa escreve o nome, escolhe um dos 8 personagens e toca em **Pronto**. Não há limite de pessoas, e o personagem pode repetir. Quem começa a partida é o telão, e o botão **Como jogar** explica tudo para quem nunca jogou. Deixe a janela aberta; para fechar, use Ctrl+C. O placar zera ao fechar.

## O sistema bloqueou?

É normal na primeira vez, porque o jogo é caseiro e não tem assinatura paga. Depois que o telão abrir, estas instruções também ficam lá, em **Ajuda → O sistema bloqueou?**

- **Windows, "O Windows protegeu o computador":** clique em **Mais informações → Executar assim mesmo**.

  <img src="docs/ajuda-windows.png" width="560" alt="Na janela azul do Windows, clique primeiro em Mais informações e depois em Executar assim mesmo">

- **Windows, aviso do firewall:** clique em **Permitir**, senão os celulares não entram. Já fechou o aviso? Veja [os celulares não abrem](#os-celulares-não-abrem).
- **Mac, "não foi possível verificar":** abra **Ajustes do Sistema → Privacidade e Segurança**, desça até o aviso e clique em **Abrir Mesmo Assim**. Ou, no Terminal, digite `bash `, arraste o arquivo para a janela e tecle Enter.

  <img src="docs/ajuda-mac.png" width="560" alt="Nos Ajustes do Sistema do Mac, entre em Privacidade e Segurança e clique em Abrir Mesmo Assim">

- **iPhone, "Esta conexão não é segura":** toque em **Continuar**. O aviso aparece porque o jogo roda dentro da sua casa, sem passar pela internet. O jogo só pede um nome: não digite senha nem cartão.

## Os celulares não abrem?

O celular fica **em tela preta ou carregando sem parar**? Quase sempre é o computador barrando a entrada. No telão, clique em **O celular não abre?** e siga os passos. É rápido:

1. **Mesmo Wi-Fi.** Celular e computador na mesma rede. Não vale 4G, 5G nem a rede de visitantes.
2. **No Windows, libere os celulares.** Clique em **Liberar celulares** e, na janela do Windows, em **Sim**.
3. **Leia o código QR de novo.** Se o iPhone avisar que a conexão não é segura, toque em **Continuar**.
4. **Ainda não abriu?** Desligue a VPN do computador e abra o jogo de novo. Se a janela do jogo mostrar outros endereços, tente cada um.

<details>
<summary>Prefere liberar à mão no Windows?</summary>

1. No menu Iniciar, procure **Permitir um aplicativo pelo Firewall do Windows** e abra.
2. Clique em **Alterar configurações**.
3. Ache **Node.js** na lista e marque **Privada**. Se houver mais de um, marque todos.
4. Em **Configurações → Rede e Internet → Wi-Fi**, abra as propriedades da rede da sua casa e escolha **Rede privada**.

O botão do jogo cria uma regra chamada "Bingo da Familia", que vale só para este jogo e só para aparelhos da mesma rede. Para desfazer, apague essa regra em **Firewall do Windows com Segurança Avançada → Regras de Entrada**.
</details>

Outros ajustes:

- Para escolher o endereço ou a porta: `IP=192.168.0.10 PORTA=8080 npm run jogar`.

## Como se joga

Uma partida tem quatro prêmios, nesta ordem: **quadra** (4 na mesma linha), **quina** (a linha inteira), **L** (a coluna B e a linha de baixo) e **cartela cheia**. Linha vale na horizontal, na vertical e na diagonal. Você marca os números e grita **BINGO!** no botão; o jogo confere na hora.

## Créditos

Efeitos sonoros do celular: [Kenney](https://kenney.nl), pacotes Interface Sounds e Music Jingles, em domínio público (CC0).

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

Os arquivos "Jogar" também funcionam com o código baixado por `git clone`: na primeira vez, instalam e montam tudo. A atualização automática vale só para o zip; no clone, use `git pull`.

Para publicar um zip novo, envie uma tag: `git tag v0.2.1 && git push origin v0.2.1`. O GitHub monta o zip, abre no Windows e no Linux e só publica se funcionar nos dois. No Mac, teste antes.
