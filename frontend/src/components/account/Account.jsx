// Ogni icona viene importata con la lettera maiuscola per usarla nel JSX.
import { Beer, Factory, MapPin, LogOut } from 'lucide-react'

// Solo l'amministratore carica i recapiti delle richieste.
import AdminMenu from './AdminMenu'

// Le chiavi corrispondono ai nomi delle risorse delle API.
// Le voci amministrative aprono un selettore con lo stesso stile di Gestione utenti.
const management = {
  'edit-location': MapPin,
  'edit-brewery': Factory,
  'manage-beers': Beer,
}
// Gli utenti ordinari conservano i collegamenti diretti alla creazione.
const actions = { beers: Beer, breweries: Factory, locations: MapPin }

// Utenti e amministratori possono entrambi creare voci nel catalogo.
/**
 * Mostra il menu adatto al ruolo e il pulsante di uscita.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.user - Profilo autenticato.
 * @param {Function} props.open - Apre la pagina scelta.
 * @param {Function} props.logout - Termina la sessione.
 * @param {Record<string,string>} props.labels - Testi dei pulsanti per pagina.
 * @param {Function} props.manage - Apre una richiesta o un utente.
 * @returns {import('react').ReactElement}
 * @see App — pagina account (../../App.jsx)
 */
export default function Account({ user, open, logout, labels, manage }) {
  // Scegliamo un solo gruppo di azioni per evitare pulsanti duplicati.
  const menu = user.ruolo === 'admin' ? management : actions
  // Object.entries trasforma ogni coppia chiave e valore in [pagina, componente].
  return (
    <div className="account">
      <p>
        {user.username} · {user.ruolo === 'admin' ? 'Amministratore' : 'Utente'}
      </p>
      {user.ruolo === 'admin' && <AdminMenu open={open} manage={manage} />}
      {Object.entries(menu).map(
        /**
         * Crea il pulsante associato alla pagina del menu.
         * @param {Array} entry - Tupla con page, Icon.
         * @returns {import('react').ReactElement}
         * @see Account → map
         */
        ([page, Icon]) => (
          <button
            key={page}
            className="control"
            onClick={
              /**
               * Apre la voce selezionata.
               * @returns {void}
               * @see Account → onClick
               */
              () => open(page)
            }
          >
            <Icon />
            {labels[page]}
          </button>
        ),
      )}
      {/* La disconnessione azzera anche lo stato condiviso nel genitore. */}
      <button onClick={logout}>
        <LogOut />
        Esci
      </button>
    </div>
  )
}
