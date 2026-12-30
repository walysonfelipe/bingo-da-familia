import { CheckCircle, MagicWand, WifiSlash } from "@phosphor-icons/react";
import { FAIXAS, chaveDaCartela, type Cartela as TipoCartela, type Estado, type Rosto as TipoRosto } from "@bingo/regras";
import { AnimatePresence, useAnimationControls, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Faiscas } from "./Abertura.tsx";
import { Cartela, Rosto } from "./pecas.tsx";
import { Animado, MOLA } from "./Vivo.tsx";
import { som } from "./sons.ts";
import { vibrar } from "./vibrar.ts";

// ---- quem está na sala ----

export type Situacao = "fora" | "caiu" | "aqui" | "pronto";
interface Membro { rosto: TipoRosto; eu: boolean; situacao: Situacao }

const LEGENDA: Record<Situacao, string> = { fora: "não chegou", caiu: "sem conexão", aqui: "escolhendo cartela", pronto: "pronto" };
const VEZ: Record<Situacao, number> = { aqui: 0, pronto: 1, caiu: 2, fora: 3 };
export const presente = (s: Situacao | undefined) => s === "aqui" || s === "pronto";

/** O que contar a todos quando alguém muda de situação. Ficar pronto já aparece na contagem. */
function novidade(nome: string, antes: Situacao, agora: Situacao, contarPronto: boolean): string | null {
  if (presente(agora) && !presente(antes)) return antes === "caiu" ? `${nome} voltou!` : `${nome} chegou!`;
  if (contarPronto && agora === "pronto" && antes === "aqui") return `${nome} deu pronto!`;
  if (agora === "caiu" && presente(antes)) return `${nome} caiu`;
  if (agora === "fora" && antes !== "fora") return `${nome} saiu`;
  return null;
}

/** A última mudança na sala, por uns 2 segundos. "contarPronto" também anuncia quem ficou pronto. */
export function useNovidade(pessoas: { nome: string; situacao: Situacao }[], contarPronto = false) {
  const [aviso, setAviso] = useState<{ id: number; texto: string; chegou: boolean } | null>(null);
  const antes = useRef<Map<string, Situacao> | null>(null);
  const retrato = pessoas.map((x) => `${x.nome}:${x.situacao}`).join("|");
  useEffect(() => {
    const agora = new Map(pessoas.map((x) => [x.nome, x.situacao]));
    const velho = antes.current;
    antes.current = agora;
    if (!velho) return;
    // Ninguém tem lugar guardado: as pessoas entram e somem da lista.
    for (const nome of new Set([...agora.keys(), ...velho.keys()])) {
      const texto = novidade(nome, velho.get(nome) ?? "fora", agora.get(nome) ?? "fora", contarPronto);
      if (!texto) continue;
      const chegou = presente(agora.get(nome));
      if (chegou) vibrar(20);
      // Ficar pronto tem som próprio, na tela de quem espera.
      if (chegou !== presente(velho.get(nome))) som(chegou ? "chegou" : "saiu");
      setAviso((a) => ({ id: (a?.id ?? 0) + 1, texto, chegou }));
    }
  }, [retrato]);
  const [lido, setLido] = useState(0);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setLido(aviso.id), 2200);
    return () => clearTimeout(t);
  }, [aviso]);
  return aviso && aviso.id !== lido ? aviso : null;
}

