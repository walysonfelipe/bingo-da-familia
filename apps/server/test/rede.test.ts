import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, readdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { request } from "node:http";
import { after, before, test } from "node:test";
import type { DoCliente, DoServidor, Estado } from "@bingo/regras";
import { WebSocket } from "ws";
import { criarServidor } from "../src/servidor.ts";

const { http, wss } = criarServidor({ ritmo: 0.001 });
let porta: number;
before(async () => {
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  porta = (http.address() as AddressInfo).port;
});
after(() => {
  for (const c of wss.clients) c.terminate();
  http.close();
});

class Celular {
  estado: Estado | null = null;
  token: string | null = null;
  erros: string[] = [];
  ws: WebSocket;
  constructor(host?: string) {
    this.ws = new WebSocket(`ws://127.0.0.1:${porta}/ws`, host ? { headers: { host } } : {});
    this.ws.on("message", (d) => {
      const m = JSON.parse(String(d)) as DoServidor;
      if (m.tipo === "estado") this.estado = m;
      else if (m.tipo === "token") this.token = m.token;
      else this.erros.push(m.mensagem);
    });
  }
  enviar(m: DoCliente) {
    this.ws.send(JSON.stringify(m));
  }
  /** Marca o que saiu e grita quando fecha, como um jogador atento. */
  jogar() {
    const jogada = () => {
      const e = this.estado!;
      if (e.fase !== "sorteando" || !e.cartela) return;
      const novo = e.cartela.flat().find((n) => n !== null && e.sorteadas.includes(n) && !e.marcadas.includes(n));
      if (novo) this.enviar({ tipo: "marcar", numero: novo, marcado: true });
      else if (e.jogadores.find((j) => j.id === e.euId)!.faltam === 0) this.enviar({ tipo: "bingo" });
    };
    this.ws.on("message", jogada);
    jogada();
  }
  async ate(condicao: () => boolean) {
    const fim = Date.now() + 5000;
    while (!condicao()) {
      if (Date.now() > fim) assert.fail("tempo esgotado");
      await new Promise((r) => setTimeout(r, 5));
    }
  }
}

async function ligar(token: string | null = null) {
  const c = new Celular();
  await once(c.ws, "open");
  c.enviar({ tipo: "ola", token });
  await c.ate(() => c.estado !== null);
  return c;
}

const status = (caminho: string) =>
  new Promise<number>((ok, falha) =>
    request({ port: porta, host: "127.0.0.1", path: caminho }, (r) => (r.resume(), ok(r.statusCode!))).on("error", falha).end(),
  );

test("dois celulares jogam do começo ao fim, com uma queda no meio", async () => {
  const a = await ligar();
  let b = await ligar();
  a.enviar({ tipo: "entrar", nome: "Ana", personagemId: 1 });
  await a.ate(() => a.estado!.euId !== null);
  b.enviar({ tipo: "iniciar" });
  await b.ate(() => b.erros.length === 1);
  b.enviar({ tipo: "entrar", nome: "Vovó", personagemId: 2 });
  await b.ate(() => b.estado!.euId !== null);
  const { euId } = b.estado!;
  a.enviar({ tipo: "iniciar" });
  await a.ate(() => a.erros.length === 1);
  assert.match(a.erros[0]!, /Só o telão/);
  const telao = new Celular();
  await once(telao.ws, "open");
  telao.enviar({ tipo: "ola", token: null, telao: true });
  await telao.ate(() => telao.estado?.comando === true);
  telao.enviar({ tipo: "iniciar" });
  await a.ate(() => a.estado!.sorteadas.length > 3);
  b.ws.terminate();
  b = await ligar(b.token);
  assert.equal(b.estado!.euId, euId);
  assert.ok(b.estado!.cartela);
  for (const c of [a, b]) c.jogar();
  await Promise.all([a, b].map((c) => c.ate(() => c.estado!.fase === "fim")));
  assert.deepEqual(a.estado!.vitorias, b.estado!.vitorias);
  assert.equal(a.estado!.vitorias.length, 4);
  telao.ws.terminate();
});

