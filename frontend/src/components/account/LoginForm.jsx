// Il servizio centralizza l'invio del JSON e la gestione della sessione.
import { api } from '../../services/client'

// onLogin riporta il profilo ad App, che conosce la pagina richiesta prima del login.
export default function LoginForm({ busy, run, onRequest, onLogin }) {
  function submit(event) {
    // Impediamo al browser di ricaricare la pagina quando si preme Invio.
    event.preventDefault()
    // FormData legge gli input tramite l'attributo name del modulo corrente.
    const fields = new FormData(event.currentTarget)
    // run gestisce il pulsante disabilitato e mostra gli eventuali errori della richiesta.
    run(async () => {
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
    })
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
