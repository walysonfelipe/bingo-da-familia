import QRCode from "qrcode";
import type { Rede } from "./redes.ts";

export interface Painel {
  telao: string;
  /** null: sem rede, os celulares não entram. */
  celular: string | null;
  outras: { rede: Rede; link: string }[];
  versao: string | null;
  colunas: number;
  linhas: number;
  /** A logo em blocos coloridos, uma linha por item. */
  logo: string[];
}

// As 256 cores funcionam no Windows 10 e em todo Terminal do Mac; as de 24 bits, não.
const COR = { azul: 27, rosa: 198, roxo: 93, verde: 34, laranja: 202, amarelo: 220, claro: 231, suave: 246 };
const texto = (cor: number, s: string) => `\x1b[38;5;${cor}m${s}\x1b[0m`;
const forte = (cor: number, s: string) => `\x1b[1;38;5;${cor}m${s}\x1b[0m`;
export const largura = (s: string) => s.replace(/\x1b\[[\d;]*m/g, "").length;

const LETRAS = [
  { cor: COR.azul, forma: ["####.", "#...#", "####.", "#...#", "####."] },
  { cor: COR.rosa, forma: ["#####", "..#..", "..#..", "..#..", "#####"] },
  { cor: COR.roxo, forma: ["#...#", "##..#", "#.#.#", "#..##", "#...#"] },
  { cor: COR.verde, forma: [".####", "#....", "#..##", "#...#", ".####"] },
  { cor: COR.laranja, forma: [".###.", "#...#", "#...#", "#...#", ".###."] },
];

/** BINGO em blocos de fundo colorido, que não dependem da fonte da janela. */
const letreiro = () =>
  [0, 1, 2, 3, 4].map((l) => LETRAS.map(({ cor, forma }) => [...forma[l]!].map((p) => (p === "#" ? `\x1b[48;5;${cor}m  \x1b[0m` : "  ")).join("")).join("  "));

/** Meio bloco por casa: preto no branco sempre, seja qual for a cor da janela, para a câmera ler. */
function qr(link: string): string[] {
  const { size, data } = QRCode.create(link, { errorCorrectionLevel: "L" }).modules;
  const escuro = (l: number, c: number) => l >= 0 && c >= 0 && l < size && c < size && data[l * size + c] === 1;
  const linhas: string[] = [];
  for (let l = -2; l < size + 2; l += 2) {
    let linha = "";
    for (let c = -2; c < size + 2; c++) linha += `\x1b[38;5;${escuro(l, c) ? 16 : 231};48;5;${escuro(l + 1, c) ? 16 : 231}m▀`;
    linhas.push(`${linha}\x1b[0m`);
  }
  return linhas;
}

/** A janela do jogo depois que tudo abriu. Cabe nas 30 linhas por 80 colunas de uma janela comum. */
export function painel({ telao, celular, outras, versao, colunas, linhas, logo }: Painel): string {
  const passo = (n: number, titulo: string) => `\x1b[48;5;${COR.amarelo};38;5;16;1m ${n} \x1b[0m ${forte(COR.claro, titulo)}`;
  const codigo = celular ? qr(celular) : [];
  const maisLargaDaLogo = Math.max(0, ...logo.map(largura));
  const rodape = [
    ...(outras.length ? ["", texto(COR.suave, "Os celulares não abrem? Tente também:"), ...outras.slice(0, 3).map((o) => `${forte(COR.amarelo, o.link)} ${texto(COR.suave, `(${o.rede.nome})`)}`)] : []),
    "",
    `\x1b[48;5;${COR.rosa};38;5;231;1m NÃO FECHE ESTA JANELA \x1b[0m ${texto(COR.claro, "enquanto a festa rolar.")}`,
  ];
  const recuar = (l: string) => (l ? `  ${l}` : l);

  // Janela grande, como a do Windows: a logo de verdade com o código ao lado.
  const grande = [
    ...logo.map((linha, i) => {
      const doCodigo = codigo[i - Math.floor((logo.length - codigo.length) / 2)];
      return doCodigo ? `${linha}${" ".repeat(maisLargaDaLogo - largura(linha) + 4)}${doCodigo}` : linha;
    }),
    "",
    ...[
      `${passo(1, "Olhe o telão no navegador:")}   ${forte(COR.amarelo, telao)}`,
      celular ? `${passo(2, "Aponte a câmera do celular:")}  ${forte(COR.amarelo, celular)} ${texto(COR.suave, "(no mesmo Wi-Fi)")}` : `${passo(2, "Ligue o computador ao Wi-Fi")} ${texto(COR.suave, "e abra o jogo de novo. Sem rede, os celulares não entram.")}`,
      `${passo(3, "Comece a partida pelo telão.")} ${texto(COR.suave, `Dúvidas? Clique em Ajuda, no telão.${versao ? `  ${versao}` : ""}`)}`,
      ...rodape,
    ].map(recuar),
  ];
  if (logo.length > 0 && grande.length < linhas && Math.max(...grande.map(largura)) <= colunas) return grande.join("\n");

  const instrucoes = [
    passo(1, "Olhe o telão no navegador"),
    texto(COR.suave, "    Não abriu? Digite no navegador:"),
    `    ${forte(COR.amarelo, telao)}`,
    "",
    ...(celular
      ? [
          passo(2, "Aponte a câmera do celular"),
          texto(COR.suave, "    No mesmo Wi-Fi. Ou digite nele:"),
          `    ${forte(COR.amarelo, celular)}`,
          "",
          passo(3, "Comece a partida pelo telão"),
          texto(COR.suave, "    Dúvidas? Clique em Ajuda, no telão."),
        ]
      : [
          passo(2, "Ligue o computador ao Wi-Fi"),
          texto(COR.suave, "    Sem rede, os celulares não entram."),
          texto(COR.suave, "    Depois, feche e abra o jogo de novo."),
        ]),
  ];
  const ladoALado = codigo.length > 0 && colunas >= largura(codigo[0]!) + 44;
  const topo = Math.max(0, Math.floor((codigo.length - instrucoes.length) / 2));
  const meio = ladoALado
    ? codigo.map((linha, i) => `${linha}   ${instrucoes[i - topo] ?? ""}`)
    : [...codigo, ...(codigo.length ? [""] : []), ...instrucoes];
  return [
    "",
    ...letreiro(),
    `${forte(COR.amarelo, "da Família")}${versao ? texto(COR.suave, `  ${versao}`) : ""}`,
    "",
    ...meio,
    ...rodape,
    "",
  ].map(recuar).join("\n");
}
