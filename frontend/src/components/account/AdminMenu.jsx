// Le icone distinguono le richieste in attesa dall'elenco degli account.
import { Bell, Users, Pencil } from 'lucide-react'
// useRequest avvia il caricamento quando si apre la finestra.
import useRequest from '../../hooks/useRequest'
// all legge anche le pagine successive alla prima.
import { all } from '../../services/client'
// La data aiuta a distinguere richieste con lo stesso nome.
import { date } from '../../utils/format'

// Le funzioni esterne mantengono lo stesso riferimento a ogni rendering.
const requests = () => all('access-requests')
const users = () => all('users')

/**
 * Account monta AdminMenu solo per gli amministratori. Ogni apertura rilegge le richieste.
 * @param {object} props - open cambia pagina, manage apre la singola richiesta.
 * @returns {import('react').ReactElement} Avvisi cliccabili e pulsante utenti.
 */
export default function AdminMenu({ open, manage }) {
  // In assenza di risultati non mostriamo avvisi.
  const { data = [], error, pending } = useRequest(requests)
  return (
    <>
      {pending && <small>Controllo richieste…</small>}
      {error && <p role="alert">Richieste non disponibili. {error}</p>}
      {data.length > 0 && (
        <section className="requests" aria-label="Richieste di accesso">
          <strong>
            <Bell /> Richieste di accesso ({data.length})
          </strong>
          {/* Ogni pulsante apre direttamente la registrazione precompilata. */}
          {data.map((row) => (
            <button key={row.id} onClick={() => manage('approve', row)}>
              <span>
                {row.nome}
                <small>{row.numero}</small>
              </span>
              <small>{date(row.created_at)}</small>
            </button>
          ))}
        </section>
      )}
      <button className="control" onClick={() => open('users')}>
        <Users /> Gestione utenti
      </button>
    </>
  )
}

/**
 * App monta questa tabella nel dialog utenti e la ricarica al ritorno da una modifica.
 * @param {object} props - manage passa al modulo il record della riga scelta.
 * @returns {import('react').ReactElement} Tabella degli account o stato di caricamento.
 */
export function UserTable({ manage }) {
  // Gli hash delle password sono esclusi dalla risposta dell'API.
  const { data = [], pending, error } = useRequest(users)
  if (pending) return <p>Caricamento utenti…</p>
  if (error) return <p role="alert">{error}</p>
  // Accorpiamo il recapito al nome per lasciare spazio al pulsante anche su mobile.
  return (
    <div className="account">
      <button className="primary" onClick={() => manage('new-user', null)}>
        Aggiungi utente
      </button>
      <table className="user-table">
        <thead>
          <tr>
            <th>Utente</th>
            <th>Ruolo</th>
            <th>Modifica</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.id}>
              <td>
                {row.username}
                <small>{row.numero || '—'}</small>
              </td>
              <td>{row.ruolo}</td>
              <td>
                <button
                  aria-label={'Modifica ' + row.username}
                  onClick={() => manage('edit-user', row)}
                >
                  <Pencil />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
