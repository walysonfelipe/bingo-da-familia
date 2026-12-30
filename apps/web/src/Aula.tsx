import { ArrowLeft, ArrowRight, Check, Megaphone, X } from "@phosphor-icons/react";
import { ETAPAS, PERSONAGENS, PONTOS, type Cartela as TipoCartela } from "@bingo/regras";
import { useEffect, useRef, useState, type ReactNode } from "react";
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

const PASSOS: { titulo: string; texto: ReactNode; cena: ReactNode }[] = [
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
export function Aula({ aoFechar }: { aoFechar: () => void }) {
  const [i, setI] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const passo = PASSOS[i]!;
  const ir = (n: number) => setI((n + PASSOS.length) % PASSOS.length);

  useEffect(() => {
    const t = setTimeout(() => ir(i + 1), TROCA);
    return () => clearTimeout(t);
  }, [i]);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    return () => antes?.focus();
  }, []);

  return (
    <div
      ref={caixa} className="aula" role="dialog" aria-modal="true" aria-label="Como jogar" tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") aoFechar();
        else if (e.key === "ArrowRight") ir(i + 1);
        else if (e.key === "ArrowLeft") ir(i - 1);
      }}
    >
      <header>
        <h2>Como jogar</h2>
        <button onClick={aoFechar}><X weight="bold" />Fechar</button>
      </header>
      <section key={i}>
        <div className="aula-cena">{passo.cena}</div>
        <div className="aula-texto">
          <span className="aula-numero" aria-hidden>{i + 1}</span>
          <h3>{passo.titulo}</h3>
          <p>{passo.texto}</p>
        </div>
      </section>
      <footer>
        <button onClick={() => ir(i - 1)}><ArrowLeft weight="bold" />Voltar</button>
        <ol>{PASSOS.map((p, n) => <li key={p.titulo}><button aria-label={`Passo ${n + 1}: ${p.titulo}`} aria-current={n === i ? "step" : undefined} onClick={() => ir(n)} /></li>)}</ol>
        <button className="principal" onClick={() => ir(i + 1)}>{i === PASSOS.length - 1 ? "Ver de novo" : "Próximo"}<ArrowRight weight="bold" /></button>
      </footer>
    </div>
  );
}
