import { randomBytes, randomUUID } from "node:crypto";
import {
  PERSONAGENS, TOTAL_BOLAS, cantarBola, chaveDaCartela, conferir, criarPartida, faltam, gerarCartela,
  marcasValidas, numerosDaCartela, numerosVencedores, sortearOrdem, vencerEtapa,
  type Cartela, type Estado, type Fase, type Partida, type Pedido, type Rosto, type Velocidade, type VitoriaVisivel,
} from "@bingo/regras";

export const MAX_JOGADORES = 20;
export const MAX_TROCAS = 3;
/** O telão é o admin, o único que comanda. Usado nos comandos no lugar do id de um jogador. */
export const TELAO = "telao";
const FATOR: Record<Velocidade, number> = { devagar: 1.5, normal: 1, rapido: 0.7, manual: 1 };
/** Gritos com até esta diferença contam como simultâneos. */
export const JANELA_DO_GRITO = 1200;
const ANALISE = 4000;
/** Depois da fala, tempo para marcar o número e gritar bingo antes da próxima bola. */
export const FOLGA_DO_GRITO = 3000;
/** Se o telão não avisar que terminou de falar, o jogo segue assim mesmo. */
const LIMITE_DA_FALA = 12_000;

/** Erro com texto que pode ser mostrado ao jogador. */
export class ErroDeJogo extends Error {}

interface Jogador extends Rosto {
  id: string;
  token: string;
  cartela: Cartela;
  marcadas: Set<number>;
  /** Gritou sem ter fechado; espera a próxima bola. */
  bloqueado: boolean;
  trocas: number;
  pronto: boolean;
  conexoes: number;
  pontos: number;
}

interface Opcoes {
  aoMudar: () => void;
  endereco?: string;
  /** Multiplica todos os intervalos; menor que 1 acelera. */
  ritmo?: number;
}

/** A única sala do jogo. Tudo que decide o resultado acontece aqui. */
export class Sala {
  private jogadores: Jogador[] = [];
  private fase: Fase = "espera";
  private pausada = false;
  private velocidade: Velocidade = "normal";
  private teloes = 0;
  private ultimaBolaEm = 0;
  private partida: Partida | null = null;
  private vitorias: VitoriaVisivel[] = [];
  /** Quem gritou bingo e ainda está em análise. */
  private pedidos: Pedido[] = [];
  private gritoEm = 0;
  /** Ordem do sorteio. Nunca sai desta classe. */
  private ordem: number[] = [];
  private relogio: ReturnType<typeof setTimeout> | null = null;
  private falando = false;
  /** Antes disso a próxima bola não sai, mesmo que a fala seja curta. */
  private bolaNaoAntesDe = 0;
  private opcoes: Opcoes;

  constructor(opcoes: Opcoes) {
    this.opcoes = opcoes;
  }

  // ---- entrada e saída ----

  entrar(pedido: { nome: string; personagemId: number }): { id: string; token: string } {
    const { personagemId } = pedido;
    const nome = pedido.nome.replace(/[\p{C}\s]+/gu, " ").trim();
    const tamanho = [...nome].length;
    if (tamanho < 2 || tamanho > 16) throw new ErroDeJogo("O nome precisa ter de 2 a 16 letras.");
    if (!PERSONAGENS.some((p) => p.id === personagemId)) throw new ErroDeJogo("Escolha um personagem.");
    const mesmo = this.jogadores.find((j) => j.nome.localeCompare(nome, "pt-BR", { sensitivity: "base" }) === 0);
    if (mesmo && mesmo.conexoes > 0) throw new ErroDeJogo("Já existe alguém com esse nome.");
    if (this.ocupados().includes(personagemId)) throw new ErroDeJogo("Alguém acabou de pegar esse personagem. Escolha outro.");
    if (mesmo) {
      // Voltou por outro navegador: assume o lugar, com cartela e pontos.
      mesmo.token = novoToken();
      mesmo.personagemId = personagemId;
      return { id: mesmo.id, token: mesmo.token };
    }
    if (this.jogadores.length >= MAX_JOGADORES) throw new ErroDeJogo("A sala está cheia.");
    const novo: Jogador = {
      nome, personagemId, id: randomUUID(), token: novoToken(),
      cartela: this.cartelaNova(), marcadas: new Set(), bloqueado: false, trocas: 0, pronto: false, conexoes: 0, pontos: 0,
    };
    this.jogadores.push(novo);
    return { id: novo.id, token: novo.token };
  }

  /** Cada personagem é de uma pessoa só, até os 8 estarem em uso; daí em diante podem repetir. Quem caiu não segura o seu. */
  private ocupados(): number[] {
    const emUso = new Set(this.conectados().map((j) => j.personagemId));
    return emUso.size < PERSONAGENS.length ? [...emUso] : [];
  }

