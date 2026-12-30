import {
  AmbientLight, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Quaternion, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector3, WebGLRenderer,
} from "three";
import { letraDaBola, TOTAL_BOLAS } from "@bingo/regras";

const RAIO = 2;
const BOLA = 0.27;
export const FONTE_BOLA = '600 66px "Fredoka Variable"';

/** Lê uma cor da paleta em estilo.css. */
const cor = (nome: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${nome}`).trim();
/** Onde a bola sorteada para, de frente para todos. */
const FRENTE = new Vector3(0, -1.15, 3);
const ESCALA_FRENTE = 3.1;

interface Bolinha {
  numero: number;
  malha: Mesh;
  vel: Vector3;
}

function pintar(numero: number): CanvasTexture {
  const tela = document.createElement("canvas");
  tela.width = 768;
  tela.height = 384;
  const c = tela.getContext("2d")!;
  c.scale(1.5, 1.5);
  const letra = letraDaBola(numero);
  const corDaLetra = cor(letra);
  c.fillStyle = corDaLetra;
  c.fillRect(0, 0, 512, 256);
  c.textAlign = "center";
  c.textBaseline = "middle";
  // Um rótulo de cada lado da bola.
  for (const x of [128, 384]) {
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(x, 128, 62, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = corDaLetra;
    c.font = FONTE_BOLA.replace("66px", "32px");
    c.fillText(letra, x, 92);
    c.fillStyle = cor("tinta");
    c.font = FONTE_BOLA;
    c.fillText(String(numero), x, 142);
  }
  const t = new CanvasTexture(tela);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Globo com as 75 bolas. Só mostra o resultado; quem sorteia é o servidor. */
export class Globo {
  private render: WebGLRenderer;
  private cena = new Scene();
  private camera = new PerspectiveCamera(36, 1, 0.1, 50);
  private gaiola = new Group();
  private bolas: Bolinha[] = [];
  private fora = new Set<number>();
  private atual: number | null = null;
  private girando = false;
  private forca = 0;
  private antes = 0;
  private observador: ResizeObserver;
  private caixa: HTMLElement;

  constructor(caixa: HTMLElement) {
    this.caixa = caixa;
    this.render = new WebGLRenderer({ antialias: true, alpha: true });
    this.render.setPixelRatio(Math.min(devicePixelRatio, 2));
    caixa.append(this.render.domElement);
    this.camera.position.set(0, 0.4, 9.6);
    this.camera.lookAt(0, -0.15, 0);

    this.cena.add(new AmbientLight("#ffffff", 1.7));
    const sol = new DirectionalLight("#fff4dc", 2.4);
    sol.position.set(3, 6, 7);
    this.cena.add(sol);
    this.montarGaiola();

    const esfera = new SphereGeometry(BOLA, 32, 20);
    for (let n = 1; n <= TOTAL_BOLAS; n++) {
      const malha = new Mesh(esfera, new MeshStandardMaterial({ map: pintar(n), roughness: 0.35 }));
      malha.position.randomDirection().multiplyScalar(Math.random() * (RAIO - BOLA));
      malha.quaternion.random();
      this.cena.add(malha);
      this.bolas.push({ numero: n, malha, vel: new Vector3() });
    }

    this.observador = new ResizeObserver(() => this.ajustar());
    this.observador.observe(caixa);
    this.ajustar();
    this.render.setAnimationLoop((t) => this.quadro(t));
  }

  definir(sorteadas: number[], girando: boolean): void {
    this.fora = new Set(sorteadas);
    this.atual = sorteadas.at(-1) ?? null;
    this.girando = girando;
    for (const b of this.bolas) {
      if (this.fora.has(b.numero) || b.malha.scale.x === 1) continue;
      // Partida nova: a bola volta para dentro.
      b.malha.scale.setScalar(1);
      b.malha.visible = true;
      b.malha.position.set(Math.random() - 0.5, 1, Math.random() - 0.5);
      b.vel.set(0, 0, 0);
    }
  }

  destruir(): void {
    this.render.setAnimationLoop(null);
    this.observador.disconnect();
    this.cena.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    });
    this.render.dispose();
    this.render.domElement.remove();
  }

  private montarGaiola(): void {
    const ouro = new MeshStandardMaterial({ color: cor("destaque"), metalness: 0.55, roughness: 0.35 });
    const aro = new TorusGeometry(RAIO + 0.06, 0.022, 8, 96);
    for (let i = 0; i < 6; i++) {
      const m = new Mesh(aro, ouro);
      m.rotation.y = (i * Math.PI) / 6;
      this.gaiola.add(m);
    }
    for (const x of [-1.25, 0, 1.25]) {
      const m = new Mesh(new TorusGeometry(Math.sqrt((RAIO + 0.06) ** 2 - x * x), 0.022, 8, 96), ouro);
      m.rotation.x = Math.PI / 2;
      m.position.y = x;
      this.gaiola.add(m);
    }
    // Eixo na horizontal, como num globo de bingo.
    this.gaiola.rotation.z = Math.PI / 2;
    const vidro = new Mesh(
      new SphereGeometry(RAIO + 0.03, 48, 32),
      new MeshBasicMaterial({ color: new Color(cor("claro")), transparent: true, opacity: 0.07, depthWrite: false }),
    );
    this.cena.add(this.gaiola, vidro);
    for (const lado of [-1, 1]) {
      const perna = new Mesh(new CylinderGeometry(0.07, 0.09, 2.7, 16), ouro);
      perna.position.set(lado * (RAIO + 0.22), -1.3, 0);
      const eixo = new Mesh(new CylinderGeometry(0.09, 0.09, 0.4, 16), ouro);
      eixo.rotation.z = Math.PI / 2;
      eixo.position.set(lado * (RAIO + 0.18), 0, 0);
      this.cena.add(perna, eixo);
    }
    const base = new Mesh(new CylinderGeometry(2.6, 2.7, 0.16, 64), new MeshStandardMaterial({ color: cor("painel"), roughness: 0.7 }));
    base.position.y = -2.7;
    base.scale.z = 0.5;
    this.cena.add(base);
  }

  private ajustar(): void {
    const { clientWidth: l, clientHeight: a } = this.caixa;
    if (!l || !a) return;
    this.render.setSize(l, a);
    this.camera.aspect = l / a;
    // Mantém o globo inteiro visível também em telas estreitas.
    this.camera.fov = l / a > 0.95 ? 36 : (2 * Math.atan(Math.tan((18 * Math.PI) / 180) * (0.95 / (l / a))) * 180) / Math.PI;
    this.camera.updateProjectionMatrix();
  }

  private quadro(t: number): void {
    const dt = Math.min((t - this.antes) / 1000, 1 / 30);
    this.antes = t;
    if (dt <= 0) return;
    this.forca += ((this.girando ? 1 : 0) - this.forca) * Math.min(1, dt * 1.5);
    this.gaiola.rotateY(dt * 1.6 * this.forca);
    this.mover(dt / 2);
    this.mover(dt / 2);
    this.mostrarSorteadas(dt);
    this.render.render(this.cena, this.camera);
  }

  private mover(dt: number): void {
    const dentro = this.bolas.filter((b) => !this.fora.has(b.numero));
    const eixo = new Vector3();
    const giro = new Quaternion();
    for (const { malha, vel } of dentro) {
      const p = malha.position;
      vel.y -= 7 * dt;
      // O giro do globo arrasta as bolas para trás e para cima.
      vel.y += -p.z * 7 * this.forca * dt;
      vel.z += p.y * 7 * this.forca * dt;
      if (this.forca > 0.2 && p.y < -0.8 && Math.random() < dt * 2.2)
        vel.add(new Vector3((Math.random() - 0.5) * 3, 5 + Math.random() * 2.5, (Math.random() - 0.5) * 3));
      vel.multiplyScalar(1 - 0.5 * dt);
      p.addScaledVector(vel, dt);

      const d = p.length();
      if (d > RAIO - BOLA) {
        const n = p.clone().divideScalar(d);
        p.copy(n).multiplyScalar(RAIO - BOLA);
        const v = vel.dot(n);
        if (v > 0) vel.addScaledVector(n, -1.45 * v);
      }
      const rapidez = vel.length();
      if (rapidez > 0.15) {
        eixo.set(vel.z, 0, -vel.x);
        if (eixo.lengthSq() > 1e-6) malha.quaternion.premultiply(giro.setFromAxisAngle(eixo.normalize(), (rapidez * dt) / BOLA / 2));
      }
    }
    const n = new Vector3();
    for (let i = 0; i < dentro.length; i++) {
      for (let j = i + 1; j < dentro.length; j++) {
        const a = dentro[i]!;
        const b = dentro[j]!;
        n.subVectors(b.malha.position, a.malha.position);
        const d = n.length();
        if (d >= BOLA * 2 || d === 0) continue;
        n.divideScalar(d);
        const sobra = (BOLA * 2 - d) / 2;
        a.malha.position.addScaledVector(n, -sobra);
        b.malha.position.addScaledVector(n, sobra);
        const v = b.vel.dot(n) - a.vel.dot(n);
        if (v < 0) {
          a.vel.addScaledVector(n, v * 0.85);
          b.vel.addScaledVector(n, -v * 0.85);
        }
      }
    }
  }

  private mostrarSorteadas(dt: number): void {
    const passo = 1 - Math.exp(-dt * 7);
    const reto = new Quaternion();
    for (const { numero, malha } of this.bolas) {
      if (!this.fora.has(numero) || !malha.visible) continue;
      if (numero === this.atual) {
        malha.position.lerp(FRENTE, passo);
        malha.quaternion.slerp(reto, passo);
        malha.scale.setScalar(malha.scale.x + (ESCALA_FRENTE - malha.scale.x) * passo);
      } else {
        // A bola anterior desce e some.
        malha.position.y -= dt * 7;
        malha.scale.setScalar(Math.max(0.01, malha.scale.x - dt * 5));
        malha.visible = malha.scale.x > 0.02;
      }
    }
  }
}
