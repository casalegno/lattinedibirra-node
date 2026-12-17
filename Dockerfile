# Il target api contiene Node, Prisma e le dipendenze native per le immagini.
FROM node:22-bookworm-slim AS api
# OpenSSL serve a Prisma. I certificati permettono le connessioni TLS.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# Copiamo i manifest prima dei sorgenti per riutilizzare la cache di npm.
COPY backend/package.json backend/package-lock.json ./
COPY backend/prisma ./prisma
# Il client viene generato per Linux. Il progetto non esegue migrazioni all'avvio.
RUN npm ci --omit=dev && npm run db:generate && mkdir -p data/foto && chown -R node:node data
COPY backend/src ./src
# Il comando db:init è manuale. I dump del database restano fuori dall'immagine.
COPY backend/db/init.sql ./db/init.sql
ENV NODE_ENV=production PORT=3000
USER node
CMD ["node", "src/index.js"]

# Questo stadio compila il frontend con le dipendenze di sviluppo di Vite.
FROM node:22-bookworm-slim AS web-build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html frontend/style.css frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

# Il target web serve solo i file compilati e inoltra le richieste API.
FROM nginx:alpine AS web
COPY --from=web-build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV API_HOST=lattinedibirra-api:3000
