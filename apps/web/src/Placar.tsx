import { CaretDown, Crown, WifiSlash } from "@phosphor-icons/react";
import { ETAPAS, nomeDaBola, type Estado, type JogadorVisivel } from "@bingo/regras";
import * as m from "motion/react-m";
import { Faiscas } from "./Abertura.tsx";
import { juntar } from "./frases.ts";
import { A_ETAPA, Cartela, DesenhoEtapa, Historico, Logo, NOME_ETAPA, Rosto, corDaPessoa } from "./pecas.tsx";
import { BotaoSom } from "./Som.tsx";
import { Animado, Contador, Status } from "./Vivo.tsx";

export const porPontos = (jogadores: JogadorVisivel[]) => [...jogadores].sort((a, b) => b.pontos - a.pontos);
/** Empatados dividem o lugar. */
export const lugarDe = (j: JogadorVisivel, jogadores: JogadorVisivel[]) => jogadores.filter((x) => x.pontos > j.pontos).length + 1;
export const noPodio = (jogadores: JogadorVisivel[]) => porPontos(jogadores).filter((j) => j.pontos > 0).slice(0, 3);

/** Os três primeiros. "escala" aumenta os rostos no telão. */
export function Podio({ jogadores, euId, escala = 1 }: { jogadores: JogadorVisivel[]; euId: string | null; escala?: number }) {
  const podio = noPodio(jogadores);
  if (podio.length === 0) return null;
  return (
    <Animado>
      <ol className={`podio de-${podio.length}`} aria-label="Pódio">
      {podio.map((j, i) => (
        <li key={j.id} className={`posto-${i + 1} ${corDaPessoa(j)} ${j.conectado ? "" : "fora-do-ar"}`}>
          <m.span
            className="quem-subiu"
            initial={{ y: -60, scale: 0, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 320, damping: 15, delay: 0.75 - i * 0.2 }}
          >
            {i === 0 && <><Crown weight="fill" /><span className="brilho-do-posto"><Faiscas quantas={14} alcance={7 * escala} /></span></>}
            <Rosto de={j} tamanho={(i === 0 ? 5 : 3.7) * escala} />
          </m.span>
          <b>{j.id === euId ? "Você" : j.nome}{!j.conectado && <WifiSlash aria-label="sem conexão" />}</b>
          <m.span className="degrau" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.45 - i * 0.2 }}>
            <strong>{lugarDe(j, jogadores)}º</strong>
            <span><Contador valor={j.pontos} /> pts</span>
          </m.span>
        </li>
      ))}
    </ol>
    </Animado>
  );
}

/** Quem levou cada rodada. */
export function Premios({ estado }: { estado: Estado }) {
  return (
    <ul className="premios">
      {ETAPAS.map((etapa, i) => {
        const v = estado.vitorias.find((x) => x.etapa === etapa);
        return v && (
          <li key={etapa} className={`cor-${"BING"[i]}`}>
            <p><b>{NOME_ETAPA[etapa]}</b><DesenhoEtapa etapa={etapa} /></p>
            <p className="premiados">
              <span>{v.ganhadores.slice(0, 3).map((g) => <Rosto key={g.id} de={g} tamanho={2.2} />)}</span>
              <span>{v.ganhadores.length > 2 ? `${v.ganhadores.length} pessoas` : juntar(v.ganhadores.map((g) => (g.id === estado.euId ? "Você" : g.nome)))}</span>
            </p>
            <p><strong>+{v.pontos}</strong><small>com {nomeDaBola(v.bola)}</small></p>
          </li>
        );
      })}
    </ul>
  );
}

/** Fim da partida no celular: pódio, demais lugares e quem levou cada rodada. */
export function Placar({ estado, eu }: { estado: Estado; eu: JogadorVisivel }) {
  const podio = noPodio(estado.jogadores);
  const resto = porPontos(estado.jogadores).filter((j) => !podio.includes(j));
  const lugar = lugarDe(eu, estado.jogadores);
  const ganhei = estado.vitorias.filter((v) => v.ganhadores.some((g) => g.id === eu.id)).map((v) => A_ETAPA[v.etapa]);
  const cheia = estado.vitorias.find((v) => v.etapa === "cheia");
  const nome = (j: JogadorVisivel) => (j.id === eu.id ? "Você" : j.nome);
  return (
    <Animado>
      <main className="lobby fim">
        <h1><Logo /></h1>
        <BotaoSom className="no-canto" />
        <header className="chamada-final">
          <h2>{lugar === 1 && eu.pontos > 0 ? "Você está na frente!" : `Você está em ${lugar}º lugar`}</h2>
          <p>{ganhei.length > 0 ? `Nesta partida, você ganhou ${juntar(ganhei)}!` : "Na próxima vai!"}</p>
        </header>
        <Podio jogadores={estado.jogadores} euId={eu.id} />
        {resto.length > 0 && (
          <ul className="demais-lugares">
            {resto.map((j) => (
              <li key={j.id} className={`${j.id === eu.id ? "sou-eu" : ""} ${j.conectado ? "" : "fora-do-ar"}`}>
                <strong>{lugarDe(j, estado.jogadores)}º</strong>
                <Rosto de={j} tamanho={2.2} />
                <b>{nome(j)}{!j.conectado && <WifiSlash aria-label="sem conexão" />}</b>
                <span>{j.pontos} pts</span>
              </li>
            ))}
          </ul>
        )}
        <section>
          <h2>Quem ganhou cada rodada</h2>
          <Premios estado={estado} />
        </section>
        {cheia && (
          <details>
            <summary>Ver a cartela cheia e as bolas<CaretDown weight="bold" /></summary>
            {cheia.ganhadores.map((g) => (
              <Cartela key={g.id} pequena cartela={g.cartela} marcadas={new Set(g.marcadas)} destaque={g.numeros} />
            ))}
            <Historico sorteadas={estado.sorteadas} />
          </details>
        )}
        <div className="acao"><Status tom="espera" texto="A próxima partida abre pelo telão" /></div>
      </main>
    </Animado>
  );
}