/** "grande" é a grade da tela de espera: quem falta vem primeiro, com a situação escrita. Quem não está na sala fica menor. */
export function Turma({ estado, grande = false }: { estado: Estado; grande?: boolean }) {
  const { jogadores, euId } = estado;
  const membros: Membro[] = jogadores.map((j) => ({ rosto: j, eu: j.id === euId, situacao: !j.conectado ? "caiu" : j.pronto ? "pronto" : "aqui" }));
  if (grande) membros.sort((a, b) => VEZ[a.situacao] - VEZ[b.situacao]);
  // Sala cheia: no celular aparecem só alguns, a começar por você, para a cartela não ficar longe.
  const cabem = grande ? 16 : 14;
  const sobram = membros.length > cabem ? membros.length - cabem + 1 : 0;
  const visiveis = sobram ? [...membros].sort((a, b) => Number(b.eu) - Number(a.eu)).slice(0, cabem - 1) : membros;
  const noGrupo = (x: Membro) => (grande ? presente(x.situacao) : x.situacao !== "fora");
  const dentro = visiveis.filter(noGrupo);
  const fora = visiveis.filter((x) => !noGrupo(x));
  const prontos = membros.filter((x) => x.situacao === "pronto").length;

  const falando = useNovidade(membros.map((x) => ({ nome: x.rosto.nome, situacao: x.situacao })));

  return (
    <Animado>
      <section aria-label="Quem está na sala">
        <h2>
          Na sala
          <small className="novidade" role="status">
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span
                key={falando ? `aviso-${falando.id}` : `contagem-${prontos}-${jogadores.length}`}
                className={falando ? (falando.chegou ? "chegou" : "saiu") : ""}
                initial={{ y: 16, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -16, opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
                transition={MOLA}
              >
                {falando ? falando.texto : `${prontos} de ${jogadores.length} prontos`}
              </m.span>
            </AnimatePresence>
          </small>
        </h2>
        <ul className={`turma ${grande ? "grande" : ""}`}>
          <AnimatePresence mode="popLayout" initial={false}>
            {dentro.map((x, i) => <Pessoa key={x.rosto.nome} {...x} grande={grande} lugar={i} chegadas={falando?.chegou ? falando.id : 0} />)}
            {grande && fora.length > 0 && (
              <m.li key="fora da sala" layout="position" className="divisa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Fora da sala</m.li>
            )}
            {fora.map((x, i) => <Pessoa key={x.rosto.nome} {...x} grande={false} pequena lugar={dentro.length + i} chegadas={0} />)}
            {sobram > 0 && <m.li key="e mais" layout="position" className="e-mais"><span className="selo">+{sobram}</span>pessoas</m.li>}
          </AnimatePresence>
        </ul>
      </section>
    </Animado>
  );
}

function Pessoa({ rosto, eu, situacao, grande, pequena, lugar, chegadas, ref }: Membro & { grande: boolean; pequena?: boolean; lugar: number; chegadas: number; ref?: React.Ref<HTMLLIElement> }) {
  const calmo = useReducedMotion() ?? false;
  const corpo = useAnimationControls();
  const [festa, setFesta] = useState(0);
  // null: acabou de aparecer na lista.
  const antes = useRef<Situacao | null>(null);

  useEffect(() => {
    const velha = antes.current;
    antes.current = situacao;
    if (velha === null || velha === situacao) return;
    if (presente(situacao) && !presente(velha)) {
      setFesta((n) => n + 1);
      if (!calmo) corpo.start({ y: [0, -22, 0, -7, 0], rotateY: [0, 360, 360, 360, 360], scale: [0.7, 1.25, 0.92, 1.05, 1], transition: { duration: 0.75 } });
    } else if (calmo) return;
    else if (situacao === "pronto") corpo.start({ y: [0, -9, 0], scale: [1, 1.12, 1], transition: { duration: 0.35 } });
    else if (!presente(situacao)) corpo.start({ rotate: [0, -14, 11, -7, 0], y: [0, -3, 5, 0], scale: [1, 1.06, 0.84, 1], transition: { duration: 0.55 } });
  }, [situacao]);

  // Quem já está na sala dá um pulinho para receber quem chegou.
  useEffect(() => {
    if (!chegadas || calmo || !presente(situacao)) return;
    const t = setTimeout(() => {
      if (antes.current === situacao && !chegouAgora.current) corpo.start({ y: [0, -8, 0], transition: { duration: 0.3 } });
    }, 420 + lugar * 45);
    return () => clearTimeout(t);
  }, [chegadas]);
  const chegouAgora = useRef(false);
  useEffect(() => {
    if (!festa) return;
    chegouAgora.current = true;
    const t = setTimeout(() => (chegouAgora.current = false), 1200);
    return () => clearTimeout(t);
  }, [festa]);

  return (
    <m.li
      ref={ref} layout="position" data-situacao={situacao} className={`${pequena ? "pequena" : ""} ${situacao === "fora" ? "vazio" : situacao === "caiu" ? "ausente" : ""}`}
      initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0, rotate: -20 }} transition={MOLA}
    >
      <m.span className="selo" animate={corpo}>
        <Rosto de={rosto} tamanho={grande ? 3.7 : pequena ? 1.9 : 2.5} />
        <AnimatePresence initial={false}>
          {(situacao === "caiu" || situacao === "pronto") && (
            <m.span key={situacao} className="estado" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, transition: { duration: 0.18 } }} transition={{ type: "spring", stiffness: 500, damping: 14 }}>
              {situacao === "caiu" ? <WifiSlash /> : <CheckCircle />}
            </m.span>
          )}
        </AnimatePresence>
        {/* Contexto próprio: o initial={false} da lista apagaria a entrada das faíscas. */}
        <AnimatePresence>
          {festa > 0 && !calmo && (
            <span key={festa} className="toque">
              <m.i className="anel" initial={{ scale: 0.5, opacity: 1 }} animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 0.6, delay: 0.12, ease: "easeOut" }} />
              <Faiscas quantas={10} alcance={2.6} />
            </span>
          )}
        </AnimatePresence>
      </m.span>
      {eu ? "Você" : rosto.nome}
      {grande ? <small>{situacao === "aqui" ? "escolhendo" : LEGENDA[situacao]}</small> : <i className="oculto"> {LEGENDA[situacao]}</i>}
    </m.li>
  );
}

