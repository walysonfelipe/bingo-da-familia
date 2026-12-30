/** A ligação com o servidor, sem importar por qual caminho ela passa. */
export interface Canal {
  enviar: (texto: string) => void;
  fechar: () => void;
  aberto: () => boolean;
}
interface Avisos { aoAbrir: () => void; aoReceber: (texto: string) => void; aoFechar: () => void }

/** O caminho normal. O navegador pode recusar na hora, com uma exceção. */
export function porSocket({ aoAbrir, aoReceber, aoFechar }: Avisos): Canal {
  const ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onopen = aoAbrir;
  ws.onmessage = (e) => aoReceber(e.data);
  ws.onclose = aoFechar;
  return { enviar: (texto) => ws.send(texto), fechar: () => ws.close(), aberto: () => ws.readyState === WebSocket.OPEN };
}

/** Caminho reserva, em http comum, para quando o navegador não deixa usar o normal. */
export function porEventos({ aoAbrir, aoReceber, aoFechar }: Avisos): Canal {
  const fonte = new EventSource("/eventos");
  let chave = "";
  // Um pedido por vez, para os toques chegarem na ordem.
  let fila = Promise.resolve();
  const fechar = () => {
    chave = "";
    fonte.close();
  };
  const cair = () => {
    fechar();
    aoFechar();
  };
  fonte.addEventListener("chave", (e) => {
    chave = (e as MessageEvent<string>).data;
    aoAbrir();
  });
  fonte.onmessage = (e) => aoReceber(e.data);
  fonte.onerror = cair;
  return {
    enviar: (texto) => {
      const minha = chave;
      fila = fila.then(async () => {
        if (!minha || minha !== chave) return;
        const r = await fetch("/enviar", { method: "POST", headers: { "X-Chave": minha }, body: texto });
        if (!r.ok) throw new Error(String(r.status));
      }).catch(() => {
        if (minha === chave) cair();
      });
    },
    fechar,
    aberto: () => chave !== "",
  };
}
