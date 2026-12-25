// La prop p contiene i quattro colori della palette scelta da Can.
/**
 * Disegna il motivo SVG «onde» all’interno della lattina.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {string[]} props.p - Palette di colori preparata da Can.
 * @returns {import('react').ReactElement}
 * @see Can — componente Motif scelto tramite svgImage (../catalog/Can.jsx)
 * @see index — registro SVG (./index.js)
 */
export default function Waves({ p }) {
  // Restituiamo solo il motivo. La sagoma e il riflesso sono gestiti da Can.
  return (
    // Raggruppa il mare e i due uccelli in volo.
    <g>
      {[1, 2, 3, 4, 5, 6, 7].map(
        /**
         * Disegna una delle onde sovrapposte.
         * @param {number} n - Valore corrente.
         * @returns {import('react').ReactElement}
         * @see Waves → map
         */
        (n) => (
          // Ripete la stessa onda sette volte. translate la abbassa di 6 unità a ogni passo e n % 2 alterna i colori.
          <path
            key={n}
            transform={'translate(0 ' + n * 6 + ')'}
            d="M57 121Q72 108 88 122T120 122T152 122T184 122V145H57Z"
            fill={n % 2 ? p[2] : p[1]}
            stroke={p[3]}
          />
        ),
      )}
      {/* Due tratti aperti formano le ali. Con fill="none" resta visibile solo il contorno. */}
      <path
        d="M93 107q4 -3 8 2q4 -5 8 -2M112 100q3 -2 6 2q4 -4 7 -2"
        fill="none"
        stroke={p[1]}
      />
    </g>
  )
}
