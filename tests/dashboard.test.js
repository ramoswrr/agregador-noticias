import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { enderecoInterno } from '../src/services/rede.js';
import { TEMAS, classificar } from '../src/services/temas.js';
import { criarArtigo, limparBanco, prepararBanco, rss, servirFeeds } from './apoio.js';

beforeAll(prepararBanco);
beforeEach(limparBanco);
afterEach(() => vi.unstubAllEnvs());

const favoritos = async () => (await request(app).get('/favoritos')).body;

describe('favoritos', () => {
  it('favorita, lista e desfavorita', async () => {
    const id = criarArtigo();
    criarArtigo();
    expect((await request(app).post(`/artigos/${id}/favoritar`)).body).toEqual({ id, favorito: true });
    expect(await favoritos()).toMatchObject([{ id, favorito: true }]);

    await request(app).delete(`/artigos/${id}/favoritar`);
    expect(await favoritos()).toEqual([]);
  });

  it.each(['999', 'abc'])('responde 404 para o artigo %s', async (id) => {
    expect((await request(app).post(`/artigos/${id}/favoritar`)).status).toBe(404);
    expect((await request(app).delete(`/artigos/${id}/favoritar`)).status).toBe(404);
  });
});

describe('dashboard', () => {
  it.each(['/', '/dashboard'])('serve a página em %s', async (caminho) => {
    const res = await request(app).get(caminho);
    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });
});

describe('gráfico', () => {
  it('carrega o Chart.js com versão fixa, hash e liberado na CSP', async () => {
    const res = await request(app).get('/');
    const [, src] = res.text.match(/src="(https:[^"]+chart[^"]+)"/);
    expect(src).toMatch(/chart\.js@\d+\.\d+\.\d+\//);
    expect(res.text).toMatch(/integrity="sha384-[A-Za-z0-9+/=]{64}"/);
    expect(res.headers['content-security-policy']).toContain(`script-src 'self' ${src};`);
  });
});

describe('temas', () => {
  it.each([
    ['Nova espécie de macaco é descoberta', 'ciencia'],
    ['O que comer para combater a ressaca', 'saude'],
    ['As melhores séries de TV do ano', 'cultura'],
    ['Incêndio em lar de idosos', 'sociedade'],
    ['Fotógrafo flagra tubarão na bolsa de sereia', 'outros'],
  ])('classifica "%s" como %s', (titulo, tema) => {
    expect(classificar({ titulo, conteudo: '' })).toBe(tema);
  });

  it('o gráfico lista os mesmos temas do classificador', async () => {
    const { text } = await request(app).get('/dashboard.js');
    const lista = text.match(/const TEMAS = \[([^\]]+)\]/)[1];
    expect([...lista.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual([...TEMAS, 'sem tema']);
  });
});

describe('senha', () => {
  beforeEach(() => vi.stubEnv('APP_TOKEN', 'segredo'));

  it.each([
    ['post', '/fontes'],
    ['delete', '/fontes/1'],
    ['post', '/atualizar'],
    ['post', '/classificar'],
    ['post', '/feeds/importar'],
    ['post', '/artigos/1/favoritar'],
    ['delete', '/artigos/1/favoritar'],
    ['get', '/artigos/1/resumo'],
    ['get', '/ARTIGOS/1/Resumo/'],
    ['get', '/digest?data=2026-08-19'],
    ['get', '/Digest/?data=2026-08-19'],
  ])('bloqueia %s %s sem a senha certa', async (metodo, caminho) => {
    expect((await request(app)[metodo](caminho)).status).toBe(401);
    const errada = await request(app)[metodo](caminho).set('Authorization', 'Bearer errada');
    expect(errada.status).toBe(401);
    expect(globalThis.iaFalsa).not.toHaveBeenCalled();
  });

  it('libera com a senha certa e mantém a leitura aberta', async () => {
    const id = criarArtigo();
    const res = await request(app).get(`/artigos/${id}/resumo`).set('Authorization', 'Bearer segredo');
    expect(res.status).toBe(200);
    for (const caminho of ['/', '/artigos', '/fontes', '/favoritos']) {
      expect((await request(app).get(caminho)).status).toBe(200);
    }
  });
});

describe('endereços internos', () => {
  it.each(['127.0.0.1', '10.1.2.3', '192.168.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1'])(
    'bloqueia %s',
    (ip) => expect(enderecoInterno(ip)).toBe(true),
  );

  it.each(['8.8.8.8', '2606:4700:4700::1111'])('aceita %s', (ip) => {
    expect(enderecoInterno(ip)).toBe(false);
  });

  it('não lê feed local quando a rede interna não está liberada', async () => {
    const feeds = await servirFeeds({ '/a': rss('Fonte A', [1]) });
    vi.stubEnv('PERMITIR_REDE_INTERNA', '');
    const res = await request(app).post('/fontes').send({ url: feeds.url('/a') });
    feeds.fechar();
    expect(res.status).toBe(422);
  });
});
