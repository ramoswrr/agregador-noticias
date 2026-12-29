import { Router } from 'express';
import { atualizarFontes } from '../services/atualizar.js';

export const atualizarRouter = Router();

atualizarRouter.post('/', async (req, res) => {
  res.json({ importados: await atualizarFontes() });
});
