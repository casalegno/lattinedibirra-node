// Lo stato locale ricorda se il pannello dei filtri è aperto.
import { useState } from 'react'
// Le icone mantengono le stesse dimensioni grazie alle regole in style.css.
import {
  Search,
  SlidersHorizontal,
  ArrowDownUp,
  ChevronDown,
} from 'lucide-react'

// Ogni voce associa l'etichetta, il testo iniziale e il dato da leggere nella birra.
export const fields = [
  {
    name: 'Birrificio',
    placeholder: 'Tutti i birrifici',
    /**
     * Legge il nome del birrificio.
     * @param {object} b - Birra da cui estrarre il filtro.
     * @returns {string|undefined}
     * @see Filters → map e useCatalog
     */
    read: (b) => b.birrificio?.nome,
  },
  {
    name: 'Stile',
    placeholder: 'Tutti gli stili',
    /**
     * Legge lo stile della birra.
     * @param {object} b - Birra da cui estrarre il filtro.
     * @returns {string|undefined}
     * @see Filters → map e useCatalog
     */
    read: (b) => b.stile?.nome,
  },
  {
    name: 'Paese',
    placeholder: 'Tutti i Paesi',
    /**
     * Legge il paese del birrificio.
     * @param {object} b - Birra da cui estrarre il filtro.
     * @returns {string|undefined}
     * @see Filters → map e useCatalog
     */
    read: (b) => b.birrificio?.nazione,
  },
]

// I valori dei filtri sono nel genitore perché servono anche alla griglia.
/**
 * Costruisce i menu con i valori distinti presenti nelle birre.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object[]} props.beers - Catalogo completo.
 * @param {object} props.query - Ricerca, filtri e ordinamento attivi.
 * @param {Function} props.change - Aggiorna un criterio.
 * @param {Function} props.reset - Ripristina i filtri della scheda.
 * @returns {import('react').ReactElement}
 * @see Catalog (./Catalog.jsx)
 */
export default function Filters({ beers, query, change, reset }) {
  // Con la coppia restituita da useState leggiamo e aggiorniamo la visibilità.
  const [visible, setVisible] = useState(false)
  // Contiamo solo i tre menu con una scelta esplicita, escludendo ricerca e ordine.
  const active = fields.filter(
    /**
     * Identifica i filtri con un valore selezionato.
     * @param {object} field - Definizione del filtro.
     * @returns {string|undefined}
     * @see Filters → filter
     */
    (field) => query[field.name],
  ).length
  // Il frammento <> raggruppa due righe senza creare un contenitore nel DOM.
  return (
    <>
      <div className="tools">
        {/* In un input controllato value legge lo stato e onChange lo aggiorna. */}
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Cerca nel catalogo"
            placeholder="Cerca birra, birrificio o codice…"
            value={query.search}
            onChange={
              /**
               * Aggiorna la ricerca testuale.
               * @param {import('react').ChangeEvent<HTMLInputElement>} e - Evento del controllo.
               * @returns {void}
               * @see Filters → onChange
               */
              (e) => change('search', e.target.value)
            }
          />
        </label>
        <button
          className={active || visible ? 'control on' : 'control'}
          aria-expanded={visible}
          onClick={
            /**
             * Mostra o nasconde i filtri.
             * @returns {void}
             * @see Filters → onClick
             */
            () => setVisible(!visible)
          }
        >
          <SlidersHorizontal />
          Filtri {active || ''}
        </button>
        <label className="control">
          <ArrowDownUp />
          <select
            aria-label="Ordina per"
            value={query.sort}
            onChange={
              /**
               * Imposta il criterio di ordinamento.
               * @param {import('react').ChangeEvent<HTMLSelectElement>} e - Evento del controllo.
               * @returns {void}
               * @see Filters → onChange
               */
              (e) => change('sort', e.target.value)
            }
          >
            <option value="recent">Più recenti</option>
            <option value="name">Nome A–Z</option>
            <option value="abv">Gradazione ↓</option>
          </select>
          <ChevronDown />
        </label>
      </div>
      {/* && mostra i menu solo quando la condizione è vera. */}
      {visible && (
        <div className="filters">
          {fields.map(
            /**
             * Crea il selettore del filtro corrente.
             * @param {object} field - Filtro con name, placeholder, read.
             * @returns {import('react').ReactElement}
             * @see Filters → map
             */
            ({ name, placeholder, read }) => {
              // Set elimina i doppioni, ad esempio un birrificio che produce più birre.
              const values = [...new Set(beers.map(read).filter(Boolean))].sort(
                /**
                 * Ordina le etichette secondo la lingua italiana.
                 * @param {string} a - Primo termine.
                 * @param {string} b - Secondo termine.
                 * @returns {number}
                 * @see Filters → sort
                 */
                (a, b) => a.localeCompare(b, 'it'),
              )
              // key identifica stabilmente il menu e ciascuna opzione durante gli aggiornamenti.
              return (
                <select
                  key={name}
                  aria-label={name}
                  value={query[name] || ''}
                  onChange={
                    /**
                     * Aggiorna il filtro selezionato.
                     * @param {import('react').ChangeEvent<HTMLSelectElement>} e - Evento del controllo.
                     * @returns {void}
                     * @see Filters → onChange
                     */
                    (e) => change(name, e.target.value)
                  }
                >
                  <option value="">{placeholder}</option>
                  {values.map(
                    /**
                     * Mostra una delle opzioni distinte.
                     * @param {string} value - Valore scelto.
                     * @returns {import('react').ReactElement}
                     * @see Filters → map
                     */
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              )
            },
          )}
          <button onClick={reset}>Azzera filtri</button>
        </div>
      )}
    </>
  )
}
