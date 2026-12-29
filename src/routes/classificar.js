import { Router } from 'express';
import { listarSemTema, salvarTemas } from '../db/artigos.js';
import { classificar } from '../services/temas.js';

export const classificarRouter = Router();

classificarRouter.post('/', (req, res) => {
  const artigos = listarSemTema().map((artigo) => ({ id: artigo.id, tema: classificar(artigo) }));
  salvarTemas(artigos);
  res.json({ classificados: artigos.length });
});
