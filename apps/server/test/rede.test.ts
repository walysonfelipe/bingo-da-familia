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
