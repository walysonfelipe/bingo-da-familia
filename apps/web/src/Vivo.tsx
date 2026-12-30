import { ArrowCounterClockwise, CheckCircle, Megaphone } from "@phosphor-icons/react";
import { AnimatePresence, LazyMotion, MotionConfig, domMax, useReducedMotion, type Transition } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Faiscas } from "./Abertura.tsx";
import { vibrar } from "./vibrar.ts";

export const MOLA: Transition = { type: "spring", stiffness: 420, damping: 20 };

export const Animado = ({ children }: { children: ReactNode }) => (
  <LazyMotion features={domMax} strict><MotionConfig reducedMotion="user">{children}</MotionConfig></LazyMotion>
);

/** Conta quantas vezes algo passou a ser verdade depois que a tela abriu. */
function useAconteceu(agora: boolean): number {
  const [vezes, setVezes] = useState(0);
  const antes = useRef(agora);
  useEffect(() => {
    if (agora && !antes.current) setVezes((n) => n + 1);
    antes.current = agora;
  }, [agora]);
  return vezes;
}

/** Texto trocado por outro dentro do mesmo lugar: um sobe e sai, o outro entra por baixo. */
export function Troca({ texto }: { texto: string }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={texto} className="troca"
        initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0, transition: { duration: 0.12 } }} transition={MOLA}
      >
        {texto}
      </m.span>
    </AnimatePresence>
  );
}

/** Frase acima do botão principal. "bom" destaca, "ruim" balança e "espera" mostra pontinhos. */
export function Status({ texto, tom }: { texto: string; tom?: "bom" | "ruim" | "espera" | false }) {
  return (
    <Animado>
      <p className={`nota ${tom === "bom" ? "quase" : tom === "ruim" ? "ruim" : ""}`} role="status">
        <Troca texto={texto} />
        {tom === "espera" && <span className="pontinhos" aria-hidden><i /><i /><i /></span>}
      </p>
    </Animado>
  );
}

export function BotaoPronto({ pronto, aoTocar }: { pronto: boolean; aoTocar: () => void }) {
  return (
    <Animado>
      <button className={pronto ? "" : "botao-pronto principal"} data-som={pronto ? "voltar" : "pronto"} onClick={aoTocar}>
        <m.span
          key={String(pronto)} className="icone-vivo"
          initial={{ scale: 0, rotate: pronto ? -200 : 60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 13 }}
        >
          {pronto ? <ArrowCounterClockwise weight="bold" /> : <CheckCircle />}
        </m.span>
        <Troca texto={pronto ? "Ainda não estou pronto" : "Pronto"} />
      </button>
    </Animado>
  );
}

/** O botão enche conforme a pessoa se aproxima de fechar ("perto" vai de 0 a 1). */
export function BotaoBingo({ fechou, perto, parado, aoTocar }: { fechou: boolean; perto: number; parado: boolean; aoTocar: () => void }) {
  const calmo = useReducedMotion();
  const festa = useAconteceu(fechou);
  useEffect(() => {
    if (festa) vibrar([60, 40, 120]);
  }, [festa]);
  return (
    <Animado>
      <div className="com-festa">
        {festa > 0 && fechou && !calmo && <span key={festa} className="toque"><Faiscas quantas={24} alcance={10} /></span>}
        <button className={`bingo ${fechou ? "fechou" : ""}`} data-som="grito" disabled={parado} onClick={aoTocar}>
          <i className="enchendo" style={{ scale: `${fechou ? 1 : perto} 1` }} />
          <Megaphone /><span>BINGO!</span>
        </button>
      </div>
    </Animado>
  );
}

/** Pontos que sobem de zero até o valor. */
export function Contador({ valor }: { valor: number }) {
  const calmo = useReducedMotion();
  const [visto, setVisto] = useState(calmo ? valor : 0);
  useEffect(() => {
    if (calmo) return setVisto(valor);
    const de = visto;
    const inicio = performance.now();
    let quadro = requestAnimationFrame(function passo(agora) {
      const t = Math.min(1, Math.max(0, (agora - inicio) / 900));
      setVisto(Math.round(de + (valor - de) * (1 - (1 - t) ** 3)));
      if (t < 1) quadro = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return <><span aria-hidden>{visto}</span><i className="oculto">{valor}</i></>;
}
