import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import type { Server } from "node:http";
import { join } from "node:path";
import { redesDoComputador } from "./redes.ts";
import { criarServidor } from "./servidor.ts";
import { painel } from "./terminal.ts";

const PORTA = Number(process.env.PORTA ?? 7575);
const ritmo = Number(process.env.RITMO ?? 1);
/** Se a porta estiver ocupada por outro programa, tenta as seguintes. */
const TENTATIVAS = 10;

if (!existsSync(join(import.meta.dirname, "../../web/dist/index.html"))) {
  console.error("As telas ainda não foram montadas. Use: npm run jogar");
  process.exit(1);
}

const redes = redesDoComputador();
const ip = process.env.IP ?? redes[0]?.endereco;
const telaoEm = (porta: number) => `http://localhost:${porta}/telao`;

function abrirNavegador(url: string): void {
  if (process.env.ABRIR === "0") return;
  const [programa, ...antes] = { darwin: ["open"], win32: ["cmd", "/c", "start", ""], linux: ["xdg-open"] }[process.platform as string] ?? [];
  if (programa) spawn(programa, [...antes, url], { stdio: "ignore" }).on("error", () => {});
}

const jaEhOBingo = (porta: number) =>
  fetch(telaoEm(porta), { signal: AbortSignal.timeout(1500) }).then(async (r) => (await r.text()).includes("<title>Bingo da Família</title>"), () => false);

/** Devolve null se a porta estiver ocupada. */
function ligar(porta: number): Promise<Server | null> {
  const { http, wss } = criarServidor({ link: `http://${ip ?? "localhost"}:${porta}`, ritmo, outros: redes.filter((r) => r.endereco !== ip).map((r) => `http://${r.endereco}:${porta}`) });
  return new Promise((ok, falha) => {
    const erro = (e: NodeJS.ErrnoException) => (e.code === "EADDRINUSE" ? ok(null) : falha(e));
    // O WebSocketServer repassa os erros do http; sem alguém ouvindo, o processo cairia.
    wss.on("error", () => {});
    http.once("error", erro);
    http.listen(porta, "0.0.0.0", () => {
      http.off("error", erro);
      ok(http);
    });
  });
}

let porta = PORTA;
while (!(await ligar(porta))) {
  if (await jaEhOBingo(porta)) {
    console.log(`\n  O bingo já está aberto neste computador: ${telaoEm(porta)}\n`);
    abrirNavegador(telaoEm(porta));
    process.exit(0);
  }
  if (++porta >= PORTA + TENTATIVAS) {
    console.error(`As portas ${PORTA} a ${porta - 1} estão ocupadas. Escolha outra com PORTA=8080.`);
    process.exit(1);
  }
}

const link = ip ? `http://${ip}:${porta}` : null;
const outras = redes.filter((r) => r.endereco !== ip).map((rede) => ({ rede, link: `http://${rede.endereco}:${porta}` }));
if (process.stdout.isTTY && process.stdout.hasColors(256)) {
  const ler = (arquivo: string) => {
    const caminho = join(import.meta.dirname, "../../..", arquivo);
    return existsSync(caminho) ? readFileSync(caminho, "utf8").trimEnd() : null;
  };
  // Aberto pelos arquivos "Jogar", o painel toma o lugar do preparo. O título aparece na barra da janela.
  if (process.env.JANELA_DO_JOGO === "1") process.stdout.write("\x1b]0;Bingo da Família\x07\x1b[2J\x1b[3J\x1b[H");
  console.log(painel({ telao: telaoEm(porta), celular: link, outras, versao: ler("versao.txt"), logo: ler("scripts/logo.txt")?.split("\n") ?? [], colunas: process.stdout.columns, linhas: process.stdout.rows }));
} else {
  console.log(`\n  BINGO DA FAMÍLIA: tudo pronto!\n\n  Telão, neste computador: ${telaoEm(porta)}`);
  console.log(link ? `  Celulares, no mesmo Wi-Fi: ${link}` : "  Nenhuma rede encontrada. Conecte este computador ao Wi-Fi e abra o jogo de novo.");
  for (const o of outras) console.log(`  Outro endereço: ${o.link} (${o.rede.nome})`);
}
abrirNavegador(telaoEm(porta));
