import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { criarArtigo, limparBanco, prepararBanco } from './apoio.js';

beforeAll(prepararBanco);
beforeEach(limparBanco);

const resumo = (id) => request(app).get(`/artigos/${id}/resumo`);

describe('resumo', () => {
  it('gera uma vez e depois usa o cache', async () => {
    const id = criarArtigo();
    expect((await resumo(id)).body).toEqual({ id, resumo: 'Resumo simulado.' });
    expect((await resumo(id)).body).toEqual({ id, resumo: 'Resumo simulado.' });
    expect(globalThis.iaFalsa).toHaveBeenCalledTimes(1);
  });

  it('responde 404 para artigo inexistente', async () => {
    expect((await resumo(999)).status).toBe(404);
    expect((await resumo('abc')).status).toBe(404);
    expect(globalThis.iaFalsa).not.toHaveBeenCalled();
  });

  it.each([
    ['erro da API', () => Promise.reject(new Error('falha'))],
    ['resposta incompleta', () => Promise.resolve({ status: 'incomplete', output_text: 'meio' })],
    ['resposta vazia', () => Promise.resolve({ status: 'completed', output_text: '  ' })],
  ])('responde 502 e não grava nada em caso de %s', async (_, falhar) => {
    const id = criarArtigo();
    globalThis.iaFalsa.mockImplementationOnce(falhar);
    expect((await resumo(id)).status).toBe(502);
    // A próxima chamada tenta de novo, provando que nada foi salvo.
    expect((await resumo(id)).body.resumo).toBe('Resumo simulado.');
    expect(globalThis.iaFalsa).toHaveBeenCalledTimes(2);
  });
});
