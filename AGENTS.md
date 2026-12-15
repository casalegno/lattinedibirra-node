# Lattine di Birra
- Backend Node con Prisma e PostgreSQL esterno configurato tramite ambiente. Preservare i dati esistenti, senza migrazioni automatiche all'avvio.
- Deploy Portainer o Dockhand. Nessuna porta pubblicata sull'host. Nginx Proxy Manager raggiunge lattinedibirra-api:3000 sulla rete Docker esterna reverse-proxy.
- Il volume esterno montato in /app/data contiene le future immagini in foto/. Escludere dati e segreti dall'immagine.
- Documentare le modifiche in backend/docs. Il frontend è una futura webapp separata.
