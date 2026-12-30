import { CheckCircle, Desktop, DeviceMobile, LockSimpleOpen, ShieldCheck, WifiHigh } from "@phosphor-icons/react";
import type { Ajuda } from "@bingo/regras";
import { Passos, type Passo } from "./Passos.tsx";

const SITUACAO: Record<Ajuda["liberacao"], string> = {
  nao: "",
  esperando: "Agora clique em Sim na janela do Windows.",
  feita: "Pronto! Os celulares estão liberados.",
  falhou: "Ainda não liberou. Clique de novo e escolha Sim.",
};

/** O celular fica em tela preta ou carregando: o que fazer, passo a passo. */
export function Socorro({ ajuda, aoLiberar, aoFechar }: { ajuda: Ajuda; aoLiberar: () => void; aoFechar: () => void }) {
  const { windows, chegou, liberacao, outros } = ajuda;
  const passos: Passo[] = [
    {
      titulo: "Todos no mesmo Wi-Fi",
      texto: "Celular e computador precisam estar no mesmo Wi-Fi. Não vale 4G, 5G nem a rede de visitantes.",
      cena: <div className="socorro-wifi" aria-hidden><Desktop weight="duotone" /><WifiHigh weight="bold" /><DeviceMobile weight="duotone" /></div>,
    },
    windows
      ? {
          titulo: "Libere os celulares",
          texto: <>O Windows costuma barrar os celulares na primeira vez. Clique em <b>Liberar celulares</b> e, na janela que abrir, em <b>Sim</b>.</>,
          cena: (
            <>
              <button className="principal socorro-liberar" disabled={liberacao === "esperando"} onClick={aoLiberar}><LockSimpleOpen />Liberar celulares</button>
              <p className={`socorro-situacao ${liberacao}`} role="status">{SITUACAO[liberacao]}</p>
              <div className="socorro-janela" aria-hidden>
                <small>Exemplo da janela do Windows</small>
                <strong>Deseja permitir que este aplicativo faça alterações no seu dispositivo?</strong>
                <span><ShieldCheck weight="duotone" />Windows PowerShell</span>
                <div><i className="sim">Sim</i><i>Não</i></div>
              </div>
            </>
          ),
        }
      : {
          titulo: "O computador perguntou?",
          texto: <>Se aparecer uma pergunta sobre conexões de rede, escolha <b>Permitir</b>. Sem isso, os celulares não entram.</>,
          cena: <div className="socorro-wifi" aria-hidden><ShieldCheck weight="duotone" /></div>,
        },
    {
      titulo: "Leia o código de novo",
      texto: <>Feche a página que travou e aponte a câmera outra vez. Se o iPhone avisar que a conexão não é segura, toque em <b>Continuar</b>.</>,
      cena: (
        <div className="aula-entrada">
          <img src="/qr.svg" alt="Código QR com o endereço do jogo" />
          <div className="socorro-janela iphone" aria-hidden>
            <strong>Esta Conexão Não É Segura</strong>
            <div><i className="sim">Continuar</i><i>Voltar</i></div>
          </div>
        </div>
      ),
    },
    {
      titulo: "Ainda não abriu?",
      texto: outros.length > 0
        ? "Digite no navegador do celular um destes endereços. Se nenhum abrir, desligue a VPN do computador e abra o jogo de novo."
        : "Se o computador usa VPN, desligue. Depois feche o jogo e abra de novo.",
      cena: outros.length > 0
        ? <ul className="socorro-enderecos">{outros.map((e) => <li key={e}>{e}</li>)}</ul>
        : <div className="socorro-wifi" aria-hidden><Desktop weight="duotone" /></div>,
    },
  ];
  return (
    <Passos
      titulo="O celular não abre?" passos={passos} aoFechar={aoFechar}
      aviso={chegou && <p className="socorro-chegou" role="status"><CheckCircle />Um celular já chegou ao jogo</p>}
    />
  );
}
