import { LETRAS, letraDaBola, nomeDaBola, type Chance, type Etapa, type Veredito } from "@bingo/regras";

/** Uma brincadeira para cada bola, de 1 a 75. Bordão político só leve e dos dois lados. Curtas, para caber antes da próxima bola. */
export const BORDOES: readonly string[] = [
  // B
  "Começou a brincadeira!", "Um é pouco, dois é bom!", "Três é demais!", "É tetra! É tetra!", "É penta!",
  "Meia dúzia de pão de queijo!", "Hoje é dia de pintar o sete!", "Biscoito ou bolacha?", "Prova dos nove!", "Camisa dez da seleção!",
  "Um atrás do outro!", "Uma dúzia de brigadeiros!", "Companheiros e companheiras!", "Receba!", "Quinze anos! Olha a valsa!",
  // I
  "Olha o gás!", "Tá ok? Talquei!", "Dezoito anos! Já paga boleto!", "Quem nunca?", "Vinte vezes sem juros!",
  "Tá pago!", "Dois patinhos na lagoa!", "Partiu churrasco!", "Bateu a meta? Dobra a meta!", "É Natal! Cadê o presente?",
  "Ainda tem rabanada?", "Só mais cinco minutinhos, mãe!", "Quem deixou a luz acesa?", "Só em ano bissexto!", "Acabou o mês e o salário!",
  // N
  "Feliz Ano-Novo!", "Sorria com todos os dentes!", "Diga trinta e três!", "Segura, peão!", "Corre que o café esfriou!",
  "Três dúzias, é promoção!", "Toma um chazinho!", "Agora sim é febre!", "Corpinho de vinte!", "Quarentou! Olha a coluna!",
  "Farmou aura!", "O primo do six seven!", "Sabor energético!", "Quá, quá, quá!", "Fim do primeiro tempo!",
  // G
  "Já nos acréscimos!", "Errei, fui moleque!", "Vai que é tua!", "Bateu na trave!", "Meio século de simpatia!",
  "Que deselegante!", "O ano passou voando!", "Olha o fusca azul!", "Cadê o controle remoto?", "Alô, Brasil!",
  "Eu sou rica!", "Olha a chuva! É mentira!", "Ano da primeira Copa!", "Só um minutinho!", "Sessentou com estilo!",
  // O
  "Alô, Brasília!", "É bi! É bi!", "Foi o cachorro, eu juro!", "Tabuada do oito!", "Quem viu, viu!",
  "Meia, meia! E o par?", "Six seven!", "Passa a farofa!", "Falta um para setenta!", "É tri! Que seleção!",
  "Sorria, você está na Bahia!", "Chama o síndico!", "Bingo bom é bingo com bolo!", "Tá acabando! Ou não!", "O maior de todos!",
];
export const bordaoDaBola = (bola: number) => BORDOES[bola - 1]!;
export const numeroDaBola = (bola: number) => `Letra ${letraDaBola(bola)}. ${bola}.`;
export const fraseDaBola = (bola: number) => `${numeroDaBola(bola)} ${bordaoDaBola(bola)}`;

/** Uma fala: o texto e o nome da gravação em public/vozes. */
export interface Fala { clipe: string; texto: string }
export const falaDoNumero = (bola: number): Fala => ({ clipe: `n-${bola}`, texto: numeroDaBola(bola) });
export const falaDoBordao = (bola: number): Fala => ({ clipe: `b-${bola}`, texto: bordaoDaBola(bola) });

