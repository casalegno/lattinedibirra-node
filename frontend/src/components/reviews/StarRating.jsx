// La stessa icona può essere piena o vuota a seconda del voto.
import { Star } from 'lucide-react'

// Il voto è nel modulo genitore, che lo usa anche per abilitare la pubblicazione.
export default function StarRating({ value, onChange }) {
  // type="button" evita che un clic su una stella invii il modulo.
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={n + ' stelle'}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
        >
          {/* Se il voto è 3 coloriamo le stelle 1, 2 e 3. */}
          <Star fill={n <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  )
}
