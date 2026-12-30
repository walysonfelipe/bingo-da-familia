import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { crc32, deflateRawSync } from "node:zlib";
import { atualizar, extrair, maisNova } from "./atualizar.mjs";

/** Um zip mínimo, só para os testes. */
function zipar(arquivos) {
  const locais = [], central = [];
  let pos = 0;
  for (const [nome, texto] of Object.entries(arquivos)) {
    const n = Buffer.from(nome), dados = deflateRawSync(Buffer.from(texto));
    const l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(dados.length, 18); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(texto), 16); c.writeUInt32LE(dados.length, 20);
    c.writeUInt32LE(Buffer.byteLength(texto), 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locais.push(l, n, dados); central.push(c, n);
    pos += 30 + n.length + dados.length;
  }
  const meio = Buffer.concat(central), fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(central.length / 2, 10); fim.writeUInt32LE(meio.length, 12); fim.writeUInt32LE(pos, 16);
  return Buffer.concat([...locais, meio, fim]);
}

const B = "Bingo da Familia/";
const novo = () => zipar({ [`${B}versao.txt`]: "v0.3.0\n", [`${B}apps/jogo.txt`]: "novo", [`${B}scripts/a.txt`]: "novo", [`${B}Jogar no Windows.bat`]: "novo" });
let raiz, http, zip, resposta;
before(async () => {
  http = createServer((req, res) => (req.url === "/zip" ? res.end(zip) : resposta ? res.end(JSON.stringify(resposta)) : res.writeHead(500).end())).listen(0);
  await new Promise((ok) => http.once("listening", ok));
});
after(() => http.close());
const base = () => `http://127.0.0.1:${http.address().port}`;
const publicar = (dados, tag = "v0.3.0", digest = `sha256:${createHash("sha256").update(dados).digest("hex")}`) => {
  zip = dados;
  resposta = { tag_name: tag, assets: [{ name: "bingo-da-familia.zip", digest, browser_download_url: `${base()}/zip` }] };
};
beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), "bingo-"));
  for (const p of ["apps", "scripts", ".node"]) mkdirSync(join(raiz, p));
  for (const f of ["apps/jogo.txt", "apps/sobra.txt", "scripts/a.txt", ".node/n.txt", "Jogar no Windows.bat"]) writeFileSync(join(raiz, f), "velho");
  writeFileSync(join(raiz, "versao.txt"), "v0.2.0\n");
});
const ler = (f) => readFileSync(join(raiz, f), "utf8");
const rodar = () => atualizar({ raiz, endereco: base(), avisar: () => {} });
function intacto() {
  assert.equal(ler("versao.txt"), "v0.2.0\n");
  for (const f of ["apps/jogo.txt", "apps/sobra.txt", "scripts/a.txt"]) assert.equal(ler(f), "velho", f);
  assert.ok(!existsSync(join(raiz, ".atualizando")));
  rmSync(raiz, { recursive: true });
}

test("compara versões por número", () => {
  assert.ok(maisNova("v0.10.0", "v0.9.9"));
  for (const [a, b] of [["v0.2.0", "v0.2.0"], ["v0.1.9", "v0.2.0"], ["lixo", "v0.2.0"], ["v0.3.0", "lixo"], ["v0.3.0-beta", "v0.2.0"]]) assert.ok(!maisNova(a, b), `${a} ${b}`);
});

test("troca o jogo pela versão nova e preserva o Node e o .bat", async () => {
  publicar(novo());
  assert.equal(await rodar(), "v0.3.0");
  for (const f of ["apps/jogo.txt", "scripts/a.txt"]) assert.equal(ler(f), "novo");
  assert.ok(!existsSync(join(raiz, "apps/sobra.txt")));
  for (const f of [".node/n.txt", "Jogar no Windows.bat"]) assert.equal(ler(f), "velho");
  assert.deepEqual(readdirSync(raiz).sort(), [".node", "Jogar no Windows.bat", "apps", "scripts", "versao.txt"]);
  assert.equal(await rodar(), null, "na segunda vez já é a mais nova");
  rmSync(raiz, { recursive: true });
});

for (const [caso, preparar] of Object.entries({
  "sem resposta do GitHub": () => (resposta = null),
  "zip adulterado": () => publicar(novo(), "v0.3.0", `sha256:${"0".repeat(64)}`),
  "sem impressão digital": () => publicar(novo(), "v0.3.0", null),
  "zip incompleto": () => publicar(zipar({ [`${B}apps/jogo.txt`]: "novo", [`${B}scripts/a.txt`]: "novo" })),
  "arquivo que não é zip": () => publicar(Buffer.from("oi")),
  "versão mais antiga": () => publicar(novo(), "v0.1.0"),
})) test(`mantém o jogo como estava: ${caso}`, async () => {
  preparar();
  assert.equal(await rodar(), null);
  intacto();
});

test("o zip não escreve fora da pasta", () => {
  assert.throws(() => extrair(zipar({ "../fora.txt": "x" }), join(raiz, "x")), /proibido/);
  intacto();
});
