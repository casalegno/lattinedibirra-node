// Le icone sono componenti React che producono piccoli disegni SVG.
import { Hop, Library, Heart, UserRound } from 'lucide-react'

// Le props arrivano da App. Le funzioni onTab e onAccount riportano i clic al genitore.
/**
 * Mostra le schede di navigazione e l’accesso al profilo.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object|null} props.user - Profilo attivo o null.
 * @param {boolean} props.favorites - Indica se è selezionata la scheda Preferite.
 * @param {Function} props.onTab - Riceve la scheda da attivare.
 * @param {Function} props.onAccount - Apre il menu personale o il login.
 * @returns {import('react').ReactElement}
 * @see App — barra superiore (../../App.jsx)
 */
export default function Header({ user, favorites, onTab, onAccount }) {
  // Il ternario assegna la classe selected solo alla scheda attiva.
  return (
    <header>
      <nav>
        {/* La funzione freccia rimanda il cambio di scheda al momento del clic. */}
        <button
          className="logo"
          onClick={
            /**
             * Torna al catalogo tramite il logo.
             * @returns {void}
             * @see Header → onClick
             */
            () => onTab(false)
          }
        >
          <Hop size={33} />
          Lattine di Birra
        </button>
        <div className="tabs">
          <button
            className={!favorites ? 'selected' : ''}
            onClick={
              /**
               * Mostra tutte le birre.
               * @returns {void}
               * @see Header → onClick
               */
              () => onTab(false)
            }
          >
            <Library />
            Catalogo
          </button>
          <button
            className={favorites ? 'selected' : ''}
            onClick={
              /**
               * Mostra soltanto le preferite.
               * @returns {void}
               * @see Header → onClick
               */
              () => onTab(true)
            }
          >
            <Heart />
            Preferite
          </button>
        </div>
        {/* ?. consente di leggere username anche quando user è ancora null. */}
        <button className="access" onClick={onAccount}>
          {user?.username ? <UserRound /> : 'Accedi'}
        </button>
      </nav>
    </header>
  )
}
