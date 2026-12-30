import { AppleLogo, ArrowRight, CaretRight, Check, CheckCircle, HandPalm, HandPointing, LockSimpleOpen, Megaphone, Play, ShieldCheck, Warning } from "@phosphor-icons/react";
import { ETAPAS, PERSONAGENS, type Ajuda, type Cartela as TipoCartela } from "@bingo/regras";
import type { ReactNode } from "react";
import { Passos, type Passo } from "./Passos.tsx";
import brinde from "./imagens/festa/brinde.webp";
import duvida from "./imagens/festa/duvida.webp";
import liberar from "./imagens/festa/liberar.webp";
import wifi from "./imagens/festa/wifi.webp";
import { Bola, Cartela, DesenhoEtapa, NOME_ETAPA, Rosto } from "./pecas.tsx";

const EXEMPLO: TipoCartela = [
  [14, 20, 32, 52, 71],
  [10, 27, 42, 55, 64],
  [7, 23, null, 58, 69],
  [11, 28, 34, 56, 72],
  [15, 25, 33, 53, 66],
];
const COMO: Record<(typeof ETAPAS)[number], string> = {
  quadra: "4 na mesma linha", quina: "A linha inteira", l: "O desenho do L", cheia: "Todos os números",
};
const SITUACAO: Record<Ajuda["liberacao"], string> = {
  nao: "",
  esperando: "Agora clique em Sim na janela do Windows.",
  feita: "Pronto! Os celulares estão liberados.",
  falhou: "Ainda não liberou. Clique de novo e escolha Sim.",
};

/** O lugar exato do clique, com a ordem. */
const Aqui = ({ n, children }: { n?: number; children: ReactNode }) => (
  <span className="aqui">{n && <b>{n}</b>}{children}<HandPointing weight="fill" /></span>
);

const BLOQUEIO_WINDOWS = (
  <div className="telas" aria-hidden>
    <div className="tela-win">
      <strong>O Windows protegeu o computador</strong>
      <p>O SmartScreen impediu um aplicativo não reconhecido.</p>
      <Aqui n={1}><u>Mais informações</u></Aqui>
      <footer><i>Não executar</i></footer>
    </div>
    <ArrowRight className="depois" weight="bold" />
    <div className="tela-win">
      <strong>O Windows protegeu o computador</strong>
      <p>Editor: Editor desconhecido</p>
      <footer><Aqui n={2}><i>Executar assim mesmo</i></Aqui><i>Não executar</i></footer>
    </div>
  </div>
);

const BLOQUEIO_MAC = (
  <div className="telas em-pe" aria-hidden>
    <p className="caminho"><AppleLogo weight="fill" /><CaretRight weight="bold" />Ajustes do Sistema</p>
    <div className="tela-clara ajustes-mac">
      <ul>
        <li>Wi-Fi</li><li>Geral</li><li>Aparência</li>
        <li className="escolhido"><Aqui n={1}><span><HandPalm weight="fill" />Privacidade e Segurança</span></Aqui></li>
      </ul>
      <div>
        <strong>Segurança</strong>
        <p>“Jogar no Mac.command” foi bloqueado para proteger o Mac.</p>
        <Aqui n={2}><i>Abrir Mesmo Assim</i></Aqui>
      </div>
    </div>
  </div>
);

/** A janela do firewall aparece assim que o jogo abre, antes de qualquer celular. */
const FIREWALL: Passo = {
  titulo: "O Windows perguntou? Permita!",
  texto: <>Se esta janela apareceu, clique em <b>Permitir</b>. Sem isso, os celulares não entram. Não apareceu ou já fechou? Tudo bem: o próximo passo resolve.</>,
  cena: (
    <div className="telas" aria-hidden>
      <div className="tela-clara">
        <span><ShieldCheck weight="duotone" />Firewall do Windows</span>
        <strong>Deseja permitir que redes públicas e privadas acessem este aplicativo?</strong>
        <p>Node.js JavaScript Runtime</p>
        <footer><Aqui><i className="sim">Permitir</i></Aqui><i>Cancelar</i></footer>
      </div>
    </div>
  ),
};

/** Onde o guia abre quando nenhum celular consegue chegar. */
export const passoDeLiberar = (windows: boolean) => (windows ? 2 : 1);

