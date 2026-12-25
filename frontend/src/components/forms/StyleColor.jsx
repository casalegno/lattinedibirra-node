// I due stati separati permettono di correggere il colore senza cambiare lo stile.
import { useState } from 'react'
// Le regole del cursore sono limitate al componente.
import './StyleColor.css'

// Ogni posizione rappresenta una tacca della scala fornita. Le distanze EBC sono irregolari.
const colors = [
  { ebc: 4, hex: '#fee788', name: 'Pale Straw' },
  { ebc: 6, hex: '#fec62d', name: 'Straw' },
  { ebc: 8, hex: '#f2ab27', name: 'Pale Gold' },
  { ebc: 12, hex: '#e19336', name: 'Deep Gold' },
  { ebc: 18, hex: '#d27836', name: 'Pale Amber' },
  { ebc: 25, hex: '#bc5b31', name: 'Medium Amber' },
  { ebc: 30, hex: '#a14223', name: 'Deep Amber' },
  { ebc: 35, hex: '#812714', name: 'Amber Brown' },
  { ebc: 39, hex: '#6c0f09', name: 'Brown' },
  { ebc: 47, hex: '#550506', name: 'Ruby Brown' },
  { ebc: 59, hex: '#410405', name: 'Deep Brown' },
  { ebc: 79, hex: '#2e0102', name: 'Black' },
]

// Senza percentuali esplicite il browser distribuisce i colori a intervalli uguali.
const gradient =
  'linear-gradient(to right, ' +
  colors
    .map(
      /**
       * Estrae la tinta per il gradiente.
       * @param {object} c - Colore della scala.
       * @returns {string}
       * @see StyleColor → map
       */
      (c) => c.hex,
    )
    .join(', ') +
  ')'

// Restituiamo la posizione più vicina all'EBC dello stile, anche fuori scala.
/**
 * Cerca la tacca della scala più vicina al valore EBC richiesto.
 *
 * Chi la chiama? changeStyle la esegue quando lo stile scelto ha un EBC.
 * Per esempio, per 7 EBC restituisce 1, l'indice della tacca da 6 EBC.
 *
 * @param {number} ebc - Colore di riferimento dello stile.
 * @returns {number} Indice a partire da zero. A parità di distanza prevale la tinta più chiara.
 * @see changeStyle
 */
function nearest(ebc) {
  // reduce confronta ogni distanza con la migliore trovata finora.
  return colors.reduce(
    /**
     * Mantiene la tacca più vicina al valore EBC.
     * @param {number} best - Migliore indice trovato.
     * @param {object} color - Tacca da confrontare.
     * @param {number} index - Posizione corrente.
     * @returns {number}
     * @see nearest → reduce
     */
    (best, color, index) => {
      // Con <, a parità di distanza resta selezionata la tacca più chiara.
      return Math.abs(color.ebc - ebc) < Math.abs(colors[best].ebc - ebc)
        ? index
        : best
    },
    0,
  )
}

// BeerForm passa gli stili già caricati da GET /api/styles.
/**
 * Collega la scelta dello stile al cursore del colore.
 *
 * Chi lo usa? BeerForm rende <StyleColor> durante la creazione e la modifica
 * completa. EntryForm legge stile_id e colore tramite FormData al salvataggio.
 *
 * @component
 * @param {object} props - Dati forniti da BeerForm.
 * @param {Array<{id: number, nome: string, ebc: number|null, srm: number|null}>} [props.styles] - Stili disponibili.
 * @param {number|string} [props.initialStyleId] - ID salvato o stringa vuota.
 * @param {string} [props.initialColor] - Colore salvato, ad esempio "6 EBC".
 * @returns {import('react').ReactElement} Menu dello stile, cursore e campo nascosto del colore.
 * @see ./BeerForm.jsx
 * @see BeerForm — modulo completo (./BeerForm.jsx)
 */
