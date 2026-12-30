import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface Passo { titulo: string; texto: ReactNode; cena: ReactNode }

/** Um tutorial em tela cheia no telão, um passo por vez. */
export function Passos({ titulo, passos, troca, aviso, aoFechar }: {
  titulo: string;
  passos: Passo[];
  /** Com isto, passa sozinho a cada tantos milissegundos. */
  troca?: number;
  aviso?: ReactNode;
  aoFechar: () => void;
}) {
  const [i, setI] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const passo = passos[i]!;
  const ultimo = i === passos.length - 1;
  const ir = (n: number) => setI((n + passos.length) % passos.length);

  useEffect(() => {
    if (!troca) return;
    const t = setTimeout(() => ir(i + 1), troca);
    return () => clearTimeout(t);
  }, [i, troca]);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus();
    return () => antes?.focus();
  }, []);

  return (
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
          <span className="aula-numero" aria-hidden>{i + 1}</span>
          <h3>{passo.titulo}</h3>
          <p>{passo.texto}</p>
        </div>
      </section>
      <footer>
        <button onClick={() => ir(i - 1)}><ArrowLeft weight="bold" />Voltar</button>
        <ol>{passos.map((p, n) => <li key={p.titulo}><button aria-label={`Passo ${n + 1}: ${p.titulo}`} aria-current={n === i ? "step" : undefined} onClick={() => ir(n)} /></li>)}</ol>
        <button className="principal" onClick={() => ir(i + 1)}>{ultimo ? "Ver de novo" : "Próximo"}<ArrowRight weight="bold" /></button>
      </footer>
    </div>
  );
}
