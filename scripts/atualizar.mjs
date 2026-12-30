/**
 * Procura uma versão mais nova em Releases e troca os arquivos do jogo por ela.
 * Só usa o que já vem com o Node.js. Qualquer problema deixa o jogo como estava.
 */
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, sep } from "node:path";
import { inflateRawSync } from "node:zlib";

export const LANCAMENTO = "https://api.github.com/repos/walysonfelipe/bingo-da-familia/releases/latest";
const ZIP = "bingo-da-familia.zip";
/** O que a atualização troca. Os arquivos "Jogar" ficam: o Windows lê o .bat enquanto ele roda. */
const PARTES = ["apps", "scripts", "versao.txt"];

const numeros = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim())?.slice(1).map(Number);

/** Verdadeiro só quando as duas versões são legíveis e a primeira é maior. */
export function maisNova(a, b) {
  const [x, y] = [numeros(a), numeros(b)];
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

/** Abre o zip na pasta, sem depender de programas do sistema. Recusa caminhos que saiam dela. */
export function extrair(zip, pasta) {
  const fim = zip.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  if (fim < 0) throw new Error("zip inválido");
  let p = zip.readUInt32LE(fim + 16);
  for (let i = zip.readUInt16LE(fim + 10); i > 0; i--) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("zip inválido");
    const metodo = zip.readUInt16LE(p + 10);
    const tamanho = zip.readUInt32LE(p + 20);
    const [nNome, nExtra, nNota] = [28, 30, 32].map((d) => zip.readUInt16LE(p + d));
    const modo = zip.readUInt32LE(p + 38) >>> 16;
    const local = zip.readUInt32LE(p + 42);
    const nome = zip.toString("utf8", p + 46, p + 46 + nNome);
    p += 46 + nNome + nExtra + nNota;
    if (nome.endsWith("/")) continue;
    const destino = join(pasta, nome);
    if (nome.includes("\\") || nome.includes(":") || !destino.startsWith(pasta + sep)) throw new Error("zip com caminho proibido");
    const inicio = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const dados = zip.subarray(inicio, inicio + tamanho);
    if (metodo !== 0 && metodo !== 8) throw new Error("zip com compressão desconhecida");
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, metodo === 8 ? inflateRawSync(dados) : dados);
    if (modo & 0o111) chmodSync(destino, 0o755);
  }
}

/** Troca as partes; se uma falhar no meio, devolve todas as antigas. */
function trocar(raiz, nova, velha) {
  const feitas = [];
  try {
    for (const parte of PARTES) {
      if (!existsSync(join(nova, parte))) throw new Error(`o zip veio sem ${parte}`);
    }
    for (const parte of PARTES) {
      if (existsSync(join(raiz, parte))) renameSync(join(raiz, parte), join(velha, parte));
      feitas.push(parte);
      renameSync(join(nova, parte), join(raiz, parte));
    }
  } catch (e) {
    for (const parte of feitas) {
      rmSync(join(raiz, parte), { recursive: true, force: true });
      if (existsSync(join(velha, parte))) cpSync(join(velha, parte), join(raiz, parte), { recursive: true });
    }
    throw e;
  }
}

/** Devolve a versão instalada agora, ou null se nada mudou. */
export async function atualizar({ raiz, endereco = LANCAMENTO, avisar = console.log }) {
  const arquivoVersao = join(raiz, "versao.txt");
  if (!existsSync(arquivoVersao)) return null;
  const atual = readFileSync(arquivoVersao, "utf8").trim();
  const obra = join(raiz, ".atualizando");
  try {
    const r = await fetch(endereco, { headers: { Accept: "application/vnd.github+json", "User-Agent": "bingo-da-familia" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`resposta ${r.status}`);
    const lancamento = await r.json();
    if (!maisNova(lancamento.tag_name, atual)) {
      avisar(`  Versão ${atual}: é a mais nova`);
      return null;
    }
    const pacote = lancamento.assets.find((a) => a.name === ZIP);
    if (!/^sha256:[0-9a-f]{64}$/.test(pacote?.digest ?? "")) throw new Error("versão nova sem conferência");
    avisar(`  Versão nova encontrada: ${atual} -> ${lancamento.tag_name}. Baixando...`);
    const baixa = await fetch(pacote.browser_download_url, { signal: AbortSignal.timeout(120_000) });
    if (!baixa.ok) throw new Error(`resposta ${baixa.status}`);
    const zip = Buffer.from(await baixa.arrayBuffer());
    if (`sha256:${createHash("sha256").update(zip).digest("hex")}` !== pacote.digest) throw new Error("o arquivo chegou diferente do publicado");
    rmSync(obra, { recursive: true, force: true });
    mkdirSync(join(obra, "velha"), { recursive: true });
    extrair(zip, join(obra, "nova"));
    trocar(raiz, join(obra, "nova", "Bingo da Familia"), join(obra, "velha"));
    avisar(`  Jogo atualizado para ${lancamento.tag_name}!`);
    return lancamento.tag_name;
  } catch (e) {
    avisar(`  Não deu para atualizar agora (${e.name === "TimeoutError" ? "sem resposta" : e.message}). Seguimos com a versão ${atual}.`);
    return null;
  } finally {
    try {
      rmSync(obra, { recursive: true, force: true });
    } catch {
      // Um antivírus pode segurar a pasta; ela é limpa na próxima vez.
    }
  }
}
