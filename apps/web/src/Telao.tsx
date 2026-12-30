import {
  CornersOut, GearSix, MusicNotes, Pause, Play, Question, SkipForward, SpeakerHigh, SpeakerSlash, StopCircle, WifiSlash, X,
} from "@phosphor-icons/react";
import {
  FAIXAS, LETRAS, TOTAL_BOLAS, VELOCIDADES, nomeDaBola, type DoCliente, type Estado, type JogadorVisivel, type Velocidade,
} from "@bingo/regras";
import { useEffect, useRef, useState } from "react";
import { Aula } from "./Aula.tsx";
import { Chegada } from "./Chegada.tsx";
import { Animado, Troca } from "./Vivo.tsx";
import { useCantador, useFalando, useMusica } from "./cantador.ts";
import { useConexao } from "./conexao.ts";
import { bordaoDaBola, juntar } from "./frases.ts";
import { FONTE_BOLA, Globo } from "./globo.ts";
import { Analise, Vitoria } from "./momentos.tsx";
import { Bloqueio } from "./Bloqueio.tsx";
import { Preparo, Socorro } from "./Preparo.tsx";
import { Podio, Premios, lugarDe, noPodio, porPontos } from "./Placar.tsx";
import { Bola, Confete, Confirmar, DesenhoEtapa, Logo, NOME_ETAPA, Rosto } from "./pecas.tsx";
import "./telao.css";

type Tela = { estado: Estado; enviar: (m: DoCliente) => void };
const NOME_VELOCIDADE: Record<Velocidade, string> = { devagar: "Devagar", normal: "Normal", rapido: "Rápido", manual: "Manual" };

export default function Telao() {
  const { estado, ligado, erro, enviar } = useConexao(true);
  // Só o telão que comanda fala, para duas telas não falarem juntas.
  const [som, setSom] = useState(true);
  const [musica, setMusica] = useState(true);
  // undefined até a sala responder: com ela vazia, o preparo abre sozinho.
  const [janela, setJanela] = useState<"preparo" | "aula" | "socorro" | "bloqueio" | null>();
  if (estado && janela === undefined) setJanela(estado.ajuda && estado.jogadores.length === 0 ? "preparo" : null);
  const fecharJanela = () => setJanela(null);
  const abas = ([["preparo", "Antes de começar"], ["aula", "Como jogar"], ["socorro", "O celular não abre?"], ["bloqueio", "O sistema bloqueou?"]] as const)
    .filter(([qual]) => qual === "aula" || estado?.ajuda)
    .map(([qual, nome]) => ({ nome, atual: janela === qual, abrir: () => setJanela(qual) }));
  useCantador(estado, som && estado?.comando === true, enviar);
  useMusica(estado, som && musica && estado?.comando === true);
  useTelaAcesa();
  useEffect(() => {
    document.documentElement.classList.add("telao");
    document.title = "Bingo da Família: telão";
  }, []);

  if (!estado) return <p className="aviso" role="status">Abrindo o telão…</p>;
  const jogo = estado.fase !== "espera" && estado.fase !== "fim";
  const atual = estado.sorteadas.at(-1);
  const vitoria = estado.fase === "comemorando" ? estado.vitorias.at(-1) : undefined;
  return (
    <div className={`palco ${estado.fase === "espera" ? "espera" : estado.fase === "fim" ? "encerrada" : ""}`}>
      {!ligado && <p className="aviso" role="status">Conexão perdida. Voltando…</p>}
      {erro && <p className="aviso erro" role="alert">{erro}</p>}
      <div className="cena">
        <GloboNaTela sorteadas={estado.sorteadas} girando={estado.fase === "sorteando" && !estado.pausada} />
        {estado.pausada ? <p className="pausa" role="status">Partida pausada</p>
          : jogo && atual && <p key={atual} className="bordao">{bordaoDaBola(atual)}</p>}
      </div>
      {estado.fase === "espera" ? <Recepcao abrirSocorro={() => setJanela("socorro")} estado={estado} enviar={enviar} /> : estado.fase === "fim" ? <Encerramento estado={estado} enviar={enviar} />
        : <div className="lado"><Andamento estado={estado} enviar={enviar} /></div>}
      <Comandos abrirAjuda={() => setJanela("preparo")} estado={estado} enviar={enviar} som={som} setSom={setSom} musica={musica} setMusica={setMusica} />
      {estado.fase === "espera" && estado.ajuda && janela === "bloqueio" && <Bloqueio abas={abas} windows={estado.ajuda.windows} aoFechar={fecharJanela} />}
      {estado.fase === "espera" && janela === "aula" && <Aula abas={abas} aoFechar={fecharJanela} />}
      {estado.fase === "espera" && estado.ajuda && janela === "preparo" && <Preparo abas={abas} ajuda={estado.ajuda} aoLiberar={() => enviar({ tipo: "liberar" })} aoFechar={fecharJanela} />}
      {estado.fase === "espera" && estado.ajuda && janela === "socorro" && <Socorro abas={abas} ajuda={estado.ajuda} aoLiberar={() => enviar({ tipo: "liberar" })} aoFechar={fecharJanela} />}
      {estado.fase === "conferindo" && <Analise estado={estado} />}
      {vitoria && <Vitoria key={vitoria.etapa} vitoria={vitoria} estado={estado} />}
    </div>
  );
}

