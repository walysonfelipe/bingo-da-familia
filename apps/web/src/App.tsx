import { ArrowRight, CaretDown, CaretUp, SignOut, UsersThree } from "@phosphor-icons/react";
import { ETAPAS, PERSONAGENS, TOTAL_BOLAS, chances, letraDaBola, marcasValidas, nomeDaBola, type DoCliente, type Estado, type JogadorVisivel } from "@bingo/regras";
import { useEffect, useState } from "react";
import { Abertura, useAbertura } from "./Abertura.tsx";
import { Aguardando } from "./Aguardando.tsx";
import { Folha } from "./Folha.tsx";
import { Placar } from "./Placar.tsx";
import { CartelaDaSala, Turma } from "./Sala.tsx";
import { BotaoSom, PerguntaSom, useSonsDoJogo } from "./Som.tsx";
import { BotaoBingo, BotaoPronto, Status } from "./Vivo.tsx";
import { useConexao } from "./conexao.ts";
import { lugar, oQueFalta } from "./frases.ts";
import { prepararSons } from "./sons.ts";
import { Conferindo } from "./Conferindo.tsx";
import { Vitoria } from "./momentos.tsx";
import { A_ETAPA, Bola, Cartela, DesenhoEtapa, Historico, Logo, NOME_ETAPA, Rosto, corDaPessoa } from "./pecas.tsx";

type Tela = { estado: Estado; enviar: (m: DoCliente) => void };

export function App() {
  const { estado, ligado, erro, enviar } = useConexao();
  const { motivo, fechar } = useAbertura(estado);
  const eu = estado?.jogadores.find((j) => j.id === estado.euId);
  useEffect(prepararSons, []);
  useSonsDoJogo(estado, eu, erro);
  return (
    <>
      {estado && !ligado && <p className="aviso" role="status">Conexão perdida. Voltando…</p>}
      {erro && <p className="aviso erro" role="alert">{erro}</p>}
      <div inert={motivo !== null}>
        {estado && !eu && <Escolha estado={estado} enviar={enviar} />}
        {estado && eu && estado.fase === "espera" && <Espera estado={estado} enviar={enviar} eu={eu} />}
        {estado && eu && estado.fase !== "espera" && estado.fase !== "fim" && (
          <Partida estado={estado} enviar={enviar} eu={eu} />
        )}
        {estado && eu && estado.fase === "fim" && <Placar estado={estado} eu={eu} />}
        {/* Assim que a cartela aparece, nunca no meio de uma partida. */}
        <PerguntaSom aberta={motivo === null && !!eu && !!estado?.cartela && estado.fase === "espera"} />
      </div>
      <Abertura motivo={motivo} pessoas={estado && BICHOS} emJogo={!!eu && estado?.fase !== "espera"} aoFechar={fechar} />
    </>
  );
}

/** Para a abertura: os desenhos, sem ninguém dentro. */
const BICHOS = PERSONAGENS.map((p) => ({ nome: p.nome, personagemId: p.id }));

