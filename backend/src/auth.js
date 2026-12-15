const crypto = require('node:crypto');
const scrypt = require('node:util').promisify(crypto.scrypt);
const { z } = require('zod');

// Login e creazione condividono le regole sul nome utente.
const username = z.string().trim().min(1).max(100);
const account = z.strictObject({
  username, password: z.string().min(12).max(256),
  ruolo: z.enum(['utente', 'admin']).optional()
});
// Le risposte API espongono solo questi campi, escludendo l'hash della password.
const publicFields = { id: true, username: true, ruolo: true, created_at: true };

async function createUser(db, input) {
  const { password, ...user } = account.parse(input);
  // Un sale casuale per account produce hash diversi anche a parità di password.
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  // Il formato scrypt$N$r$p$sale$hash conserva i parametri necessari per verificare la password.
  const password_hash = ['scrypt', 16384, 8, 1, salt.toString('hex'), hash.toString('hex')].join('$');
  return db.user.create({ data: { ...user, password_hash }, select: publicFields });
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
module.exports = { createUser, verify, publicFields, username };
