// La prop p contiene i quattro colori della palette scelta da Can.
/**
 * Disegna il motivo SVG «lupo alternativo» all’interno della lattina.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {string[]} props.p - Palette di colori preparata da Can.
 * @returns {import('react').ReactElement}
 * @see animals — registro degli animali, variante attualmente non esportata (./animals.jsx)
 */
export default function WolfR({ p }) {
  // Restituiamo solo il motivo. La sagoma e il riflesso sono gestiti da Can.
  return (
    // Lupo sulla roccia e ciuffi di erba costituiscono un solo gruppo.
    <g>
      {/* Base rocciosa */}
      <path d="M58 152L82 138 112 146 142 136 162 154V168H58Z" fill={p[2]} />
      {/* Corpo principale e coda del lupo */}
      <path
        d="M74 148L82 132 95 128 106 116 114 102 117 96 120 103 128 105 122 114 121 128 124 147 117 147 115 134 103 136 98 148 91 148 94 137 83 141 72 153Z"
        fill={p[0]}
      />
      {/* Sfaccettatura interna (petto, muso e criniera) */}
      <path d="M106 116L114 102 121 114 116 127 104 126Z" fill={p[2]} />
      {/* Ciuffi d'erba stilizzati sulla base */}
      {[66, 86, 134, 150].map(
        /**
         * Posiziona un elemento del paesaggio lungo l’asse orizzontale.
         * @param {number} x - Coordinata orizzontale.
         * @returns {import('react').ReactElement}
         * @see WolfR → map
         */
        (x) => (
          <path
            key={x}
            transform={`translate(${x} ${148 + (x % 9)})`}
            d="M0 10L-3 0L0 6L3 -2L2 10Z"
            fill={p[0]}
          />
        ),
      )}
    </g>
  )
}
