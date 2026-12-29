import { Router } from 'express';
import { inserirArtigos } from '../db/artigos.js';
import { buscarFeed } from '../services/rss.js';

export const feedsRouter = Router();

feedsRouter.post('/importar', async (req, res) => {
  const { artigos } = await buscarFeed(req.body?.url);
  res.json({ importados: inserirArtigos(artigos) });
});
