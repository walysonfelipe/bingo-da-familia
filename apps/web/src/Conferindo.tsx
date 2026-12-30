import { CheckCircle, MagnifyingGlass, Megaphone, Robot, XCircle } from "@phosphor-icons/react";
import { marcasValidas, nomeDaBola, numerosVencedores, type Estado, type Pedido } from "@bingo/regras";
import * as m from "motion/react-m";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Faiscas } from "./Abertura.tsx";
import { juntar, motivo } from "./frases.ts";
import { Carrossel, euPrimeiro } from "./momentos.tsx";
import { A_ETAPA, Cartela, DesenhoEtapa, Rosto, corDaPessoa } from "./pecas.tsx";
import { som } from "./sons.ts";
import { vibrar } from "./vibrar.ts";
import { Animado, MOLA, Troca } from "./Vivo.tsx";

/** Um pouco menos que a análise do servidor, para a lupa terminar antes do resultado. */
const LEITURA = 3600;

const marcadosEmOrdem = (p: Pedido) => p.cartela.flat().filter((n): n is number => n !== null && p.marcadas.includes(n));

/** Alguém gritou bingo, visto no celular: a lupa passa pelos números marcados e sai o resultado. O telão usa `Analise`. */
export function Conferindo({ estado }: { estado: Estado }) {
  const { euId, etapa, sorteadas } = estado;
  const pedidos = euPrimeiro(estado.pedidos, euId);
  const primeiro = pedidos[0];
  const gritei = primeiro?.id === euId;
  const varios = pedidos.length > 1;
  const pronto = pedidos.every((p) => p.veredito !== null);
  const bateu = pedidos.some((p) => p.veredito?.bateu);
  const [lido, setLido] = useState(0);
  useEffect(() => {
    if (gritei) return;
    vibrar([250, 80, 250, 80, 400]);
    som("gritaram");
  }, []);
  useEffect(() => {
    if (pronto) {
      vibrar(bateu ? [60, 40, 160] : [180]);
      // Só no aparelho de quem gritou: na sala, o telão já conta para todos.
      if (gritei) som(primeiro.veredito?.bateu ? "bateu" : "nao-bateu");
      return;
    }
    const inicio = Date.now();
    const t = setInterval(() => setLido(Math.min(1, (Date.now() - inicio) / LEITURA)), 60);
    return () => clearInterval(t);
  }, [pronto]);
  const lendo = gritei && !pronto ? Math.floor(lido * marcadosEmOrdem(primeiro).length) : 0;
  useEffect(() => {
    if (lendo > 0) som("lupa");
  }, [lendo]);
  if (!primeiro || !etapa) return null;

  const outros = pedidos.filter((p) => p.id !== euId).map((p) => p.nome);
  const titulo = !gritei ? `${juntar(outros)} ${varios ? "gritaram" : "gritou"} bingo!`
    : varios ? `Você e ${juntar(outros)} gritaram bingo!` : "Você gritou bingo!";
  const marcados = marcadosEmOrdem(primeiro);
  const vez = Math.min(marcados.length, Math.floor(lido * marcados.length) + 1);
  const resultado = !pronto ? "IA do Bingo analisando" : bateu ? "Bateu!" : "Ainda não bateu";
  const detalhe = !pronto ? (varios ? "Olhando número por número" : marcados.length === 0 ? "Procurando números marcados" : `${nomeDaBola(marcados[vez - 1]!)}, ${vez} de ${marcados.length}`)
    : bateu ? "Vamos ver quem ganhou"
    : varios ? "O jogo já vai continuar" : motivo(primeiro.veredito!);
  return (
    <Animado>
      <div className={`conferir ${varios ? "varios-gritos" : ""} ${!pronto ? "" : bateu ? "deu-sim" : "deu-nao"} ${gritei ? "" : "tremer"}`}>
        <header className={`grito ${corDaPessoa(primeiro)}`} role="alert">
          <span className="eco">
            <i /><i /><i />
            <Rosto de={primeiro} tamanho="var(--cara)" />
            <Megaphone weight="fill" />
          </span>
          <div>
            <h2>{titulo}</h2>
            <p><DesenhoEtapa etapa={etapa} /><span>Conferindo {A_ETAPA[etapa]}</span></p>
          </div>
        </header>
        <Carrossel itens={pedidos}>{(p) => (
          <>
            {varios && <p className="quem"><b>{p.id === euId ? "Sua cartela" : p.nome}</b>{p.veredito && !p.veredito.bateu && <span>{motivo(p.veredito)}</span>}</p>}
            <CartelaNaLupa pedido={p} lido={lido} vencedores={p.veredito?.bateu ? numerosVencedores(p.cartela, marcasValidas(p.marcadas, sorteadas), etapa) : []} />
          </>
        )}</Carrossel>
        <m.div key={pronto ? "resultado" : "lendo"} className="laudo" initial={pronto ? { scale: 0.86, y: 16 } : false} animate={{ scale: 1, y: 0 }} transition={MOLA}>
          <m.span key={String(pronto)} className="icone-laudo" initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={MOLA}>
            {!pronto ? <Robot weight="duotone" /> : bateu ? <CheckCircle weight="fill" /> : <XCircle weight="fill" />}
          </m.span>
          <div>
            <b role="status"><Troca texto={resultado} /></b>
            <span aria-hidden={!pronto}>{detalhe}</span>
          </div>
          {/* Lendo, a barra enche; se não bateu, esvazia até o jogo voltar. */}
          {!pronto ? <i className="leitura" style={{ scale: `${lido} 1` }} /> : !bateu && <i className="leitura voltando" />}
        </m.div>
      </div>
    </Animado>
  );
}

/** Os números marcados começam apagados e acendem quando a lupa passa por eles. */
function CartelaNaLupa({ pedido: p, lido, vencedores }: { pedido: Pedido; lido: number; vencedores: number[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [onde, setOnde] = useState<{ x: number; y: number } | null>(null);
  const v = p.veredito;
  const marcados = marcadosEmOrdem(p);
  const vistos = v ? marcados.length : Math.floor(lido * marcados.length);
  const agora = v ? undefined : marcados[vistos];
  useLayoutEffect(() => {
    const casa = caixa.current?.querySelector<HTMLElement>(".sob-lupa");
    if (!casa) return;
    const c = caixa.current!.getBoundingClientRect();
    const r = casa.getBoundingClientRect();
    setOnde({ x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2 });
  }, [agora]);
  return (
    <div ref={caixa} className="na-lupa">
      <Cartela cartela={p.cartela} marcadas={new Set(p.marcadas)} errados={v?.naoSairam} destaque={vencedores} leitura={v ? undefined : { vistos: marcados.slice(0, vistos), agora }} />
      {agora !== undefined && onde && (
        <m.span className="lupa" initial={{ ...onde, scale: 0 }} animate={{ ...onde, scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 34 }}>
          <MagnifyingGlass weight="bold" />
        </m.span>
      )}
      {v?.bateu && <span className="festa-da-cartela"><Faiscas quantas={16} alcance={10} /></span>}
    </div>
  );
}
