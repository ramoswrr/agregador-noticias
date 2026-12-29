import './env.js'; // precisa ser o primeiro import
import { app } from './app.js';
import { initDb } from './db/database.js';

initDb();

const port = process.env.PORT ?? 3000;

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Servidor em http://localhost:${port}`);
});
