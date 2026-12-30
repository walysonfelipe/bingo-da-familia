import type { DoCliente, DoServidor, Estado } from "@bingo/regras";
import { useCallback, useEffect, useRef, useState } from "react";

const CHAVE = "bingo-token";

/** Mantém a ligação com o servidor e volta sozinho depois de uma queda. */
export function useConexao(telao = false) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let fechado = false;
    let espera: ReturnType<typeof setTimeout> | undefined;

    function abrir() {
      clearTimeout(espera);
      const ws = new WebSocket(`ws://${location.host}/ws`);
      socket.current = ws;
      ws.onopen = () => {
        setLigado(true);
        ws.send(JSON.stringify({ tipo: "ola", token: telao ? null : localStorage.getItem(CHAVE), telao } satisfies DoCliente));
      };
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data) as DoServidor;
        if (m.tipo === "estado") setEstado(m);
        else if (m.tipo === "token") localStorage.setItem(CHAVE, m.token);
        else setErro(m.mensagem);
      };
      ws.onclose = () => {
        if (fechado || socket.current !== ws) return;
        setLigado(false);
        espera = setTimeout(abrir, 1000);
      };
    }

    // Ao desbloquear o celular, tenta voltar na hora.
    const aoVoltar = () => {
      if (document.visibilityState === "visible" && socket.current && socket.current.readyState > WebSocket.OPEN) abrir();
    };
    abrir();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      fechado = true;
      clearTimeout(espera);
      document.removeEventListener("visibilitychange", aoVoltar);
      socket.current?.close();
    };
  }, [telao]);

  useEffect(() => {
    if (!erro) return;
    const t = setTimeout(() => setErro(null), 4000);
    return () => clearTimeout(t);
  }, [erro]);

  const enviar = useCallback((m: DoCliente) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(m));
  }, []);

  return { estado, ligado, erro, enviar };
}
