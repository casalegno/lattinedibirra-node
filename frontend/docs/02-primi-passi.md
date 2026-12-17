# 2 · Il primo catalogo in React

[Indice](README.md) · [Lezione precedente](01-lattine-svg.md) · [Lezione successiva](03-backend.md)

**Obiettivo.** Mostrare tre birre con gli stessi componenti grafici dell'app e filtrare la lista senza server. Per ora il database è un array.

## Passo 1 · Prepara la cartella di esercizio

Usa Node 22.12 o successivo della serie 22, oppure Node 24, con npm. Apri un terminale nella radice di una nuova cartella vuota. I comandi sono per macOS o Linux.

```sh
mkdir -p frontend/src/components/catalog
cd frontend
```

Porta in questa nuova cartella i due manifest originali, [package.json](../package.json) e [package-lock.json](../package-lock.json). Il primo dichiara script e librerie, il secondo blocca le versioni. Scrivi `npm ci` soltanto nel nuovo frontend. Crea questi file seguendo i collegamenti ai sorgenti.

| Destinazione nell'esercizio | Cosa devi scrivere e perché |
| --- | --- |
| [index.html](../index.html) | Un elemento con `id="app"` e uno script di tipo modulo che carica `/src/main.jsx` |
| [vite.config.js](../vite.config.js) | Il plugin React e il proxy per `/api` e `/foto`. Il proxy servirà alla tappa 4 |
| [style.css](../style.css) | Riusa il foglio esistente per concentrarti su React. Cerca `.grid` e `.art` |
| [src/main.jsx](../src/main.jsx) | Importa font e CSS. Collega `createRoot` al nodo HTML e chiama `root.render(<App />)` |
| [src/components/catalog/Can.jsx](../src/components/catalog/Can.jsx) | Riporta il componente e tutta la cartella [src/components/svg](../src/components/svg/index.js) accanto a catalog |

Puoi trascrivere i file o copiarli dal progetto originale mantenendo la struttura. Per capire una riga di JSX, prova a dire a voce quale elemento dovrebbe comparire sullo schermo.

## Passo 2 · Scrivi il primo App.jsx

**Esperimento completo.** Crea `frontend/src/App.jsx` nella cartella di esercizio. Questo file è provvisorio.

```jsx
// useState conserva il testo di ricerca fra due aggiornamenti della pagina React.
import { useState } from 'react'
// Il percorso è relativo ad App.jsx.
import Can from './components/catalog/Can'

// Dati locali con la stessa struttura minima degli oggetti ricevuti dalle API.
const beers = [
  { id: 51, nome: 'Aurora Chiara', foto_path: null },
  { id: 50, nome: 'Aurora Rossa', foto_path: null },
  { id: 49, nome: 'Aurora Scura', foto_path: null },
]

// export default permette a main.jsx di importare questo componente.
export default function App() {
  // Il primo valore è il testo corrente. Il secondo è la funzione per cambiarlo.
  const [query, setQuery] = useState('')
  // Ignoriamo maiuscole e spazi prima e dopo il testo.
  const term = query.trim().toLowerCase()
  // filter produce una nuova lista e lascia intatto l'array originale.
  const results = beers.filter(beer => beer.nome.toLowerCase().includes(term))

  // JSX alterna elementi HTML ed espressioni JavaScript racchiuse tra graffe.
  return (
    <main>
      <h1>Catalogo birre <small>{results.length}</small></h1>
      {/* onChange riceve l'evento. target è l'input che ha generato la modifica. */}
      <div className="tools">
        <label className="search">
          <input type="search" aria-label="Cerca birra" value={query}
            onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      {/* key collega ciascuna scheda al suo ID anche quando cambia la lista. */}
      <section className="grid">
        {results.map(beer => (
          <article key={beer.id}>
            <Can beer={beer} />
            <h2 className="info">{beer.nome}</h2>
          </article>
        ))}
      </section>
      {results.length === 0 && <p>Nessuna birra trovata</p>}
    </main>
  )
}
```

## Passo 3 · Osserva il ciclo di aggiornamento

Esegui `npm run dev` e apri l'indirizzo stampato da Vite. Digita `rossa`. L'evento aggiorna `query`, React esegue nuovamente `App`, il filtro trova una sola riga e il browser mostra la lattina numero 050. Cancella la ricerca per rivedere le tre schede. Scrivi `prova` per controllare lo stato vuoto.

**Perché non usiamo un secondo useState per results?** Perché puoi sempre ricavare i risultati da birre e ricerca. Salvare anche una copia dei risultati richiederebbe mantenerla aggiornata dopo ogni modifica.

## Passo 4 · Impara a separare i componenti

Trasforma l'elemento `article` in una funzione `BeerCard({ beer })` che restituisce lo stesso JSX. Richiamala nel ciclo con `<BeerCard key={beer.id} beer={beer} />`. Poi sposta la funzione in un suo file, aggiungi `export default` e importa `Can` da `'./Can'`. Hai appena ottenuto la prima separazione tra elenco e scheda.

Confronta il risultato con [BeerCard.jsx](../src/components/catalog/BeerCard.jsx). Le differenze principali sono i pulsanti, le proprietà `saved`, `onToggle` e `onDetail` e le funzioni di formattazione. Le aggiungerai nella tappa 4.

Se vedi una pagina bianca controlla prima il terminale di Vite e la console del browser. Un errore `Failed to resolve import` indica spesso un nome errato o una cartella mancante. Su Linux `Can.jsx` e `can.jsx` sono nomi diversi.

[Costruisci le API →](03-backend.md) · [Usa il backend già disponibile →](04-catalogo.md)
