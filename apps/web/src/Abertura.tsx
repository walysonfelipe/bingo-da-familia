import type { Estado, Fase } from "@bingo/regras";
import {
  AnimatePresence, LazyMotion, MotionConfig, domAnimation, useAnimationControls, useReducedMotion, useSpring, type Transition,
} from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import logo from "./imagens/logo.webp";
import { Logo, corDaPessoa, imagemDe } from "./pecas.tsx";
import { vibrar } from "./vibrar.ts";

export interface Bicho { nome: string; personagemId: number }
type Motivo = "primeira" | "nova";

/** É a tela de carregamento: toca em toda abertura ou recarga da página e sempre que a sala volta para a espera. */
export function useAbertura(estado: Estado | null) {
  const [fase, setFase] = useState<Fase | null>(null);
  const [motivo, setMotivo] = useState<Motivo | null>("primeira");
  // Decide durante a renderização para a sala não piscar antes da abertura.
  if (estado && estado.fase !== fase) {
    setFase(estado.fase);
    if (fase !== null) setMotivo(estado.fase === "espera" ? "nova" : null);
  }
  return { motivo, fechar: () => setMotivo(null) };
}

/**
 * Pensado para o celular em pé: a logo em cima e os personagens embaixo, ao alcance do polegar, em fileiras de 2, 3 e 3.
 * Segue a ordem de PERSONAGENS. A unidade é o tamanho de um personagem, a partir do centro da tela.
 */
const LUGARES = [
  { x: -0.88, y: 0.68, fila: 2 },
  { x: 0, y: 0.68, fila: 2 },
  { x: 0.88, y: 1.46, fila: 3 },
  { x: 0, y: 1.46, fila: 3 },
  { x: -0.88, y: 1.46, fila: 3 },
  { x: 0.88, y: 0.68, fila: 2 },
  { x: -0.44, y: -0.1, fila: 1 },
  { x: 0.44, y: -0.1, fila: 1 },
];
/** Número que cada bola mostra antes de virar o rosto. */
const NUMEROS = [7, 22, 41, 53, 68, 13, 75, 36];

// Tempos em segundos. A cena toda dura uns 3 s.
const RODA = 1.35;
/** Depois que os personagens se juntam, quando a logo bate no lugar. */
const BATIDA = 0.26;
const ATE_FECHAR = 1.9;
/** Quem recarrega no meio da partida volta logo para a cartela. */
const ATE_FECHAR_EM_JOGO = 0.8;
/** Quem está brincando com os personagens ganha mais um tempinho a cada toque. */
const MAIS_UM_POUCO = 1.3;

const MOLA: Transition = { type: "spring", stiffness: 260, damping: 16 };
const PASSOS = Array.from({ length: 31 }, (_, i) => i / 30);
const suave = (t: number) => t * t * (3 - 2 * t);
const trecho = (t: number, de: number, ate: number) => suave(Math.min(1, Math.max(0, (t - de) / (ate - de))));
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

/** A roda é oval para ocupar a tela em pé. Gira devagar, abre um pouco para tomar impulso e fecha de uma vez no centro. */
function giro(i: number, total: number) {
  const pontos = PASSOS.map((t) => {
    const raio = 1 + 0.08 * trecho(t, 0.55, 0.75) - 0.95 * trecho(t, 0.75, 1);
    const angulo = (i / total) * 2 * Math.PI - Math.PI / 2 + t ** 3 * 1.6 * Math.PI;
    return { x: pct(0.88 * raio * Math.cos(angulo)), y: pct(1.6 * raio * Math.sin(angulo)), scale: 0.9 - 0.45 * trecho(t, 0.75, 1) };
  });
  return { x: pontos.map((p) => p.x), y: pontos.map((p) => p.y), scale: pontos.map((p) => p.scale) };
}

/** Espera as fotos para ninguém aparecer pela metade, mas não trava se alguma falhar. */
function useFotosProntas(pessoas: Bicho[] | null) {
  const [prontas, setProntas] = useState(false);
  const chegaram = pessoas !== null;
  useEffect(() => {
    if (!pessoas) return;
    const fotos = [logo, ...pessoas.map(imagemDe)].map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().catch(() => {});
    });
    const limite = setTimeout(() => setProntas(true), 1500);
    Promise.all(fotos).then(() => setProntas(true));
    return () => clearTimeout(limite);
  }, [chegaram]);
  return prontas;
}

interface Props {
  /** null enquanto a sala não responde. */
  pessoas: Bicho[] | null;
  emJogo: boolean;
  aoFechar: () => void;
}

export function Abertura({ motivo, ...props }: Props & { motivo: Motivo | null }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {motivo && <Cena key={motivo} motivo={motivo} {...props} />}
        </AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}

/** Quem está debaixo do dedo, ou -1. */
function pessoaEm(e: PointerEvent): number {
  const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-pessoa]");
  return alvo ? Number(alvo.dataset.pessoa) : -1;
}

