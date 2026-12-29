// Roda antes de cada arquivo de teste: banco temporário e IA simulada.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, vi } from 'vitest';

const pasta = mkdtempSync(join(tmpdir(), 'noticias-teste-'));
process.env.DB_PATH = join(pasta, 'teste.db');
process.env.GEMINI_API_KEY = 'chave-falsa';
delete process.env.GEMINI_MODEL;
delete process.env.APP_TOKEN;
// Os feeds de teste são locais.
process.env.PERMITIR_REDE_INTERNA = '1';

// Rede externa bloqueada: os testes só acessam os servidores locais.
const fetchOriginal = globalThis.fetch;
globalThis.fetch = (recurso, opcoes) => {
  const { hostname } = new URL(recurso.url ?? recurso);
  if (hostname !== '127.0.0.1') {
    return Promise.reject(new Error(`rede externa bloqueada nos testes: ${hostname}`));
  }
  return fetchOriginal(recurso, opcoes);
};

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
