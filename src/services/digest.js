import { listarArtigos } from '../db/artigos.js';
import { AiError } from '../errors.js';
import { obterResumo } from './resumo.js';

export const MAX_NOVOS_RESUMOS = 20;
const SIMULTANEOS = 3;
const PRAZO_MS = 60_000;

// Artigos cujo resumo já falhou vão para o fim da fila, para não bloquear os demais.
const falharam = new Set();

// Gera os resumos que faltam, poucos por vez. Falhas da IA ficam com resumo nulo.
async function completarResumos(artigos) {
  const fila = artigos
    .filter((artigo) => !artigo.resumo)
    .sort((a, b) => falharam.has(a.id) - falharam.has(b.id))
    .slice(0, MAX_NOVOS_RESUMOS);
  const prazo = Date.now() + PRAZO_MS;

  async function trabalhar() {
    // Depois do prazo nenhuma chamada nova é iniciada.
    while (fila.length && Date.now() < prazo) {
      const artigo = fila.shift();
      try {
        artigo.resumo = await obterResumo(artigo.id);
        falharam.delete(artigo.id);
      } catch (erro) {
        // O motivo da falha da IA já é registrado no log por obterResumo.
        if (!(erro instanceof AiError)) throw erro;
        falharam.add(artigo.id);
      }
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
