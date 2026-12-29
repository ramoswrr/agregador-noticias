import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

// Faixas que não são da internet pública.
const internas = new BlockList();
for (const [rede, prefixo] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) {
  internas.addSubnet(rede, prefixo, 'ipv4');
}
for (const [rede, prefixo] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) {
  internas.addSubnet(rede, prefixo, 'ipv6');
}

export const enderecoInterno = (ip) => internas.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');

// Impede que um feed aponte para a máquina ou a rede do próprio servidor.
export async function exigirEnderecoPublico(url) {
  if (process.env.PERMITIR_REDE_INTERNA === '1') return;

  const nome = url.hostname.replace(/^\[|\]$/g, '');
  const ips = isIP(nome) ? [nome] : (await lookup(nome, { all: true })).map((r) => r.address);
  if (ips.some(enderecoInterno)) {
    throw new Error('endereço da rede interna bloqueado');
  }
}
