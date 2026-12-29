import { fileURLToPath } from 'node:url';

// Carrega o .env da raiz, se existir. Variáveis já definidas no ambiente
// (ex.: em produção) têm prioridade sobre o arquivo.
try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
