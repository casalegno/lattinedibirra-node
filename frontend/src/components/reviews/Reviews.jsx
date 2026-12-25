// Lo stato locale sopravvive ai rendering finché la scheda resta aperta.
import { useState } from 'react'
// all legge tutte le pagine, api invia un singolo commento.
import { all, api } from '../../services/client'
// La data è visualizzata secondo il formato italiano.
import { date } from '../../utils/format'
// Carichiamo i commenti quando viene aperta la scheda.
import useRequest from '../../hooks/useRequest'
// La scelta del voto è separata dalla logica di pubblicazione.
import StarRating from './StarRating'

// Il filtro beer_id limita le recensioni alla birra selezionata.
/**
 * Legge tutte le pagine delle recensioni della birra.
 * @param {number} id - ID della birra da usare nel filtro beer_id.
 * @returns {Promise<object[]>}
 * @see useRequest in Reviews (../../hooks/useRequest.js)
 */
const loadReviews = (id) => all('reviews?beer_id=' + id)

/**
 * Mostra le recensioni e gestisce la pubblicazione di un nuovo giudizio.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {number} props.beerId - ID della birra.
 * @param {object} props.user - Profilo usato per identificare i propri commenti.
 * @param {boolean} props.busy - Invio in corso.
 * @param {Function} props.run - Esegue l’operazione e gestisce gli errori.
 * @param {Function} props.notify - Conferma la pubblicazione.
 * @param {Function} props.onRating - Riceve media e numero di voti.
 * @returns {import('react').ReactElement}
 * @see BeerDetail — se esiste un profilo attivo (../catalog/BeerDetail.jsx)
 */
export default function Reviews({ beerId, user, busy, run, notify, onRating }) {
  // Prima della risposta partiamo da una lista vuota.
  const { pending, error, data = [] } = useRequest(loadReviews, beerId)
  // Le nuove recensioni si aggiungono in cima senza ripetere la GET.
  const [published, setPublished] = useState([])
  // Zero indica che l'utente non ha ancora selezionato una stella.
  const [rating, setRating] = useState(0)
  // Manteniamo il testo originale mentre l'utente scrive.
  const [comment, setComment] = useState('')

  /**
   * Invia voto e commento e ricalcola la media dopo la risposta.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Invio del modulo.
   * @returns {void}
   * @see Reviews — onSubmit del form
   */
  function publish(event) {
    // Usiamo la POST asincrona evitando la navigazione del form.
    event.preventDefault()
    // In caso di errore run conserva i campi per poter riprovare.
    run(
      /**
       * Pubblica il giudizio e aggiorna la media.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da publish
       */
      async () => {
        // Il server ricava l'autore dal token. Inviamo soltanto ID della birra, voto e testo.
        const row = await api('reviews', {
          beer_id: beerId,
          voto: rating,
          commento: comment.trim(),
        })
        // Inseriamo il record confermato prima delle pubblicazioni precedenti.
        // all ha già scaricato ogni pagina. Includiamo anche i voti pubblicati in questa sessione.
        const votes = [row, ...published, ...data]
        // La somma parte da zero e ogni recensione contribuisce una sola volta.
        const total = votes.reduce(
          /**
           * Aggiunge il voto al totale parziale.
           * @param {number} sum - Somma parziale.
           * @param {object} review - Recensione corrente.
           * @returns {number}
           * @see publish → reduce
           */
          (sum, review) => sum + review.voto,
          0,
        )
        // Il genitore aggiorna contemporaneamente entrambe le viste.
        onRating({
          voto_medio: total / votes.length,
          numero_voti: votes.length,
        })
        setPublished(
          /**
           * Antepone la recensione appena creata.
           * @param {object[]} previous - Elenco prima della modifica.
           * @returns {object[]}
           * @see publish → setPublished
           */
          (previous) => [row, ...previous],
        )
        // Prepariamo le stelle per un nuovo inserimento.
        setRating(0)
        // Svuotiamo il campo solo dopo il successo della POST.
        setComment('')
        // La conferma è visibile dentro la finestra aperta.
        notify('Recensione pubblicata')
      },
    )
  }
  // Il valore di rating viene passato al figlio insieme alla funzione per aggiornarlo.
  return (
    <form onSubmit={publish}>
      <StarRating value={rating} onChange={setRating} />
      <textarea
        aria-label="Commento"
        value={comment}
        onChange={
          /**
           * Aggiorna il testo del commento.
           * @param {import('react').ChangeEvent<HTMLTextAreaElement>} e - Evento del controllo.
           * @returns {void}
           * @see Reviews → onChange
           */
          (e) => setComment(e.target.value)
        }
        placeholder="Cosa ne pensi di questa birra?"
        maxLength={10000}
        required
      />
      <button
        className="primary"
        disabled={
          busy || pending || Boolean(error) || !rating || !comment.trim()
        }
      >
        Pubblica recensione
      </button>
      {/* Lo spread unisce i nuovi commenti e quelli già presenti nel database. */}
      {[...published, ...data].map(
        /**
         * Mostra voto, data e commento della recensione.
         * @param {object} review - Recensione corrente.
         * @returns {import('react').ReactElement}
         * @see Reviews → map
         */
        (review) => (
          <div key={review.id} className="review">
            <b>{'★'.repeat(review.voto)}</b> · {date(review.created_at)}{' '}
            {review.user_id === user.id ? '· Tu' : ''}
            <p>{review.commento}</p>
          </div>
        ),
      )}
      {pending && <p>Caricamento…</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
