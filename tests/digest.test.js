import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { criarArtigo, limparBanco, prepararBanco } from './apoio.js';

beforeAll(prepararBanco);
beforeEach(limparBanco);

const digest = (query) => request(app).get('/digest').query(query);
const data = '2026-08-19';

describe('digest', () => {
  it('traz só os artigos do dia, cada um com resumo', async () => {
    criarArtigo({ link: 'a', tema: 'economia', resumo: 'Já salvo.' });
    criarArtigo({ link: 'b', tema: 'esportes' });
    criarArtigo({ link: 'outro-dia', data_publicacao: '2026-08-18' });

    const res = await digest({ data });
    expect(res.status).toBe(200);
    expect(res.body.data).toBe(data);
    expect(res.body.artigos).toEqual([
      { titulo: 'Título', fonte: 'Alfa', tema: 'esportes', resumo: 'Resumo simulado.', link: 'b' },
      { titulo: 'Título', fonte: 'Alfa', tema: 'economia', resumo: 'Já salvo.', link: 'a' },
    ]);
    expect(globalThis.iaFalsa).toHaveBeenCalledTimes(1);
  });

  it('filtra por tema', async () => {
    criarArtigo({ link: 'a', tema: 'economia' });
    criarArtigo({ link: 'b', tema: 'esportes' });
    const { body } = await digest({ data, tema: 'economia' });
    expect(body.artigos.map((a) => a.link)).toEqual(['a']);
  });

  it('devolve lista vazia para um dia sem artigos', async () => {
    const res = await digest({ data: '2000-01-01' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: '2000-01-01', artigos: [] });
  });

  it('gera no máximo 20 resumos por chamada e completa na seguinte', async () => {
    for (let i = 0; i < 25; i++) criarArtigo();
    const semResumo = async () => (await digest({ data })).body.artigos.filter((a) => !a.resumo);
    expect(await semResumo()).toHaveLength(5);
    expect(await semResumo()).toHaveLength(0);
    expect(globalThis.iaFalsa).toHaveBeenCalledTimes(25);
  });

  it('mantém o artigo com resumo nulo quando a IA falha', async () => {
    criarArtigo();
    criarArtigo();
    globalThis.iaFalsa.mockRejectedValueOnce(new Error('falha'));
    const res = await digest({ data });
    expect(res.status).toBe(200);
    expect(res.body.artigos.map((a) => a.resumo).sort()).toEqual(['Resumo simulado.', null]);
  });

  it.each([{}, { data: '19/08/2026' }, { data, tema: 'moda' }, { data, x: '1' }])(
    'responde 422 para %o',
    async (query) => {
      expect((await digest(query)).status).toBe(422);
    },
  );
});
