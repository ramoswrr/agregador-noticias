import { getDb } from './database.js';

export function inserirFonte({ nome, url }) {
  const { lastInsertRowid } = getDb()
    .prepare('INSERT INTO fonte (nome, url) VALUES (?, ?)')
    .run(nome, url);
  return { id: Number(lastInsertRowid), nome, url };
}

export function listarFontes() {
  return getDb().prepare('SELECT id, nome, url FROM fonte ORDER BY id').all();
}

export function buscarFontePorUrl(url) {
  return getDb().prepare('SELECT id, nome, url FROM fonte WHERE url = ?').get(url);
}

export function existeFonte(id) {
  return Boolean(getDb().prepare('SELECT 1 FROM fonte WHERE id = ?').get(id));
}

// Retorna false se não havia fonte com esse id.
export function removerFonte(id) {
  return getDb().prepare('DELETE FROM fonte WHERE id = ?').run(id).changes > 0;
}
