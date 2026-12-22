const crypto = require('node:crypto');
const scrypt = require('node:util').promisify(crypto.scrypt);
const { z } = require('zod');

// Login e creazione condividono le regole sul nome utente.
const username = z.string().trim().min(1).max(100);
// Eliminiamo i separatori comuni mantenendo un eventuale + iniziale e gli zeri.
const numero = z.string().trim().max(32).transform(value => value.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{6,15}$/));
// Una richiesta pubblica non può specificare ruolo, password o ID.
const accessRequest = z.strictObject({ nome: username, numero });
// Gli utenti esistenti possono avere un numero nullo.
const account = z.strictObject({
  username, numero: numero.nullish(), password: z.string().min(12).max(256),
  ruolo: z.enum(['utente', 'admin']).optional()
});
// Le risposte API espongono solo questi campi, escludendo l'hash della password.
const publicFields = { id: true, username: true, ruolo: true, created_at: true };

// Solo le API amministrative includono il numero di telefono.
const adminFields = { ...publicFields, numero: true };
// La modifica permette di inviare solo i campi cambiati.
const changes = account.partial().refine(fields => Object.keys(fields).length > 0);

// Creazione e modifica calcolano l'hash della password con le stesse regole.
async function userData(input, schema = account) {
  // Separiamo la password per evitare di passarla in chiaro a Prisma.
  const { password, ...user } = schema.parse(input);
  // Se la password manca durante una modifica conserviamo l'hash corrente.
  if (password === undefined) return user;
  // Un sale casuale per account produce hash diversi anche a parità di password.
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  // Il formato scrypt$N$r$p$sale$hash conserva i parametri necessari per verificare la password.
  const password_hash = ['scrypt', 16384, 8, 1, salt.toString('hex'), hash.toString('hex')].join('$');
  // L'oggetto restituito contiene solo campi ammessi dal modello.
  return { ...user, password_hash };
}

// Il comando della CLI e la rotta di creazione usano lo stesso inserimento.
async function createUser(db, input) {
  // Prisma restituisce il profilo senza password_hash.
  return db.user.create({ data: await userData(input), select: adminFields });
}

async function verify(password, encoded) {
  const [type, n, r, p, salt, digest] = encoded.split('$');
  // Limitiamo il costo di scrypt prima di usare i parametri letti dal database.
  if (type !== 'scrypt' || !salt || !digest || ![16384,32768,65536].includes(+n)
      || +r !== 8 || +p !== 1) return false;
  // Per gli account storici deduciamo dal digest la codifica usata anche per il sale.
  const encoding = /^[a-f0-9]+$/i.test(digest) ? 'hex' : 'base64';
  const expected = Buffer.from(digest, encoding);
  if (expected.length < 32 || expected.length > 128) return false;
  const actual = await scrypt(password, Buffer.from(salt, encoding), expected.length,
    { N: +n, r: +r, p: +p, maxmem: 128 * 1024 ** 2 });
  // Il confronto a tempo costante evita di rivelare quanti byte coincidono.
  return crypto.timingSafeEqual(expected, actual);
}
module.exports = { adminFields, changes, userData, accessRequest, createUser, verify, publicFields, username };
