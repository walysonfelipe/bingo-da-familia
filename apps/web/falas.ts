/** Escreve docs/falas.md a partir do código: npm run falas */
import { writeFileSync } from "node:fs";
import { LETRAS, FAIXAS } from "@bingo/regras";
import { BORDOES, FALAS, type Momento } from "./src/frases.ts";
import vozes from "./src/vozes.json" with { type: "json" };

const quem = (clipe: string) => (vozes as Record<string, { voz: string }>)[clipe]?.voz ?? "computador";

const TITULO: Record<Momento, string> = {
  quadra: "Começa a rodada da quadra", quina: "Começa a rodada da quina", l: "Começa a rodada do L", cheia: "Começa a cartela cheia",
  suspense: "Falta um número para alguém (no L e na cartela cheia, no lugar da brincadeira da bola)", grito: "Alguém gritou bingo", naoBateu: "Não bateu",
  ganhouQuadra: "Ganharam a quadra", ganhouQuina: "Ganharam a quina", ganhouL: "Ganharam o L", ganhouCheia: "Ganharam a cartela cheia",
  pausa: "O admin pausou", volta: "O admin continuou", fim: "Fim da partida",
};

export const documento = [
  "# Falas do jogo",
  "",
  "*Gerado de `apps/web/src/frases.ts`. Para mudar uma fala, edite lá e rode `npm run falas`.*",
  "",
  "Só o telão fala, e nunca diz o nome das pessoas. Quando há mais de uma opção, elas se revezam.",
  "",
  "As gravações ficam em `apps/web/public/vozes`. Fala com texto novo, ainda sem gravação, sai na voz do computador.",
  "",
  "## As 75 bolas",
  "Antes da brincadeira, o locutor diz a letra e o número: \"B, quatro! É tetra! É tetra!\"",
  ...LETRAS.flatMap((letra, i) => ["", `### ${letra}`, "| Bola | Fala | Voz |", "|---|---|---|", ...FAIXAS[i]!.map((n) => `| ${n} | ${BORDOES[n - 1]} | ${quem(`b-${n}`)} |`)]),
  "",
  "## Momentos do jogo",
  ...(Object.keys(FALAS) as Momento[]).flatMap((m) => ["", `### ${TITULO[m]}`, ...FALAS[m].map((f, i) => `- ${f} *(${quem(`${m}-${i + 1}`)})*`)]),
  "",
].join("\n");

if (import.meta.main) writeFileSync(new URL("../../docs/falas.md", import.meta.url), documento);
