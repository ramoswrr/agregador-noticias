import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';

// Caminho fixo na raiz do projeto, independente de onde o servidor é iniciado.
export const DB_PATH = fileURLToPath(new URL('../../noticias.db', import.meta.url));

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

  // Bancos criados na Aula 1 não têm a coluna: acrescenta sem perder os artigos.
  const colunas = db.pragma('table_info(artigo)');
  if (!colunas.some((coluna) => coluna.name === 'fonte_id')) {
    db.exec(
      'ALTER TABLE artigo ADD COLUMN fonte_id INTEGER REFERENCES fonte(id) ON DELETE SET NULL',
    );
  }
  return db;
}

export function getDb() {
  return db;
}
