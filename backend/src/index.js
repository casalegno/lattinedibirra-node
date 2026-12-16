const app = require('./http');
const db = require('./db');
const port = process.env.PORT || 4000;
// Nginx Proxy Manager raggiunge questa porta sulla rete Docker reverse-proxy.
const server = app.listen(port, '0.0.0.0', () => console.log(`Lattine di Birra in ascolto sulla porta interna ${port}`));
// Durante lo stop del container attendiamo la fine delle richieste prima di chiudere Prisma.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.$disconnect()));
}
