import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface Passo { titulo: string; texto: ReactNode; cena: ReactNode }

/** Um tutorial em janela no telão, um passo por vez. */
export function Passos({ titulo, passos, inicio = 0, fim, aviso, aoFechar }: {
  titulo: string;
  passos: Passo[];
  /** Em que passo abre, contando do zero. */
  inicio?: number;
  /** O que o botão diz no último passo, para fechar. */
  fim: string;
  aviso?: ReactNode;
  aoFechar: () => void;
}) {
  const [i, setI] = useState(inicio);
  const caixa = useRef<HTMLDivElement>(null);
  const passo = passos[i]!;
  const ultimo = i === passos.length - 1;
  const ir = (n: number) => setI(Math.min(passos.length - 1, Math.max(0, n)));

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    return () => antes?.focus();
  }, []);

  return (
    <div className="aula-fundo">
      <div
        ref={caixa} className="aula" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") aoFechar();
          else if (e.key === "ArrowRight") ir(i + 1);
          else if (e.key === "ArrowLeft") ir(i - 1);
        }}
      >
        <header>
          <h2>{titulo}</h2>
          {aviso}
          <button onClick={aoFechar}><X weight="bold" />Fechar</button>
        </header>
        <section key={i}>
          <div className="aula-cena">{passo.cena}</div>
          <div className="aula-texto">
            <span className="aula-numero">Passo {i + 1} de {passos.length}</span>
            <h3>{passo.titulo}</h3>
            <p>{passo.texto}</p>
          </div>
        </section>
        <footer>
          <button className={i === 0 ? "some" : ""} onClick={() => ir(i - 1)}><ArrowLeft weight="bold" />Voltar</button>
          <ol>{passos.map((p, n) => <li key={p.titulo}><button aria-label={`Passo ${n + 1}: ${p.titulo}`} aria-current={n === i ? "step" : undefined} onClick={() => ir(n)} /></li>)}</ol>
          <button className="principal" onClick={() => (ultimo ? aoFechar() : ir(i + 1))}>{ultimo ? fim : "Próximo"}{!ultimo && <ArrowRight weight="bold" />}</button>
        </footer>
      </div>
    </div>
  );
}
