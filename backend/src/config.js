// Le variabili già impostate dal container hanno precedenza sui valori del file .env.
require('dotenv').config({ quiet: true });
const env = process.env;
// Se manca una URL completa, ricaviamo la connessione Prisma dai parametri PostgreSQL.
if (!env.DATABASE_URL) {
  for (const key of ['PGHOST', 'PGDATABASE', 'PGUSER']) {
    if (!env[key]) throw new Error('Configurazione mancante: ' + key);
  }
  // Codifichiamo i singoli componenti per preservare caratteri come @ e / nelle credenziali.
  const encode = encodeURIComponent;
  // Per PostgreSQL locale senza password omettiamo anche il separatore dopo l'utente.
  const password = env.PGPASSWORD ? ':' + encode(env.PGPASSWORD) : '';
  env.DATABASE_URL = 'postgresql://' + encode(env.PGUSER) + password
    + '@' + env.PGHOST + ':' + (env.PGPORT || 5432) + '/' + encode(env.PGDATABASE);
}
