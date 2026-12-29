import { listarArtigos } from '../db/artigos.js';
import { obterResumo } from './resumo.js';

export const MAX_NOVOS_RESUMOS = 20;
const SIMULTANEOS = 3;

// Gera os resumos que faltam, poucos por vez. Falhas ficam com resumo nulo.
async function completarResumos(artigos) {
  const fila = artigos.filter((artigo) => !artigo.resumo).slice(0, MAX_NOVOS_RESUMOS);

  async function trabalhar() {
    for (let artigo = fila.shift(); artigo; artigo = fila.shift()) {
      // O motivo da falha já é registrado no log por obterResumo.
      artigo.resumo = await obterResumo(artigo.id).catch(() => null);
    }
  }
  await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhar));
}

export async function montarDigest({ data, tema }) {
  const artigos = listarArtigos({ data_inicio: data, data_fim: data, ...(tema && { tema }) });
  await completarResumos(artigos);

  return {
    data,
    artigos: artigos.map(({ titulo, fonte, tema, resumo, link }) => ({
      titulo,
      fonte,
      tema,
      resumo,
      link,
    })),
  };
}
