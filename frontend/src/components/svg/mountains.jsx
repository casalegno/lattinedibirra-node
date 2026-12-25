// La prop p contiene i quattro colori della palette scelta da Can.
/**
 * Disegna il motivo SVG «montagne» all’interno della lattina.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {string[]} props.p - Palette di colori preparata da Can.
 * @returns {import('react').ReactElement}
 * @see Can — componente Motif scelto tramite svgImage (../catalog/Can.jsx)
 * @see index — registro SVG (./index.js)
 */
export default function Mountains({ p }) {
  // Restituiamo solo il motivo. La sagoma e il riflesso sono gestiti da Can.
  return (
    // Raggruppa i tre piani delle montagne e la fila di alberi in primo piano.
    <g>
      {/* Il profilo più lontano unisce le cime con segmenti L. La Z chiude la superficie da colorare. */}
      <path d="M60 138L86 110 96 119 117 96 160 146V166H60Z" fill={p[4]} />
      {/* Il secondo profilo sovrappone ombre scure sui fianchi delle montagne. */}
      <path
        d="M85 133L117 96 111 119 119 116 102 139 126 122 162 150V169H60V151Z"
        fill={p[1]}
      />
      {/* La cresta più bassa copre la base delle cime e crea un piano più vicino. */}
      <path d="M58 148L86 128 113 153 145 128 160 141V167H58Z" fill={p[2]} />
      {[66, 76, 85, 96, 123, 136, 149].map(
        /**
         * Posiziona un elemento del paesaggio lungo l’asse orizzontale.
         * @param {number} x - Coordinata orizzontale.
         * @returns {import('react').ReactElement}
         * @see Mountains → map
         */
        (x) => (
          // Ripete un abete alle sette coordinate x. Il resto x % 15 varia l'altezza della base.
          <path
            key={x}
            transform={`translate(${x} ${128 + (x % 15)})`}
            d="M0 0L-6 13H-3L-9 24H-4L-11 38H11L4 24H9L3 13H6Z"
            fill={p[5]}
          />
        ),
      )}
    </g>
  )
}
