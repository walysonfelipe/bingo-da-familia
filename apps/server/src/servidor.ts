import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";
import { VELOCIDADES, type Ajuda, type DoCliente, type DoServidor, type JogadorVisivel } from "@bingo/regras";
import QRCode from "qrcode";
import { WebSocketServer, type WebSocket } from "ws";
import { liberarNoWindows } from "./liberar.ts";
import { ErroDeJogo, Sala, TELAO } from "./sala.ts";

const RAIZ = resolve(import.meta.dirname, "../../..");
const SITE = join(RAIZ, "apps/web/dist");
const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".wav": "audio/wav",
};
/** Devolve o arquivo só se ele estiver dentro da pasta permitida. */
function dentroDe(pasta: string, caminho: string): string | null {
  const alvo = resolve(pasta, `.${sep}${caminho}`);
  return alvo.startsWith(pasta + sep) ? alvo : null;
}

function enviarArquivo(req: IncomingMessage, res: ServerResponse, arquivo: string | null): void {
  const tipo = arquivo && TIPOS[extname(arquivo).toLowerCase()];
  if (!arquivo || !tipo) {
    res.writeHead(404).end("Não encontrado");
    return;
  }
  const leitura = createReadStream(arquivo);
  leitura.once("open", () => {
    // Texto comprimido chega umas três vezes mais rápido em Wi-Fi fraco.
    const comprimir = /^text\//.test(tipo) && /\bgzip\b/.test(String(req.headers["accept-encoding"]));
    res.writeHead(200, { "Content-Type": tipo, "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff", ...(comprimir && { "Content-Encoding": "gzip" }) });
    if (comprimir) leitura.pipe(createGzip()).pipe(res);
    else leitura.pipe(res);
  });
  leitura.once("error", () => (res.headersSent ? res.destroy() : res.writeHead(404).end("Não encontrado")));
}

/** Um aparelho ligado, por WebSocket ou por eventos em http comum. */
interface Canal { enviar: (texto: string) => void }

/** Só o próprio computador do jogo comanda pelo telão. */
const doComputador = (req: IncomingMessage) =>
  /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(req.socket.remoteAddress ?? "") && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? "");
/** Só aceita a página servida por este próprio servidor. */
const daCasa = (origem: string | undefined, req: { headers: { host?: string } }) => !origem || origem === `http://${req.headers.host}`;

/** Lê um corpo pequeno; null se passar do limite. */
async function lerCorpo(req: IncomingMessage, limite: number): Promise<string | null> {
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    if ((total += parte.length) > limite) return null;
    partes.push(parte);
  }
  return Buffer.concat(partes).toString("utf8");
}

/** Com a sala cheia, junta as mudanças em menos avisos, para não entupir o Wi-Fi. Até 20 aparelhos, avisa na hora. */
const intervalo = (aparelhos: number) => Math.min(1000, Math.max(0, aparelhos - 20) * 5);

/** A página foi aberta neste mesmo computador? */
const daqui = (req: IncomingMessage) => {
  const ip = (req.socket.remoteAddress ?? "").replace(/^::ffff:/, "");
  return Object.values(networkInterfaces()).some((placas) => placas?.some((p) => p.address === ip));
};

