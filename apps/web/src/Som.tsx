import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import type { Estado, JogadorVisivel } from "@bingo/regras";
import { useEffect, useRef } from "react";
import { Folha } from "./Folha.tsx";
import { alternarSom, escolherSom, som, useSom } from "./sons.ts";

export function BotaoSom({ className = "" }: { className?: string }) {
  const ligado = useSom() === true;
  return (
    <button type="button" className={`botao-som ${className}`} data-som="" aria-label="Som" aria-pressed={ligado} onClick={alternarSom}>
      {ligado ? <SpeakerHigh /> : <SpeakerSlash />}
    </button>
  );
}

/** O navegador só deixa tocar som depois de um toque da pessoa, e o iPhone é o mais rígido. Por isso, perguntamos. */
export function PerguntaSom({ aberta }: { aberta: boolean }) {
  const respondeu = useSom() !== null;
  return (
    <Folha aberta={aberta && !respondeu} titulo="Jogar com som?" aoFechar={() => escolherSom(false)}>
      <div className="pergunta-som">
        <span className="alto-falante" aria-hidden><SpeakerHigh weight="duotone" /></span>
        <p>Cada número marcado, cada BINGO e cada vitória fazem um som no seu celular.</p>
        <button type="button" className="principal largo" data-som="" onClick={() => escolherSom(true)}><SpeakerHigh />Ligar o som</button>
        <button type="button" className="largo" data-som="" onClick={() => escolherSom(false)}><SpeakerSlash />Jogar sem som</button>
        <small>Não ouviu nada? Aumente o volume no botão do lado do celular.</small>
      </div>
    </Folha>
  );
}

/** Sons do que acontece no jogo sem a pessoa tocar em nada. */
export function useSonsDoJogo(estado: Estado | null, eu: JogadorVisivel | undefined, erro: string | null): void {
  const fase = eu && estado?.fase;
  const faltam = estado?.fase === "sorteando" && !estado.bloqueado ? eu?.faltam ?? null : null;
  const antes = useRef({ fase, faltam });
  useEffect(() => {
    const velho = antes.current;
    antes.current = { fase, faltam };
    if (velho.fase === "espera" && fase === "sorteando") som("comecou");
    else if (velho.fase && velho.fase !== "fim" && fase === "fim") som("placar");
    else if (faltam !== null && velho.faltam !== null && faltam < velho.faltam && faltam <= 1) som(faltam === 1 ? "quase" : "fechou");
  }, [fase, faltam]);
  useEffect(() => {
    if (erro) som("erro");
  }, [erro]);
}
