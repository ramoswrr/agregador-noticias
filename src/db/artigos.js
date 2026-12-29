import { getDb } from './database.js';

// Insere os artigos, ignorando links já existentes. Retorna quantos são novos.
// Com fonteId, também associa à fonte os artigos já salvos que não tinham uma.
export function inserirArtigos(artigos, fonteId = null) {
  const db = getDb();
  const insert = db.prepare(`
    INSERT INTO artigo (titulo, link, data_publicacao, fonte, conteudo, fonte_id)
    VALUES (@titulo, @link, @data_publicacao, @fonte, @conteudo, @fonte_id)
    ON CONFLICT (link) DO NOTHING
  `);
  const associar = db.prepare(
    'UPDATE artigo SET fonte_id = @fonte_id WHERE link = @link AND fonte_id IS NULL',
  );

  return db.transaction((lista) => {
    let novos = 0;
    for (const artigo of lista) {
      const linha = { ...artigo, fonte_id: fonteId };
      const { changes } = insert.run(linha);
      novos += changes;
      if (!changes && fonteId) associar.run({ link: linha.link, fonte_id: fonteId });
    }
    return novos;
  })(artigos);
}

// Mais recentes primeiro; artigos sem data ficam no fim.
export function listarArtigos() {
  return getDb()
    .prepare(
      `SELECT id, titulo, link, data_publicacao, fonte, conteudo, fonte_id, resumo
         FROM artigo
        ORDER BY data_publicacao DESC, id DESC`,
    )
    .all();
}

export function buscarArtigo(id) {
  return getDb()
    .prepare('SELECT id, titulo, conteudo, resumo FROM artigo WHERE id = ?')
    .get(id);
}

export function salvarResumo(id, resumo) {
  getDb().prepare('UPDATE artigo SET resumo = ? WHERE id = ?').run(resumo, id);
}
