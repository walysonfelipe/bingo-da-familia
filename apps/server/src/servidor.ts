import { createReadStream } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { VELOCIDADES, type DoCliente, type DoServidor } from "@bingo/regras";
import QRCode from "qrcode";
import { WebSocketServer, type WebSocket } from "ws";
import { ErroDeJogo, Sala, TELAO } from "./sala.ts";

const RAIZ = resolve(import.meta.dirname, "../../..");
const SITE = join(RAIZ, "apps/web/dist");
const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".woff2": "font/woff2", ".mp3": "audio/mpeg",
};
/** Devolve o arquivo só se ele estiver dentro da pasta permitida. */
function dentroDe(pasta: string, caminho: string): string | null {
  const alvo = resolve(pasta, `.${sep}${caminho}`);
  return alvo.startsWith(pasta + sep) ? alvo : null;
}

function enviarArquivo(res: ServerResponse, arquivo: string | null): void {
  const tipo = arquivo && TIPOS[extname(arquivo).toLowerCase()];
  if (!arquivo || !tipo) {
    res.writeHead(404).end("Não encontrado");
    return;
  }
  const leitura = createReadStream(arquivo);
  leitura.once("open", () => {
    res.writeHead(200, { "Content-Type": tipo, "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
    leitura.pipe(res);
  });
  leitura.once("error", () => (res.headersSent ? res.destroy() : res.writeHead(404).end("Não encontrado")));
}

/** Com a sala cheia, junta as mudanças em menos avisos, para não entupir o Wi-Fi. Até 20 aparelhos, avisa na hora. */
const intervalo = (aparelhos: number) => Math.min(1000, Math.max(0, aparelhos - 20) * 5);

export function criarServidor({ link = "", ritmo = 1 } = {}) {
  const http = createServer(async (req, res) => {
    try {
      const caminho = decodeURIComponent((req.url ?? "/").split("?")[0]!);
      if (caminho === "/qr.svg") {
        const svg = await QRCode.toString(link || `http://${req.headers.host}`, { type: "svg", margin: 1 });
        res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-cache" }).end(svg);
      } else {
        enviarArquivo(res, dentroDe(SITE, caminho === "/" || caminho === "/telao" ? "index.html" : caminho.slice(1)));
      }
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  });

  /** Cada conexão e o jogador dela: null enquanto escolhe nome e personagem, TELAO no telão que comanda. */
  const conexoes = new Map<WebSocket, string | null>();
  const enviar = (ws: WebSocket, m: DoServidor) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
  const sala = new Sala({
    ritmo, endereco: link,
    aoMudar: () => {
      const falta = ultimoAviso + intervalo(conexoes.size) - Date.now();
      if (falta <= 0) avisarTodos();
      else avisoMarcado ??= setTimeout(avisarTodos, falta);
    },
  });
  let ultimoAviso = 0;
  let avisoMarcado: ReturnType<typeof setTimeout> | undefined;
  function avisarTodos(): void {
    clearTimeout(avisoMarcado);
    avisoMarcado = undefined;
    ultimoAviso = Date.now();
    const lista = sala.lista();
    conexoes.forEach((id, ws) => enviar(ws, sala.estadoPara(id, lista)));
  }

  /** Só o próprio computador do jogo comanda pelo telão; outra tela que abrir o endereço apenas assiste. */
  const doComputador = new WeakSet<WebSocket>();

  function vincular(ws: WebSocket, id: string): void {
    conexoes.set(ws, id);
    sala.conectar(id);
  }

  function tratar(ws: WebSocket, m: DoCliente): void {
    const id = conexoes.get(ws) ?? null;
    if (m.tipo === "ola") {
      if (id) return;
      if (m.telao === true) {
        const comanda = doComputador.has(ws);
        conexoes.set(ws, comanda ? TELAO : null);
        return comanda ? sala.ligarTelao() : void enviar(ws, sala.estadoPara(null));
      }
      const conhecido = typeof m.token === "string" ? sala.idDoToken(m.token) : null;
      if (conhecido) return vincular(ws, conhecido);
      conexoes.set(ws, null);
      enviar(ws, sala.estadoPara(null));
      return;
    }
    if (m.tipo === "entrar") {
      if (id) return;
      if (typeof m.nome !== "string" || typeof m.personagemId !== "number") return;
      const novo = sala.entrar({ nome: m.nome, personagemId: m.personagemId });
      enviar(ws, { tipo: "token", token: novo.token });
      return vincular(ws, novo.id);
    }
    if (!id) throw new ErroDeJogo("Escreva seu nome e escolha um personagem primeiro.");
    switch (m.tipo) {
      case "encerrar": return sala.encerrar(id);
      case "proximaBola": return sala.proximaBola(id);
      case "marcar":
        if (Number.isInteger(m.numero)) sala.marcar(id, m.numero, m.marcado === true);
        return;
      case "bingo": return sala.gritarBingo(id);
      case "fala": return sala.definirFala(id, m.falando === true);
      case "velocidade":
        if (VELOCIDADES.includes(m.velocidade)) sala.definirVelocidade(id, m.velocidade);
        return;
      case "trocarCartela": return sala.trocarCartela(id);
      case "pronto": return sala.marcarPronto(id, m.pronto === true);
      case "iniciar": return sala.iniciar(id);
      case "pausar": return sala.pausar(id, true);
      case "continuar": return sala.pausar(id, false);
      case "novaPartida": return sala.novaPartida(id);
      case "remover":
        sala.remover(id, String(m.jogadorId));
        for (const [c, dono] of conexoes) if (dono === m.jogadorId) conexoes.set(c, null);
        return;
      case "sair":
        if (id === TELAO) return;
        for (const [c, dono] of conexoes) if (dono === id) conexoes.set(c, null);
        return sala.sair(id);
    }
  }

  const wss = new WebSocketServer({
    server: http,
    path: "/ws",
    maxPayload: 2048,
    // Só aceita a página servida por este próprio servidor.
    verifyClient: ({ origin, req }: { origin?: string; req: { headers: { host?: string } } }) =>
      !origin || origin === `http://${req.headers.host}`,
  });

  const vivos = new WeakSet<WebSocket>();
  wss.on("connection", (ws, req) => {
    const local = /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(req.socket.remoteAddress ?? "");
    if (local && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? "")) doComputador.add(ws);
    vivos.add(ws);
    ws.on("pong", () => vivos.add(ws));
    ws.on("error", () => ws.terminate());
    ws.on("message", (dados) => {
      let m: unknown;
      try {
        m = JSON.parse(String(dados));
      } catch {
        return;
      }
      if (typeof m !== "object" || m === null) return;
      try {
        tratar(ws, m as DoCliente);
        // Quem tocou vê o resultado na hora, mesmo se o aviso geral estiver na fila.
        if (avisoMarcado && conexoes.has(ws)) enviar(ws, sala.estadoPara(conexoes.get(ws)!));
      } catch (e) {
        if (!(e instanceof ErroDeJogo)) console.error(e);
        enviar(ws, { tipo: "erro", mensagem: e instanceof ErroDeJogo ? e.message : "Algo deu errado. Tente de novo." });
      }
    });
    ws.on("close", () => {
      const id = conexoes.get(ws);
      conexoes.delete(ws);
      if (id === TELAO) sala.desligarTelao();
      else if (id) sala.desconectar(id);
    });
  });

  // Percebe celulares que sumiram do Wi-Fi sem avisar.
  const batimento = setInterval(() => {
    for (const ws of wss.clients) {
      if (!vivos.has(ws)) ws.terminate();
      else {
        vivos.delete(ws);
        ws.ping();
      }
    }
  }, 10_000);
  batimento.unref();
  http.on("close", () => {
    clearInterval(batimento);
    clearTimeout(avisoMarcado);
  });

  return { http, wss };
}