export default function StyleColor({
  styles = [],
  initialStyleId = '',
  initialColor = '',
}) {
  // Il valore del menu HTML è una stringa, anche per gli ID numerici.
  const [styleId, setStyleId] = useState(
    initialStyleId == null ? '' : String(initialStyleId),
  )
  // null indica che il colore facoltativo non è stato ancora specificato.
  const [index, setIndex] = useState(
    /**
     * Ricava la posizione iniziale dal colore salvato.
     * @returns {number|null}
     * @see StyleColor → useState
     */
    () => {
      const found = colors.findIndex(
        /**
         * Confronta la tacca con il testo EBC esistente.
         * @param {object} color - Tacca da confrontare.
         * @returns {boolean}
         * @see StyleColor → findIndex
         */
        (color) => initialColor === color.ebc + ' EBC',
      )
      // -1 conserva un colore storico che non coincide con una tacca della scala.
      return found < 0 && !initialColor ? null : found
    },
  )
  // Usiamo l'ID perché più stili possono avere lo stesso nome.
  const style = styles.find(
    /**
     * Individua lo stile mostrato dal menu.
     * @param {object} item - Elemento da valutare.
     * @returns {boolean}
     * @see StyleColor → find
     */
    (item) => String(item.id) === styleId,
  )
  // In assenza di scelta il cursore parte dalla terza tacca, come nell'esempio.
  const color = colors[index] ?? colors[2]
  // L'etichetta comunica anche il nome del colore a chi non distingue le tonalità.
  const label =
    index === -1 ? initialColor : 'EBC ' + color.ebc + ' — ' + color.name

  /**
   * Aggiorna lo stile e suggerisce un colore quando è disponibile un valore EBC.
   *
   * Chi la chiama? React la esegue tramite onChange del menu stile_id.
   * Il cursore chiama invece setIndex direttamente, quindi spostarlo lascia invariato lo stile.
   *
   * @param {import('react').ChangeEvent<HTMLSelectElement>} event - Il valore selezionato contiene l'ID come stringa.
   * @returns {void} React aggiorna il menu e il cursore al rendering successivo.
   * @see StyleColor — onChange del menu stile_id
   */
  function changeStyle(event) {
    // Leggiamo subito il nuovo ID perché React aggiorna lo stato al prossimo rendering.
    const id = event.target.value
    // Aggiorniamo il menu indipendentemente dalla disponibilità del colore.
    setStyleId(id)
    // Cerchiamo il valore di riferimento del nuovo stile.
    const ebc = styles.find(
      /**
       * Cerca il riferimento EBC appena selezionato.
       * @param {object} item - Elemento da valutare.
       * @returns {boolean}
       * @see changeStyle → find
       */
      (item) => String(item.id) === id,
    )?.ebc
    // Se lo stile non indica un EBC conserviamo l'eventuale scelta manuale.
    if (ebc != null) setIndex(nearest(ebc))
  }

  return (
    <>
      <label>
        Stile
        <select name="stile_id" value={styleId} onChange={changeStyle}>
          <option value="">Seleziona</option>
          {styles.map(
            /**
             * Crea la voce con il nome dello stile.
             * @param {object} item - Elemento da valutare.
             * @returns {import('react').ReactElement}
             * @see StyleColor → map
             */
            (item) => (
              <option key={item.id} value={item.id}>
                {item.nome}
                {item.ebc != null ? ' · ' + item.ebc + ' EBC' : ''}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="ebc">
        <div className="ebc-heading">
          <label htmlFor="colore_indice">Colore (EBC)</label>
          {/* Il campione segue la tacca scelta, anche quando lo stile resta invariato. */}
          <output htmlFor="colore_indice">
            <span aria-hidden="true" style={{ backgroundColor: color.hex }} />
            {label}
          </output>
        </div>
        {/* Il range controlla solo l'indice. Non ha name perché la POST accetta solo colore. */}
        <input
          type="range"
          id="colore_indice"
          min="0"
          max={colors.length - 1}
          step="1"
          value={index === -1 ? 2 : (index ?? 2)}
          aria-valuetext={label}
          style={{ '--gradient': gradient }}
          onChange={
            /**
             * Muove il cursore senza cambiare stile.
             * @param {import('react').ChangeEvent<HTMLInputElement>} event - Evento del controllo.
             * @returns {void}
             * @see StyleColor → onChange
             */
            (event) => setIndex(event.target.valueAsNumber)
          }
        />
        {/* Le tacche sono equidistanti come le posizioni del cursore. */}
        <div className="ebc-scale" aria-hidden="true">
          {colors.map(
            /**
             * Mostra il valore EBC della tacca.
             * @param {object} c - Colore della scala.
             * @returns {import('react').ReactElement}
             * @see StyleColor → map
             */
            (c) => (
              <span key={c.ebc}>{c.ebc}</span>
            ),
          )}
        </div>
        {/* Un valore vuoto viene omesso da EntryForm. La posizione zero è valida e vale 4 EBC. */}
        <input
          type="hidden"
          name="colore"
          value={
            index === -1
              ? initialColor
              : index == null
                ? ''
                : color.ebc + ' EBC'
          }
        />
        {style?.ebc != null && (
          <p className="ebc-reference">
            Stile collegato: {style.nome} (EBC {style.ebc})
            {style.srm != null && ' · SRM ' + style.srm}
          </p>
        )}
        {/* Il primo comando permette anche di confermare la tacca iniziale senza spostarla. */}
        {index == null ? (
          <button
            type="button"
            onClick={
              /**
               * Conferma la tacca proposta.
               * @returns {void}
               * @see StyleColor → onClick
               */
              () => setIndex(2)
            }
          >
            Usa {label}
          </button>
        ) : (
          <button
            type="button"
            onClick={
              /**
               * Rimuove il colore esplicito.
               * @returns {void}
               * @see StyleColor → onClick
               */
              () => setIndex(null)
            }
          >
            Rimuovi colore
          </button>
        )}
      </div>
    </>
  )
}
