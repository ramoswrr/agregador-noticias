import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

// Fica na raiz do projeto, independente de onde o servidor é iniciado.
// A variável DB_PATH permite usar outro arquivo (os testes usam um temporário).
export const DB_PATH =
  process.env.DB_PATH || fileURLToPath(new URL('../../noticias.db', import.meta.url));

let db;

// Cria o arquivo do banco e as tabelas, se ainda não existirem.
export function initDb() {
  db = new Database(DB_PATH);
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS fonte (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      url  TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS artigo (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo          TEXT NOT NULL,
      link            TEXT NOT NULL UNIQUE,
      data_publicacao TEXT,
      fonte           TEXT NOT NULL,
      conteudo        TEXT NOT NULL DEFAULT ''
    )
  `);

  // Bancos de aulas anteriores não têm estas colunas: acrescenta sem perder dados.
  const colunas = new Set(db.pragma('table_info(artigo)').map((coluna) => coluna.name));
  if (!colunas.has('fonte_id')) {
    db.exec(
      'ALTER TABLE artigo ADD COLUMN fonte_id INTEGER REFERENCES fonte(id) ON DELETE SET NULL',
    );
  }
  if (!colunas.has('resumo')) {
    db.exec('ALTER TABLE artigo ADD COLUMN resumo TEXT');
  }
  if (!colunas.has('tema')) {
    db.exec('ALTER TABLE artigo ADD COLUMN tema TEXT');
  }
  if (!colunas.has('favorito')) {
    db.exec('ALTER TABLE artigo ADD COLUMN favorito INTEGER NOT NULL DEFAULT 0');
  }
  return db;
}

export function getDb() {
  return db;
}
