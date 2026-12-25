// La stessa icona può essere piena o vuota a seconda del voto.
import { Star } from 'lucide-react'

// Il voto è nel modulo genitore, che lo usa anche per abilitare la pubblicazione.
/**
 * Permette di scegliere un voto intero da uno a cinque.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {number} props.value - Voto corrente, zero prima della scelta.
 * @param {Function} props.onChange - Riceve il numero della stella premuta.
 * @returns {import('react').ReactElement}
 * @see Reviews — modulo di pubblicazione (./Reviews.jsx)
 */
export default function StarRating({ value, onChange }) {
  // type="button" evita che un clic su una stella invii il modulo.
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map(
        /**
         * Disegna un pulsante per ogni stella.
         * @param {number} n - Valore corrente.
         * @returns {import('react').ReactElement}
         * @see StarRating → map
         */
        (n) => (
          <button
            key={n}
            type="button"
            aria-label={n + ' stelle'}
            aria-pressed={value === n}
            onClick={
              /**
               * Comunica il voto scelto.
               * @returns {void}
               * @see StarRating → onClick
               */
              () => onChange(n)
            }
          >
            {/* Se il voto è 3 coloriamo le stelle 1, 2 e 3. */}
            <Star fill={n <= value ? 'currentColor' : 'none'} />
          </button>
        ),
      )}
    </div>
  )
}
