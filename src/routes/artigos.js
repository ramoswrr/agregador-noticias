import { Router } from 'express';
import { listarArtigos } from '../db/artigos.js';

export const artigosRouter = Router();

artigosRouter.get('/', (req, res) => {
  res.json(listarArtigos());
});
