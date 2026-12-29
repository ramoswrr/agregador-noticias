import { Router } from 'express';
import { listarArtigos } from '../db/artigos.js';

export const favoritosRouter = Router();

favoritosRouter.get('/', (req, res) => {
  res.json(listarArtigos({ favorito: 1 }));
});