// ---- gerar outra cartela ----

/** Casas fora do centro, em espiral: é a ordem em que os números novos saem da bola LIVRE. */
const ESPIRAL = Array.from({ length: 25 }, (_, i) => ({ l: Math.floor(i / 5), c: i % 5 }))
  .filter(({ l, c }) => l !== 2 || c !== 2)
  .map((casa) => ({ ...casa, volta: Math.max(Math.abs(casa.l - 2), Math.abs(casa.c - 2)), angulo: Math.atan2(casa.l - 2, casa.c - 2) }))
  .sort((a, b) => a.volta - b.volta || a.angulo - b.angulo);
const ORDEM = new Map(ESPIRAL.map(({ l, c }, i) => [l * 5 + c, i]));

// Tempos em milissegundos. Do toque até a cartela pronta são uns 2 s.
const SUGAR = 420;
const CARREGAR = 420;
const ENTRE_BOLAS = 45;
const VOO = 380;

type Etapa = "sugando" | "gerando" | "pronta";

/** Números quaisquer de cada coluna, só para o efeito. */
function sortearColunas(): number[][] {
  return FAIXAS.map((faixa) => {
    const inicio = Math.floor(Math.random() * faixa.length);
    // 4 não divide 15: os cinco números nunca se repetem.
    return [0, 1, 2, 3, 4].map((l) => faixa[(inicio + l * 4) % faixa.length]!);
  });
}

/** A bola LIVRE suga os números antigos, carrega e dispara os novos, um a um. */
export function CartelaDaSala({ cartela, trocas, aoTrocar }: { cartela: TipoCartela; trocas: number; aoTrocar: () => void }) {
  const calmo = useReducedMotion() ?? false;
  const chave = chaveDaCartela(cartela);
  const [vista, setVista] = useState({ chave, trocas, cartela });
  const [antiga, setAntiga] = useState(cartela);
  const [etapa, setEtapa] = useState<Etapa>("pronta");
  /** Quantos números novos já saíram. */
  const [saidas, setSaidas] = useState(0);
  const [colunas, setColunas] = useState(sortearColunas);
  const [vez, setVez] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const sugados = useRef<Animation[]>([]);
  // Decide durante a renderização para os números novos não aparecerem antes da animação.
  if (vista.chave !== chave || vista.trocas !== trocas) {
    const gerou = vista.chave !== chave && trocas < vista.trocas && !calmo;
    setVista({ chave, trocas, cartela });
    setAntiga(vista.cartela);
    setSaidas(0);
    setEtapa(gerou ? "sugando" : "pronta");
    setVez(gerou ? vez + 1 : 0);
  }
  const ocupada = etapa !== "pronta";

  useEffect(() => {
    if (vez === 0) return;
    sugados.current = sugar(caixa.current);
    som("sugar");
    const relogios = [setTimeout(() => setEtapa("gerando"), SUGAR)];
    const embaralhar = setInterval(() => setColunas(sortearColunas()), 80);
    ESPIRAL.forEach((casa, i) => relogios.push(setTimeout(() => {
      setSaidas(i + 1);
      disparar(caixa.current, casa);
      if (i % 3 === 0) {
        vibrar(6);
        som("bola", { tom: 0.8 + i * 0.035 });
      }
    }, SUGAR + CARREGAR + i * ENTRE_BOLAS)));
    relogios.push(setTimeout(() => {
      setEtapa("pronta");
      vibrar(40);
      som("cartela");
    }, SUGAR + CARREGAR + ESPIRAL.length * ENTRE_BOLAS + VOO * 0.6));
    return () => {
      clearInterval(embaralhar);
      relogios.forEach(clearTimeout);
    };
  }, [vez]);

  const pendente = (l: number, c: number) => etapa === "gerando" && (ORDEM.get(l * 5 + c) ?? -1) >= saidas;
  const mostrada = etapa === "sugando" ? antiga
    : etapa === "gerando" ? cartela.map((linha, l) => linha.map((n, c) => (pendente(l, c) ? colunas[c]![l]! : n)))
    : cartela;

  // Os números sugados só voltam ao lugar quando já foram trocados.
  useLayoutEffect(() => {
    if (etapa !== "sugando") sugados.current.splice(0).forEach((a) => a.cancel());
  }, [etapa]);
  // As casas que ainda não receberam o número ficam apagadas, piscando números quaisquer.
  useLayoutEffect(() => {
    casas(caixa.current).forEach((td, i) => td.classList.toggle("pendente", pendente(Math.floor(i / 5), i % 5)));
  });

  return (
    <Animado>
      <section>
        <h2 className="titulo-cartela">
          <span>
            Sua cartela
            <small role="status">
              {ocupada ? "Criando números novos…" : trocas === 0 ? "Esta é a sua cartela final" : trocas === 1 ? "Resta 1 tentativa" : `Restam ${trocas} tentativas`}
            </small>
          </span>
          {(trocas > 0 || ocupada) && (
            <button className={`trocar ${ocupada ? "gerando" : ""}`} data-som={calmo ? "cartela" : ""} disabled={ocupada} onClick={aoTrocar}>
              <m.span className="varinha" animate={ocupada ? { rotate: [0, -18, 18, 0], scale: [1, 1.25, 1] } : { rotate: 0, scale: 1 }} transition={ocupada ? { duration: 0.5, repeat: Infinity } : MOLA}><MagicWand /></m.span>
              {ocupada ? "Gerando…" : "Gerar outra"}
            </button>
          )}
        </h2>
        <m.div
          ref={caixa} className="gerador" data-etapa={etapa} aria-busy={ocupada}
          animate={etapa === "sugando" ? { scale: 0.94 } : etapa === "gerando" ? { scale: 0.97 } : { scale: 1 }}
          transition={etapa === "pronta" ? { type: "spring", stiffness: 520, damping: 11 } : { duration: 0.35 }}
        >
          <Cartela cartela={mostrada} marcadas={new Set()} />
          {vez > 0 && etapa === "pronta" && <span key={vez} className="toque"><Faiscas quantas={26} alcance={13} /></span>}
        </m.div>
      </section>
    </Animado>
  );
}