/** Falas dos momentos do jogo. Nenhuma cita o nome das pessoas; ele aparece só na tela. */
export const FALAS = {
  quadra: ["Primeira rodada: quadra! Quatro na mesma linha, e grita bingo!", "Vai começar! Valendo a quadra! Quatro na mesma linha!"],
  quina: ["Agora vale a quina! Cinco na mesma linha!", "Subiu o nível! É a quina! A linha inteira!"],
  l: ["Agora vale o L! A coluna B e a linha de baixo!", "Faz o L! Coluna B e a linha de baixo!"],
  cheia: ["Agora é cartela cheia! É tudo ou nada!", "Chegou a grande final! Cartela cheia!"],
  suspense: ["Atenção! Tem gente por uma!", "Eita! Falta só uma! Haja coração!", "Ninguém respira! Tem gente por uma!"],
  grito: ["Gritaram bingo! Para tudo! Vamos analisar.", "Opa, opa, opa! Bingo na área! Deixa eu ver.", "Parou, parou, parou! Será que bateu?"],
  naoBateu: ["Não bateu! Errou feio, errou rude! Segue o jogo!", "Alarme falso! Calma, respira! O jogo continua.", "Ainda não foi! Apressado come cru!"],
  ganhouQuadra: ["Quadra! Olha a sorte aí!", "Bateu a quadra! Chora não, que tem mais!"],
  ganhouQuina: ["Quina! Que fase, hein?", "Bateu a quina! Tem que manter isso, viu?"],
  ganhouL: ["Fechou! Faz o L!", "Fechou o L! Brabo demais!"],
  ganhouCheia: ["Bingo! Cartela cheia! Acabou! É campeão!", "Bingo! Cartela cheia! Zerou a vida!"],
  pausa: ["Pausa para o lanche!", "Já voltamos! Não mexe na cartela dos outros!"],
  volta: ["Voltamos! Segura a cartela!"],
  fim: ["Fim de jogo! Bora mais uma?", "Acabou, mas foi bonito! Quem quer revanche?"],
} satisfies Record<string, string[]>;
export type Momento = keyof typeof FALAS;
export const GANHOU: Record<Etapa, Momento> = { quadra: "ganhouQuadra", quina: "ganhouQuina", l: "ganhouL", cheia: "ganhouCheia" };

const usadas = new Map<Momento, number>();
/** Passa pelas opções em ordem, para não repetir a mesma piada seguida. */
export function falaDe(momento: Momento): Fala {
  const vez = usadas.get(momento) ?? 0;
  usadas.set(momento, vez + 1);
  const i = vez % FALAS[momento].length;
  return { clipe: `${momento}-${i + 1}`, texto: FALAS[momento][i]! };
}

export const juntar = (nomes: string[]) =>
  nomes.length < 2 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;

/** Por que a cartela não bateu, em palavras simples. */
export function motivo({ naoSairam, faltam }: Veredito): string {
  const falta = faltam === 1 ? "Falta 1 número" : `Faltam ${faltam} números`;
  if (naoSairam.length === 0) return falta;
  if (naoSairam.length > 3) return `${falta}. ${naoSairam.length} marcados ainda não saíram`;
  return naoSairam.length === 1 ? `${falta}. O ${naoSairam[0]} ainda não saiu` : `${falta}. ${juntar(naoSairam.map(String))} ainda não saíram`;
}

const ETAPA_POR_EXTENSO: Record<Etapa, string> = { quadra: "a quadra", quina: "a quina", l: "o L", cheia: "a cartela cheia" };

/** "na 2ª linha", "na coluna G" ou "na diagonal". */
export const lugar = (onde: NonNullable<Chance["onde"]>): string =>
  onde.tipo === "linha" ? `na ${onde.numero}ª linha` : onde.tipo === "coluna" ? `na coluna ${LETRAS[onde.numero - 1]}` : "na diagonal";

/** Diz qual número falta e onde ele está, para ninguém precisar procurar. */
export function oQueFalta(chances: Chance[], faltam: number, etapa: Etapa): string {
  const alvo = ETAPA_POR_EXTENSO[etapa];
  const [a, b] = chances;
  if (!a) return `Faltam ${faltam} para ${alvo}`;
  if (faltam > 1) return `Faltam ${faltam} para ${alvo}${chances.length === 1 && a.onde ? ` ${lugar(a.onde)}` : ""}`;
  const numeros = (c: Chance) => c.abertos.map(nomeDaBola).join(" ou ");
  if (!a.onde) return `Só falta ${numeros(a)} para ${alvo}!`;
  if (!b) return `Só falta ${numeros(a)} ${lugar(a.onde)}!`;
  // Um mesmo número pode fechar mais de um caminho: conta o que a pessoa vê piscando.
  const servem = [...new Set(chances.flatMap((c) => c.abertos))];
  if (chances.length > 2 || !b.onde) {
    return servem.length <= 2 ? `Só falta ${servem.map(nomeDaBola).join(" ou ")}!` : `Só falta 1! Serve qualquer um dos ${servem.length} que piscam`;
  }
  // Na quadra cada caminho aceita dois números: ficam só os lugares, e a cartela mostra as casas.
  if (etapa === "quadra") return lugar(a.onde) === lugar(b.onde) ? "Só falta 1 em uma das diagonais!" : `Só falta 1 ${lugar(a.onde)} ou ${lugar(b.onde)}!`;
  if (servem.length === 1) return `Só falta ${numeros(a)}: fecha ${lugar(a.onde)} e ${lugar(b.onde)}!`;
  return `Só falta ${numeros(a)} ${lugar(a.onde)} ou ${numeros(b)} ${lugar(b.onde)}!`;
}
