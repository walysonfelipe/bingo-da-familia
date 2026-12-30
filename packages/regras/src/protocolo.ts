import type { Cartela } from "./cartela.ts";
import type { Etapa, Veredito } from "./partida.ts";

/** Mensagens trocadas entre o celular e o servidor. */
export type DoCliente =
  | { tipo: "ola"; token: string | null; telao?: boolean }
  | { tipo: "entrar"; nome: string; personagemId: number }
  | { tipo: "trocarCartela" }
  | { tipo: "pronto"; pronto: boolean }
  | { tipo: "iniciar" }
  | { tipo: "pausar" }
  | { tipo: "continuar" }
  | { tipo: "novaPartida" }
  | { tipo: "encerrar" }
  | { tipo: "proximaBola" }
  | { tipo: "marcar"; numero: number; marcado: boolean }
  | { tipo: "bingo" }
  /** O telão avisa quando começa e quando termina de falar. */
  | { tipo: "fala"; falando: boolean }
  | { tipo: "velocidade"; velocidade: Velocidade }
  | { tipo: "remover"; jogadorId: string }
  | { tipo: "sair" }
  /** O telão pede para o Windows deixar os celulares entrarem. */
  | { tipo: "liberar" };

export type DoServidor =
  | Estado
  | { tipo: "token"; token: string }
  | { tipo: "erro"; mensagem: string };

export const VELOCIDADES = ["devagar", "normal", "rapido", "manual"] as const;
/** No manual, cada bola sai quando o admin manda. */
export type Velocidade = (typeof VELOCIDADES)[number];

/** conferindo: alguém gritou bingo e a cartela está em análise. */
export type Fase = "espera" | "sorteando" | "conferindo" | "comemorando" | "fim";

export interface Rosto {
  nome: string;
  /** O id do desenho escolhido, em PERSONAGENS. */
  personagemId: number;
}

export interface JogadorVisivel extends Rosto {
  id: string;
  conectado: boolean;
  pronto: boolean;
  jogando: boolean;
  pontos: number;
  /** Quantos números faltam para a etapa atual, contando só o que o jogador já marcou. */
  faltam: number | null;
}

export interface VitoriaVisivel {
  etapa: Etapa;
  bola: number;
  pontos: number;
  ganhadores: (Rosto & { id: string; cartela: Cartela; numeros: number[]; marcadas: number[] })[];
}

/** Um grito de bingo, com a cartela como estava na hora. */
export interface Pedido extends Rosto {
  id: string;
  cartela: Cartela;
  marcadas: number[];
  /** null enquanto a análise não termina. */
  veredito: Veredito | null;
}

/** Para o telão explicar o que fazer quando os celulares não abrem. */
export interface Ajuda {
  windows: boolean;
  /** Algum outro aparelho já alcançou este computador. */
  chegou: boolean;
  liberacao: "nao" | "esperando" | "feita" | "falhou";
  /** Endereços das outras redes do computador. */
  outros: string[];
}

export interface Estado {
  tipo: "estado";
  euId: string | null;
  fase: Fase;
  pausada: boolean;
  velocidade: Velocidade;
  /** Só o telão do computador do jogo comanda; nenhum jogador pode. */
  comando: boolean;
  /** Sem telão aberto, o jogo fica parado. */
  temTelao: boolean;
  etapa: Etapa | null;
  sorteadas: number[];
  vitorias: VitoriaVisivel[];
  jogadores: JogadorVisivel[];
  cartela: Cartela | null;
  /** Números que este jogador marcou. */
  marcadas: number[];
  /** O último grito não bateu: só na próxima bola pode gritar de novo. */
  bloqueado: boolean;
  /** Quem gritou bingo e está sendo conferido. */
  pedidos: Pedido[];
  trocasRestantes: number;
  /** Endereço para os outros celulares. */
  endereco: string;
  /** Só para o telão que comanda. */
  ajuda?: Ajuda;
}
