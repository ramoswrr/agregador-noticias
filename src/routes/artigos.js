import { Router } from 'express';
import { listarArtigos } from '../db/artigos.js';
import { NotFoundError } from '../errors.js';
import { lerFiltros } from '../services/filtros.js';
import { obterResumo } from '../services/resumo.js';

export const artigosRouter = Router();

artigosRouter.get('/', (req, res) => {
  res.json(listarArtigos(lerFiltros(req.query)));
});

artigosRouter.get('/:id/resumo', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) throw new NotFoundError('Artigo não encontrado');
  const id = Number(req.params.id);
  res.json({ id, resumo: await obterResumo(id) });
});