/** O passo a passo do telão, do Wi-Fi ao começo da partida: uma sequência só, na ordem em que as coisas acontecem. */
export function Guia({ ajuda: { windows, liberacao, outros, chegou }, inicio, aoLiberar, aoFechar }: { ajuda: Ajuda; inicio: number; aoLiberar: () => void; aoFechar: () => void }) {
  const passos: Passo[] = [
    {
      titulo: "Todos no mesmo Wi-Fi",
      texto: <>Coloque os celulares no <b>mesmo Wi-Fi</b> deste computador. A internet do chip não serve.</>,
      cena: <img className="figura inteira" src={wifi} alt="" />,
    },
    ...(windows ? [FIREWALL] : []),
    windows
      ? {
          titulo: "Libere os celulares",
          texto: <>Clique no botão amarelo <b>Liberar celulares</b>. O Windows vai abrir uma janela: clique em <b>Sim</b>. Só precisa fazer isso uma vez.</>,
          cena: (
            <>
              <div className="par">
                <img className="figura" src={liberar} alt="" />
                <div className="janelinha" aria-hidden>
                  <small>Exemplo da janela do Windows</small>
                  <strong>Deseja permitir que este aplicativo faça alterações no seu dispositivo?</strong>
                  <span><ShieldCheck weight="duotone" />Windows PowerShell</span>
                  <div><i className="sim">Sim</i><i>Não</i></div>
                </div>
              </div>
              <button className="principal liberar" disabled={liberacao === "esperando"} onClick={aoLiberar}><LockSimpleOpen />Liberar celulares</button>
              <p className={`estado-liberar ${liberacao}`} role="status">{SITUACAO[liberacao]}</p>
            </>
          ),
        }
      : {
          titulo: "O computador perguntou?",
          texto: <>Se aparecer uma pergunta sobre conexões, clique em <b>Permitir</b>. Não apareceu nada? Pode seguir.</>,
          cena: <img className="figura" src={liberar} alt="" />,
        },
    {
      titulo: "Aponte a câmera do celular",
      texto: <>Abra a câmera, aponte para o código e toque no endereço que aparecer. Se o iPhone mostrar um aviso, toque em <b>Continuar</b>.</>,
      cena: (
        <div className="telas">
          <img className="qr" src="/qr.svg" alt="Código QR com o endereço do jogo" />
          <ArrowRight className="depois" weight="bold" />
          <div className="tela-iphone" aria-hidden>
            <Warning weight="fill" />
            <strong>Esta Conexão Não É Segura</strong>
            <Aqui><i>Continuar</i></Aqui>
          </div>
        </div>
      ),
    },
    {
      titulo: "O celular ficou preto?",
      texto: <>Abriu certinho? Pule este passo. Se ficou preto, {windows ? <>volte ao <b>passo 3</b></> : "feche o jogo no computador, abra outra vez"} e aponte a câmera de novo.{outros.length > 0 && " Ou digite no celular o endereço ao lado."}</>,
      cena: (
        <>
          <img className="figura" src={duvida} alt="" />
          {outros.length > 0 && <ul className="enderecos">{outros.map((e) => <li key={e}>{e}</li>)}</ul>}
        </>
      ),
    },
    {
      titulo: "Nome, bichinho e Pronto",
      texto: <>No celular, escreva seu nome, escolha um bichinho e toque em <b>Entrar</b>. Depois, toque em <b>Pronto</b>.</>,
      cena: (
        <>
          <div className="bichinhos">{PERSONAGENS.map((p) => <Rosto key={p.id} de={{ personagemId: p.id }} tamanho={5.6} />)}</div>
          <span className="aula-botao"><Check weight="bold" />Pronto</span>
        </>
      ),
    },
    {
      titulo: "Saiu o seu número? Toque nele!",
      texto: "As bolas saem aqui na TV. Se o número estiver na sua cartela, toque nele no celular.",
      cena: <div className="aula-marcar"><Bola numero={55} grande /><Cartela pequena cartela={EXEMPLO} marcadas={new Set([10, 27])} faltando={[55]} /></div>,
    },
    {
      titulo: "Completou? Aperte BINGO!",
      texto: <>São quatro prêmios, um de cada vez, e a TV mostra qual está valendo. Completou o desenho? Aperte <b>BINGO</b> bem rápido: o primeiro ganha!</>,
      cena: (
        <>
          <ul className="aula-premios">{ETAPAS.map((e) => <li key={e}><DesenhoEtapa etapa={e} /><b>{NOME_ETAPA[e]}</b><span>{COMO[e]}</span></li>)}</ul>
          <span className="aula-botao"><Megaphone />BINGO!</span>
        </>
      ),
    },
    {
      titulo: windows ? "Se o Windows bloquear o jogo" : "Se o Mac bloquear o jogo",
      texto: windows
        ? <>Pode acontecer ao abrir o jogo outro dia. Clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>.</>
        : <>Pode acontecer ao abrir o jogo outro dia. Vá em <b>Ajustes do Sistema</b>, <b>Privacidade e Segurança</b>, desça até o fim e clique em <b>Abrir Mesmo Assim</b>.</>,
      cena: windows ? BLOQUEIO_WINDOWS : BLOQUEIO_MAC,
    },
    {
      titulo: "Agora é só começar!",
      texto: <>Quando todos estiverem prontos, clique em <b>Começar partida</b>, aqui no telão. Feliz Ano-Novo!</>,
      cena: (
        <>
          <img className="figura inteira" src={brinde} alt="" />
          <span className="aula-botao"><Play />Começar partida</span>
        </>
      ),
    },
  ];
  return <Passos titulo="Passo a passo" passos={passos} inicio={inicio} fim="Entendi!" aviso={chegou && <p className="ja-chegou" role="status"><CheckCircle />Um celular já chegou ao jogo</p>} aoFechar={aoFechar} />;
}
