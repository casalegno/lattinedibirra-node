// La prop p contiene i quattro colori della palette scelta da Can.
export default function Forest({ p }) {
  // Restituiamo solo il motivo. La sagoma e il riflesso sono gestiti da Can.
  return (
    // Raggruppa il terreno e gli abeti della variante foresta.
    <g>
      {/* Traccia un terreno irregolare dietro gli alberi e lo chiude alla base. */}
      <path d="M58 148L86 128 113 153 145 128 160 141V167H58Z" fill={p[2]} />
      {[66, 76, 85, 96, 123, 136, 149].map((x) => (
        // Disegna un abete a partire dalla punta (0, 0). translate colloca ogni copia sulla collina.
        <path
          key={x}
          transform={`translate(${x} ${128 + (x % 15)})`}
          d="M0 0L-6 13H-3L-9 24H-4L-11 38H11L4 24H9L3 13H6Z"
          fill={p[1]}
        />
      ))}
    </g>
  )
}
