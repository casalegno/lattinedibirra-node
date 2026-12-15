// Prepariamo DATABASE_URL prima di creare il client condiviso dalle richieste HTTP.
require('./config');
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
module.exports = db;

// Gli script npm db:* passano il comando e gli eventuali argomenti a questa funzione.
async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'admin') {
    const { createUser } = require('./auth');
    console.log(await createUser(db, {
      username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD, ruolo: 'admin'
    }));
  } else if (command === 'check') {
    // Una lettura per modello verifica l'accesso anche alle tabelle vuote senza stampare dati.
    for (const model of ['beer','style','brewery','location','review','user']) {
      await db[model].findFirst();
      console.log(model, 'OK');
    }
  } else {
    // La CLI Prisma eredita la configurazione del processo e restituisce il proprio codice di uscita.
    const result = require('node:child_process').spawnSync(process.execPath,
      [require('node:path').resolve('node_modules/prisma/build/index.js'), command, ...args], { stdio: 'inherit' });
    process.exitCode = result.status ?? 1;
  }
}
// Solo l'esecuzione diretta avvia la CLI e chiude il client al termine.
if (require.main === module) main().catch(error => {
  console.error(error.code || error.issues || 'Errore database');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
