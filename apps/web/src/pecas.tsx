import { useEffect, useState, type ReactNode } from "react";
import {
  ETAPAS, LETRAS, PERSONAGENS, letraDaBola, linhasDaCartela, nomeDaBola, numerosDoL,
  type Cartela as TipoCartela, type Etapa, type VitoriaVisivel,
} from "@bingo/regras";
import { juntar } from "./frases.ts";
import logo from "./imagens/logo.webp";

export const Logo = () => <img className="logo" src={logo} width={960} height={588} alt="Bingo da Família" />;

export const NOME_ETAPA: Record<Etapa, string> = { quadra: "Quadra", quina: "Quina", l: "L", cheia: "Cartela cheia" };
/** Para usar no meio de uma frase: "ganhou a quina". */
export const A_ETAPA: Record<Etapa, string> = { quadra: "a quadra", quina: "a quina", l: "o L", cheia: "a cartela cheia" };

/** Uma cor para cada personagem, na ordem de PERSONAGENS, escolhida para o desenho aparecer bem. */
const CORES = ["G", "N", "I", "T", "B", "V", "O", "M"];
export const corDaPessoa = ({ personagemId }: { personagemId: number }) => `cor-${CORES[personagemId - 1]}`;
export const imagemDe = ({ personagemId }: { personagemId: number }) => `/personagens/${PERSONAGENS[personagemId - 1]!.arquivo}.webp`;

/** Tamanho em rem, para crescer junto no telão, ou qualquer medida CSS. */
export function Rosto({ de, tamanho }: { de: { personagemId: number }; tamanho: number | string }) {
  const lado = typeof tamanho === "number" ? `${tamanho}rem` : tamanho;
  return (
    <span className={`rosto ${corDaPessoa(de)}`} style={{ width: lado, height: lado }} aria-hidden>
      <img src={imagemDe(de)} alt="" />
    </span>
  );
}

export function Bola({ numero, grande }: { numero: number; grande?: boolean }) {
  const letra = letraDaBola(numero);
  return (
    <span className={`bola cor-${letra} ${grande ? "grande" : ""}`}>
      <span className="miolo">
        <small>{letra}</small>
        {numero}
      </span>
    </span>
  );
}

export function Cartela({ cartela, marcadas, destaque = [], errados = [], alvoL, faltando = [], caminho = [], leitura, pequena, aoTocar }: {
  cartela: TipoCartela;
  marcadas: ReadonlySet<number>;
  /** Números da vitória. */
  destaque?: number[];
  /** Marcados sem terem saído. */
  errados?: number[];
  /** Números que fecham a etapa: piscam. */
  faltando?: number[];
  /** Linha, coluna ou diagonal que está quase fechando; null é o centro. */
  caminho?: (number | null)[];
  /** Conferência em andamento: os já lidos e o que está sob a lupa. */
  leitura?: { vistos: number[]; agora: number | undefined };
  /** Mostra o desenho do L. */
  alvoL?: boolean;
  pequena?: boolean;
  /** Com isto, cada número vira um botão de marcar. */
  aoTocar?: (numero: number, marcado: boolean) => void;
}) {
  const l = new Set(alvoL ? numerosDoL(cartela) : []);
  const centroVence = destaque.length === 24
    || (destaque.length > 0 && linhasDaCartela(cartela).some((x) => x.includes(null) && destaque.every((n) => x.includes(n))));
  return (
    <table className={`cartela ${pequena ? "pequena" : ""}`}>
      <thead>
        <tr>{LETRAS.map((x) => <th key={x} scope="col" className={`cor-${x}`}>{x}</th>)}</tr>
      </thead>
      <tbody>
        {cartela.map((linha, i) => (
          <tr key={i}>
            {linha.map((n, c) => {
              if (n === null) return <td key={c} className={`livre marcado cor-N ${centroVence ? "vencedor" : ""} ${caminho.includes(null) ? "no-caminho" : ""}`}><span>LIVRE</span></td>;
              const marcado = marcadas.has(n);
              const classes = [`cor-${LETRAS[c]}`, marcado && "marcado", destaque.includes(n) && "vencedor", errados.includes(n) && "errado", l.has(n) && "alvo", caminho.includes(n) && "no-caminho", faltando.includes(n) && "falta-um",
                leitura && marcado && (leitura.agora === n ? "sob-lupa" : leitura.vistos.includes(n) ? "ja-lido" : "por-ler")];
              return (
                <td key={c} className={classes.filter(Boolean).join(" ")}>
                  {aoTocar
                    ? <button type="button" data-som={marcado ? "desmarcar" : "marcar"} aria-pressed={marcado} onClick={() => aoTocar(n, !marcado)}><span>{n}</span></button>
                    : <><span>{n}</span>{marcado && <i className="oculto">marcado</i>}</>}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Desenho de 5 x 5 que mostra o que está valendo. */
export function DesenhoEtapa({ etapa }: { etapa: Etapa }) {
  const acesa = (l: number, c: number) =>
    etapa === "cheia" || (etapa === "l" ? c === 0 || l === 4 : l === 1 && (etapa === "quina" || c < 4));
  return (
    <span className="desenho" aria-hidden>
      {Array.from({ length: 25 }, (_, i) => <i key={i} className={acesa(Math.floor(i / 5), i % 5) ? "acesa" : ""} />)}
    </span>
  );
}

/** Só as bolas que já saíram, separadas por letra e em ordem crescente. */
export function Historico({ sorteadas }: { sorteadas: number[] }) {
  const ultima = sorteadas.at(-1);
  return (
    <ul className="historico">
      {LETRAS.map((letra) => {
        const numeros = sorteadas.filter((n) => letraDaBola(n) === letra).sort((a, b) => a - b);
        return (
          <li key={letra}>
            <b className={`cor-${letra}`}>{letra}</b>
            <span className="numeros">
              {numeros.map((n) => (
                <span key={n} className={n === ultima ? "ultima" : ""}>
                  {n}
                  {n === ultima && <i className="oculto"> (última)</i>}
                </span>
              ))}
              {numeros.length === 0 && <small>nenhuma ainda</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export const Confete = () => (
  <div className="confete" aria-hidden>
    {Array.from({ length: 40 }, (_, i) => (
      <i key={i} className={`cor-${LETRAS[i % 5]}`} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-((i * 0.53) % 3.2)}s` }} />
    ))}
  </div>
);

/** Botão que pede um segundo toque antes de fazer algo sem volta. */
export function Confirmar({ rotulo, nome, confirmar, classe, fazer }: { rotulo: ReactNode; nome?: string; confirmar: string; classe: string; fazer: () => void }) {
  const [certeza, setCerteza] = useState(false);
  useEffect(() => {
    if (!certeza) return;
    const t = setTimeout(() => setCerteza(false), 3000);
    return () => clearTimeout(t);
  }, [certeza]);
  return (
    <button className={certeza ? "certeza" : classe} aria-label={certeza ? undefined : nome} onClick={() => {
      setCerteza(!certeza);
      if (certeza) fazer();
    }}>
      {certeza ? confirmar : rotulo}
    </button>
  );
}
