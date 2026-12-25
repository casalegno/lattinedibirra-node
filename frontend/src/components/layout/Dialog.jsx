// useRef permette di chiamare i metodi nativi dell'elemento dialog.
import { useRef, useEffect } from 'react'
// X rappresenta il pulsante di chiusura.
// squarePen rappresenta il pulsante di modifica.
import { X, SquarePen } from 'lucide-react'

/**
 * Mostra una finestra modale nativa con il contenuto passato dal componente
 * genitore. Il componente viene chiamato da `App.jsx` tramite `<Dialog>` ogni
 * volta che `page` contiene una schermata da mostrare.
 *
 * `@param` descrive ogni proprietà ricevuta; `@returns` indica il valore
 * restituito dal componente React.
 *
 * @component
 * @param {object} props - Proprietà ricevute dal componente genitore.
 * @param {import('react').ReactNode} props.children - Schermata inserita tra
 * `<Dialog>` e `</Dialog>`.
 * @param {boolean} props.busy - Impedisce la chiusura durante un'operazione.
 * @param {string} props.id - Identificativo univoco collegato al pulsante di apertura.
 * @param {boolean} props.active - Se falso chiude la finestra conservando i campi nel DOM.
 * @param {boolean} props.editable - Mostra il pulsante solo nella scheda
 * dettaglio aperta da un utente autenticato.
 * @param {() => void} props.onEdit - Apre la maschera di modifica della birra.
 * @param {() => void} props.onClose - Funzione chiamata quando si chiede la
 * chiusura; in `App.jsx` aggiorna `page` a una stringa vuota.
 * @param {string} props.title - Titolo usato come etichetta accessibile.
 * @returns {import('react').ReactElement} L'elemento `<dialog>` renderizzato.
 * @see {@link ../../App.jsx|App.jsx}, il componente chiamante.
 * @see App — dialog principale e finestre secondarie (../../App.jsx)
 */
export default function Dialog({
  children,
  id,
  active = true,
  busy,
  editable,
  onClose,
  onEdit,
  title,
}) {
  // Prima del montaggio il riferimento non contiene ancora un elemento HTML.
  const dialog = useRef(null)
  // Dopo il montaggio il browser può gestire lo sfondo e il focus della modale.
  useEffect(
    /**
     * Apre la finestra attiva e prepara la chiusura.
     * @returns {Function|undefined}
     * @see Dialog → useEffect
     */
    () => {
      // Se la finestra è nascosta non la apriamo. React conserva comunque il suo contenuto.
      if (!active) return
      // Salviamo il nodo per poterlo chiudere anche durante lo smontaggio.
      const node = dialog.current
      // showModal blocca l'interazione con il catalogo sottostante.
      node.showModal()
      // Prima di cambiare finestra close libera lo sfondo senza distruggere il modulo.
      /**
       * Chiude il dialog quando cambia la finestra attiva.
       * @returns {void}
       * @see Dialog → useEffect
       */
      return () => node.close()
    },
    [active],
  )
  // Durante un invio impediamo la chiusura per evitare di interrompere il flusso.
  /**
   * Intercetta la chiusura e la consente solo a operazione conclusa.
   * @param {import('react').SyntheticEvent} event - Evento di annullamento della finestra o clic sulla X.
   * @returns {void}
   * @see Dialog — onCancel e onClick del pulsante Chiudi
   */
  function dismiss(event) {
    // Evitiamo che Escape chiuda la finestra senza aggiornare lo stato React.
    event.preventDefault()
    // L'azione effettiva di chiusura è definita da App.
    if (!busy) onClose()
  }

  /**
   * Chiude la scheda corrente e apre la maschera di modifica della birra.
   *
   * @param {React.MouseEvent<HTMLButtonElement>} event - Click sul pulsante.
   * @returns {void}
   * @see Dialog — onClick del pulsante Modifica
   */
  function edit(event) {
    // Evitiamo il comportamento predefinito del pulsante dentro il dialog.
    event.preventDefault()
    // App sostituisce la scheda dettaglio con la maschera di modifica.
    if (!busy) onEdit()
  }
  // Esc genera un evento cancel sul dialog stesso.
  return (
    <dialog
      id={id}
      ref={dialog}
      aria-label={title}
      onCancel={
        /**
         * Ignora gli annullamenti originati da un input file.
         * @param {import('react').SyntheticEvent<HTMLDialogElement>} event - Evento del controllo.
         * @returns {void}
         * @see Dialog → onCancel
         */
        (event) => {
          console.log(event)
          // Anche Annulla nel selettore di file genera cancel, ma in quel caso target è l'input.
          // currentTarget è il dialog. Chiudiamolo solo se l'evento nasce sulla finestra stessa.
          if (event.target === event.currentTarget) dismiss(event)
        }
      }
      // Lasciamo lo sfondo senza gestore per ignorare i clic esterni.
      // onClick={(e) => {
      //   if (e.target === e.currentTarget) dismiss(e)
      // }}
    >
      <div className="panel">
        <button
          className="close"
          aria-label="Chiudi"
          disabled={busy}
          onClick={dismiss}
        >
          <X />
        </button>
        {editable && (
          <button
            className="edit"
            aria-label="Modifica"
            disabled={busy}
            onClick={edit}
          >
            <SquarePen />
          </button>
        )}
        {children}
      </div>
    </dialog>
  )
}
