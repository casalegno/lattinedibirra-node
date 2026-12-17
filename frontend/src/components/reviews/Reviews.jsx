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
const loadReviews = (id) => all('reviews?beer_id=' + id)

export default function Reviews({ beerId, user, busy, run, notify, onRating }) {
  // Prima della risposta partiamo da una lista vuota.
  const { pending, error, data = [] } = useRequest(loadReviews, beerId)
  // Le nuove recensioni si aggiungono in cima senza ripetere la GET.
  const [published, setPublished] = useState([])
  // Zero indica che l'utente non ha ancora selezionato una stella.
  const [rating, setRating] = useState(0)
  // Manteniamo il testo originale mentre l'utente scrive.
  const [comment, setComment] = useState('')

  function publish(event) {
    // Usiamo la POST asincrona evitando la navigazione del form.
    event.preventDefault()
    // In caso di errore run conserva i campi per poter riprovare.
    run(async () => {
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
      const total = votes.reduce((sum, review) => sum + review.voto, 0)
      // Il genitore aggiorna contemporaneamente entrambe le viste.
      onRating({ voto_medio: total / votes.length, numero_voti: votes.length })
      setPublished((previous) => [row, ...previous])
      // Prepariamo le stelle per un nuovo inserimento.
      setRating(0)
      // Svuotiamo il campo solo dopo il successo della POST.
      setComment('')
      // La conferma è visibile dentro la finestra aperta.
      notify('Recensione pubblicata')
    })
  }
  // Il valore di rating viene passato al figlio insieme alla funzione per aggiornarlo.
  return (
    <form onSubmit={publish}>
      <StarRating value={rating} onChange={setRating} />
      <textarea
        aria-label="Commento"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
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
      {[...published, ...data].map((review) => (
        <div key={review.id} className="review">
          <b>{'★'.repeat(review.voto)}</b> · {date(review.created_at)}{' '}
          {review.user_id === user.id ? '· Tu' : ''}
          <p>{review.commento}</p>
        </div>
      ))}
      {pending && <p>Caricamento…</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