/** Fim da partida: pódio de um lado; rodadas e demais lugares do outro. */
function Encerramento({ estado, enviar }: Tela) {
  const { jogadores } = estado;
  const podio = noPodio(jogadores);
  const resto = porPontos(jogadores).filter((j) => !podio.includes(j));
  const lideres = podio.filter((j) => lugarDe(j, jogadores) === 1).map((j) => j.nome);
  return (
    <>
      <Confete />
      <section className="vencedores">
        <Logo />
        <h1>{lideres.length === 0 ? "Fim da partida!" : `${juntar(lideres)} ${lideres.length > 1 ? "estão" : "está"} na frente!`}</h1>
        <Podio jogadores={jogadores} euId={null} escala={1.6} />
      </section>
      <div className="lado">
        <h2>Quem ganhou cada rodada</h2>
        <Premios estado={estado} />
        {resto.length > 0 && <><h2>Na torcida pela próxima</h2><Lista estado={{ ...estado, jogadores: resto }} enviar={enviar} /></>}
      </div>
    </>
  );
}

/** Enquanto a partida não começa: logo, globo, entrada e quem já chegou. */
function Recepcao({ abrirSocorro, estado, enviar }: Tela & { abrirSocorro: () => void }) {
  const ninguem = estado.ajuda?.chegou === false;
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    if (!ninguem) return;
    const t = setTimeout(() => setDemorou(true), 60_000);
    return () => clearTimeout(t);
  }, [ninguem]);
  return (
    <>
      <h1><Logo /></h1>
      <div className="entrada">
        <img src="/qr.svg" alt="Código QR com o endereço do jogo" />
        <h2>Aponte a câmera para entrar</h2>
        <p>ou abra, no mesmo Wi-Fi: <b>{estado.endereco}</b></p>
        {demorou && ninguem && <button className="chama" onClick={abrirSocorro}><Question weight="bold" />O celular não abre?</button>}
      </div>
      <Chegada estado={estado} aoRemover={(jogadorId) => enviar({ tipo: "remover", jogadorId })} />
    </>
  );
}

function Andamento({ estado, enviar }: Tela) {
  const { sorteadas, etapa } = estado;
  const saiu = new Set(sorteadas);
  const atual = sorteadas.at(-1);
  return (
    <>
      <div className="placa">
        {etapa && <p className="valendo"><DesenhoEtapa etapa={etapa} /><span>Valendo<b>{NOME_ETAPA[etapa]}</b></span></p>}
        <div className="ultimas" aria-label="Bolas anteriores">
          {sorteadas.slice(-5, -1).reverse().map((n) => <Bola key={n} numero={n} />)}
        </div>
      </div>
      <p className="oculto" aria-live="polite">{atual ? nomeDaBola(atual) : ""}</p>
      {sorteadas.length === TOTAL_BOLAS && <p className="pausa" role="status">Todas as bolas saíram. Confiram as cartelas e gritem bingo!</p>}
      <div className="painel" aria-label={`${sorteadas.length} de 75 bolas`}>
        {LETRAS.map((letra, i) => (
          <div key={letra}>
            <b className={`cor-${letra}`}>{letra}</b>
            {FAIXAS[i]!.map((n) => <span key={n} className={n === atual ? "atual" : saiu.has(n) ? "saiu" : ""}>{n}</span>)}
          </div>
        ))}
      </div>
      <Lista estado={{ ...estado, jogadores: estado.jogadores.filter((j) => j.jogando).sort((a, b) => (a.faltam ?? 99) - (b.faltam ?? 99)) }} enviar={enviar} />
    </>
  );
}

function situacao(j: JogadorVisivel): string {
  if (j.faltam !== null) return j.faltam === 0 ? "fechou!" : j.faltam === 1 ? "falta 1!" : `faltam ${j.faltam}`;
  return `${j.pontos} pts`;
}

function Lista({ estado, enviar }: Tela) {
  return (
    <ul className="gente">
      {estado.jogadores.map((j) => (
        <li key={j.id} className={j.conectado ? "" : "ausente"}>
          <Rosto de={j} tamanho={2.9} />
          <span className="nome"><b>{j.nome}</b><small className={j.faltam !== null && j.faltam <= 1 ? "quase" : ""}>{situacao(j)}{!j.conectado && <WifiSlash aria-hidden={false} aria-label="sem conexão" />}</small></span>
          {estado.comando && (
            <Confirmar rotulo={<X weight="bold" />} nome={`Remover ${j.nome}`} confirmar="Remover?" classe="discreto" fazer={() => enviar({ tipo: "remover", jogadorId: j.id })} />
          )}
        </li>
      ))}
    </ul>
  );
}

