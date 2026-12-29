import { Router } from 'express';
import { montarDigest } from '../services/digest.js';
import { lerFiltrosDigest } from '../services/filtros.js';

export const digestRouter = Router();

digestRouter.get('/', async (req, res) => {
  res.json(await montarDigest(lerFiltrosDigest(req.query)));
});
