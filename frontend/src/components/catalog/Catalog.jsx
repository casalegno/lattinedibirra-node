// ScanBarcode apre la fotocamera, ChevronDown indica che esistono altre schede.
import { ScanBarcode, ChevronDown } from 'lucide-react'
// I controlli e la singola scheda sono indipendenti dalla struttura della pagina.
import Filters from './Filters'
import BeerCard from './BeerCard'

// App conserva lo stato comune alla barra di navigazione e al catalogo.
/**
 * Compone filtri, schede, paginazione e messaggi per un catalogo vuoto.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.catalog - Stato e comandi di useCatalog.
 * @param {object[]} props.beers - Elenco completo per i filtri.
 * @param {boolean} props.pending - Caricamento in corso.
 * @param {string} [props.error] - Errore dell’ultima lettura.
 * @param {Function} props.retry - Ripete la richiesta.
 * @param {Function} props.onScan - Apre la scansione.
 * @param {Function} props.onDetail - Apre la birra selezionata.
 * @returns {import('react').ReactElement}
 * @see App — contenuto principale (../../App.jsx)
 */
export default function Catalog({
  catalog,
  beers,
  pending,
  error,
  retry,
  onScan,
  onDetail,
}) {
  // La destrutturazione estrae solo i valori usati da questa vista.
  const {
    favorites,
    saved,
    query,
    results,
    limit,
    change,
    toggle,
    switchTab,
    more,
  } = catalog
  // Distinguiamo le preferite ancora vuote da una ricerca senza corrispondenze.
  const empty =
    favorites && !saved.length
      ? 'Usa il cuore per salvare qui le tue birre'
      : 'Nessuna birra trovata'
  // Il contatore comprende anche le schede non ancora visibili.
  return (
    <main>
      <div className="title">
        <h1>
          {favorites ? 'Le preferite' : 'Catalogo birre'}
          {!pending && !error && <small>{results.length}</small>}
        </h1>
        {/* {Cambiato il bottone da aggiungi birra a scannerizza codice} */}
        <button className="primary" onClick={onScan}>
          <ScanBarcode /> Leggi codice
        </button>
      </div>
      <Filters
        beers={beers}
        query={query}
        change={change}
        reset={
          /**
           * Azzera i filtri nella scheda attiva.
           * @returns {void}
           * @see Catalog → Filters.reset
           */
          () => switchTab(favorites)
        }
      />
      {/* slice estrae il primo gruppo. map crea una scheda per ciascun record. */}
      <section className="grid">
        {results.slice(0, limit).map(
          /**
           * Crea una scheda per ciascun risultato visibile.
           * @param {object} beer - Birra da esaminare.
           * @returns {import('react').ReactElement}
           * @see Catalog → map
           */
          (beer) => (
            <BeerCard
              key={beer.id}
              beer={beer}
              saved={saved.includes(beer.id)}
              onToggle={toggle}
              onDetail={onDetail}
            />
          ),
        )}
      </section>
      {/* L'utente può riprovare la lettura oppure rimuovere i filtri. */}
      {(pending || error || !results.length) && (
        <div className="empty">
          <h2>
            {pending
              ? 'Caricamento…'
              : error
                ? 'Catalogo non disponibile. Controlla la connessione al server.'
                : empty}
          </h2>
          {error ? (
            <button onClick={retry}>Riprova</button>
          ) : (
            !pending && (
              <button
                onClick={
                  /**
                   * Abbandona le preferite e torna al catalogo.
                   * @returns {void}
                   * @see Catalog → onClick
                   */
                  () => switchTab(false)
                }
              >
                Torna al catalogo
              </button>
            )
          )}
        </div>
      )}
      {results.length > limit && (
        <button className="more control" onClick={more}>
          Mostra altre birre <ChevronDown />
        </button>
      )}
    </main>
  )
}
