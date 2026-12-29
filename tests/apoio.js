import http from 'node:http';
import { tmpdir } from 'node:os';
import { DB_PATH, getDb, initDb } from '../src/db/database.js';

// Os testes apagam tabelas: nunca rodar sobre um banco fora da pasta temporária.
function exigirBancoTemporario() {
  if (!DB_PATH.startsWith(tmpdir())) {
    throw new Error(`banco de teste fora da pasta temporária: ${DB_PATH}`);
  }
}

export function prepararBanco() {
  exigirBancoTemporario();
  initDb();
}

export function limparBanco() {
  exigirBancoTemporario();
  getDb().exec('DELETE FROM artigo; DELETE FROM fonte;');
}

// Insere um artigo direto no banco e devolve o id.
export function criarArtigo(dados = {}) {
  const artigo = {
    titulo: 'Título',
    link: `http://exemplo.test/${Math.random()}`,
    data_publicacao: '2026-08-19',
    fonte: 'Alfa',
    conteudo: 'Conteúdo',
    tema: null,
    resumo: null,
    ...dados,
  };
  const { lastInsertRowid } = getDb()
    .prepare(
      `INSERT INTO artigo (titulo, link, data_publicacao, fonte, conteudo, tema, resumo)
       VALUES (@titulo, @link, @data_publicacao, @fonte, @conteudo, @tema, @resumo)`,
    )
    .run(artigo);
  return Number(lastInsertRowid);
}

export function rss(titulo, itens) {
  const corpo = itens
    .map(
      (n) =>
        `<item><title>Artigo ${n}</title><link>http://exemplo.test/${n}</link>` +
        `<pubDate>Wed, 19 Aug 2026 12:00:00 GMT</pubDate><description>Texto ${n}</description></item>`,
    )
    .join('');
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>${titulo}</title>${corpo}</channel></rss>`;
}

// Servidor local de feeds: cada caminho responde o que estiver em `paginas`.
export async function servirFeeds(paginas) {
  const server = http.createServer((req, res) => {
    const pagina = paginas[req.url];
    res.writeHead(pagina === undefined ? 500 : 200).end(pagina);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { url: (caminho) => base + caminho, fechar: () => server.close() };
}
