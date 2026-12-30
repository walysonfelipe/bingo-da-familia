import { ArrowLeft, ArrowRight, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** As ajudas do telão, lado a lado no alto da janela. */
export interface Aba { nome: string; atual: boolean; abrir: () => void }

export interface Passo { titulo: string; texto: ReactNode; cena: ReactNode }

/** Um tutorial em janela no telão, um passo por vez. */
export function Passos({ titulo, passos, troca, fim, abas, aviso, aoFechar }: {
  titulo: string;
  passos: Passo[];
  /** Com isto, passa sozinho a cada tantos milissegundos. */
  troca?: number;
  /** O que o botão diz no último passo, para fechar. Sem isto, ele recomeça. */
  fim?: string;
  abas: Aba[];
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
          <nav aria-label="Ajuda">{abas.map((a) => <button key={a.nome} aria-current={a.atual ? "page" : undefined} onClick={a.abrir}>{a.nome}</button>)}</nav>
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
          <button className={i === 0 && fim ? "some" : ""} onClick={() => ir(i - 1)}><ArrowLeft weight="bold" />Voltar</button>
          <ol>{passos.map((p, n) => <li key={p.titulo}><button aria-label={`Passo ${n + 1}: ${p.titulo}`} aria-current={n === i ? "step" : undefined} onClick={() => ir(n)} /></li>)}</ol>
          <button className="principal" onClick={() => (ultimo && fim ? aoFechar() : ir(i + 1))}>{ultimo ? fim ?? "Ver de novo" : "Próximo"}{!(ultimo && fim) && <ArrowRight weight="bold" />}</button>
        </footer>
      </div>
    </div>
  );
}
