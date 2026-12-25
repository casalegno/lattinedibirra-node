// useRef collega il video alla fotocamera. useEffect ne controlla apertura e chiusura.
import { useEffect, useRef, useState } from 'react'
// Il filtro codice è disponibile anche per chi non ha ancora effettuato il login.
import { api } from '../../services/client'
// Gli stili del mirino sono separati dal resto del catalogo.
import './BarcodeScanner.css'

// La fotocamera esiste solo durante la fase di lettura.
/**
 * Acquisisce fotogrammi e offre un nuovo tentativo in caso di errore.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {Function} props.onRead - Riceve il primo codice riconosciuto come stringa.
 * @returns {import('react').ReactElement}
 * @see BarcodeScanner — acquisizione video
 */
function Camera({ onRead }) {
  // Dopo il montaggio questo riferimento contiene l'elemento video.
  const video = useRef(null)
  // Un problema della fotocamera lascia comunque disponibile la ricerca manuale.
  const [problem, setProblem] = useState('')
  // Cambiando tentativo React chiude la sessione precedente prima di riaprire la fotocamera.
  const [attempt, retry] = useState(0)

  useEffect(
    /**
     * Avvia la fotocamera e restituisce stop per la pulizia.
     * @returns {Function}
     * @see Camera → useEffect
     */
    () => {
      // Salviamo il nodo per poterlo scollegare anche dopo la chiusura del dialog.
      const player = video.current
      // Il flag evita di riaprire la camera se il permesso arriva dopo la chiusura.
      let active = true
      // Conserviamo la sorgente e il timer per rilasciarli in qualsiasi momento.
      let stream
      let timer
      /**
       * Annulla il timer e libera le tracce video anche in caso di errore.
       * @returns {void}
       * @see Camera — pulizia di useEffect
       * @see start
       * @see tick
       */
      function stop() {
        // Interrompiamo la programmazione delle letture successive.
        active = false
        clearTimeout(timer)
        // Fermiamo tutte le tracce video, inclusa una eventualmente appena autorizzata.
        stream?.getTracks().forEach(
          /**
           * Arresta una traccia del flusso video.
           * @param {MediaStreamTrack} track - Traccia multimediale.
           * @returns {void}
           * @see stop → forEach
           */
          (track) => track.stop(),
        )
        // Rimuoviamo l'ultimo fotogramma dalla pagina.
        player.srcObject = null
      }

      /**
       * Richiede la fotocamera, avvia il video e prepara il lettore.
       * @returns {Promise<void>}
       * @see Camera — useEffect
       */
      async function start() {
        try {
          // Chiediamo la camera posteriore se disponibile. Il microfono resta escluso.
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
            },
            audio: false,
          })
          // Se il dialog è stato chiuso mentre il browser chiedeva il permesso, liberiamo la camera.
          if (!active) return stop()
          // Il video mostra in diretta lo stesso flusso usato dal lettore.
          player.srcObject = stream
          await player.play()
          // Carichiamo ZXing solo quando serve, evitando di rallentare la lista iniziale.
          const { createReader } = await import('../../services/barcode')
          // Durante il caricamento l'utente potrebbe aver già digitato il codice.
          if (!active) return
          // Prepariamo il lettore una volta sola per tutta la sessione.
          const read = createReader(player)
          /**
           * Esamina un fotogramma e riprogramma la lettura solo se manca un codice.
           * @returns {Promise<void>}
           * @see start
           * @see tick — setTimeout dopo 250 ms
           */
          async function tick() {
            try {
              // Attendiamo la fine della lettura prima di elaborare un altro fotogramma.
              const code = await read()
              // Ignoriamo eventuali risultati arrivati dopo una chiusura.
              if (!active) return
              // Un risultato valido porta alla ricerca e interrompe il ciclo.
              if (code) return onRead(code)
              // Lasciamo un intervallo tra due tentativi per contenere il lavoro del dispositivo.
              timer = setTimeout(tick, 250)
            } catch {
              // Se il decoder si interrompe spegniamo subito la camera.
              if (active)
                setProblem('Lettura interrotta. Riprova o digita il codice.')
              stop()
            }
          }
          // Il primo tentativo parte appena il video è pronto.
          tick()
        } catch (error) {
          // Distinguere il permesso negato aiuta a scegliere come proseguire.
          if (active)
            setProblem(
              !window.isSecureContext
                ? 'Per usare la fotocamera apri il sito in HTTPS o su localhost.'
                : error.name === 'NotAllowedError'
                  ? 'Accesso alla fotocamera negato. Verifica i permessi del browser.'
                  : 'Fotocamera o lettore non disponibile. Riprova o digita il codice.',
            )
          // Rilasciamo la sorgente anche se il caricamento del lettore fallisce.
          stop()
        }
      }
      // Avviamo la richiesta di autorizzazione al montaggio della finestra.
      start()
      // React esegue stop alla chiusura, alla ricerca o prima di un nuovo tentativo.
      return stop
    },
    [attempt, onRead],
  )

  // L'anteprima rimane nel documento anche in caso di errore per consentire il nuovo tentativo.
  return (
    <>
      <div className="camera-view" hidden={!!problem}>
        <video
          ref={video}
          muted
          playsInline
          aria-label="Anteprima fotocamera"
        />
      </div>
      {problem ? (
        <>
          <p role="alert">{problem}</p>
          <button
            className="control"
            onClick={
              /**
               * Ripristina la fotocamera dopo un errore.
               * @returns {void}
               * @see Camera → onClick
               */
              () => {
                setProblem('')
                retry(
                  /**
                   * Incrementa il tentativo e riattiva l’effetto.
                   * @param {number} n - Valore corrente.
                   * @returns {number}
                   * @see Camera → retry
                   */
                  (n) => n + 1,
                )
              }
            }
          >
            Riprova fotocamera
          </button>
        </>
      ) : (
        <p>Inquadra tutto il codice a barre. La lettura è automatica.</p>
      )}
    </>
  )
}

