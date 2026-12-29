import { inserirArtigos } from '../db/artigos.js';
import { existeFonte, listarFontes } from '../db/fontes.js';
import { ValidationError } from '../errors.js';
import { buscarFeed } from './rss.js';

// Importa os artigos novos de todas as fontes, em paralelo.
export async function atualizarFontes() {
  const porFonte = await Promise.all(
    listarFontes().map(async (fonte) => {
      try {
        const { artigos } = await buscarFeed(fonte.url);
        // A fonte pode ter sido removida enquanto o feed era baixado.
        return existeFonte(fonte.id) ? inserirArtigos(artigos, fonte.id) : 0;
      } catch (erro) {
        // Um erro em uma fonte nunca interrompe as demais. Falhas de leitura do
        // feed (ValidationError) já foram registradas no log por buscarFeed.
        if (!(erro instanceof ValidationError)) {
          console.error(`Erro ao atualizar a fonte ${fonte.id}:`, erro);
        }
        return 0;
      }
    }),
  );
  return porFonte.reduce((total, novos) => total + novos, 0);
}
