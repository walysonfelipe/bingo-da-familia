export interface Personagem {
  id: number;
  nome: string;
  /** Nome da imagem em apps/web/public/personagens, sem a extensão. */
  arquivo: string;
}

/** Os desenhos que cada pessoa escolhe ao entrar. Ninguém vem cadastrado: o nome é o que ela escrever. */
export const PERSONAGENS: readonly Personagem[] = [
  { nome: "Capivara", arquivo: "capivara" },
  { nome: "Onça", arquivo: "onca" },
  { nome: "Tucano", arquivo: "tucano" },
  { nome: "Preguiça", arquivo: "preguica" },
  { nome: "Mico-leão", arquivo: "mico" },
  { nome: "Lobo-guará", arquivo: "lobo" },
  { nome: "Arara", arquivo: "arara" },
  { nome: "Tatu", arquivo: "tatu" },
].map((p, i) => ({ id: i + 1, ...p }));
