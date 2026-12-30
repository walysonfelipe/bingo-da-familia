import { Check, WifiSlash, X } from "@phosphor-icons/react";
import { PERSONAGENS, type Estado, type Rosto as TipoRosto } from "@bingo/regras";
import { AnimatePresence, useAnimationControls, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState, type Ref } from "react";
import { Faiscas } from "./Abertura.tsx";
import baloes from "./imagens/festa/baloes.webp";
import brigadeiros from "./imagens/festa/brigadeiros.webp";
import { Confirmar, Rosto, corDaPessoa } from "./pecas.tsx";
import { presente, useNovidade, type Situacao } from "./Sala.tsx";
import { Animado, MOLA, Troca } from "./Vivo.tsx";

interface Lugar { rosto: TipoRosto; id: string; situacao: Situacao }
const CLASSE: Record<Situacao, string> = { fora: "vazio", caiu: "ausente", aqui: "escolhendo", pronto: "pronto" };

/** Telão, antes da partida: um lugar para cada pessoa que chega, que reage a quem chega, fica pronto, cai, volta ou sai. */
export function Chegada({ estado, aoRemover }: { estado: Estado; aoRemover: (jogadorId: string) => void }) {
  const lugares: Lugar[] = estado.jogadores.map((j) => ({ rosto: j, id: j.id, situacao: !j.conectado ? "caiu" : j.pronto ? "pronto" : "aqui" }));
  const naSala = lugares.filter((x) => x.situacao !== "fora");
  const conectados = lugares.filter((x) => presente(x.situacao));
  const prontos = conectados.filter((x) => x.situacao === "pronto").length;
  const todos = prontos > 0 && prontos === naSala.length;
  const aviso = useNovidade(lugares.map((x) => ({ nome: x.rosto.nome, situacao: x.situacao })), true);
  const muitos = lugares.length > 8;
  // Não cabem todos de uma vez: ficam menores, com quem acabou de chegar na frente.
  const multidao = lugares.length > 21;
  if (multidao) lugares.reverse();
  const aberto = useRef(false);
  useEffect(() => { aberto.current = true; }, []);
  return (
    <Animado>
      <section className={`chegada ${todos ? "todos-prontos" : ""}`}>
        <h2>
          <span><Troca texto={naSala.length === 0 ? "Quem vai chegar primeiro?" : todos ? "Todo mundo pronto!" : "Quem já chegou"} /></span>
          {(naSala.length > 0 || aviso) && (
            <small className="novidade" role="status">
              <AnimatePresence mode="popLayout" initial={false}>
                <m.span
                  key={aviso ? `aviso-${aviso.id}` : "contagem"} className={aviso ? (aviso.chegou ? "chegou" : "saiu") : ""}
                  initial={{ y: 16, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -16, opacity: 0, scale: 0.8, transition: { duration: 0.15 } }} transition={MOLA}
                >
                  {aviso ? aviso.texto : `${prontos} de ${conectados.length} ${conectados.length === 1 ? "pronto" : "prontos"}`}
                </m.span>
              </AnimatePresence>
              {!multidao && <span className="luzes" aria-hidden>{naSala.map((x) => <i key={x.rosto.nome} className={`luz-${x.situacao}`} />)}</span>}
            </small>
          )}
        </h2>
        {lugares.length === 0 && (
          <div className="plateia" aria-hidden><img className="brigadeiros" src={brigadeiros} alt="" />{PERSONAGENS.map((p) => <Rosto key={p.id} de={{ personagemId: p.id }} tamanho={5} />)}<img className="baloes" src={baloes} alt="" /></div>
        )}
        <ul className={`lugares ${muitos ? "muitos" : ""} ${multidao ? "multidao" : ""}`}>
          <AnimatePresence mode="popLayout" initial={false}>
            {lugares.map((x, i) => <Cadeira key={x.rosto.nome} {...x} ordem={i} nova={aberto.current} pequena={muitos} aoRemover={estado.comando ? aoRemover : undefined} />)}
          </AnimatePresence>
        </ul>
      </section>
    </Animado>
  );
}

function Cadeira({ rosto, id, situacao, ordem, nova, pequena, aoRemover, ref }: Lugar & { ordem: number; nova: boolean; pequena: boolean; aoRemover?: (id: string) => void; ref?: Ref<HTMLLIElement> }) {
  const calmo = useReducedMotion() ?? false;
  const cara = useAnimationControls();
  const [festa, setFesta] = useState({ vez: 0, chegou: false });
  // Quem já estava na sala quando o telão abriu fica quieto; quem ganha um lugar depois faz a festa da chegada.
  const antes = useRef<Situacao>(nova ? "fora" : situacao);
  useEffect(() => {
    const velha = antes.current;
    antes.current = situacao;
    if (velha === situacao) return;
    const chegou = presente(situacao) && !presente(velha);
    if (chegou || situacao === "pronto") setFesta((f) => ({ vez: f.vez + 1, chegou }));
    if (calmo) return;
    if (chegou) cara.start({ y: [0, "-1.6rem", 0, "-.5rem", 0], rotateY: [0, 360, 360, 360, 360], scale: [0.7, 1.25, 0.92, 1.05, 1], transition: { duration: 0.8 } });
    else if (situacao === "pronto") cara.start({ y: [0, "-1rem", 0], rotate: [0, -8, 6, 0], scale: [1, 1.16, 1], transition: { duration: 0.5 } });
    else if (situacao === "caiu") cara.start({ rotate: [0, -16, 12, -7, 0], y: [0, "-.2rem", ".5rem", 0], scale: [1, 1.06, 0.82, 1], transition: { duration: 0.6 } });
    else cara.start({ scale: [1, 0.86, 1], transition: { duration: 0.35 } });
  }, [situacao]);
  return (
    <m.li
      ref={ref} layout="position" className={`${CLASSE[situacao]} ${corDaPessoa(rosto)}`} style={{ ["--ordem" as string]: ordem }}
      initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.2 } }} transition={MOLA}
    >
      {festa.vez > 0 && presente(situacao) && <i key={festa.vez} className={`clarao ${festa.chegou ? "" : "dourado"}`} />}
      <m.span className="retrato" animate={cara}>
        <Rosto de={rosto} tamanho={pequena ? 2.6 : 4.2} />
        <AnimatePresence>
          {(situacao === "pronto" || situacao === "caiu") && (
            <m.span key={situacao} className={`distintivo ${situacao === "caiu" ? "sem-sinal" : ""}`} initial={{ scale: 0, rotate: -160 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 420, damping: 13 }}>
              {situacao === "caiu" ? <WifiSlash weight="bold" /> : <Check weight="bold" />}
            </m.span>
          )}
        </AnimatePresence>
        {festa.vez > 0 && presente(situacao) && <span key={festa.vez} className="estouro" aria-hidden><Faiscas quantas={festa.chegou ? 14 : 8} alcance={festa.chegou ? 6 : 4} /></span>}
      </m.span>
      <span className="nome">
        <b>{rosto.nome}</b>
        <small>
          <Troca texto={{ fora: "não chegou", caiu: "sem conexão", aqui: "escolhendo", pronto: "pronto" }[situacao]} />
          {situacao === "aqui" && <span className="pontinhos" aria-hidden><i /><i /><i /></span>}
        </small>
      </span>
      {aoRemover && <Confirmar rotulo={<X weight="bold" />} nome={`Remover ${rosto.nome}`} confirmar="Remover?" classe="discreto" fazer={() => aoRemover(id)} />}
    </m.li>
  );
}
