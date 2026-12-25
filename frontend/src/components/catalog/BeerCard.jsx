// Le due icone distinguono l'apertura del dettaglio dal salvataggio locale.
import { ArrowUpRight, Heart } from 'lucide-react'
// Condividiamo le regole di formattazione con la scheda completa.
import { abv, volume } from '../../utils/format'
// Can sceglie la fotografia o, in mancanza di questa, l'illustrazione.
import Can from './Can'
// Catalogo e dettaglio usano la stessa presentazione della media.
import AverageRating from '../reviews/AverageRating'

// Il genitore passa il record e due funzioni da richiamare al clic.
/**
 * Mostra una birra e separa il comando Preferita dall’apertura del dettaglio.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.beer - Birra da mostrare.
 * @param {boolean} props.saved - Presenza nelle preferite.
 * @param {Function} props.onToggle - Riceve l’ID per cambiare la preferenza.
 * @param {Function} props.onDetail - Riceve il record selezionato.
 * @returns {import('react').ReactElement}
 * @see Catalog — griglia dei risultati (./Catalog.jsx)
 */
export default function BeerCard({ beer, saved, onToggle, onDetail }) {
  // filter elimina le voci vuote, join inserisce il separatore solo fra dati presenti.
  const specs = [beer.stile?.nome, abv(beer), volume(beer)]
    .filter(Boolean)
    .join('   ·   ')
  // I pulsanti sono fratelli. Così un clic sul cuore non apre anche la scheda.
  return (
    <article>
      <button
        className="card"
        onClick={
          /**
           * Apre il dettaglio della birra.
           * @returns {void}
           * @see BeerCard → onClick
           */
          () => onDetail(beer)
        }
      >
        <Can beer={beer} />
        <div className="info">
          {/* Se la relazione è assente, usiamo un testo di riserva. */}
          <div className="eyebrow">
            {beer.birrificio?.nome || 'Birrificio non indicato'}
          </div>
          <h2>{beer.nome}</h2>
          <div className="spec">
            <span>
              {specs || 'Vedi scheda'}
              <AverageRating beer={beer} />
            </span>
            <ArrowUpRight />
          </div>
        </div>
      </button>
      {/* aria-pressed comunica la selezione anche ai lettori di schermo. */}
      <button
        className="heart"
        aria-label={'Preferita ' + beer.nome}
        aria-pressed={saved}
        onClick={
          /**
           * Inverte la preferenza per questa birra.
           * @returns {void}
           * @see BeerCard → onClick
           */
          () => onToggle(beer.id)
        }
      >
        <Heart fill={saved ? 'currentColor' : 'none'} />
      </button>
    </article>
  )
}
