# Lattine di Birra · Laboratorio di sviluppo

Vuoi capire come nasce una lattina? Apri [Dal record al disegno SVG](01-lattine-svg.md). Vuoi riscrivere il progetto? Parti dal [primo esperimento React](02-primi-passi.md). Puoi seguire le prime lezioni offline dopo aver installato le dipendenze.

![Tre lattine disegnate dal componente Can con le stesse parole e ID differenti](lattine.svg)

## Percorso di lavoro

| Tappa | Cosa costruisci | Come capisci che funziona |
| --- | --- | --- |
| [1 · Lattine SVG](01-lattine-svg.md) | Il componente che sceglie foto o illustrazione | Cambi ID e prevedi colore e motivo |
| [2 · React da zero](02-primi-passi.md) | Una pagina con tre birre locali | Scrivi nel campo e si aggiornano le schede |
| [3 · PostgreSQL e Node](03-backend.md) | Database, client Prisma, API e permessi | Ottieni il catalogo e accedi con un account di prova |
| [4 · Catalogo React](04-catalogo.md) | Letture HTTP, filtri, preferite, dettaglio | La scheda si apre senza login e i preferiti sopravvivono al ricaricamento |
| [5 · Area personale](05-area-personale.md) | Sessione, moduli, recensioni, immagini e scansione | Crei una birra e la recensisci nel database di prova |
| [6 · Verifica e pubblicazione](06-verifica.md) | Test, build e due container | La webapp risponde tramite Nginx Proxy Manager |

## Come studiare con i sorgenti

Tieni aperti due progetti separati. Usa quello funzionante come riferimento e scrivi la tua versione in una cartella di esercizio vuota. I collegamenti dei capitoli puntano alle implementazioni complete. I blocchi indicati come **esperimento** sono eseguibili nella cartella di esercizio. Gli **estratti** isolano una singola idea e vanno inseriti nel contesto indicato.

Una buona domanda da farti mentre riscrivi ogni funzione è «quali dati entrano, chi li cambia e dove vedo il risultato?». Per esempio, una recensione parte dal clic sulle stelle, entra nella richiesta HTTP come numero e torna nell'elenco con l'ID assegnato da PostgreSQL.

```text
Browser
  React → client.js → /api/... → Express → Prisma → PostgreSQL
                        │
                        ├─ POST /api/photos       → Sharp → data/foto
                        └─ POST /api/photos/scan  → Sharp → ZXing → testo
  Can.jsx → foto_path valido → GET /foto/...
          → foto assente o fallita → SVG nel browser
```

Se possiedi già un backend funzionante puoi passare dalla tappa 2 alla 4. Per gli esercizi che scrivono dati usa un ambiente di prova. Per avviare direttamente le applicazioni consulta i README del [frontend](../README.md) e del [backend](../../backend/docs/README.md).
