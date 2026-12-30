import { AppleLogo, ArrowRight, CaretRight, HandPointing, HandPalm, ShieldCheck, Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Passos, type Aba, type Passo } from "./Passos.tsx";

/** O lugar exato do clique, com a ordem. */
const Aqui = ({ n, children }: { n?: number; children: ReactNode }) => (
  <span className="aqui">{n && <b>{n}</b>}{children}<HandPointing weight="fill" /></span>
);

const WINDOWS: Passo = {
  titulo: "“O Windows protegeu o computador”",
  texto: <>Aparece ao abrir o jogo pela primeira vez. Clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>.</>,
  cena: (
    <div className="telas" aria-hidden>
      <div className="tela-win">
        <strong>O Windows protegeu o computador</strong>
        <p>O Microsoft Defender SmartScreen impediu a inicialização de um aplicativo não reconhecido.</p>
        <Aqui n={1}><u>Mais informações</u></Aqui>
        <footer><i>Não executar</i></footer>
      </div>
      <ArrowRight className="depois" weight="bold" />
      <div className="tela-win">
        <strong>O Windows protegeu o computador</strong>
        <p>Aplicativo: Jogar no Windows.bat<br />Editor: Editor desconhecido</p>
        <footer><Aqui n={2}><i>Executar assim mesmo</i></Aqui><i>Não executar</i></footer>
      </div>
    </div>
  ),
};

const FIREWALL: Passo = {
  titulo: "O Windows perguntou do firewall",
  texto: <>Clique em <b>Permitir</b>, senão os celulares não entram. Já fechou o aviso? Vá em <b>O celular não abre?</b>, no alto desta janela.</>,
  cena: (
    <div className="telas" aria-hidden>
      <div className="tela-clara">
        <span><ShieldCheck weight="duotone" />Segurança do Windows</span>
        <strong>Deseja permitir que redes públicas e privadas acessem este aplicativo?</strong>
        <p>Node.js JavaScript Runtime</p>
        <footer><Aqui><i className="sim">Permitir</i></Aqui><i>Cancelar</i></footer>
      </div>
    </div>
  ),
};

const MAC: Passo = {
  titulo: "O Mac não deixou abrir",
  texto: <>Feche o aviso, sem mover para o Lixo. Abra <b>Ajustes do Sistema</b>, entre em <b>Privacidade e Segurança</b>, desça até o fim e clique em <b>Abrir Mesmo Assim</b>.</>,
  cena: (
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
  ),
};

const IPHONE: Passo = {
  titulo: "“Esta conexão não é segura”",
  texto: <>O iPhone avisa porque o jogo roda dentro da sua casa, sem passar pela internet. Toque em <b>Continuar</b>. O jogo só pede um nome.</>,
  cena: (
    <div className="telas" aria-hidden>
      <div className="tela-iphone">
        <Warning weight="fill" />
        <strong>Esta Conexão Não É Segura</strong>
        <p>Este site não é compatível com uma conexão segura.</p>
        <Aqui><i>Continuar</i></Aqui>
        <i className="fraco">Voltar</i>
      </div>
    </div>
  ),
};

/** O sistema mostrou um aviso: qual é e onde clicar. O sistema deste computador vem primeiro. */
export function Bloqueio({ windows, abas, aoFechar }: { windows: boolean; abas: Aba[]; aoFechar: () => void }) {
  const passos = windows ? [WINDOWS, FIREWALL, IPHONE, MAC] : [MAC, IPHONE, WINDOWS, FIREWALL];
  return <Passos titulo="O sistema bloqueou?" passos={passos} abas={abas} fim="Fechar" aoFechar={aoFechar} />;
}