test("mensagens estragadas não derrubam o servidor", async () => {
  const c = await ligar();
  for (const lixo of ["{", "null", "7", '{"tipo":"entrar"}', '{"tipo":"entrar","nome":{}}', '{"tipo":"???"}', '{"tipo":"bingo"}', '{"tipo":"marcar","numero":"x"}']) c.ws.send(lixo);
  c.enviar({ tipo: "ola", token: null });
  await ligar();
});

test("arquivos fora das pastas permitidas não são entregues", async () => {
  for (const p of ["/../package.json", "/%2e%2e/%2e%2e/package.json", "/personagens/../../package.json", "/personagens/%2e%2e%2f%2e%2e%2fpackage.json", "/personagens/", "/%"])
    assert.ok((await status(p)) >= 400, p);
});

test("páginas de outros sites não conseguem conectar", async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${porta}/ws`, { origin: "http://outro.example" });
  const [e] = await once(ws, "error");
  assert.match(String(e), /401/);
});

test("só o computador do jogo comanda pelo telão", async () => {
  const deFora = new Celular("192.168.0.50:7575");
  await once(deFora.ws, "open");
  deFora.enviar({ tipo: "ola", token: null, telao: true });
  await deFora.ate(() => deFora.estado !== null);
  assert.equal(deFora.estado!.comando, false);
  deFora.enviar({ tipo: "novaPartida" });
  await deFora.ate(() => deFora.erros.length === 1);

  const telao = new Celular();
  await once(telao.ws, "open");
  telao.enviar({ tipo: "ola", token: null, telao: true });
  await telao.ate(() => telao.estado !== null);
  assert.equal(telao.estado!.comando, true);

  const c = await ligar();
  c.enviar({ tipo: "entrar", nome: "Beto", personagemId: 5 });
  await c.ate(() => c.estado!.euId !== null);
  telao.enviar({ tipo: "remover", jogadorId: c.estado!.euId! });
  await c.ate(() => c.estado!.euId === null);
  c.enviar({ tipo: "entrar", nome: "Beto", personagemId: 5 });
  await c.ate(() => c.estado!.euId !== null);
});

const montado = new URL("../../web/dist/assets/", import.meta.url);
test("todos os arquivos das telas são entregues", { skip: !existsSync(montado) && "rode npm run build antes" }, async () => {
  for (const f of readdirSync(montado)) assert.equal(await status(`/assets/${f}`), 200, f);
});

/** Um celular que não consegue usar WebSocket: recebe por eventos e manda por POST. */
async function ligarPorEventos(cabecalhos: Record<string, string> = {}) {
  const corte = new AbortController();
  const r = await fetch(`http://127.0.0.1:${porta}/eventos`, { signal: corte.signal, headers: cabecalhos });
  const c = { estado: null as Estado | null, token: null as string | null, chave: "", status: r.status, desligar: () => corte.abort() };
  const enviar = (m: unknown, extra: Record<string, string> = {}) =>
    fetch(`http://127.0.0.1:${porta}/enviar`, { method: "POST", headers: { "X-Chave": c.chave, ...extra }, body: JSON.stringify(m) }).then((x) => x.status);
  if (r.ok) void (async () => {
    let resto = "";
    for await (const parte of r.body!.pipeThrough(new TextDecoderStream())) {
      const blocos = (resto + parte).split("\n\n");
      resto = blocos.pop()!;
      for (const b of blocos) {
        const dados = b.split("\n").find((l) => l.startsWith("data: "))?.slice(6);
        if (!dados) continue;
        if (b.startsWith("event: chave")) { c.chave = dados; continue; }
        const m = JSON.parse(dados) as DoServidor;
        if (m.tipo === "estado") c.estado = m;
        else if (m.tipo === "token") c.token = m.token;
      }
    }
  })().catch(() => {});
  return Object.assign(c, { enviar });
}
async function ate(condicao: () => boolean) {
  const fim = Date.now() + 5000;
  while (!condicao()) {
    if (Date.now() > fim) assert.fail("tempo esgotado");
    await new Promise((r) => setTimeout(r, 5));
  }
}