function Comandos({ abrirAjuda, estado, enviar, som, setSom, musica, setMusica }: Tela & { abrirAjuda: () => void; som: boolean; setSom: (s: boolean) => void; musica: boolean; setMusica: (m: boolean) => void }) {
  const falando = useFalando();
  const [ajustes, setAjustes] = useState(false);
  if (!estado.comando)
    return <footer><p className="nota">Esta tela só assiste. Para comandar, abra o telão no computador do jogo.</p></footer>;
  const { fase, pausada, velocidade } = estado;
  const jogo = fase !== "espera" && fase !== "fim";
  const faltando = estado.jogadores.filter((j) => j.conectado && !j.pronto).length;
  const alguem = estado.jogadores.some((j) => j.conectado);
  const caidos = estado.jogadores.filter((j) => !j.conectado).map((j) => j.nome);
  return (
    <footer>
      {fase === "espera" && alguem && (
        <button className={`principal ${faltando === 0 && caidos.length === 0 ? "botao-pronto" : ""}`} onClick={() => enviar({ tipo: "iniciar" })}><Play />Começar partida</button>
      )}
      {fase === "espera" && alguem && (
        <span className="nota">
          <Animado><Troca texto={faltando === 0 ? (caidos.length > 0 ? `Prontos, mas ${juntar(caidos)} ${caidos.length > 1 ? "estão" : "está"} sem conexão` : "Todos prontos!") : faltando === 1 ? "Falta 1 pessoa dar pronto" : `Faltam ${faltando} pessoas darem pronto`} /></Animado>
        </span>
      )}
      {fase === "fim" && <button className="principal" onClick={() => enviar({ tipo: "novaPartida" })}><Play />Nova partida</button>}
      {jogo && velocidade === "manual" && (
        <button className="principal" disabled={fase !== "sorteando" || pausada || falando || estado.sorteadas.length === TOTAL_BOLAS} onClick={() => enviar({ tipo: "proximaBola" })}><SkipForward />Próxima bola</button>
      )}
      {jogo && (
        <button className={velocidade === "manual" ? "" : "principal"} onClick={() => enviar({ tipo: pausada ? "continuar" : "pausar" })}>
          {pausada ? <><Play />Continuar</> : <><Pause />Pausar</>}
        </button>
      )}
      {fase === "espera" && (
        <div className="cantinho">
          <button onClick={abrirAjuda}><Question weight="bold" />Ajuda</button>
          <button aria-label="Ajustes" title="Velocidade, som e tela cheia" aria-expanded={ajustes} onClick={() => setAjustes(!ajustes)}><GearSix /></button>
        </div>
      )}
      <div className="ajustes" hidden={fase === "espera" && !ajustes}>
        <fieldset>
          <legend className="oculto">Velocidade das bolas</legend>
          {VELOCIDADES.map((v) => (
            <button key={v} aria-pressed={v === velocidade} onClick={() => enviar({ tipo: "velocidade", velocidade: v })}>{NOME_VELOCIDADE[v]}</button>
          ))}
        </fieldset>
        <button className="icone" aria-label="Som" title={som ? "Desligar o som" : "Ligar o som"} aria-pressed={som} onClick={() => setSom(!som)}>{som ? <SpeakerHigh /> : <SpeakerSlash />}</button>
        <button className="icone" aria-label="Música" title={musica ? "Desligar a música" : "Ligar a música"} aria-pressed={musica && som} disabled={!som} onClick={() => setMusica(!musica)}><MusicNotes /></button>
        <button className="icone" aria-label="Tela cheia" title="Tela cheia" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}><CornersOut weight="bold" /></button>
      </div>
      {jogo && <Confirmar rotulo={<><StopCircle />Encerrar</>} confirmar="Encerrar mesmo?" classe="discreto" fazer={() => enviar({ tipo: "encerrar" })} />}
    </footer>
  );
}

function GloboNaTela({ sorteadas, girando }: { sorteadas: number[]; girando: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const globo = useRef<Globo | null>(null);
  const [simples, setSimples] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const atual = sorteadas.at(-1);
  const agora = useRef({ sorteadas, girando });
  agora.current = { sorteadas, girando };

  useEffect(() => {
    if (simples) return;
    let vivo = true;
    // Os números são pintados nas bolas uma vez só, então a fonte precisa ter chegado.
    document.fonts.load(FONTE_BOLA).catch(() => {}).then(() => {
      if (!vivo) return;
      try {
        globo.current = new Globo(caixa.current!);
        globo.current.definir(agora.current.sorteadas, agora.current.girando);
      } catch {
        setSimples(true); // Sem 3D neste navegador: usa a bola comum.
      }
    });
    return () => {
      vivo = false;
      globo.current?.destruir();
      globo.current = null;
    };
  }, [simples]);
  useEffect(() => globo.current?.definir(sorteadas, girando), [sorteadas, girando, simples]);

  if (simples) return <div className="globo simples">{atual ? <Bola key={atual} numero={atual} grande /> : <p>Preparem as cartelas!</p>}</div>;
  return <div className="globo" ref={caixa} aria-hidden />;
}

function useTelaAcesa() {
  useEffect(() => {
    const pedir = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {});
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => document.removeEventListener("visibilitychange", pedir);
  }, []);
}
