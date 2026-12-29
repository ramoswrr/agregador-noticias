// Roda antes de cada arquivo de teste: banco temporário e IA simulada.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, vi } from 'vitest';

const pasta = mkdtempSync(join(tmpdir(), 'noticias-teste-'));
process.env.DB_PATH = join(pasta, 'teste.db');
process.env.GEMINI_API_KEY = 'chave-falsa';
delete process.env.GEMINI_MODEL;

// Nenhum teste chega à API real: o SDK inteiro é substituído.
globalThis.iaFalsa = vi.fn();
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    interactions = { create: (...args) => globalThis.iaFalsa(...args) };
  },
}));

beforeEach(() => {
  globalThis.iaFalsa.mockReset();
  globalThis.iaFalsa.mockResolvedValue({ status: 'completed', output_text: 'Resumo simulado.' });
  // Silencia os avisos esperados nos testes de erro.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterAll(async () => {
  const { getDb } = await import('../src/db/database.js');
  getDb()?.close();
  rmSync(pasta, { recursive: true, force: true });
});
