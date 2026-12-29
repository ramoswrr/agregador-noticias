import { getDb } from './database.js';

// Insere os artigos, ignorando links já existentes. Retorna quantos são novos.
export function inserirArtigos(artigos) {
  const db = getDb();
  const insert = db.prepare(`
    INSERT INTO artigo (titulo, link, data_publicacao, fonte, conteudo)
    VALUES (@titulo, @link, @data_publicacao, @fonte, @conteudo)
    ON CONFLICT (link) DO NOTHING
  `);

  return db.transaction((lista) =>
    lista.reduce((novos, artigo) => novos + insert.run(artigo).changes, 0),
  )(artigos);
}

// Mais recentes primeiro; artigos sem data ficam no fim.
export function listarArtigos() {
  return getDb()
    .prepare(
      `SELECT id, titulo, link, data_publicacao, fonte, conteudo
         FROM artigo
        ORDER BY data_publicacao DESC, id DESC`,
    )
    .all();
}