function Cena({ motivo, pessoas, emJogo, aoFechar }: Props & { motivo: Motivo }) {
  const calmo = useReducedMotion() ?? false;
  const prontas = useFotosProntas(pessoas);
  const [girou, setGirou] = useState(false);
  const juntos = prontas && (calmo || girou);
  const [toques, setToques] = useState<{ id: number; i: number; x: number; y: number }[]>([]);
  /** Quantas vezes cada pessoa foi tocada. */
  const [pulos, setPulos] = useState<number[]>([]);
  const sobDedo = useRef(-1);
  /** O último tocado passa para a frente e mostra o nome. */
  const naFrente = toques.findLast((t) => t.i >= 0)?.i;
  const ultimo = toques.at(-1)?.id ?? 0;
  const fim = useRef(0);
  // A cena inclina de leve na direção do dedo ou do mouse.
  const rotateX = useSpring(0, { stiffness: 150, damping: 14 });
  const rotateY = useSpring(0, { stiffness: 150, damping: 14 });

  useEffect(() => {
    if (!prontas || juntos) return;
    const t = setTimeout(() => setGirou(true), RODA * 1000);
    return () => clearTimeout(t);
  }, [prontas, juntos]);
  useEffect(() => {
    if (!juntos) return;
    const agora = Date.now();
    if (!fim.current) fim.current = agora + (emJogo ? ATE_FECHAR_EM_JOGO : ATE_FECHAR) * 1000;
    else if (!emJogo) fim.current = Math.max(fim.current, agora + MAIS_UM_POUCO * 1000);
    const t = setTimeout(aoFechar, fim.current - agora);
    return () => clearTimeout(t);
  }, [juntos, ultimo]);

  function mover(e: PointerEvent) {
    // Passar o dedo pelos personagens acorda um por um.
    if (e.buttons && pessoaEm(e) !== sobDedo.current) tocar(e);
    if (calmo) return;
    rotateY.set((e.clientX / innerWidth - 0.5) * 24);
    rotateX.set((0.5 - e.clientY / innerHeight) * 24);
  }
  function tocar(e: PointerEvent) {
    const i = (sobDedo.current = pessoaEm(e));
    // Arrastando pelo vazio, nada acontece; faísca ali só com um toque.
    if (i < 0 && e.type === "pointermove") return;
    if (i >= 0) setPulos((antes) => Array.from({ length: pessoas?.length ?? 0 }, (_, k) => (antes[k] ?? 0) + Number(k === i)));
    vibrar(12);
    const { clientX: x, clientY: y } = e;
    setToques((antes) => [...antes.slice(-5), { id: (antes.at(-1)?.id ?? 0) + 1, i, x, y }]);
  }

  return (
    <m.div
      className="abertura" role="dialog" aria-modal="true" aria-label="Abertura do Bingo da Família"
      onPointerDown={tocar} onPointerMove={mover}
      initial={{ clipPath: "circle(120% at 50% 50%)" }}
      // Fecha como uma íris, com a sala aparecendo em volta.
      exit={calmo ? { opacity: 0 } : { clipPath: "circle(0% at 50% 50%)" }}
      transition={{ duration: 0.42, ease: [0.6, 0, 0.8, 0.3] }}
    >
      {prontas && pessoas && (
        <m.div
          className="abertura-cena"
          style={{ rotateX, rotateY, transformPerspective: 900 }}
          animate={juntos && !calmo ? { x: [0, -7, 6, -4, 2, 0], y: [0, 9, -5, 3, -1, 0] } : {}}
          transition={{ duration: 0.35, delay: BATIDA }}
        >
          <m.span
            className="brilho"
            initial={{ opacity: 0, scale: 0.3 }}
            animate={juntos ? { opacity: 0.55, scale: 1.5 } : { opacity: 0.9, scale: 0.7 }}
            transition={juntos ? { duration: 0.5, ease: "easeOut" } : { duration: RODA, ease: "easeIn" }}
          />
          {juntos && !calmo && (
            <>
              <m.span className="onda" initial={{ scale: 0.1, opacity: 1 }} animate={{ scale: 1, opacity: 0 }} transition={{ duration: 0.6, delay: BATIDA, ease: "easeOut" }} />
              <Faiscas quantas={28} alcance={15} />
            </>
          )}
          {pessoas.map((p, i) => <Pessoa key={p.nome} de={p} i={i} total={pessoas.length} juntos={juntos} calmo={calmo} pulos={pulos[i] ?? 0} naFrente={i === naFrente} />)}
          {juntos && (
            <div className="marca">
              <m.div
                className="batida"
                initial={{ scale: 2.6, rotate: -10, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 19, delay: calmo ? 0 : BATIDA - 0.14, opacity: { duration: 0.12, delay: calmo ? 0 : BATIDA - 0.14 } }}
              >
                <Logo />
                {!calmo && (
                  <span className="reflexo" style={{ maskImage: `url(${logo})`, WebkitMaskImage: `url(${logo})` }}>
                    <m.i style={{ skewX: -16 }} initial={{ x: "-150%" }} animate={{ x: "360%" }} transition={{ duration: 0.65, delay: 0.75, ease: "easeInOut" }} />
                  </span>
                )}
              </m.div>
            </div>
          )}
          {juntos && motivo === "nova" && (
            <p className="chamada" aria-label="Nova partida!">
              {[..."Nova partida!"].map((letra, i) => (
                <m.span key={i} aria-hidden initial={{ y: 22, scale: 0, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ ...MOLA, delay: calmo ? 0 : 0.5 + i * 0.025 }}>{letra}</m.span>
              ))}
            </p>
          )}
        </m.div>
      )}
      {!calmo && toques.map((t) => (
        <span key={t.id} className="toque" style={{ left: t.x, top: t.y }}><Faiscas quantas={9} alcance={4.5} /></span>
      ))}
      {pessoas
        ? <button className="discreto" onClick={aoFechar}>Pular</button>
        : <p className="entrando" role="status"><span aria-hidden>{[..."BINGO"].map((l) => <i key={l} className={`cor-${l}`}>{l}</i>)}</span>Entrando na sala…</p>}
    </m.div>
  );
}

