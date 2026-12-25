// Le icone distinguono le richieste in attesa dall'elenco degli account.
import { Bell, Users, Pencil } from 'lucide-react'
// useRequest avvia il caricamento quando si apre la finestra.
import useRequest from '../../hooks/useRequest'
// all legge anche le pagine successive alla prima.
import { all } from '../../services/client'
// La data aiuta a distinguere richieste con lo stesso nome.
import { date } from '../../utils/format'

// Le funzioni esterne mantengono lo stesso riferimento a ogni rendering.
/**
 * Legge tutte le richieste in attesa di approvazione.
 * @returns {Promise<object[]>}
 * @see useRequest in AdminMenu (../../hooks/useRequest.js)
 */
const requests = () => all('access-requests')
/**
 * Legge tutti i profili disponibili all’amministratore.
 * @returns {Promise<object[]>}
 * @see useRequest in UserTable (../../hooks/useRequest.js)
 */
const users = () => all('users')

/**
 * Account monta AdminMenu solo per gli amministratori. Ogni apertura rilegge le richieste.
 * @param {object} props - open cambia pagina, manage apre la singola richiesta.
 * @param {Function} props.open - Apre la gestione utenti.
 * @param {Function} props.manage - Apre il modulo per la richiesta scelta.
 * @returns {import('react').ReactElement} Avvisi cliccabili e pulsante utenti.
 * @see Account — se il ruolo è admin (./Account.jsx)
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
          {data.map(
            /**
             * Crea una notifica per la richiesta in attesa.
             * @param {object} row - Record corrente.
             * @returns {import('react').ReactElement}
             * @see AdminMenu → map
             */
            (row) => (
              <button
                key={row.id}
                onClick={
                  /**
                   * Apre la registrazione precompilata.
                   * @returns {void}
                   * @see AdminMenu → onClick
                   */
                  () => manage('approve', row)
                }
              >
                <span>
                  {row.nome}
                  <small>{row.numero}</small>
                </span>
                <small>{date(row.created_at)}</small>
              </button>
            ),
          )}
        </section>
      )}
      <button
        className="control"
        onClick={
          /**
           * Mostra gli utenti registrati.
           * @returns {void}
           * @see AdminMenu → onClick
           */
          () => open('users')
        }
      >
        <Users /> Gestione utenti
      </button>
    </>
  )
}

/**
 * App monta questa tabella nel dialog utenti e la ricarica al ritorno da una modifica.
 * @param {object} props - manage passa al modulo il record della riga scelta.
 * @param {Function} props.manage - Apre la creazione o la modifica della riga scelta.
 * @returns {import('react').ReactElement} Tabella degli account o stato di caricamento.
 * @see App — pagina users (../../App.jsx)
 */
export function UserTable({ manage }) {
  // Gli hash delle password sono esclusi dalla risposta dell'API.
  const { data = [], pending, error } = useRequest(users)
  if (pending) return <p>Caricamento utenti…</p>
  if (error) return <p role="alert">{error}</p>
  // Accorpiamo il recapito al nome per lasciare spazio al pulsante anche su mobile.
  return (
    <div className="account">
      <button
        className="primary"
        onClick={
          /**
           * Apre un account vuoto.
           * @returns {void}
           * @see UserTable → onClick
           */
          () => manage('new-user', null)
        }
      >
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
          {data.map(
            /**
             * Costruisce una riga per ciascun profilo.
             * @param {object} row - Record corrente.
             * @returns {import('react').ReactElement}
             * @see UserTable → map
             */
            (row) => (
              <tr key={row.id}>
                <td>
                  {row.username}
                  <small>{row.numero || '—'}</small>
                </td>
                <td>{row.ruolo}</td>
                <td>
                  <button
                    aria-label={'Modifica ' + row.username}
                    onClick={
                      /**
                       * Apre la modifica del profilo scelto.
                       * @returns {void}
                       * @see UserTable → onClick
                       */
                      () => manage('edit-user', row)
                    }
                  >
                    <Pencil />
                  </button>
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}
