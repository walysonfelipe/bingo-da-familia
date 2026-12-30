import { networkInterfaces } from "node:os";

export interface Rede { nome: string; endereco: string }

/** Placas de VPN, WSL, Docker e máquinas virtuais: os celulares não chegam por elas. */
const VIRTUAL = /^(utun|tun|tap|bridge|br-|docker|veth|vmnet|vboxnet|virbr|zt|tailscale|wg)|vethernet|virtual|vmware|wsl|hyper-v|vpn/i;
const WIFI_OU_CABO = /^(en|eth|wl)|wi-?fi|ethernet/i;

const nota = ({ nome, endereco }: Rede) =>
  (VIRTUAL.test(nome) ? -10 : WIFI_OU_CABO.test(nome) ? 2 : 0) + (endereco.startsWith("192.168.") ? 1 : 0);

/** A rede mais provável de ser o Wi-Fi da casa vem primeiro. */
export const ordenar = (redes: Rede[]): Rede[] => redes.toSorted((a, b) => nota(b) - nota(a) || a.nome.localeCompare(b.nome));

export const redesDoComputador = (): Rede[] =>
  ordenar(
    Object.entries(networkInterfaces())
      .flatMap(([nome, ips]) => (ips ?? []).map((ip) => ({ nome, ...ip })))
      .filter((ip) => ip.family === "IPv4" && !ip.internal && !ip.address.startsWith("169.254."))
      .map(({ nome, address }) => ({ nome, endereco: address })),
  );
