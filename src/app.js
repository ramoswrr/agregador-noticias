import express from 'express';
import { fileURLToPath } from 'node:url';
import { HttpError, NotFoundError, ValidationError } from './errors.js';
import { artigosRouter } from './routes/artigos.js';
import { atualizarRouter } from './routes/atualizar.js';
import { classificarRouter } from './routes/classificar.js';
import { digestRouter } from './routes/digest.js';
import { favoritosRouter } from './routes/favoritos.js';
import { feedsRouter } from './routes/feeds.js';
import { fontesRouter } from './routes/fontes.js';
import { exigirSenha, protegerEscrita } from './senha.js';

export const app = express();

const PUBLICO = fileURLToPath(new URL('../public', import.meta.url));

// A página só carrega arquivos do próprio servidor e o Chart.js, nesse endereço exato.
const CHART_JS = 'https://cdn.jsdelivr.net/npm/chart.js@4.6.4/dist/chart.umd.min.js';
const CSP = `default-src 'self'; script-src 'self' ${CHART_JS}; frame-ancestors 'none'`;
app.use((req, res, next) => {
  res.set('Content-Security-Policy', CSP);
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(express.static(PUBLICO));
app.get('/dashboard', (req, res) => res.sendFile('index.html', { root: PUBLICO }));

app.use(protegerEscrita);
app.use(express.json());

// As rotas das specs entram aqui, antes do 404.
app.use('/feeds', feedsRouter);
app.use('/artigos', artigosRouter);
app.use('/fontes', fontesRouter);
app.use('/atualizar', atualizarRouter);
app.use('/classificar', classificarRouter);
app.use('/digest', exigirSenha, digestRouter);
app.use('/favoritos', favoritosRouter);

app.use(() => {
  throw new NotFoundError();
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // JSON malformado no corpo é um erro de validação (422, não o 400 padrão).
  const erro =
    err.type === 'entity.parse.failed' ? new ValidationError('JSON inválido') : err;

  if (erro instanceof HttpError) {
    return res.status(erro.status).json({ erro: erro.message });
  }

  // Outros erros do body-parser (ex.: 413) mantêm o status original.
  if (erro.expose) {
    return res.status(erro.status).json({ erro: erro.message });
  }

  console.error(erro);
  res.status(500).json({ erro: 'Erro interno do servidor' });
});
