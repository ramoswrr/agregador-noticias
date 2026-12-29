import { Router } from 'express';
import { listarArtigos, marcarFavorito } from '../db/artigos.js';
import { NotFoundError } from '../errors.js';
import { exigirSenha } from '../senha.js';
import { lerFiltros } from '../services/filtros.js';
import { obterResumo } from '../services/resumo.js';

export const artigosRouter = Router();

artigosRouter.get('/', (req, res) => {
  res.json(listarArtigos(lerFiltros(req.query)));
});

function lerId(valor) {
  if (!/^\d+$/.test(valor)) throw new NotFoundError('Artigo não encontrado');
  return Number(valor);
}

artigosRouter.get('/:id/resumo', exigirSenha, async (req, res) => {
  const id = lerId(req.params.id);
  res.json({ id, resumo: await obterResumo(id) });
});

function favoritar(valor) {
  return (req, res) => {
    const id = lerId(req.params.id);
    if (!marcarFavorito(id, valor)) throw new NotFoundError('Artigo não encontrado');
    res.json({ id, favorito: valor });
  };
}

artigosRouter.route('/:id/favoritar').post(favoritar(true)).delete(favoritar(false));
