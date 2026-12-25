// La scheda condivide l'illustrazione con la griglia del catalogo.
import Can from './Can'
// Catalogo e dettaglio usano la stessa presentazione della media.
import AverageRating from '../reviews/AverageRating'
// Le recensioni si montano solo dopo il login.
import Reviews from '../reviews/Reviews'
// Le stesse funzioni producono valori coerenti fra elenco e dettaglio.
import { abv, date, volume } from '../../utils/format'

// Il catalogo pubblico fornisce già i dati necessari per aprire la scheda.
/**
 * Presenta i dati disponibili e riserva i commenti ai profili autenticati.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.beer - Birra selezionata.
 * @param {object|null} props.user - Profilo attivo o null per un visitatore.
 * @param {Function} props.onLogin - Apre il login dalla scheda.
 * @param {boolean} props.busy - Invio in corso.
 * @param {Function} props.run - Esegue l’operazione e gestisce gli errori.
 * @param {Function} props.notify - Mostra la conferma della recensione.
 * @param {Function} props.onRating - Aggiorna la media nel catalogo e nella scheda.
 * @returns {import('react').ReactElement}
 * @see App — pagina detail (../../App.jsx)
 */
export default function BeerDetail({ beer, user, onLogin, ...actions }) {
  // Le chiavi sono le etichette da visualizzare, i valori provengono dalla birra selezionata.
  const details = {
    // Le relazioni facoltative potrebbero essere null.
    Stile: beer.stile?.nome,
    Gradazione: abv(beer),
    Formato: volume(beer),
    Colore: beer.colore,
    Paese: beer.birrificio?.nazione,
    Location: beer.location?.nome,
    Codice: beer.codice,
    // Formattiamo la data solo quando è presente.
    Acquisto: beer.data_acquisto && date(beer.data_acquisto),
    // toFixed conserva i due decimali anche per un prezzo intero.
    Prezzo:
      beer.prezzo_acquisto != null
        ? Number(beer.prezzo_acquisto).toFixed(2).replace('.', ',') + ' €'
        : '',
  }
  // Il frammento mantiene la struttura HTML originale usata dal foglio di stile.
  return (
    <>
      <Can beer={beer} />
      <p className="eyebrow">{beer.birrificio?.nome}</p>
      <h2>{beer.nome}</h2>
      <p className="description">{beer.descrizione}</p>
      {/* dt contiene il nome del dato, dd il valore. Omettiamo le righe vuote. */}
      <dl>
        {Object.entries(details).map(
          /**
           * Rende la coppia etichetta e valore solo se disponibile.
           * @param {Array} entry - Tupla con label, value.
           * @returns {import('react').ReactElement|null}
           * @see BeerDetail → map
           */
          ([label, value]) =>
            value ? (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
        )}
      </dl>
      <h3>Recensioni</h3>
      {/* Anche i visitatori vedono il riepilogo, mentre i commenti richiedono l'accesso. */}
      <AverageRating beer={beer} />
      {/* Dopo il login App riapre questa stessa birra. */}
      {user ? (
        <Reviews {...actions} beerId={beer.id} user={user} />
      ) : (
        <button className="primary" onClick={onLogin}>
          Accedi per leggere e commentare
        </button>
      )}
    </>
  )
}
