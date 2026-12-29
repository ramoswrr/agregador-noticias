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

// Condições fixas no código; os valores entram sempre como parâmetros vinculados.
const CONDICOES = {
  tema: 'tema = @tema',
  fonte: 'fonte = @fonte COLLATE NOCASE',
  data_inicio: 'data_publicacao >= @data_inicio',
  data_fim: 'data_publicacao <= @data_fim',
  favorito: 'favorito = @favorito',
};

// Mais recentes primeiro; artigos sem data ficam no fim.
export function listarArtigos(filtros = {}) {
  const condicoes = Object.keys(filtros).map((nome) => CONDICOES[nome]);
  const where = condicoes.length ? `WHERE ${condicoes.join(' AND ')}` : '';

  return getDb()
    .prepare(
      `SELECT id, titulo, link, data_publicacao, fonte, conteudo, fonte_id, resumo, tema, favorito
         FROM artigo
         ${where}
        ORDER BY data_publicacao DESC, id DESC`,
    )
    .all(filtros)
    .map((artigo) => ({ ...artigo, favorito: Boolean(artigo.favorito) }));
}

export function listarSemTema() {
  return getDb().prepare('SELECT id, titulo, conteudo FROM artigo WHERE tema IS NULL').all();
}

export function salvarTemas(artigos) {
  const db = getDb();
  const update = db.prepare('UPDATE artigo SET tema = @tema WHERE id = @id');
  db.transaction((lista) => lista.forEach((artigo) => update.run(artigo)))(artigos);
}

export function buscarArtigo(id) {
  return getDb()
    .prepare('SELECT id, titulo, conteudo, resumo FROM artigo WHERE id = ?')
    .get(id);
}

export function salvarResumo(id, resumo) {
  getDb().prepare('UPDATE artigo SET resumo = ? WHERE id = ?').run(resumo, id);
}

// Retorna false se não existe artigo com esse id.
export function marcarFavorito(id, favorito) {
  const sql = 'UPDATE artigo SET favorito = ? WHERE id = ?';
  return getDb().prepare(sql).run(favorito ? 1 : 0, id).changes > 0;
}
