// Ogni icona viene importata con la lettera maiuscola per usarla nel JSX.
import { Beer, Factory, MapPin, LogOut } from 'lucide-react'

// Solo l'amministratore carica i recapiti delle richieste.
import AdminMenu from './AdminMenu'

// Le chiavi corrispondono ai nomi delle risorse delle API.
const actions = { beers: Beer, breweries: Factory, locations: MapPin }

// Utenti e amministratori possono entrambi creare voci nel catalogo.
export default function Account({ user, open, logout, labels, manage }) {
  // Object.entries trasforma ogni coppia chiave e valore in [pagina, componente].
  return (
    <div className="account">
      <p>
        {user.username} · {user.ruolo === 'admin' ? 'Amministratore' : 'Utente'}
      </p>
      {user.ruolo === 'admin' && <AdminMenu open={open} manage={manage} />}
      {Object.entries(actions).map(([page, Icon]) => (
        <button key={page} className="control" onClick={() => open(page)}>
          <Icon />
          {labels[page]}
        </button>
      ))}
      {/* La disconnessione azzera anche lo stato condiviso nel genitore. */}
      <button onClick={logout}>
        <LogOut />
        Esci
      </button>
    </div>
  )
}
