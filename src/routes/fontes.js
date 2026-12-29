import { Router } from 'express';
import { buscarFontePorUrl, inserirFonte, listarFontes, removerFonte } from '../db/fontes.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { buscarFeed, validarUrl } from '../services/rss.js';

export const fontesRouter = Router();

const duplicada = () => new ValidationError('Essa fonte já está cadastrada');

fontesRouter.post('/', async (req, res) => {
  // Confere a duplicidade antes de baixar o feed.
  if (buscarFontePorUrl(validarUrl(req.body?.url).href)) throw duplicada();

  const { nome, url } = await buscarFeed(req.body.url);
  try {
    res.status(201).json(inserirFonte({ nome, url }));
  } catch (erro) {
    // Outra requisição pode ter cadastrado a mesma URL durante o download.
    if (erro.code === 'SQLITE_CONSTRAINT_UNIQUE') throw duplicada();
    throw erro;
  }
});

fontesRouter.get('/', (req, res) => {
  res.json(listarFontes());
});

fontesRouter.delete('/:id', (req, res) => {
  const { id } = req.params;
  if (!/^\d+$/.test(id) || !removerFonte(Number(id))) {
    throw new NotFoundError('Fonte não encontrada');
  }
  res.status(204).end();
});
