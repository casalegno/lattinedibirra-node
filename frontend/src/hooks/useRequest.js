// useState conserva i dati tra rendering, useEffect avvia la lettura dopo il rendering.
import { useState, useEffect } from 'react'

// L'hook riceve una funzione stabile e un parametro, ad esempio l'ID della birra.
export default function useRequest(load, parameter) {
  // La prima schermata mostra il caricamento finché la Promise è in corso.
  const [state, setState] = useState({ pending: true })
  // Una nuova richiesta parte quando cambia la funzione o il parametro.
  useEffect(() => {
    // Ogni esecuzione dell'effetto ha la propria variabile locale.
    let active = true
    // Nascondiamo i dati precedenti mentre attendiamo la nuova risposta.
    setState({ pending: true })
    // Se il componente è ancora visibile, memorizziamo i dati o il messaggio di errore.
    load(parameter)
      .then((data) => {
        if (active) setState({ data })
      })
      .catch((error) => {
        if (active) setState({ error: error.message })
      })
    // React esegue questa pulizia alla chiusura o prima della richiesta successiva.
    return () => {
      active = false
    }
  }, [load, parameter])
  // Il componente può leggere pending, data ed error con la destrutturazione.
  return state
}