/** A bola aparece com um número, vira o rosto, entra no desenho e pula quando alguém toca nela. */
function Pessoa({ de: p, i, total, juntos, calmo, pulos, naFrente }: { de: Bicho; i: number; total: number; juntos: boolean; calmo: boolean; pulos: number; naFrente: boolean }) {
  const lugar = LUGARES[i % LUGARES.length]!;
  const salto = useAnimationControls();
  const [roda] = useState(() => giro(i, total));

  useEffect(() => {
    if (!juntos || calmo) return;
    // Todos sentem a batida da logo e depois fazem uma ola.
    const batida = setTimeout(() => salto.start({ y: ["0%", "-20%", "0%"], scaleY: [1, 1.08, 0.9, 1], transition: { duration: 0.32 } }), BATIDA * 1000);
    const ola = setTimeout(
      () => salto.start({ y: ["0%", "-18%", "0%"], rotate: [0, i % 2 ? 8 : -8, 0], transition: { duration: 0.38 } }),
      800 + (lugar.x + 0.88) * 130 + lugar.fila * 60,
    );
    return () => {
      clearTimeout(batida);
      clearTimeout(ola);
    };
  }, [juntos]);

  useEffect(() => {
    if (pulos === 0 || calmo) return;
    salto.start({
      y: ["0%", "6%", "-42%", "0%"], scaleX: [1, 1.14, 0.92, 1.06, 1], scaleY: [1, 0.84, 1.1, 0.94, 1], rotate: [0, 0, i % 2 ? 14 : -14, 0],
      transition: { duration: 0.5 },
    });
  }, [pulos]);

  return (
    <m.div
      className="pessoa"
      data-pessoa={i}
      style={{ zIndex: naFrente ? 4 : lugar.fila }}
      initial={calmo ? false : { x: roda.x[0], y: roda.y[0], scale: roda.scale[0] }}
      animate={juntos ? { x: pct(lugar.x), y: pct(lugar.y), scale: 1 } : roda}
      transition={juntos ? { ...MOLA, delay: calmo ? 0 : i * 0.02 } : { duration: RODA, ease: "linear" }}
    >
      <m.div className="salto" animate={salto}>
        <m.div
          className="vira"
          style={{ transformPerspective: 700 }}
          initial={calmo ? false : { scale: 0, rotateY: 0 }}
          animate={{ scale: 1, rotateY: 180 }}
          transition={{ scale: { type: "spring", stiffness: 420, damping: 15, delay: i * 0.05 }, rotateY: { duration: 0.36, delay: 0.32 + i * 0.06, ease: "easeInOut" } }}
        >
          <div className={`na-bola numero ${corDaPessoa(p)}`}><span className="miolo">{NUMEROS[i % NUMEROS.length]}</span></div>
          <div className={`na-bola ${corDaPessoa(p)}`}>
            <span className="recorte"><img src={imagemDe(p)} alt="" draggable={false} /></span>
          </div>
        </m.div>
        {naFrente && (
          <m.span key={pulos} className="balao" initial={{ y: 14, scale: 0.4, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}>
            {p.nome}
          </m.span>
        )}
      </m.div>
    </m.div>
  );
}

export function Faiscas({ quantas, alcance }: { quantas: number; alcance: number }) {
  return Array.from({ length: quantas }, (_, i) => {
    const angulo = (i / quantas) * 2 * Math.PI;
    const longe = alcance * (0.6 + (i % 4) * 0.2);
    return (
      <m.i
        key={i}
        className={`faisca cor-${"BINGO"[i % 5]}`}
        initial={{ x: "0rem", y: "0rem", scale: 0.4 }}
        animate={{ x: `${(longe * Math.cos(angulo)).toFixed(1)}rem`, y: `${(longe * Math.sin(angulo)).toFixed(1)}rem`, scale: [0.4, 1.2, 0], rotate: 260 }}
        transition={{ duration: 0.6 + alcance * 0.025 + (i % 3) * 0.12, ease: "easeOut" }}
      />
    );
  });
}