// Il risultato del server determina se mostrare il dettaglio o proporre una nuova birra.
/**
 * Cerca il codice nel catalogo e propone la creazione se manca.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {Function} props.onDetail - Apre la birra trovata.
 * @param {Function} props.onCreate - Trasferisce il codice nel modulo di creazione.
 * @returns {import('react').ReactElement}
 * @see App — pagina scan (../../App.jsx)
 */
export default function BarcodeScanner({ onDetail, onCreate }) {
  // Conserviamo l'ultimo codice anche se il server è momentaneamente irraggiungibile.
  const [code, setCode] = useState('')
  // Distinguiamo una ricerca in corso da una risposta vuota e da un errore di rete.
  const [status, setStatus] = useState('searching')
  // Cambiando il codice interroghiamo il catalogo completo, indipendentemente dai filtri.
  useEffect(
    /**
     * Cerca la birra dopo la lettura del codice.
     * @returns {Function|undefined}
     * @see BarcodeScanner → useEffect
     */
    () => {
      // Nessuna richiesta finché la fotocamera o il campo manuale non forniscono un codice.
      if (!code) return
      // Una risposta tardiva non deve riaprire una finestra già chiusa.
      let active = true
      // Il backend accetta codici di massimo 250 caratteri.
      if (code.length > 250) {
        setStatus('long')
        return
      }
      // URLSearchParams codifica i caratteri speciali e preserva gli zeri iniziali.
      const query = new URLSearchParams({ codice: code, limit: '1' })
      // La rotta pubblica restituisce un array anche quando il codice è univoco.
      api('beers?' + query, undefined, false)
        .then(
          /**
           * Apre la birra trovata o propone la creazione.
           * @param {object[]} rows - Birre trovate.
           * @returns {void}
           * @see BarcodeScanner → then
           */
          (rows) => {
            // Ignoriamo i risultati che non riguardano più la finestra attiva.
            if (!active) return
            // Proponiamo l'inserimento solo per una risposta valida senza risultati.
            if (!Array.isArray(rows)) throw new Error('Risposta inattesa')
            if (rows.length === 0) return setStatus('missing')
            // Apriamo la scheda pubblica con i dati appena ricevuti.
            onDetail(rows[0])
          },
        )
        .catch(
          /**
           * Segnala il fallimento della ricerca attiva.
           * @returns {void}
           * @see BarcodeScanner → catch
           */
          () => {
            if (active) setStatus('error')
          },
        )
      // La pulizia evita di utilizzare dati obsoleti.
      /**
       * Ignora la risposta della ricerca precedente.
       * @returns {void}
       * @see BarcodeScanner → useEffect
       */
      return () => {
        active = false
      }
    },
    [code, onDetail],
  )

  // L'inserimento manuale segue lo stesso percorso della lettura video.
  /**
   * Avvia la ricerca conservando gli zeri iniziali del codice.
   * @param {import('react').FormEvent<HTMLFormElement>} event - Invio del modulo.
   * @returns {void}
   * @see BarcodeScanner — onSubmit del modulo manuale
   */
  function manual(event) {
    // Manteniamo aperto il dialog senza ricaricare la pagina.
    event.preventDefault()
    // Rimuoviamo eventuali spazi esterni senza convertire il valore in numero.
    setCode(new FormData(event.currentTarget).get('barcode').trim())
  }

  return (
    <div className="scanner">
      {!code ? (
        <>
          <Camera onRead={setCode} />
          <form onSubmit={manual}>
            <label>
              Oppure digita il codice
              <input
                name="barcode"
                required
                maxLength={250}
                placeholder="Codice a barre"
              />
            </label>
            <button className="primary">Cerca nel catalogo</button>
          </form>
        </>
      ) : (
        <>
          <strong>{code}</strong>
          {status === 'searching' && (
            <p aria-live="polite">Ricerca nel catalogo…</p>
          )}
          {status === 'missing' && (
            <>
              <p>
                Nessuna birra registrata con questo codice. Vuoi aggiungerla?
              </p>
              <button
                className="primary"
                onClick={
                  /**
                   * Trasferisce il codice nel modulo della birra.
                   * @returns {void}
                   * @see BarcodeScanner → onClick
                   */
                  () => onCreate(code)
                }
              >
                Aggiungi birra
              </button>
            </>
          )}
          {status === 'error' && (
            <p role="alert">
              Ricerca non riuscita. Verifica la connessione e riprova.
            </p>
          )}
          {status === 'long' && (
            <p role="alert">Il codice supera i 250 caratteri consentiti.</p>
          )}
          <button
            className="control"
            onClick={
              /**
               * Azzera il codice per una nuova lettura.
               * @returns {void}
               * @see BarcodeScanner → onClick
               */
              () => {
                setStatus('searching')
                setCode('')
              }
            }
          >
            Leggi un altro codice
          </button>
        </>
      )}
    </div>
  )
}