export function criarServidor({ link = "", ritmo = 1, outros = [] as string[], windows = process.platform === "win32", liberar = liberarNoWindows } = {}) {
  const ajuda: Ajuda = { windows, chegou: false, liberacao: "nao", outros };
  const http = createServer(async (req, res) => {
    if (!ajuda.chegou && !daqui(req)) {
      ajuda.chegou = true;
      avisarTodos();
    }
    try {
      const caminho = decodeURIComponent((req.url ?? "/").split("?")[0]!);
      if (caminho === "/eventos") abrirEventos(req, res);
      else if (caminho === "/enviar") await receber(req, res);
      else if (caminho === "/qr.svg") {
        const svg = await QRCode.toString(link || `http://${req.headers.host}`, { type: "svg", margin: 1 });
        res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-cache" }).end(svg);
      } else {
        enviarArquivo(req, res, dentroDe(SITE, caminho === "/" || caminho === "/telao" ? "index.html" : caminho.slice(1)));
      }
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  });

  /** Cada conexão e o jogador dela: null enquanto escolhe nome e personagem, TELAO no telão que comanda. */
  const conexoes = new Map<Canal, string | null>();
  const enviar = (c: Canal, m: DoServidor) => c.enviar(JSON.stringify(m));
  const sala = new Sala({
    ritmo, endereco: link,
    aoMudar: () => {
      const falta = ultimoAviso + intervalo(conexoes.size) - Date.now();
      if (falta <= 0) avisarTodos();
      else avisoMarcado ??= setTimeout(avisarTodos, falta);
    },
  });
  const estadoDe = (id: string | null, lista?: JogadorVisivel[]) => ({ ...sala.estadoPara(id, lista), ...(id === TELAO && { ajuda }) });
  let ultimoAviso = 0;
  let avisoMarcado: ReturnType<typeof setTimeout> | undefined;
  function avisarTodos(): void {
    clearTimeout(avisoMarcado);
    avisoMarcado = undefined;
    ultimoAviso = Date.now();
    const lista = sala.lista();
    conexoes.forEach((id, ws) => enviar(ws, estadoDe(id, lista)));
  }

  /** Outra tela que abrir o endereço do telão apenas assiste. */
  const podeComandar = new WeakSet<Canal>();

  function vincular(ws: Canal, id: string): void {
    conexoes.set(ws, id);
    sala.conectar(id);
  }

  function tratar(ws: Canal, m: DoCliente): void {
    const id = conexoes.get(ws) ?? null;
    if (m.tipo === "ola") {
      if (id) return;
      if (m.telao === true) {
        const comanda = podeComandar.has(ws);
        conexoes.set(ws, comanda ? TELAO : null);
        return comanda ? sala.ligarTelao() : void enviar(ws, estadoDe(null));
      }
      const conhecido = typeof m.token === "string" ? sala.idDoToken(m.token) : null;
      if (conhecido) return vincular(ws, conhecido);
      conexoes.set(ws, null);
      enviar(ws, estadoDe(null));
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
      case "liberar":
        if (id !== TELAO || !windows || ajuda.liberacao === "esperando") return;
        ajuda.liberacao = "esperando";
        avisarTodos();
        void liberar().then((deu) => {
          ajuda.liberacao = deu ? "feita" : "falhou";
          avisarTodos();
        });
        return;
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

  function abrir(c: Canal, req: IncomingMessage): void {
    if (doComputador(req)) podeComandar.add(c);
  }
  function fechar(c: Canal): void {
    const id = conexoes.get(c);
    conexoes.delete(c);
    if (id === TELAO) sala.desligarTelao();
    else if (id) sala.desconectar(id);
  }
  function chegou(c: Canal, texto: string): void {
    let m: unknown;
    try {
      m = JSON.parse(texto);
    } catch {
      return;
    }
    if (typeof m !== "object" || m === null) return;
    try {
      tratar(c, m as DoCliente);
      // Quem tocou vê o resultado na hora, mesmo se o aviso geral estiver na fila.
      if (avisoMarcado && conexoes.has(c)) enviar(c, estadoDe(conexoes.get(c)!));
    } catch (e) {
      if (!(e instanceof ErroDeJogo)) console.error(e);
      enviar(c, { tipo: "erro", mensagem: e instanceof ErroDeJogo ? e.message : "Algo deu errado. Tente de novo." });
    }
  }

  // Caminho reserva, para o celular que não deixa abrir WebSocket: recebe por /eventos e manda por /enviar.
  const porEventos = new Map<string, { canal: Canal; res: ServerResponse }>();
  function abrirEventos(req: IncomingMessage, res: ServerResponse): void {
    if (!daCasa(req.headers.origin, req)) return void res.writeHead(403).end();
    const chave = randomUUID();
    const canal: Canal = { enviar: (texto) => void res.write(`data: ${texto}\n\n`) };
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    res.write(`event: chave\ndata: ${chave}\n\n`);
    porEventos.set(chave, { canal, res });
    abrir(canal, req);
    res.on("error", () => res.destroy());
    res.on("close", () => {
      porEventos.delete(chave);
      fechar(canal);
    });
  }
  async function receber(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method !== "POST" || !daCasa(req.headers.origin, req)) return void res.writeHead(403).end();
    const texto = await lerCorpo(req, 2048);
    const dono = porEventos.get(String(req.headers["x-chave"]));
    if (texto === null || !dono) return void res.writeHead(texto === null ? 413 : 410).end();
    chegou(dono.canal, texto);
    res.writeHead(204).end();
  }

  const wss = new WebSocketServer({
    server: http,
    path: "/ws",
    maxPayload: 2048,
    verifyClient: ({ origin, req }: { origin?: string; req: IncomingMessage }) => daCasa(origin, req),
  });

  const vivos = new WeakSet<WebSocket>();
  wss.on("connection", (ws, req) => {
    const canal: Canal = { enviar: (texto) => void (ws.readyState === ws.OPEN && ws.send(texto)) };
    abrir(canal, req);
    vivos.add(ws);
    ws.on("pong", () => vivos.add(ws));
    ws.on("error", () => ws.terminate());
    ws.on("message", (dados) => chegou(canal, String(dados)));
    ws.on("close", () => fechar(canal));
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
    // Se o celular sumiu, a escrita sem resposta acaba derrubando a ligação.
    for (const { res } of porEventos.values()) res.write(":\n\n");
  }, 10_000);
  batimento.unref();
  http.on("close", () => {
    clearInterval(batimento);
    clearTimeout(avisoMarcado);
  });

  return { http, wss };
}
