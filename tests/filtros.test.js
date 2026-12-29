import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { criarArtigo, limparBanco, prepararBanco } from './apoio.js';

beforeAll(prepararBanco);
beforeEach(() => {
  limparBanco();
  criarArtigo({ link: 'tec', titulo: 'Novo aplicativo', data_publicacao: '2026-01-10' });
  criarArtigo({ link: 'eco', titulo: 'Inflação sobe', data_publicacao: '2026-02-10' });
  criarArtigo({ link: 'esp', titulo: 'Gol no fim', data_publicacao: '2026-02-20', fonte: 'Beta' });
});

const links = async (query) => (await request(app).get('/artigos').query(query)).body.map((a) => a.link);

describe('classificar e filtrar', () => {
  beforeEach(() => request(app).post('/classificar'));

  it('preenche o tema uma única vez', async () => {
    const { body } = await request(app).get('/artigos');
    expect(body.map((a) => a.tema)).toEqual(['esportes', 'economia', 'tecnologia']);
    expect((await request(app).post('/classificar')).body).toEqual({ classificados: 0 });
  });

  it.each([
    [{ tema: 'economia' }, ['eco']],
    [{ fonte: 'alfa' }, ['eco', 'tec']],
    [{ data_inicio: '2026-02-10' }, ['esp', 'eco']],
    [{ data_fim: '2026-02-10' }, ['eco', 'tec']],
    [{ tema: 'economia', fonte: 'Alfa', data_inicio: '2026-02-01', data_fim: '2026-02-28' }, ['eco']],
    [{ fonte: "x' OR 1=1--" }, []],
  ])('filtra por %o', async (query, esperado) => {
    expect(await links(query)).toEqual(esperado);
  });

  it.each([
    { data_inicio: '2026-03-01', data_fim: '2026-01-01' },
    { data_inicio: '2026-02-30' },
    { tema: 'moda' },
    { desconhecido: '1' },
  ])('responde 422 para %o', async (query) => {
    expect((await request(app).get('/artigos').query(query)).status).toBe(422);
  });
});
