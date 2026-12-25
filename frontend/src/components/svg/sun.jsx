// La prop p contiene i quattro colori della palette scelta da Can.
/**
 * Disegna il motivo SVG «sole» all’interno della lattina.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {string[]} props.p - Palette di colori preparata da Can.
 * @returns {import('react').ReactElement}
 * @see Can — componente Motif scelto tramite svgImage (../catalog/Can.jsx)
 * @see index — registro SVG (./index.js)
 */
export default function Sun({ p }) {
  // Distanza dal centro del sole al bordo esterno di ogni raggio, in unità SVG.
  // Riduci questo valore per accorciare i raggi. Il disco centrale ha raggio 15.
  const rayRadius = 34
  // In SVG la y cresce verso il basso. Partendo dal centro a y=124, saliamo fino a y=90.
  const rayTipY = 124 - rayRadius

  // Restituiamo solo il motivo. La sagoma e il riflesso sono gestiti da Can.
  return (
    <>
      {/* Il disco di raggio 26 crea lo sfondo luminoso dietro ai raggi. */}
      <circle cx="110" cy="124" r="26" fill={p[5]} />
      {/* Riunisce raggi, centro del sole e colline. Gli elementi successivi coprono quelli precedenti. */}
      <g>
        {Array.from(
          { length: 20 } /**
           * Numera i raggi a partire da uno.
           * @param {undefined} _ - Segnaposto ignorato.
           * @param {number} i - Indice a partire da zero.
           * @returns {number}
           * @see Sun → Array.from
           */,
          (_, i) => i + 1,
        ).map(
          /**
           * Disegna il raggio nella posizione calcolata.
           * @param {number} n - Valore corrente.
           * @returns {import('react').ReactElement}
           * @see Sun → map
           */
          (n) => (
            // Disegna un raggio. L106 porta al bordo esterno a quota rayTipY, H114 lo allarga e Z chiude la forma. Ogni copia ruota di 18° attorno a (110, 124).
            <path
              key={n}
              d={`M109 117L106 ${rayTipY}H114L111 117Z`}
              transform={'rotate(' + n * 18 + ' 110 124)'}
              fill={p[[2, 4][n % 2]]}
            />
          ),
        )}
        {/* Il disco centrale di raggio 15 copre le estremità interne dei venti raggi. */}
        <circle cx="110" cy="124" r="15" fill={p[3]} />
        {/* La curva Q disegna la prima collina. T prosegue la curva riflettendo il punto di controllo. */}
        <path d="M55 150Q75 128 102 144T163 134V168H55Z" fill={p[2]} />
        {/* La collina in primo piano copre la parte inferiore del sole con il colore del corpo. */}
        <path d="M55 151Q85 168 115 147T164 153V168H55Z" fill={p[1]} />
      </g>
    </>
  )
}
