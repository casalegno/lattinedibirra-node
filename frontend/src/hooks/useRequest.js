// useState conserva i dati tra rendering, useEffect avvia la lettura dopo il rendering.
import { useState, useEffect } from 'react'

// L'hook riceve una funzione stabile e un parametro, ad esempio l'ID della birra.
/**
 * Esegue una lettura asincrona e ignora le risposte delle richieste superate.
 * @param {Function} load - Funzione che restituisce una Promise.
 * @param {unknown} [parameter] - Argomento della lettura che ne determina il rinnovo.
 * @returns {{pending?: boolean, data?: unknown, error?: string}}
 * @see App (../App.jsx)
 * @see AdminMenu (../components/account/AdminMenu.jsx)
 * @see UserTable (../components/account/AdminMenu.jsx)
 * @see BeerForm (../components/forms/BeerForm.jsx)
 * @see RelationEditor (../components/forms/RelationEditor.jsx)
 * @see Reviews (../components/reviews/Reviews.jsx)
 */
export default function useRequest(load, parameter) {
  // La prima schermata mostra il caricamento finché la Promise è in corso.
  const [state, setState] = useState({ pending: true })
  // Una nuova richiesta parte quando cambia la funzione o il parametro.
  useEffect(
    /**
     * Avvia la lettura quando cambia il parametro.
     * @returns {Function}
     * @see useRequest → useEffect
     */
    () => {
      // Ogni esecuzione dell'effetto ha la propria variabile locale.
      let active = true
      // Nascondiamo i dati precedenti mentre attendiamo la nuova risposta.
      setState({ pending: true })
      // Se il componente è ancora visibile, memorizziamo i dati o il messaggio di errore.
      load(parameter)
        .then(
          /**
           * Conserva la risposta della richiesta attiva.
           * @param {unknown} data - Risultato della lettura.
           * @returns {void}
           * @see useRequest → then
           */
          (data) => {
            if (active) setState({ data })
          },
        )
        .catch(
          /**
           * Espone il messaggio dell’errore corrente.
           * @param {Error} error - Errore ricevuto.
           * @returns {void}
           * @see useRequest → catch
           */
          (error) => {
            if (active) setState({ error: error.message })
          },
        )
      // React esegue questa pulizia alla chiusura o prima della richiesta successiva.
      /**
       * Ignora le risposte dopo la chiusura.
       * @returns {void}
       * @see useRequest → useEffect
       */
      return () => {
        active = false
      }
    },
    [load, parameter],
  )
  // Il componente può leggere pending, data ed error con la destrutturazione.
  return state
}
