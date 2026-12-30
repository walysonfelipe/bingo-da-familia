import { Check, Megaphone } from "@phosphor-icons/react";
import { ETAPAS, PERSONAGENS, PONTOS, type Cartela as TipoCartela } from "@bingo/regras";
import { Passos, type Aba, type Passo } from "./Passos.tsx";
import { Bola, Cartela, DesenhoEtapa, NOME_ETAPA, Rosto } from "./pecas.tsx";

const EXEMPLO: TipoCartela = [
  [14, 20, 32, 52, 71],
  [10, 27, 42, 55, 64],
  [7, 23, null, 58, 69],
  [11, 28, 34, 56, 72],
  [15, 25, 33, 53, 66],
];
const QUADRA = [10, 27, 42, 55];
const COMO: Record<(typeof ETAPAS)[number], string> = {
  quadra: "4 na mesma linha", quina: "A linha inteira", l: "Coluna B e linha de baixo", cheia: "Todos os números",
};
/** Tempo de leitura de cada passo, sem pressa. */
const TROCA = 10_000;

const PASSOS: Passo[] = [
  {
    titulo: "Entre pelo celular",
    texto: "No mesmo Wi-Fi, aponte a câmera para o código. Escreva seu nome e escolha um bichinho.",
    cena: (
      <div className="aula-entrada">
        <img src="/qr.svg" alt="Código QR com o endereço do jogo" />
        <div>{PERSONAGENS.map((p) => <Rosto key={p.id} de={{ personagemId: p.id }} tamanho={5.4} />)}</div>
      </div>
    ),
  },
  {
    titulo: "Esta é a sua cartela",
    texto: <>Não gostou dela? Dá para trocar até 3 vezes. Quando estiver boa, toque em <b>Pronto</b>.</>,
    cena: <><Cartela pequena cartela={EXEMPLO} marcadas={new Set()} /><span className="aula-botao"><Check weight="bold" />Pronto</span></>,
  },
  {
    titulo: "Saiu o seu número? Toque nele!",
    texto: "As bolas saem aqui na TV. Fique de olho: o jogo não marca por você.",
    cena: <div className="aula-marcar"><Bola numero={55} grande /><Cartela pequena cartela={EXEMPLO} marcadas={new Set([10, 27])} faltando={[55]} /></div>,
  },
  {
    titulo: "São quatro prêmios, nesta ordem",
    texto: "A linha pode ser deitada, em pé ou na diagonal. Quem ganha um prêmio continua valendo para os outros.",
    cena: (
      <ul className="aula-premios">
        {ETAPAS.map((e) => <li key={e}><DesenhoEtapa etapa={e} /><b>{NOME_ETAPA[e]}</b><span>{COMO[e]}</span><i>{PONTOS[e]} pontos</i></li>)}
      </ul>
    ),
  },
  {
    titulo: "Fechou? Aperte BINGO!",
    texto: "Quem aperta primeiro ganha, e quem não aperta não leva. Se não bateu, só dá para tentar de novo na próxima bola.",
    cena: <><Cartela pequena cartela={EXEMPLO} marcadas={new Set(QUADRA)} destaque={QUADRA} /><span className="aula-botao"><Megaphone />BINGO!</span></>,
  },
];

/** Como jogar, no telão, antes da partida. Passa sozinho e recomeça, para explicar enquanto as pessoas chegam. */
export const Aula = ({ abas, aoFechar }: { abas: Aba[]; aoFechar: () => void }) => <Passos titulo="Como jogar" passos={PASSOS} troca={TROCA} abas={abas} aoFechar={aoFechar} />;
