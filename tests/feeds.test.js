import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { limparBanco, prepararBanco, rss, servirFeeds } from './apoio.js';

const paginas = {};
let feeds;

beforeAll(async () => {
  prepararBanco();
  feeds = await servirFeeds(paginas);
});
beforeEach(() => {
  limparBanco();
  Object.assign(paginas, {
    '/a': rss('Fonte A', [1, 2]),
    '/b': rss('Fonte B', [3]),
    '/pagina': '<html>não é rss</html>',
  });
});
afterAll(() => feeds.fechar());

const importar = (url) => request(app).post('/feeds/importar').send({ url });
const cadastrar = (url) => request(app).post('/fontes').send({ url });
const atualizar = () => request(app).post('/atualizar');

describe('importar e listar', () => {
  it('importa o feed, lista e não duplica ao reimportar', async () => {
    expect((await importar(feeds.url('/a'))).body).toEqual({ importados: 2 });
    expect((await importar(feeds.url('/a'))).body).toEqual({ importados: 0 });

    const { body } = await request(app).get('/artigos');
    expect(body).toHaveLength(2);
    expect(body[0]).toMatchObject({ fonte: 'Fonte A', data_publicacao: '2026-08-19' });
  });

  it.each([
    ['sem url', {}],
    ['url malformada', { url: 'abc' }],
    ['protocolo não aceito', { url: 'file:///etc/passwd' }],
  ])('responde 422 para %s', async (_, corpo) => {
    const res = await request(app).post('/feeds/importar').send(corpo);
    expect(res.status).toBe(422);
    expect(res.body.erro).toEqual(expect.any(String));
  });

  it('responde 422 para JSON malformado e 404 para rota inexistente', async () => {
    const res = await request(app)
      .post('/feeds/importar')
      .set('Content-Type', 'application/json')
      .send('{ruim');
    expect(res.status).toBe(422);
    expect((await request(app).get('/nada')).status).toBe(404);
  });
});

describe('fontes e atualização', () => {
  it('cadastra, lista e remove uma fonte', async () => {
    const criada = await cadastrar(feeds.url('/a'));
    expect(criada.status).toBe(201);
    expect(criada.body.nome).toBe('Fonte A');
    expect((await request(app).get('/fontes')).body).toHaveLength(1);

    expect((await request(app).delete(`/fontes/${criada.body.id}`)).status).toBe(204);
    expect((await request(app).delete(`/fontes/${criada.body.id}`)).status).toBe(404);
  });

  it('rejeita fonte duplicada ou que não é RSS', async () => {
    await cadastrar(feeds.url('/a'));
    expect((await cadastrar(feeds.url('/a'))).status).toBe(422);
    expect((await cadastrar(feeds.url('/pagina'))).status).toBe(422);
  });

  it('atualiza sem duplicar e segue quando uma fonte está fora do ar', async () => {
    await cadastrar(feeds.url('/a'));
    await cadastrar(feeds.url('/b'));
    expect((await atualizar()).body).toEqual({ importados: 3 });
    expect((await atualizar()).body).toEqual({ importados: 0 });

    delete paginas['/b']; // passa a responder 500
    paginas['/a'] = rss('Fonte A', [1, 2, 4]);
    expect((await atualizar()).body).toEqual({ importados: 1 });
  });
});
