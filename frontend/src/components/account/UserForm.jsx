// L'API distingue la creazione manuale, l'approvazione e la modifica.
import { api } from '../../services/client'
// Condividiamo le regole del telefono con il modulo pubblico.
import { PhoneField } from './AccessForm'

/**
 * App apre il modulo dalla notifica di AdminMenu o da una riga di UserTable.
 * @param {object} props - page indica l'operazione, row la richiesta o l'account scelto.
 * @param {string} props.page - Operazione amministrativa.
 * @param {object|null} props.row - Richiesta, utente o null per la creazione.
 * @param {object} props.user - Amministratore connesso.
 * @param {boolean} props.busy - Invio in corso.
 * @param {Function} props.run - Esegue l’operazione e gestisce gli errori.
 * @param {Function} props.onDone - Riceve il profilo salvato o null dopo lo scarto.
 * @returns {import('react').ReactElement} Modulo amministrativo senza password precompilata.
 * @see App — pagine approve, new-user ed edit-user (../../App.jsx)
 */
export default function UserForm({ page, row, user, busy, run, onDone }) {
  // Gli ID delle richieste appartengono a una tabella separata dagli utenti.
  const approving = page === 'approve'
  const editing = page === 'edit-user'
  // La rotta di approvazione elimina la richiesta solo se salva anche il nuovo account.
  const path = approving
    ? 'access-requests/' + row.id + '/approve'
    : editing
      ? 'users/' + row.id
      : 'users'

  /**
   * React invoca submit alla conferma. Una password vuota durante la modifica resta invariata.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Invio del modulo.
   * @returns {void}
   * @see UserForm — onSubmit del form
   */
  function submit(event) {
    // Leggiamo solo i controlli abilitati.
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    // null permette di togliere il recapito facoltativo di un account esistente.
    data.numero = data.numero.trim() || null
    data.username = data.username.trim()
    // Omettiamo la password vuota e i valori che l'amministratore non ha modificato.
    if (!data.password) delete data.password
    if (editing) {
      for (const key of Object.keys(data)) {
        if (row[key] === data[key]) delete data[key]
      }
    }
    // App disabilita i pulsanti durante la richiesta e mostra eventuali errori.
    run(
      /**
       * Invia le variazioni o crea il nuovo account.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da submit
       */
      async () => {
        if (!Object.keys(data).length)
          throw new Error('Nessuna modifica da salvare.')
        const saved = await api(path, data, true, editing ? 'PATCH' : 'POST')
        onDone(saved)
      },
    )
  }

  /**
   * Il pulsante Scarta rimuove solo la richiesta dopo conferma esplicita.
   * @returns {void}
   * @see UserForm — pulsante Scarta richiesta
   */
  function discard() {
    // Il nome aiuta a riconoscere la richiesta prima della cancellazione.
    if (!window.confirm('Scartare la richiesta di ' + row.nome + '?')) return
    run(
      /**
       * Elimina la richiesta confermata dall’amministratore.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da discard
       */
      async () => {
        await api('access-requests/' + row.id, undefined, true, 'DELETE')
        onDone(null)
      },
    )
  }

  // Il ruolo iniziale è sempre utente per le nuove registrazioni.
  return (
    <form onSubmit={submit} autoComplete="off">
      {approving && (
        <p>
          Verifica il recapito di {row.nome} prima di comunicare le credenziali.
        </p>
      )}
      <label>
        Nome utente
        <input
          name="username"
          required
          maxLength={100}
          pattern=".*\S.*"
          defaultValue={row?.username ?? row?.nome ?? ''}
        />
      </label>
      <PhoneField value={row?.numero ?? ''} required={approving} />
      <label>
        Ruolo
        <select
          name="ruolo"
          defaultValue={row?.ruolo ?? 'utente'}
          disabled={editing && row.id === user.id}
        >
          <option value="utente">Utente</option>
          <option value="admin">Amministratore</option>
        </select>
      </label>
      <label>
        {editing ? 'Nuova password (facoltativa)' : 'Password'}
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          required={!editing}
          minLength={12}
          maxLength={256}
        />
        <small>
          Almeno 12 caratteri.
          {editing && ' Lascia vuoto per mantenere quella attuale.'}
        </small>
      </label>
      <button className="primary" disabled={busy}>
        {editing ? 'Salva modifiche' : 'Crea utente'}
      </button>
      {approving && (
        <button type="button" disabled={busy} onClick={discard}>
          Scarta richiesta
        </button>
      )}
    </form>
  )
}
