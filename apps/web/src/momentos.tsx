import { ArrowRight, CheckCircle, Confetti, Crown, Megaphone, Robot, XCircle } from "@phosphor-icons/react";
import { type Estado, type Pedido, type Rosto as TipoRosto, type VitoriaVisivel } from "@bingo/regras";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { juntar, motivo } from "./frases.ts";
import { A_ETAPA, Cartela, Confete, DesenhoEtapa, NOME_ETAPA, Rosto, corDaPessoa } from "./pecas.tsx";
import { som } from "./sons.ts";

/** Quem está com o aparelho vem primeiro. */
export const euPrimeiro = <T extends { id: string }>(lista: T[], euId: string | null) =>
  [...lista].sort((a, b) => Number(b.id === euId) - Number(a.id === euId));

const vibrar = (ritmo: number[]) => navigator.vibrate?.(ritmo);

/** Uma cartela por vez: passa sozinho até a pessoa arrastar ou tocar num rosto. */
export function Carrossel<T extends TipoRosto & { id: string }>({ itens, children }: { itens: T[]; children: (item: T) => ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const [sozinho, setSozinho] = useState(true);
  const ir = (i: number) => {
    const el = trilho.current;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollTo({ left: i * el.clientWidth, behavior: calmo ? "auto" : "smooth" });
  };
  useEffect(() => {
    if (!sozinho || itens.length < 2) return;
    const t = setTimeout(() => ir((atual + 1) % itens.length), 3500);
    return () => clearTimeout(t);
  }, [atual, sozinho, itens.length]);
  return (
    <div className="carrossel">
      <div className="trilho" ref={trilho} onPointerDown={() => setSozinho(false)}
        onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {itens.map((item) => <div key={item.id} className="slide">{children(item)}</div>)}
      </div>
      {itens.length > 1 && (
        <div className="passos">
          {itens.map((item, i) => (
            <button key={item.id} type="button" aria-label={`Ver a cartela de ${item.nome}`} aria-current={i === atual} onClick={() => { setSozinho(false); ir(i); }}>
              <Rosto de={item} tamanho={2.2} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Alguém gritou bingo: o jogo para, os outros aparelhos tremem e a cartela é analisada. */
export function Analise({ estado }: { estado: Estado }) {
  const { pedidos, euId, etapa } = estado;
  const gritei = pedidos.some((p) => p.id === euId);
  const pronto = pedidos.every((p) => p.veredito !== null);
  const alguemBateu = pedidos.some((p) => p.veredito?.bateu);
  useEffect(() => {
    if (!gritei) vibrar([250, 80, 250, 80, 400]);
  }, []);
  const outros = pedidos.filter((p) => p.id !== euId).map((p) => p.nome);
  const titulo = !gritei ? `${juntar(outros)} ${outros.length > 1 ? "gritaram" : "gritou"} bingo!`
    : outros.length > 0 ? `Você e ${juntar(outros)} gritaram bingo!` : "Você gritou bingo!";
  return (
    <div className={`momento analise ${gritei ? "" : "tremer"} ${pedidos.length > 1 ? "varios" : ""}`} role="alert">
      <h2><Megaphone weight="duotone" />{titulo}</h2>
      <Carrossel itens={euPrimeiro(pedidos, euId)}>{(p) => <Conferencia pedido={p} eu={p.id === euId} />}</Carrossel>
      <p className="situacao">
        {!pronto ? <><Robot weight="duotone" /><span><b>IA do Bingo analisando…</b>Conferindo se bateu {etapa && A_ETAPA[etapa]}</span></>
          : alguemBateu ? <><CheckCircle /><span><b>Bateu!</b>Vamos ver quem ganhou</span></>
          : <><XCircle /><span><b>Ainda não foi desta vez</b>O jogo já vai continuar</span></>}
      </p>
    </div>
  );
}

function Conferencia({ pedido: p, eu }: { pedido: Pedido; eu: boolean }) {
  const v = p.veredito;
  return (
    <>
      <p className="quem"><Rosto de={p} tamanho={2.8} /><b>{eu ? "Sua cartela" : p.nome}</b></p>
      <div className={v ? "" : "lendo"}><Cartela pequena cartela={p.cartela} marcadas={new Set(p.marcadas)} errados={v?.naoSairam} /></div>
      <p className={`veredito ${!v ? "" : v.bateu ? "sim" : "nao"}`}>{!v ? "Olhando número por número" : v.bateu ? "Tudo certo!" : motivo(v)}</p>
    </>
  );
}

/** Fim de uma rodada: festa particular para quem ganhou, anúncio para os demais. */
export function Vitoria({ vitoria: v, estado }: { vitoria: VitoriaVisivel; estado: Estado }) {
  const { euId, etapa } = estado;
  const eu = v.ganhadores.find((g) => g.id === euId);
  const outros = v.ganhadores.filter((g) => g !== eu).map((g) => g.nome);
  useEffect(() => {
    if (eu) vibrar([100, 60, 100, 60, 100, 60, 600]);
    som(eu ? "venci" : "venceram");
  }, []);
  return (
    <div className={`momento vitoria ${v.ganhadores.length > 1 ? "varios" : ""} ${eu ? `minha ${corDaPessoa(eu)}` : ""}`} role="alert">
      <Confete />
      {eu ? (
        <header>
          <span className="coroa"><Crown /><Rosto de={eu} tamanho={outros.length > 0 ? "min(5rem, 10dvh)" : "min(6.5rem, 15dvh)"} /></span>
          <h2>{eu.nome}, você ganhou {A_ETAPA[v.etapa]}!</h2>
          <p><b className="pontos">+{v.pontos} pontos</b>{outros.length > 0 && ` Dividido com ${outros.length > 3 ? `mais ${outros.length}` : juntar(outros)}`}</p>
        </header>
      ) : (
        <header>
          <h2><Confetti weight="duotone" /><span>{outros.length > 3 ? `${outros.length} pessoas ganharam` : `${juntar(outros)} ${outros.length > 1 ? "ganharam" : "ganhou"}`} {A_ETAPA[v.etapa]}!</span></h2>
          <p><b className="pontos">+{v.pontos} pontos{outros.length > 1 && " para cada"}</b></p>
        </header>
      )}
      <Carrossel itens={euPrimeiro(v.ganhadores, euId)}>{(g) => (
        <>
          {!(eu && v.ganhadores.length === 1) && <p className="quem"><Rosto de={g} tamanho={2.8} /><b>{g === eu ? "Sua cartela" : g.nome}</b></p>}
          <Cartela pequena cartela={g.cartela} marcadas={new Set(g.marcadas)} destaque={g.numeros} />
        </>
      )}</Carrossel>
      <p className="proxima">{etapa ? <><DesenhoEtapa etapa={etapa} /><span>Próxima rodada<b>{NOME_ETAPA[etapa]}</b></span></> : <span>Agora, o placar final<ArrowRight weight="bold" /></span>}</p>
    </div>
  );
}