test("sem WebSocket, o celular entra, cai e volta para o mesmo lugar", async () => {
  const a = await ligarPorEventos();
  await ate(() => a.chave !== "");
  assert.equal(await a.enviar({ tipo: "ola", token: null }), 204);
  await ate(() => a.estado !== null);
  await a.enviar({ tipo: "entrar", nome: "Reserva", personagemId: 3 });
  await ate(() => a.token !== null && a.estado!.euId !== null);
  const id = a.estado!.euId;
  a.desligar();

  const b = await ligarPorEventos();
  await ate(() => b.chave !== "");
  await b.enviar({ tipo: "ola", token: a.token });
  await ate(() => b.estado !== null);
  assert.equal(b.estado!.euId, id);
  assert.ok(b.estado!.jogadores.find((j) => j.id === id)!.conectado);
  await ate(() => b.estado!.cartela !== undefined);
  assert.equal(await b.enviar({ tipo: "sair" }), 204);
  await ate(() => b.estado!.euId === null);
  b.desligar();
});

test("o caminho reserva recusa outra página, chave errada e pedido grande", async () => {
  const fora = await ligarPorEventos({ Origin: "http://outro.example" });
  assert.equal(fora.status, 403);
  const c = await ligarPorEventos();
  await ate(() => c.chave !== "");
  assert.equal(await c.enviar({ tipo: "ola" }, { Origin: "http://outro.example" }), 403);
  assert.equal(await c.enviar({ tipo: "ola" }, { "X-Chave": "errada" }), 410);
  assert.equal(await c.enviar({ tipo: "ola", token: "x".repeat(3000) }).catch(() => 413), 413);
  c.desligar();
});

test("só o telão do computador vê a ajuda e pede para liberar os celulares", async () => {
  let pedidos = 0;
  let responder = (_: boolean) => {};
  const outro = criarServidor({ windows: true, outros: ["http://10.0.0.5:7575"], liberar: () => (pedidos++, new Promise<boolean>((ok) => (responder = ok))) });
  outro.http.listen(0, "127.0.0.1");
  await once(outro.http, "listening");
  const p = (outro.http.address() as AddressInfo).port;
  const abrir = async (host: string) => {
    const ws = new WebSocket(`ws://127.0.0.1:${p}/ws`, { headers: { host } });
    const c = { ws, estado: null as Estado | null };
    ws.on("message", (d) => { const m = JSON.parse(String(d)) as DoServidor; if (m.tipo === "estado") c.estado = m; });
    await once(ws, "open");
    ws.send(JSON.stringify({ tipo: "ola", token: null, telao: true }));
    await ate(() => c.estado !== null);
    return c;
  };
  const telao = await abrir(`localhost:${p}`);
  const plateia = await abrir(`192.168.0.9:${p}`);
  assert.deepEqual(telao.estado!.ajuda, { windows: true, chegou: false, liberacao: "nao", outros: ["http://10.0.0.5:7575"] });
  assert.equal(plateia.estado!.ajuda, undefined);

  plateia.ws.send(JSON.stringify({ tipo: "liberar" }));
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(pedidos, 0);

  for (const [resposta, fim] of [[false, "falhou"], [true, "feita"]] as const) {
    telao.ws.send(JSON.stringify({ tipo: "liberar" }));
    telao.ws.send(JSON.stringify({ tipo: "liberar" }));
    await ate(() => telao.estado!.ajuda!.liberacao === "esperando");
    responder(resposta);
    await ate(() => telao.estado!.ajuda!.liberacao === fim);
  }
  assert.equal(pedidos, 2, "clicar duas vezes não abre duas janelas");
  for (const c of outro.wss.clients) c.terminate();
  outro.http.close();
});
