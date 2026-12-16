// useRef permette di chiamare i metodi nativi dell'elemento dialog.
import { useRef, useEffect } from 'react'
// X rappresenta il pulsante di chiusura.
import { X } from 'lucide-react'

// children contiene la schermata inserita dal genitore tra <Dialog> e </Dialog>.
export default function Dialog({ children, busy, onClose, title }) {
  // Prima del montaggio il riferimento non contiene ancora un elemento HTML.
  const dialog = useRef(null)
  // Dopo il montaggio il browser può gestire lo sfondo e il focus della modale.
  useEffect(() => {
    // Salviamo il nodo per poterlo chiudere anche durante lo smontaggio.
    const node = dialog.current
    // showModal blocca l'interazione con il catalogo sottostante.
    node.showModal()
    // Alla rimozione della finestra restituiamo il focus alla pagina.
    return () => node.close()
  }, [])
  // Durante un invio impediamo la chiusura per evitare di interrompere il flusso.
  function dismiss(event) {
    // Evitiamo che Escape chiuda la finestra senza aggiornare lo stato React.
    event.preventDefault()
    // L'azione effettiva di chiusura è definita da App.
    if (!busy) onClose()
  }
  // Solo un clic sullo sfondo ha target uguale al dialog stesso.
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={dismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss(e)
      }}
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
        {children}
      </div>
    </dialog>
  )
}
