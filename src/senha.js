import { createHash, timingSafeEqual } from 'node:crypto';
import { HttpError } from './errors.js';

const resumir = (texto) => createHash('sha256').update(texto).digest();

// Exige "Authorization: Bearer <APP_TOKEN>". Sem APP_TOKEN (uso local), libera.
export function exigirSenha(req, res, next) {
  const senha = process.env.APP_TOKEN;
  if (!senha) return next();

  const enviada = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? '';
  // Aceita a senha como está ou codificada em URL (o navegador não envia acentos).
  const certa = [senha, encodeURIComponent(senha)].some((v) =>
    timingSafeEqual(resumir(enviada), resumir(v)),
  );
  if (!certa) {
    throw new HttpError(401, 'Senha ausente ou incorreta');
  }
  next();
}

// Toda operação que altera dados exige a senha.
export function protegerEscrita(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  exigirSenha(req, res, next);
}
