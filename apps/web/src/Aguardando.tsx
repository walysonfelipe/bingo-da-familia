import { LETRAS, type Estado, type JogadorVisivel } from "@bingo/regras";
import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import { Faiscas } from "./Abertura.tsx";
import { Rosto, corDaPessoa } from "./pecas.tsx";
import { Animado, Troca } from "./Vivo.tsx";
import { som } from "./sons.ts";
import { vibrar } from "./vibrar.ts";

/** Cartão de espera, depois de tocar em Pronto: as bolas giram em volta do rosto e o anel enche conforme a sala fica pronta. */
export function Aguardando({ estado, eu }: { estado: Estado; eu: JogadorVisivel }) {
  const calmo = useReducedMotion();
  // Quem caiu não segura a partida: o telão começa só com os conectados.
  const presentes = estado.jogadores.filter((j) => j.conectado);
  const faltam = presentes.filter((j) => !j.pronto);
  const prontos = presentes.length - faltam.length;
  const todos = faltam.length === 0;

  const antes = useRef(prontos);
  useEffect(() => {
    if (prontos > antes.current) {
      vibrar(todos ? [40, 40, 90] : 15);
      som(todos ? "todos" : "alguem-pronto");
    }
    antes.current = prontos;
  }, [prontos]);
  // A tela de antes é mais comprida; a espera começa do topo.
  useEffect(() => {
    // Com chaves: o scrollTo dos navegadores novos devolve uma promise, que o React tomaria por limpeza.
    window.scrollTo({ top: 0 });
  }, []);

  const titulo = !todos ? (faltam.length === 1 ? `Só falta ${faltam[0]!.nome}!` : `Faltam ${faltam.length} pessoas`)
    : presentes.length > 1 ? "Todo mundo pronto!" : "Você está pronto!";
  const detalhe = !todos ? (faltam.length === 1 ? "Escolhendo a cartela" : "Escolhendo as cartelas")
    : estado.temTelao ? "Olho no telão, já vai começar" : "Falta abrir o telão no computador";

  return (
    <Animado>
      <m.section
        className={`destaque aguardando ${corDaPessoa(eu)} ${todos ? "completo" : ""}`}
        // Sobe do botão Pronto e assenta no lugar.
        initial={{ y: 320, scale: 0.5, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }}
      >
        <div className="orbita" aria-hidden>
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="47" />
            <m.circle className="andamento" cx="50" cy="50" r="47" initial={{ pathLength: 0 }} animate={{ pathLength: prontos / Math.max(1, presentes.length) }} transition={{ type: "spring", stiffness: 90, damping: 16, delay: 0.25 }} />
          </svg>
          <Rosto de={eu} tamanho="100%" />
          <div className="bolas">
            {LETRAS.map((l) => <i key={l} className={`cor-${l}`}><b>{l}</b></i>)}
          </div>
          {todos && !calmo && <span key={prontos} className="toque"><Faiscas quantas={28} alcance={12} /></span>}
        </div>
        <div className="espera-texto" role="status">
          <h2><Troca texto={titulo} /></h2>
          <p><Troca texto={detalhe} /><span className="pontinhos" aria-hidden><i /><i /><i /></span></p>
        </div>
      </m.section>
    </Animado>
  );
}