  idDoToken(token: string): string | null {
    return this.jogadores.find((j) => j.token === token)?.id ?? null;
  }

  conectar(id: string): void {
    this.exigir(id).conexoes++;
    this.opcoes.aoMudar();
  }

  desconectar(id: string): void {
    const j = this.jogadores.find((x) => x.id === id);
    if (!j) return;
    j.conexoes = Math.max(0, j.conexoes - 1);
    this.opcoes.aoMudar();
  }

  /** Sem telão ninguém comanda, então o jogo espera ele voltar. */
  ligarTelao(): void {
    this.teloes++;
    if (!this.relogio) this.agendar(1500);
    this.opcoes.aoMudar();
  }

  desligarTelao(): void {
    this.teloes = Math.max(0, this.teloes - 1);
    if (this.teloes === 0) {
      this.falando = false;
      this.pararRelogio();
    }
    this.opcoes.aoMudar();
  }

  sair(id: string): void {
    this.exigir(id);
    this.tirar(id);
  }

  remover(quem: string, alvo: string): void {
    this.exigirAdmin(quem);
    this.exigir(alvo);
    this.tirar(alvo);
  }

  private tirar(id: string): void {
    this.jogadores = this.jogadores.filter((j) => j.id !== id);
    if (this.partida && this.emJogo()) {
      const participantes = this.partida.participantes.filter((p) => p.id !== id);
      this.partida = { ...this.partida, participantes };
      this.pedidos = this.pedidos.filter((p) => p.id !== id);
      if (participantes.length === 0) this.prepararEspera();
      else if (this.fase === "conferindo" && this.pedidos.length === 0) this.voltarAoSorteio();
    }
    this.opcoes.aoMudar();
  }

  // ---- antes da partida ----

  trocarCartela(id: string): void {
    const j = this.exigir(id);
    this.exigirFase("espera");
    if (j.pronto) throw new ErroDeJogo("Desmarque Pronto para trocar de cartela.");
    if (j.trocas >= MAX_TROCAS) throw new ErroDeJogo("Você já usou todas as trocas.");
    j.cartela = this.cartelaNova();
    j.trocas++;
    this.opcoes.aoMudar();
  }

  marcarPronto(id: string, pronto: boolean): void {
    this.exigirFase("espera");
    this.exigir(id).pronto = pronto;
    this.opcoes.aoMudar();
  }

  iniciar(id: string): void {
    this.exigirAdmin(id);
    this.exigirFase("espera");
    if (this.conectados().length === 0) throw new ErroDeJogo("Ninguém entrou ainda. Aponte a câmera do celular para o código QR.");
    this.partida = criarPartida(this.conectados().map((j) => ({ id: j.id, cartela: j.cartela })));
    this.ordem = sortearOrdem();
    this.fase = "sorteando";
    this.agendar(3000);
    this.opcoes.aoMudar();
  }

  novaPartida(id: string): void {
    this.exigirAdmin(id);
    this.exigirFase("fim");
    this.prepararEspera();
    this.opcoes.aoMudar();
  }

  encerrar(id: string): void {
    this.exigirAdmin(id);
    if (!this.emJogo()) throw new ErroDeJogo("Não há partida em andamento.");
    this.prepararEspera();
    this.opcoes.aoMudar();
  }

  private prepararEspera(): void {
    this.pararRelogio();
    this.fase = "espera";
    this.pausada = false;
    this.partida = null;
    this.vitorias = [];
    this.pedidos = [];
    this.ordem = [];
    for (const j of this.jogadores) Object.assign(j, { cartela: this.cartelaNova(), marcadas: new Set(), bloqueado: false, trocas: 0, pronto: false });
  }

  // ---- durante a partida ----

  pausar(id: string, pausada: boolean): void {
    this.exigirAdmin(id);
    if (!this.emJogo()) throw new ErroDeJogo("Não há partida em andamento.");
    if (this.pausada === pausada) return;
    // Durante a análise e a comemoração, a tela já está parada.
    if (pausada && this.fase !== "sorteando") throw new ErroDeJogo("Espere mostrar quem ganhou para pausar.");
    this.pausada = pausada;
    if (pausada) this.pararRelogio();
    else this.agendar(1500);
    this.opcoes.aoMudar();
  }

  definirVelocidade(id: string, velocidade: Velocidade): void {
    this.exigirAdmin(id);
    if (this.velocidade === velocidade) return;
    this.velocidade = velocidade;
    if (this.fase === "sorteando") this.agendar(1500);
    this.opcoes.aoMudar();
  }

