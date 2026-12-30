import { Check, CheckCircle, LockSimpleOpen, Play, ShieldCheck } from "@phosphor-icons/react";
import { PERSONAGENS, type Ajuda } from "@bingo/regras";
import { Passos, type Passo } from "./Passos.tsx";
import bolo from "./imagens/festa/bolo.webp";
import camera from "./imagens/festa/camera.webp";
import duvida from "./imagens/festa/duvida.webp";
import liberar from "./imagens/festa/liberar.webp";
import pipoca from "./imagens/festa/pipoca.webp";
import wifi from "./imagens/festa/wifi.webp";
import { Rosto } from "./pecas.tsx";

const SITUACAO: Record<Ajuda["liberacao"], string> = {
  nao: "",
  esperando: "Agora clique em Sim na janela do Windows.",
  feita: "Pronto! Os celulares estão liberados.",
  falhou: "Ainda não liberou. Clique de novo e escolha Sim.",
};

interface Props { ajuda: Ajuda; aoLiberar: () => void; aoFechar: () => void }

/** Os passos para um celular chegar ao jogo, iguais no preparo e no socorro. */
function passosDaConexao({ ajuda: { windows, liberacao }, aoLiberar }: Props, denovo: boolean): Passo[] {
  return [
    {
      titulo: "Todos no mesmo Wi-Fi",
      texto: "Os celulares e este computador precisam estar no mesmo Wi-Fi. Não vale 4G, 5G nem a rede de visitantes.",
      cena: <img className="figura inteira" src={wifi} alt="" />,
    },
    windows
      ? {
          titulo: "Libere os celulares",
          texto: <>O Windows costuma barrar os celulares na primeira vez. Clique em <b>Liberar celulares</b> e, na janela que abrir, em <b>Sim</b>. Só precisa fazer isso uma vez.</>,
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
          texto: <>Se aparecer uma pergunta sobre conexões de rede, escolha <b>Permitir</b>. Sem isso, os celulares não entram.</>,
          cena: <img className="figura" src={liberar} alt="" />,
        },
    {
      titulo: denovo ? "Leia o código de novo" : "Aponte a câmera",
      texto: <>{denovo ? "Feche a página que travou e aponte a câmera outra vez." : "Cada pessoa aponta a câmera do celular para o código e abre o endereço."} Se o iPhone avisar que a conexão não é segura, toque em <b>Continuar</b>.</>,
      cena: <div className="par"><img className="figura" src={camera} alt="" /><img className="qr" src="/qr.svg" alt="Código QR com o endereço do jogo" /></div>,
    },
  ];
}

const Chegou = ({ ajuda }: { ajuda: Ajuda }) => ajuda.chegou && <p className="ja-chegou" role="status"><CheckCircle />Um celular já chegou ao jogo</p>;

/** Abre sozinho no telão, antes de alguém entrar: tudo o que falta fazer até começar a partida. */
export function Preparo(props: Props) {
  const passos: Passo[] = [
    ...passosDaConexao(props, false),
    {
      titulo: "Nome, bichinho e Pronto",
      texto: <>No celular, cada um escreve o nome, escolhe um bichinho e toca em <b>Entrar</b>. Gostou da cartela? É só tocar em <b>Pronto</b>.</>,
      cena: (
        <>
          <div className="bichinhos">{PERSONAGENS.map((p) => <Rosto key={p.id} de={{ personagemId: p.id }} tamanho={5.6} />)}</div>
          <span className="aula-botao"><Check weight="bold" />Pronto</span>
        </>
      ),
    },
    {
      titulo: "Comece a festa!",
      texto: <>Quando todos estiverem prontos, clique em <b>Começar partida</b>, aqui no telão. Alguém nunca jogou? Abra <b>Como jogar</b> antes.</>,
      cena: (
        <>
          <div className="par"><img className="figura inteira" src={pipoca} alt="" /><img className="figura inteira" src={bolo} alt="" /></div>
          <span className="aula-botao"><Play />Começar partida</span>
        </>
      ),
    },
  ];
  return <Passos titulo="Antes de começar" passos={passos} fim="Tudo certo!" aviso={<Chegou ajuda={props.ajuda} />} aoFechar={props.aoFechar} />;
}

/** O celular fica em tela preta ou carregando: o que fazer, passo a passo. */
export function Socorro(props: Props) {
  const { outros } = props.ajuda;
  const passos: Passo[] = [
    ...passosDaConexao(props, true),
    {
      titulo: "Ainda não abriu?",
      texto: outros.length > 0
        ? "Digite no navegador do celular um destes endereços. Se nenhum abrir, desligue a VPN do computador e abra o jogo de novo."
        : "Se o computador usa VPN, desligue. Depois feche o jogo e abra de novo.",
      cena: (
        <>
          <img className="figura" src={duvida} alt="" />
          {outros.length > 0 && <ul className="enderecos">{outros.map((e) => <li key={e}>{e}</li>)}</ul>}
        </>
      ),
    },
  ];
  return <Passos titulo="O celular não abre?" passos={passos} fim="Fechar" aviso={<Chegou ajuda={props.ajuda} />} aoFechar={props.aoFechar} />;
}
