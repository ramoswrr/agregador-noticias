import { Router } from 'express';
import { inserirArtigos } from '../db/artigos.js';
import { buscarArtigos } from '../services/rss.js';

export const feedsRouter = Router();

feedsRouter.post('/importar', async (req, res) => {
  const artigos = await buscarArtigos(req.body?.url);
  res.json({ importados: inserirArtigos(artigos) });
});