  /** A próxima bola espera a voz terminar e mais uma folga para alguém gritar bingo. */
  definirFala(id: string, falando: boolean): void {
    this.exigirAdmin(id);
    if (this.falando === falando) return;
    this.falando = falando;
    if (this.fase !== "sorteando") return;
    const resta = (this.bolaNaoAntesDe - Date.now()) / (this.opcoes.ritmo ?? 1);
    this.agendar(Math.max(resta, falando ? 0 : FOLGA_DO_GRITO * FATOR[this.velocidade]));
  }

  proximaBola(id: string): void {
    this.exigirAdmin(id);
    // Toques repetidos ou atrasados são ignorados para não soltar duas bolas.
    if (this.fase !== "sorteando" || this.pausada || this.velocidade !== "manual") return;
    if (Date.now() - this.ultimaBolaEm < 1200) return;
    this.avancar();
  }

  marcar(id: string, numero: number, marcado: boolean): void {
    const j = this.exigirParticipante(id);
    if (!numerosDaCartela(j.cartela).includes(numero)) throw new ErroDeJogo("Esse número não está na sua cartela.");
    if (marcado) j.marcadas.add(numero);
    else j.marcadas.delete(numero);
    this.opcoes.aoMudar();
  }

  /** O primeiro grito para o sorteio; os que chegam quase juntos entram na mesma análise. */
  gritarBingo(id: string): void {
    const j = this.exigirParticipante(id);
    if (this.pedidos.some((p) => p.id === id)) return;
    if (this.fase === "conferindo") {
      const aberta = this.pedidos.every((p) => p.veredito === null) && Date.now() - this.gritoEm <= JANELA_DO_GRITO;
      if (!aberta) throw new ErroDeJogo("Alguém gritou primeiro. Espere a análise.");
    } else {
      this.exigirFase("sorteando");
      const { sorteadas } = this.partida!;
      if (this.pausada) throw new ErroDeJogo("A partida está pausada.");
      if (this.teloes === 0) throw new ErroDeJogo("Espere o telão voltar.");
      if (sorteadas.length === 0) throw new ErroDeJogo("Espere sair a primeira bola.");
      if (j.bloqueado) throw new ErroDeJogo("Espere a próxima bola para gritar de novo.");
      this.fase = "conferindo";
      this.gritoEm = Date.now();
      this.agendar(ANALISE);
    }
    this.pedidos = [...this.pedidos, { id, ...this.rosto(j), cartela: j.cartela, marcadas: [...j.marcadas], veredito: null }];
    this.opcoes.aoMudar();
  }

  private avancar(): void {
    const partida = this.partida!;
    if (this.fase === "comemorando") {
      if (partida.etapa !== null) return this.voltarAoSorteio();
      this.fase = "fim";
      return this.opcoes.aoMudar();
    }
    if (this.fase === "conferindo") {
      if (this.pedidos.some((p) => p.veredito === null)) return this.analisar();
      const certos = this.pedidos.filter((p) => p.veredito!.bateu);
      return certos.length > 0 ? this.comemorar(certos) : this.voltarAoSorteio();
    }
    if (partida.sorteadas.length === TOTAL_BOLAS) return;

    this.falando = false;
    this.partida = cantarBola(partida, this.ordem[partida.sorteadas.length]!);
    this.ultimaBolaEm = Date.now();
    for (const j of this.jogadores) j.bloqueado = false;
    this.agendar(this.intervalo() * FATOR[this.velocidade]);
    this.opcoes.aoMudar();
  }

  private analisar(): void {
    const { etapa, sorteadas } = this.partida!;
    this.pedidos = this.pedidos.map((p) => ({ ...p, veredito: conferir(p.cartela, p.marcadas, sorteadas, etapa!) }));
    const errados = this.pedidos.filter((p) => !p.veredito!.bateu);
    // Depois da última bola não há próxima para esperar.
    if (sorteadas.length < TOTAL_BOLAS) for (const j of this.jogadores) if (errados.some((p) => p.id === j.id)) j.bloqueado = true;
    this.agendar(errados.length > 0 ? 5000 : 1800);
    this.opcoes.aoMudar();
  }

  private comemorar(certos: Pedido[]): void {
    const { etapa, sorteadas } = this.partida!;
    this.partida = vencerEtapa(this.partida!, certos.map((p) => p.id));
    const v = this.partida.vitorias.at(-1)!;
    this.vitorias.push({
      etapa: v.etapa, bola: v.bola, pontos: v.pontos,
      ganhadores: certos.map(({ veredito: _, ...p }) => {
        const validas = marcasValidas(p.marcadas, sorteadas);
        return { ...p, marcadas: [...validas], numeros: numerosVencedores(p.cartela, validas, etapa!) };
      }),
    });
    for (const j of this.jogadores) {
      if (v.jogadorIds.includes(j.id)) j.pontos += v.pontos;
      j.bloqueado = false;
    }
    this.pedidos = [];
    this.fase = "comemorando";
    // Tempo para o carrossel passar por todos os ganhadores.
    this.agendar(Math.max(7000, 3500 * certos.length + 1500));
    this.opcoes.aoMudar();
  }

