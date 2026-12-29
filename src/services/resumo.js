import { buscarArtigo, salvarResumo } from '../db/artigos.js';
import { AiError, NotFoundError } from '../errors.js';
import { resumirArtigo } from './gemini.js';

const emAndamento = new Map();

async function gerar(artigo) {
  let resumo;
  try {
    resumo = await resumirArtigo(artigo);
  } catch (erro) {
    console.warn(`Falha ao resumir o artigo ${artigo.id}: ${erro.message}`);
    throw new AiError();
  }
  salvarResumo(artigo.id, resumo);
  return resumo;
}

// Devolve o resumo salvo ou gera um. Pedidos simultâneos usam a mesma chamada.
export async function obterResumo(id) {
  const artigo = buscarArtigo(id);
  if (!artigo) throw new NotFoundError('Artigo não encontrado');
  if (artigo.resumo) return artigo.resumo;

  if (!emAndamento.has(id)) {
    emAndamento.set(id, gerar(artigo).finally(() => emAndamento.delete(id)));
  }
  return emAndamento.get(id);
}
