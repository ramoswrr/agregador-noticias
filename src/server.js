import './env.js'; // precisa ser o primeiro import
import { app } from './app.js';
import { initDb } from './db/database.js';

// Publicado sem senha, qualquer pessoa poderia alterar os dados e gastar a cota.
if (process.env.NODE_ENV === 'production' && !process.env.APP_TOKEN) {
  throw new Error('Defina a variável APP_TOKEN antes de rodar em produção');
}

initDb();

const port = process.env.PORT ?? 3000;

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Servidor em http://localhost:${port}`);
});
