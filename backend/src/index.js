const app = require('./http');
const db = require('./db');
// Nginx Proxy Manager raggiunge questa porta sulla rete Docker reverse-proxy.
const server = app.listen(3000, '0.0.0.0', () => console.log('Lattine di Birra in ascolto sulla porta interna 3000'));
// Durante lo stop del container attendiamo la fine delle richieste prima di chiudere Prisma.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.$disconnect()));
}