function Escolha({ estado, enviar }: Tela) {
  const [personagemId, setPersonagemId] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const conectados = estado.jogadores.filter((j) => j.conectado);
  const naSala = conectados.length;
  const temNome = nome.trim().length >= 2;

  return (
    <form
      className="lobby"
      onSubmit={(e) => {
        e.preventDefault();
        if (temNome && personagemId !== null) enviar({ tipo: "entrar", nome, personagemId });
      }}
    >
      <h1><Logo /></h1>
      <section className={`destaque ${personagemId ? corDaPessoa({ personagemId }) : ""}`}>
        {personagemId
          ? <Rosto key={personagemId} de={{ personagemId }} tamanho="min(9rem, 18dvh)" />
          : <span className="surpresa"><UsersThree weight="duotone" /></span>}
        <label htmlFor="nome">Qual é o seu nome?</label>
        <input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={16} autoComplete="off" enterKeyHint="done" placeholder="Seu nome" />
        <p>{estado.fase !== "espera" ? "Tem partida rolando. Entre e jogue a próxima." : naSala === 0 ? "Você é a primeira pessoa a chegar" : naSala === 1 ? "1 pessoa já está na sala" : `${naSala} pessoas já estão na sala`}</p>
      </section>
      <div className="rostos" role="group" aria-label="Escolha seu personagem">
        {PERSONAGENS.map((p) => {
          // Pode repetir; o número só ajuda quem prefere um diferente.
          const quantos = conectados.filter((j) => j.personagemId === p.id).length;
          return (
            <button key={p.id} type="button" className={corDaPessoa({ personagemId: p.id })} data-som="escolher" aria-pressed={p.id === personagemId} onClick={() => setPersonagemId(p.id)}>
              <span className="selo"><Rosto de={{ personagemId: p.id }} tamanho={3.7} />{quantos > 0 && <b aria-hidden>{quantos}</b>}</span>
              {p.nome}
              {quantos > 0 && <i className="oculto">, {quantos} na sala</i>}
            </button>
          );
        })}
      </div>
      <div className="acao">
        <button className="principal largo" disabled={!temNome || personagemId === null}>
          <span key={`${temNome}-${personagemId}`} className="rotulo">
            {!temNome ? "Escreva seu nome" : personagemId === null ? "Escolha seu personagem" : <>Entrar<ArrowRight weight="bold" /></>}
          </span>
        </button>
      </div>
    </form>
  );
}

function Espera({ estado, enviar, eu }: Tela & { eu: JogadorVisivel }) {
  const { pronto } = eu;
  return (
    <main className="lobby sala">
      {pronto ? <><h1><Logo /></h1><BotaoSom className="no-canto" /></> : (
        <header className={corDaPessoa(eu)}>
          <Rosto de={eu} tamanho={3.6} />
          <div>
            <h1>{eu.nome}</h1>
            <p>{eu.pontos} pontos</p>
          </div>
          <BotaoSom />
          <button className="discreto" data-som="voltar" aria-label="Sair da sala" onClick={() => enviar({ tipo: "sair" })}><SignOut weight="bold" /></button>
        </header>
      )}

      {pronto && <Aguardando estado={estado} eu={eu} />}

      {/* É a mesma lista nos dois momentos: ao ficar pronto, os rostos deslizam para a grade maior. */}
      <Turma estado={estado} grande={pronto} />

      {!pronto && estado.cartela && (
        <CartelaDaSala cartela={estado.cartela} trocas={estado.trocasRestantes} aoTrocar={() => enviar({ tipo: "trocarCartela" })} />
      )}

      {!pronto && (
        <ol className="regras" aria-label="Como jogar">
          <li><b>Saiu seu número?</b> Toque nele na cartela.</li>
          <li><b>Fechou a rodada?</b> Aperte BINGO na hora.</li>
          <li><b>Quem grita primeiro leva.</b> Valem quadra, quina, L e cartela cheia.</li>
        </ol>
      )}

      {!pronto && !estado.temTelao && (
        <details>
          <summary>Chamar mais gente<CaretDown weight="bold" /></summary>
          <div className="convite">
            <img src="/qr.svg" alt="Código QR com o endereço do jogo" />
            <p>Aponte a câmera do celular ou abra <b>{estado.endereco}</b> no mesmo Wi-Fi.</p>
          </div>
        </details>
      )}

      <div className="acao">
        {!pronto && <Status texto="Gostou da cartela? Toque em Pronto!" />}
        <BotaoPronto pronto={pronto} aoTocar={() => enviar({ tipo: "pronto", pronto: !pronto })} />
      </div>
    </main>
  );
}

/** Quantos números cada etapa pede, sem contar o centro livre. */
const PRECISA = { quadra: 4, quina: 5, l: 9, cheia: 24 };

