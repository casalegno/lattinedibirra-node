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
    read: (b) => b.birrificio?.nome,
  },
  { name: 'Stile', placeholder: 'Tutti gli stili', read: (b) => b.stile?.nome },
  {
    name: 'Paese',
    placeholder: 'Tutti i Paesi',
    read: (b) => b.birrificio?.nazione,
  },
]

// I valori dei filtri sono nel genitore perché servono anche alla griglia.
export default function Filters({ beers, query, change, reset }) {
  // Con la coppia restituita da useState leggiamo e aggiorniamo la visibilità.
  const [visible, setVisible] = useState(false)
  // Contiamo solo i tre menu con una scelta esplicita, escludendo ricerca e ordine.
  const active = fields.filter((field) => query[field.name]).length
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
            onChange={(e) => change('search', e.target.value)}
          />
        </label>
        <button
          className={active || visible ? 'control on' : 'control'}
          aria-expanded={visible}
          onClick={() => setVisible(!visible)}
        >
          <SlidersHorizontal />
          Filtri {active || ''}
        </button>
        <label className="control">
          <ArrowDownUp />
          <select
            aria-label="Ordina per"
            value={query.sort}
            onChange={(e) => change('sort', e.target.value)}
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
          {fields.map(({ name, placeholder, read }) => {
            // Set elimina i doppioni, ad esempio un birrificio che produce più birre.
            const values = [...new Set(beers.map(read).filter(Boolean))].sort(
              (a, b) => a.localeCompare(b, 'it'),
            )
            // key identifica stabilmente il menu e ciascuna opzione durante gli aggiornamenti.
            return (
              <select
                key={name}
                aria-label={name}
                value={query[name] || ''}
                onChange={(e) => change(name, e.target.value)}
              >
                <option value="">{placeholder}</option>
                {values.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            )
          })}
          <button onClick={reset}>Azzera filtri</button>
        </div>
      )}
    </>
  )
}