const casas = (caixa: HTMLElement | null) => [...(caixa?.querySelectorAll<HTMLElement>("td") ?? [])];

/** Quanto falta, em pixels, para a casa chegar ao centro da cartela. */
function ateCentro(todas: HTMLElement[], td: HTMLElement): string {
  const livre = todas[12]!;
  return `translate(${livre.offsetLeft - td.offsetLeft}px, ${livre.offsetTop - td.offsetTop}px)`;
}

function sugar(caixa: HTMLElement | null): Animation[] {
  const todas = casas(caixa);
  return ESPIRAL.flatMap(({ l, c, volta }) => {
    const td = todas[l * 5 + c];
    const numero = td?.querySelector("span");
    if (!td || !numero) return [];
    return [
      // As casas de fora ficam por cima, para o número não sumir atrás das de dentro.
      td.animate({ zIndex: [volta, volta] }, { duration: SUGAR, fill: "forwards" }),
      numero.animate(
        { transform: ["none", "scale(1.15)", `${ateCentro(todas, td)} scale(.1) rotate(200deg)`], opacity: [1, 1, 0], offset: [0, 0.25, 1] },
        { duration: SUGAR - 100, delay: (volta - 1) * 80, easing: "ease-in", fill: "both" },
      ),
    ];
  });
}

/** O número sai do centro como uma bola da cor da coluna e assenta na casa. */
function disparar(caixa: HTMLElement | null, { l, c }: { l: number; c: number }): void {
  const todas = casas(caixa);
  const td = todas[l * 5 + c];
  const bola = td?.querySelector("span");
  if (!td || !bola) return;
  const cor = getComputedStyle(td).getPropertyValue("--cor");
  // Acima das outras casas durante o voo.
  td.animate({ zIndex: [5, 5] }, { duration: VOO });
  bola.animate(
    [
      { transform: `${ateCentro(todas, td)} scale(.3) rotate(-220deg)`, background: cor, color: "#fff", offset: 0 },
      { transform: "scale(1.3)", background: cor, color: "#fff", offset: 0.55 },
      { transform: "scale(.88)", background: cor, color: "#fff", offset: 0.75 },
      { transform: "none", background: "transparent", color: "#18181d", offset: 1 },
    ],
    { duration: VOO + 160, easing: "ease-out" },
  );
  todas[12]?.querySelector("span")?.animate({ scale: ["1", "1.14", "1"] }, { duration: ENTRE_BOLAS * 2 });
}
