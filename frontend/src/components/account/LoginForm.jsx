// Il servizio centralizza l'invio del JSON e la gestione della sessione.
import { api } from '../../services/client'

// onLogin riporta il profilo ad App, che conosce la pagina richiesta prima del login.
/**
 * Raccoglie le credenziali e permette di richiedere un account.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {boolean} props.busy - Invio in corso.
 * @param {Function} props.run - Esegue l’operazione e gestisce gli errori.
 * @param {Function} props.onRequest - Apre la richiesta pubblica.
 * @param {Function} props.onLogin - Riceve il profilo autenticato.
 * @returns {import('react').ReactElement}
 * @see App — pagina login (../../App.jsx)
 */
export default function LoginForm({ busy, run, onRequest, onLogin }) {
  /**
   * Invia le credenziali e legge il profilo tramite il cookie appena creato.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Invio del modulo.
   * @returns {void}
   * @see LoginForm — onSubmit del form
   */
  function submit(event) {
    // Impediamo al browser di ricaricare la pagina quando si preme Invio.
    event.preventDefault()
    // FormData legge gli input tramite l'attributo name del modulo corrente.
    const fields = new FormData(event.currentTarget)
    // run gestisce il pulsante disabilitato e mostra gli eventuali errori della richiesta.
    run(
      /**
       * Verifica le credenziali e recupera il profilo.
       * @returns {Promise<void>}
       * @see App.run (../../App.jsx) — azione passata da submit
       */
      async () => {
        // trim elimina gli spazi solo dal nome. Gli spazi nella password possono essere validi.
        const credentials = {
          username: fields.get('username').trim(),
          password: fields.get('password'),
        }
        // false indica che il login è pubblico e non ha bisogno di un token precedente.
        // Il browser salva il cookie da Set-Cookie prima che la Promise si risolva.
        await api('auth/login', credentials, false)
        // Leggiamo dal server il ruolo effettivo dell'account connesso.
        onLogin(await api('auth/me'))
      },
    )
  }
  // autoComplete permette al gestore password del browser di riconoscere i campi.
  return (
    <form onSubmit={submit}>
      <label>
        Nome utente
        <input
          name="username"
          autoComplete="username"
          required
          maxLength={100}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
        />
      </label>
      <button className="primary" disabled={busy}>
        {busy ? 'Attendi…' : 'Accedi'}
      </button>
      {/* type button consente di richiedere l'accesso anche con il login vuoto. */}
      <button
        type="button"
        className="control"
        disabled={busy}
        onClick={onRequest}
      >
        Richiedi accesso
      </button>
    </form>
  )
}
