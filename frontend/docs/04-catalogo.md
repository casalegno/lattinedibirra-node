# 4 · Collegare il catalogo alle API

[Indice](README.md) · [Lezione precedente](03-backend.md) · [Lezione successiva](05-area-personale.md)

**Obiettivo.** Sostituire le tre righe di esempio con il catalogo del server mantenendo la pagina pubblica. Torna nella cartella `frontend` dell'esercizio. Lascia il backend acceso in un terminale separato.

## Passo 1 · Un solo punto per le chiamate HTTP

Crea [src/services/client.js](../src/services/client.js). Ricostruisci prima `api`, poi `all`. Nel progetto completo nello stesso file trovi anche `session` e `sendPhoto`. Se li rimandi alla tappa successiva ricordati che `api` usa `session` per le richieste autenticate.

| Espressione | Risultato |
| --- | --- |
| `api('beers', undefined, false)` | GET pubblica di una pagina. Il server restituisce 25 elementi per impostazione predefinita |
| `all('beers', false)` | GET pubbliche da 100 elementi, fino alla prima pagina incompleta |
| `all('reviews?beer_id=51')` | GET protette con filtro e paginazione. Il separatore successivo è `&` |
| `api('locations', { nome: 'Cantina' })` | POST autenticata con corpo JSON. Eseguila solo nell'ambiente di prova |

In DevTools → Rete controlla `GET /api/beers?limit=100&offset=0`. Con 201 righe le tre richieste avranno offset 0, 100 e 200. Con esattamente 100 righe serve una seconda richiesta vuota per sapere che l'elenco è finito.

## Passo 2 · Gestisci attesa, risposta ed errore

Scrivi [useRequest.js](../src/hooks/useRequest.js). `useState` conserva il risultato. `useEffect` richiama `load(parameter)` dopo il rendering e riparte quando cambiano le dipendenze. La funzione di pulizia imposta `active = false`. Quando una vecchia risposta arriva tardi viene ignorata, anche se la richiesta di rete è terminata.

**Esperimento completo.** Sostituisci l'App.jsx provvisorio della tappa 2 con questo.

```jsx
// Il contatore consente di ripetere una lettura fallita.
import { useState } from 'react'
// Il servizio riunisce le pagine della risposta.
import { all } from './services/client'
// L'hook gestisce il ciclo di vita della richiesta.
import useRequest from './hooks/useRequest'
// Ogni riga mantiene la sua foto o illustrazione.
import Can from './components/catalog/Can'

// La funzione resta la stessa tra un rendering e l'altro.
const loadBeers = () => all('beers', false)

export default function App() {
  // Aumentare il contatore fa cambiare il parametro dell'effetto.
  const [attempt, setAttempt] = useState(0)
  // data viene rinominato beers. In attesa dei dati vale un array vuoto.
  const { data: beers = [], pending, error } = useRequest(loadBeers, attempt)
  // L'uscita anticipata evita di mostrare un falso catalogo vuoto.
  if (pending) return <p>Caricamento…</p>
  // Una nuova richiesta parte solo quando l'utente decide di riprovare.
  if (error) return <button onClick={() => setAttempt(n => n + 1)}>Riprova</button>
  // Mostriamo tutte le righe per verificare il collegamento.
  return <main>
    <h1>Catalogo birre <small>{beers.length}</small></h1>
    <section className="grid">
      {beers.map(beer => <article key={beer.id}>
        <Can beer={beer} />
        <h2 className="info">{beer.nome}</h2>
      </article>)}
    </section>
  </main>
}
```

Verifica il conteggio e confrontalo con la risposta della rete. Se vedi chiamate continue, controlla di aver definito `loadBeers` fuori da `App`. Una nuova funzione a ogni rendering cambia una dipendenza di `useEffect` e può innescare altre letture.

## Passo 3 · Ricostruisci le schede e i filtri

Segui quest'ordine per avere gli import disponibili. Apri il collegamento di ciascun passaggio per leggere il file completo commentato.

