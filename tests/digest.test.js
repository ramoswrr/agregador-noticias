import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { getDb } from '../src/db/database.js';
import { criarArtigo, limparBanco, prepararBanco, rss, servirFeeds } from './apoio.js';

beforeAll(prepararBanco);
beforeEach(limparBanco);
afterEach(() => vi.restoreAllMocks());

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

  it('não deixa falhas repetidas bloquearem os demais artigos', async () => {
    for (let i = 0; i < 25; i++) criarArtigo({ titulo: i >= 5 ? 'ruim' : 'bom' });
    // Os 20 primeiros da fila sempre falham.
    globalThis.iaFalsa.mockImplementation(async ({ input }) => {
      if (input.includes('ruim')) throw new Error('conteúdo rejeitado');
      return { status: 'completed', output_text: 'ok' };
    });
    await digest({ data });
    const { body } = await digest({ data });
    expect(body.artigos.filter((a) => a.resumo)).toHaveLength(5);
  });

  it('gera no máximo 3 resumos ao mesmo tempo', async () => {
    for (let i = 0; i < 8; i++) criarArtigo();
    let ativos = 0;
    let maximo = 0;
    globalThis.iaFalsa.mockImplementation(async () => {
      maximo = Math.max(maximo, ++ativos);
      await new Promise((resolve) => setTimeout(resolve, 10));
      ativos--;
      return { status: 'completed', output_text: 'ok' };
    });
    await digest({ data });
    expect(maximo).toBe(3);
  });

  it('para de iniciar resumos depois de 60 segundos', async () => {
    for (let i = 0; i < 10; i++) criarArtigo();
    let agora = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => agora);
    globalThis.iaFalsa.mockImplementation(async () => {
      agora += 25_000;
      return { status: 'completed', output_text: 'ok' };
    });
    const res = await digest({ data });
    expect(res.status).toBe(200);
    expect(globalThis.iaFalsa.mock.calls.length).toBeLessThan(10);
  });

  it('não esconde um erro que não seja da IA', async () => {
    criarArtigo();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getDb().exec("CREATE TRIGGER falha BEFORE UPDATE ON artigo BEGIN SELECT RAISE(ABORT, 'disco'); END");
    const res = await digest({ data });
    getDb().exec('DROP TRIGGER falha');
    expect(res.status).toBe(500);
  });

  it('devolve resumos nulos sem a chave', async () => {
    criarArtigo();
    vi.stubEnv('GEMINI_API_KEY', '');
    const res = await digest({ data });
    vi.unstubAllEnvs();
    expect(res.body.artigos[0].resumo).toBeNull();
  });

  it('ignora artigo sem data e só filtra por tema o que foi classificado', async () => {
    criarArtigo({ link: 'sem-data', data_publicacao: null });
    criarArtigo({ link: 'sem-tema', titulo: 'Receita de bolo', conteudo: '' });
    expect((await digest({ data })).body.artigos).toMatchObject([{ link: 'sem-tema', tema: null }]);
    expect((await digest({ data, tema: 'outros' })).body.artigos).toEqual([]);

    await request(app).post('/classificar');
    expect((await digest({ data, tema: 'outros' })).body.artigos).toHaveLength(1);
  });

  it('funciona de ponta a ponta: importar, classificar e gerar o digest', async () => {
    const feeds = await servirFeeds({ '/a': rss('Fonte A', [1, 2]) });
    await request(app).post('/feeds/importar').send({ url: feeds.url('/a') });
    await request(app).post('/classificar');
    const { body } = await digest({ data });
    feeds.fechar();
    expect(body.artigos).toHaveLength(2);
    expect(body.artigos[0]).toMatchObject({ fonte: 'Fonte A', resumo: 'Resumo simulado.' });
  });

  it.each([
    {},
    { data: '19/08/2026' },
    { data: '2026-02-30' },
    { data: [data, data] },
    { data, tema: '' },
    { data, tema: 'moda' },
    { data, x: '1' },
  ])('responde 422 para %o', async (query) => {
    const res = await digest(query);
    expect(res.status).toBe(422);
    expect(res.body.erro).toEqual(expect.any(String));
  });
});
