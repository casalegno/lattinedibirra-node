// L'icona è decorativa. Il valore resta leggibile anche senza la stella.
import { Star } from 'lucide-react'

// Formattiamo solo in fase di visualizzazione, mantenendo la precisione della media originale.
const decimal = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

// Il componente riceve i dati della birra e non espone comandi per cambiare il voto.
/**
 * Formatta media e conteggio in sola lettura.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.beer - Birra con voto_medio e numero_voti.
 * @returns {import('react').ReactElement}
 * @see BeerCard (../catalog/BeerCard.jsx)
 * @see BeerDetail (../catalog/BeerDetail.jsx)
 */
export default function AverageRating({ beer }) {
  // Gli alias rendono più brevi i nomi usati nel testo.
  const { voto_medio: average, numero_voti: count } = beer
  // Una birra senza recensioni non ha ancora un punteggio.
  if (!count || average == null)
    return <span className="average">Nessun voto</span>
  // Il singolare rende naturale anche la prima votazione.
  const votes = count === 1 ? '1 voto' : count + ' voti'
  // Uno span può stare anche dentro il pulsante che apre la scheda.
  return (
    <span className="average">
      <Star aria-hidden="true" fill="currentColor" />
      {decimal.format(average)}/5 · {votes}
    </span>
  )
}