function Partida({ estado, enviar, eu }: Tela & { eu: JogadorVisivel }) {
  const { sorteadas, etapa, fase, pausada, bloqueado, marcadas, cartela } = estado;
  const atual = sorteadas.at(-1);
  const [bolas, setBolas] = useState(false);
  const vitoria = fase === "comemorando" ? estado.vitorias.at(-1) : undefined;
  const acabaram = sorteadas.length === TOTAL_BOLAS;
  // Só contam as marcas de bolas que saíram, como no servidor.
  const perto = cartela && etapa ? chances(cartela, marcasValidas(marcadas, sorteadas), etapa) : [];
  const porUm = eu.faltam === 1 && !bloqueado;
  const fechou = eu.faltam === 0 && !bloqueado;
  const rodada = etapa ? ETAPAS.indexOf(etapa) : ETAPAS.length;
  return (
    <main className="lobby jogo">
      <header className={`agora ${atual ? `cor-${letraDaBola(atual)}` : ""}`}>
        <div className="rodadas" role="img" aria-label={`Rodada ${Math.min(rodada + 1, ETAPAS.length)} de ${ETAPAS.length}`}>
          {ETAPAS.map((x, i) => <i key={x} className={i < rodada ? "feita" : i === rodada ? "atual" : ""} />)}
        </div>
        {atual ? <Bola key={atual} numero={atual} grande /> : <span className="bola grande vazia"><span className="miolo">?</span></span>}
        <div className="info">
          {etapa && (
            <p key={etapa} className="valendo">
              <span>Valendo<b>{NOME_ETAPA[etapa]}</b></span>
              <DesenhoEtapa etapa={etapa} />
            </p>
          )}
          {atual ? (
            <div className="ultimas">
              {sorteadas.slice(-4, -1).reverse().map((n) => <Bola key={n} numero={n} />)}
              <button className="ver-bolas" data-som="abrir" aria-label={`Ver as bolas que já saíram: ${sorteadas.length} de ${TOTAL_BOLAS}`} onClick={() => setBolas(true)}>
                {sorteadas.length}<small>/{TOTAL_BOLAS}</small><CaretUp weight="bold" />
              </button>
            </div>
          ) : <p>A primeira bola já vai sair…</p>}
        </div>
        <BotaoSom />
      </header>
      <p className="oculto" aria-live="assertive">{atual ? nomeDaBola(atual) : ""}</p>
      {cartela ? (
        <Cartela cartela={cartela} marcadas={new Set(marcadas)} alvoL={etapa === "l"} faltando={porUm ? perto.flatMap((x) => x.abertos) : []} caminho={porUm && perto.length <= 2 ? perto.flatMap((x) => (x.onde ? x.caminho : [])) : []} aoTocar={(numero, marcado) => enviar({ tipo: "marcar", numero, marcado })} />
      ) : (
        <>
          <p className="pausa calma">A partida já começou. Você entra na próxima!</p>
          <Historico sorteadas={sorteadas} />
        </>
      )}
      <Folha aberta={bolas} titulo={<>Bolas que já saíram <small>{sorteadas.length} de {TOTAL_BOLAS}</small></>} aoFechar={() => setBolas(false)}>
        <Historico sorteadas={sorteadas} />
      </Folha>
      {cartela && etapa && (
        <div className="acao">
          <Status
            tom={!estado.temTelao || pausada ? "espera" : bloqueado ? "ruim" : eu.faltam !== null && eu.faltam <= 1 && "bom"}
            texto={!estado.temTelao ? "Esperando o telão voltar"
              : pausada ? "Partida pausada"
              : bloqueado ? "Não bateu. Tente de novo na próxima bola."
              : fechou ? `Fechou ${A_ETAPA[etapa]}${perto.length === 1 && perto[0]!.onde ? ` ${lugar(perto[0]!.onde)}` : ""}! Aperte BINGO!`
              : acabaram ? "Todas as bolas saíram. Confira sua cartela!"
              : marcadas.length === 0 ? "Saiu seu número? Toque nele." : oQueFalta(perto, eu.faltam ?? 0, etapa)}
          />
          <BotaoBingo fechou={fechou} perto={1 - Math.min(1, (eu.faltam ?? 99) / PRECISA[etapa])} parado={!estado.temTelao || pausada || bloqueado || !atual} aoTocar={() => enviar({ tipo: "bingo" })} />
        </div>
      )}
      {fase === "conferindo" && <Conferindo estado={estado} />}
      {vitoria && <Vitoria key={vitoria.etapa} vitoria={vitoria} estado={estado} />}
    </main>
  );
}
