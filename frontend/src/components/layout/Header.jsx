// Le icone sono componenti React che producono piccoli disegni SVG.
import { Hop, Library, Heart, UserRound } from 'lucide-react'

// Le props arrivano da App. Le funzioni onTab e onAccount riportano i clic al genitore.
export default function Header({ user, favorites, onTab, onAccount }) {
  // Il ternario assegna la classe selected solo alla scheda attiva.
  return (
    <header>
      <nav>
        {/* La funzione freccia rimanda il cambio di scheda al momento del clic. */}
        <button className="logo" onClick={() => onTab(false)}>
          <Hop size={33} />
          Lattine di Birra
        </button>
        <div className="tabs">
          <button
            className={!favorites ? 'selected' : ''}
            onClick={() => onTab(false)}
          >
            <Library />
            Catalogo
          </button>
          <button
            className={favorites ? 'selected' : ''}
            onClick={() => onTab(true)}
          >
            <Heart />
            Preferite
          </button>
        </div>
        {/* ?. consente di leggere username anche quando user è ancora null. */}
        <button className="access" onClick={onAccount}>
          <UserRound />
          {user?.username || 'Accedi'}
        </button>
      </nav>
    </header>
  )
}
