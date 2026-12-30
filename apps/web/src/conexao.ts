import type { DoCliente, DoServidor, Estado } from "@bingo/regras";
import { useCallback, useEffect, useRef, useState } from "react";
import { porEventos, porSocket, type Canal } from "./canal.ts";

const CHAVE = "bingo-token";
/** Sem abrir neste tempo, a tentativa é abandonada: o iPhone às vezes a deixa presa para sempre. */
const LIMITE = 4000;

// O navegador pode bloquear o armazenamento; aí o lugar na sala vale até fechar a página.
let naMemoria: string | null = null;
function lerToken(): string | null {
  try {
    return localStorage.getItem(CHAVE) ?? naMemoria;
  } catch {
    return naMemoria;
  }
}
function guardarToken(token: string): void {
  naMemoria = token;
  try {
    localStorage.setItem(CHAVE, token);
  } catch {
    // Fica só na memória.
  }
}

/** Mantém a ligação com o servidor e volta sozinho depois de uma queda. */
export function useConexao(telao = false) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const canal = useRef<Canal | null>(null);

  useEffect(() => {
    let espera: ReturnType<typeof setTimeout> | undefined;
    /** Muda a cada tentativa; o que chegar de uma tentativa antiga é ignorado. */
    let vez = 0;
    let reserva = false;

    function abrir() {
      const minha = ++vez;
      let abriu = false;
      clearTimeout(espera);
      canal.current?.fechar();
      canal.current = null;
      const cair = () => {
        if (minha !== vez) return;
        vez++;
        clearTimeout(espera);
        canal.current?.fechar();
        canal.current = null;
        setLigado(false);
        // Nem chegou a abrir: na próxima, vai pelo outro caminho.
        if (!abriu) reserva = !reserva;
        espera = setTimeout(abrir, abriu ? 1000 : 300);
      };
      espera = setTimeout(cair, LIMITE);
      try {
        canal.current = (reserva ? porEventos : porSocket)({
          aoAbrir: () => {
            if (minha !== vez) return;
            abriu = true;
            clearTimeout(espera);
            setLigado(true);
            canal.current?.enviar(JSON.stringify({ tipo: "ola", token: telao ? null : lerToken(), telao } satisfies DoCliente));
          },
          aoReceber: (texto) => {
            if (minha !== vez) return;
            const m = JSON.parse(texto) as DoServidor;
            if (m.tipo === "estado") setEstado(m);
            else if (m.tipo === "token") guardarToken(m.token);
            else setErro(m.mensagem);
          },
          aoFechar: cair,
        });
      } catch {
        cair();
      }
    }

    // Ao desbloquear o celular, tenta voltar na hora.
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && !canal.current?.aberto()) abrir();
    };
    abrir();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      vez++;
      clearTimeout(espera);
      document.removeEventListener("visibilitychange", aoVoltar);
      canal.current?.fechar();
      canal.current = null;
    };
  }, [telao]);

  useEffect(() => {
    if (!erro) return;
    const t = setTimeout(() => setErro(null), 4000);
    return () => clearTimeout(t);
  }, [erro]);

  const enviar = useCallback((m: DoCliente) => {
    if (canal.current?.aberto()) canal.current.enviar(JSON.stringify(m));
  }, []);

  return { estado, ligado, erro, enviar };
}