1. [format.js](../src/utils/format.js) espone `abv`, `volume` e `date`. Prova il valore 0 e il valore null. Il primo deve diventare `0%`, il secondo deve sparire.
2. [BeerCard.jsx](../src/components/catalog/BeerCard.jsx) riceve `beer`, `saved`, `onToggle` e `onDetail`. Mantieni i due pulsanti separati per evitare che un clic sul cuore apra il dettaglio.
3. [Filters.jsx](../src/components/catalog/Filters.jsx) esporta anche `fields`. Ogni voce dichiara come leggere un dato. Per il Paese usa `beer.birrificio?.nazione`. `Set` elimina le ripetizioni nelle opzioni.
4. [useCatalog.js](../src/hooks/useCatalog.js) prende tutte le birre e restituisce risultati e azioni. Implementa un criterio alla volta. Prima normalizza il testo, poi escludi le righe che non rispettano i menu, infine ordina la copia prodotta da `filter`. Salva solo gli ID preferiti in `localStorage` sotto la chiave `savedBeers`.
5. [Catalog.jsx](../src/components/catalog/Catalog.jsx) collega le funzioni del passo precedente ai filtri e alle schede. `results.length` conta tutte le corrispondenze. `results.slice(0, limit)` decide quante mostrarne. «Mostra altre birre» aggiunge dodici schede già presenti in memoria.
6. [Header.jsx](../src/components/layout/Header.jsx) usa `favorites` per evidenziare la scheda attiva. Inoltra esplicitamente il booleano a `switchTab`. `onClick={switchTab}` passerebbe invece l'evento del mouse.

## Passo 4 · Unisci i componenti

**Estratto per App.jsx.** Importa `Header`, `Catalog` e `useCatalog` seguendo [App.jsx](../src/App.jsx). Nell'esperimento precedente, subito dopo `useRequest`, sostituisci le uscite anticipate e il vecchio `return` con questo blocco. Gli hook devono eseguire sempre nello stesso ordine.

```jsx
// In questa fase usiamo la console al posto delle notifiche del progetto completo.
const catalog = useCatalog(beers, console.info)
// Il frammento unisce intestazione e contenuto senza aggiungere elementi al layout.
return <>
  <Header user={null} favorites={catalog.favorites}
    onTab={value => catalog.switchTab(value)}
    onAccount={() => console.info('Accesso')} />
  <Catalog catalog={catalog} beers={beers} pending={pending} error={error}
    retry={() => setAttempt(n => n + 1)}
    onCreate={() => console.info('Nuova birra')}
    onDetail={beer => console.info(beer.nome)} />
</>
```

Seleziona «Preferite», ricarica e riapri la scheda. I cuori salvati devono restare selezionati nello stesso browser. Prova anche un nome inesistente e il pulsante di azzeramento. Quando clicchi una birra vedrai il suo nome nella console.

## Passo 5 · Dal clic al dettaglio

Ricostruisci [Dialog.jsx](../src/components/layout/Dialog.jsx) e [BeerDetail.jsx](../src/components/catalog/BeerDetail.jsx). Finché non hai scritto `Reviews`, ometti il suo import e mostra soltanto il pulsante di accesso sotto «Recensioni».

In `App` aggiungi `const [current, setCurrent] = useState(null)` vicino agli altri hook. Sostituisci il gestore che scrive in console con `onDetail={setCurrent}`. Importa i due componenti e aggiungi questo estratto dopo `Catalog`, dentro il frammento.

```jsx
{/* Quando current torna null, React rimuove la finestra dal DOM. */}
{current && (
  <Dialog title={current.nome} busy={false} onClose={() => setCurrent(null)}>
    <BeerDetail beer={current} user={null} onLogin={() => console.info('Accesso')} />
  </Dialog>
)}
```

Verifica che Escape chiuda la finestra e che restino applicati i filtri precedenti. Il visitatore legge i dati già restituiti dalla lista. Chiamare `GET /api/beers/:id` senza token produrrebbe 401.

[Completa accesso e inserimenti →](05-area-personale.md)