  private voltarAoSorteio(): void {
    this.pedidos = [];
    this.fase = "sorteando";
    this.agendar(3000);
    this.opcoes.aoMudar();
  }

  /** Ritmo do documento de Level Design, com tempo para achar e marcar o número. */
  private intervalo(): number {
    const { etapa, participantes, sorteadas } = this.partida!;
    if (etapa === "quadra" || etapa === "quina") return 4500;
    const marcadas = new Set(sorteadas);
    if (participantes.some((p) => faltam(p.cartela, marcadas, etapa!) === 1)) return 5500;
    return etapa === "l" ? 4000 : 4500;
  }

  private agendar(ms: number): void {
    this.pararRelogio();
    if (!this.emJogo() || this.pausada || this.teloes === 0) return;
    if (this.fase === "sorteando" && (this.velocidade === "manual" || this.partida!.sorteadas.length === TOTAL_BOLAS)) return;
    const ritmo = this.opcoes.ritmo ?? 1;
    if (this.fase === "sorteando") {
      this.bolaNaoAntesDe = Date.now() + ms * ritmo;
      if (this.falando) ms = Math.max(ms, LIMITE_DA_FALA);
    }
    this.relogio = setTimeout(() => this.avancar(), ms * ritmo);
  }

  private pararRelogio(): void {
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = null;
  }

  // ---- o que cada celular vê ----

  estadoPara(id: string | null): Estado {
    const eu = this.jogadores.find((j) => j.id === id);
    const sorteadas = this.partida?.sorteadas ?? [];
    const etapa = this.partida?.etapa ?? null;
    const participa = (jid: string) => this.partida?.participantes.some((p) => p.id === jid) ?? false;
    return {
      tipo: "estado",
      euId: eu?.id ?? null,
      fase: this.fase,
      pausada: this.pausada,
      velocidade: this.velocidade,
      comando: id === TELAO,
      temTelao: this.teloes > 0,
      etapa,
      sorteadas,
      vitorias: this.vitorias,
      jogadores: this.jogadores.map((j) => ({
        id: j.id, ...this.rosto(j),
        conectado: j.conexoes > 0,
        pronto: j.pronto,
        jogando: participa(j.id),
        pontos: j.pontos,
        faltam: etapa && participa(j.id) ? faltam(j.cartela, marcasValidas(j.marcadas, sorteadas), etapa) : null,
      })),
      ocupados: this.ocupados(),
      cartela: eu && (this.fase === "espera" || participa(eu.id)) ? eu.cartela : null,
      marcadas: [...(eu?.marcadas ?? [])],
      bloqueado: eu?.bloqueado ?? false,
      pedidos: this.pedidos,
      trocasRestantes: MAX_TROCAS - (eu?.trocas ?? 0),
      endereco: this.opcoes.endereco ?? "",
    };
  }

  private rosto({ nome, personagemId }: Jogador): Rosto {
    return { nome, personagemId };
  }

  // ---- apoio ----

  private emJogo = () => this.fase === "sorteando" || this.fase === "conferindo" || this.fase === "comemorando";
  private conectados = () => this.jogadores.filter((j) => j.conexoes > 0);

  private cartelaNova(): Cartela {
    const usadas = new Set(this.jogadores.map((j) => chaveDaCartela(j.cartela)));
    let cartela: Cartela;
    do cartela = gerarCartela();
    while (usadas.has(chaveDaCartela(cartela)));
    return cartela;
  }

  private exigir(id: string): Jogador {
    const j = this.jogadores.find((x) => x.id === id);
    if (!j) throw new ErroDeJogo("Você não está mais na sala.");
    return j;
  }

  private exigirParticipante(id: string): Jogador {
    const j = this.exigir(id);
    if (!this.emJogo()) throw new ErroDeJogo("Agora não dá para fazer isso.");
    if (!this.partida!.participantes.some((p) => p.id === id)) throw new ErroDeJogo("Você entra na próxima partida.");
    return j;
  }

  private exigirAdmin(id: string): void {
    if (id !== TELAO) throw new ErroDeJogo("Só o telão comanda o jogo.");
  }

  private exigirFase(fase: Fase): void {
    if (this.fase !== fase) throw new ErroDeJogo("Agora não dá para fazer isso.");
  }
}

const novoToken = () => randomBytes(24).toString("base64url");
