// Il client invia JSON alla rotta pubblica senza richiedere una sessione.
import { api } from '../../services/client'

/**
 * App mostra questo modulo quando LoginForm apre "Richiedi accesso".
 * @param {object} props - Stato dell'invio, gestione degli errori e ritorno al login.
 * @returns {import('react').ReactElement} Modulo pubblico per nome e cellulare.
 */
export default function AccessForm({ busy, run, onSent }) {
  /**
   * React chiama submit da onSubmit. La richiesta non contiene password o ruolo.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Invio del modulo.
   */
  function submit(event) {
    // Conserviamo la pagina e leggiamo i campi prima di avviare la richiesta.
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    // La conferma compare solo dopo il salvataggio sul server.
    run(async () => {
      await api('access-requests', Object.fromEntries(fields), false)
      onSent()
    })
  }
  // Il telefono è testo per conservare prefisso internazionale e zeri.
  return (
    <form onSubmit={submit}>
      <p>
        Un amministratore esaminerà la richiesta e ti contatterà per l’accesso.
      </p>
      <label>
        Nome
        <input
          name="nome"
          autoComplete="name"
          required
          maxLength={100}
          pattern=".*\S.*"
        />
      </label>
      <PhoneField required />
      <button className="primary" disabled={busy}>
        Invia richiesta
      </button>
    </form>
  )
}

/**
 * AccessForm e UserForm usano lo stesso formato per il numero.
 * @param {object} props - Valore iniziale e obbligatorietà del campo.
 * @returns {import('react').ReactElement} Campo telefonico con tastiera mobile dedicata.
 */
export function PhoneField({ value = '', required = false }) {
  // La verifica definitiva del numero normalizzato avviene anche sul server.
  return (
    <label>
      Cellulare
      <input
        type="tel"
        name="numero"
        autoComplete="tel"
        defaultValue={value}
        placeholder="+39 333 1234567"
        required={required}
        maxLength={32}
        pattern="\+?(?:[ .\(\)\-]*[0-9]){6,15}[ .\(\)\-]*"
        title="Inserisci da 6 a 15 cifre con eventuale prefisso internazionale"
      />
    </label>
  )
}
