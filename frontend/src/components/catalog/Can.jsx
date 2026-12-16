// useId distingue le sfumature di ogni SVG. useState ricorda eventuali foto mancanti.
import { useId, useState } from 'react'

// Ogni riga contiene sfondo, colore della lattina, motivo e colore dei testi.
const palettes = [
  ['#e5d7ee', '#532680', '#fab5c2', '#f8e98c'],
  ['#f5d6c3', '#b03920', '#ffbd5e', '#fff3ba'],
  ['#d3e4ee', '#194f8c', '#79b8cd', '#ffe1a0'],
  ['#efd7cd', '#a83229', '#ec7751', '#fff1bb'],
  ['#e6e2bf', '#1e553d', '#b0bc58', '#ffe194'],
  ['#eddccb', '#843d29', '#d58d57', '#fff1ce'],
  ['#d4e5d9', '#10574f', '#65aea0', '#ffda7c'],
  ['#ebd6de', '#83264f', '#da8094', '#ffd184'],
]

// La prop beer è il record ricevuto dal catalogo o dalla scheda di dettaglio.
export default function Can({ beer }) {
  console.log('Can.jsx', beer)
  // Il prefisso impedisce interferenze fra due disegni presenti sulla stessa pagina.
  const id = useId()
  // Se il browser segnala un errore, sostituiamo la foto con il disegno.
  const [broken, setBroken] = useState(false)
  // Il modulo % assegna la stessa palette anche quando cambia l'ordinamento.
  const i = (59 - (beer.id % 8)) % 8
  // Usiamo l'indice calcolato per recuperare i quattro colori.
  const p = palettes[i]
  // Limitiamo la prima parola del nome a 16 caratteri per farla stare sulla lattina.
  const brand = beer.nome.split(' ')[0].toUpperCase().slice(0, 16)
  // Mostriamo solo percorsi locali con le estensioni previste dal backend.
  const photo =
    /^\/foto\/[\w-]+\.(webp|png|jpe?g)$/i.test(beer.foto_path) && !broken

  // Distanza dal centro del sole al bordo esterno di ogni raggio, in unità SVG.
  // Riduci questo valore per accorciare i raggi. Il disco centrale ha raggio 15.
  const rayRadius = 34
  // In SVG la y cresce verso il basso. Partendo dal centro a y=124, saliamo fino a y=90.
  const rayTipY = 124 - rayRadius

  // A ogni rendering scegliamo uno dei quattro disegni con un indice da 0 a 3.
  const randSvg = Math.floor(Math.random() * 4)
  const svgNames = ['mountains', 'sun', 'waves', 'forest'][randSvg] // Array di nomi SVG
  // Ogni chiave contiene il JSX di un paesaggio. Il nome estratto seleziona quello visibile.
  const svgImage = {
    mountains: (
      // Raggruppa i tre piani delle montagne e la fila di alberi in primo piano.
      <g>
        {/* Il profilo più lontano unisce le cime con segmenti L. La Z chiude la superficie da colorare. */}
        <path d="M60 138L86 110 96 119 117 96 160 146V166H60Z" fill={p[2]} />
        {/* Il secondo profilo sovrappone ombre scure sui fianchi delle montagne. */}
        <path
          d="M85 133L117 96 111 119 119 116 102 139 126 122 162 150V169H60V151Z"
          fill={p[1]}
        />
        {/* La cresta più bassa copre la base delle cime e crea un piano più vicino. */}
        <path d="M58 148L86 128 113 153 145 128 160 141V167H58Z" fill={p[2]} />
        {[66, 76, 85, 96, 123, 136, 149].map((x) => (
          // Ripete un abete alle sette coordinate x. Il resto x % 15 varia l'altezza della base.
          <path
            key={x}
            transform={`translate(${x} ${128 + (x % 15)})`}
            d="M0 0L-6 13H-3L-9 24H-4L-11 38H11L4 24H9L3 13H6Z"
            fill={p[1]}
          />
        ))}
      </g>
    ),
    sun: (
      <>
        {/* Il disco di raggio 26 crea lo sfondo luminoso dietro ai raggi. */}
        <circle cx="110" cy="124" r="26" fill={p[3]} />
        {/* Riunisce raggi, centro del sole e colline. Gli elementi successivi coprono quelli precedenti. */}
        <g>
          {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
            // Disegna un raggio. L106 porta al bordo esterno a quota rayTipY, H114 lo allarga e Z chiude la forma. Ogni copia ruota di 18° attorno a (110, 124).
            <path
              key={n}
              d={`M109 117L106 ${rayTipY}H114L111 117Z`}
              transform={'rotate(' + n * 18 + ' 110 124)'}
              fill={p[2]}
            />
          ))}
          {/* Il disco centrale di raggio 15 copre le estremità interne dei venti raggi. */}
          <circle cx="110" cy="124" r="15" fill={p[3]} />
          {/* La curva Q disegna la prima collina. T prosegue la curva riflettendo il punto di controllo. */}
          <path d="M55 150Q75 128 102 144T163 134V168H55Z" fill={p[2]} />
          {/* La collina in primo piano copre la parte inferiore del sole con il colore del corpo. */}
          <path d="M55 151Q85 168 115 147T164 153V168H55Z" fill={p[1]} />
        </g>
      </>
    ),
    waves: (
      // Raggruppa il mare e i due uccelli in volo.
      <g>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          // Ripete la stessa onda sette volte. translate la abbassa di 6 unità a ogni passo e n % 2 alterna i colori.
          <path
            key={n}
            transform={'translate(0 ' + n * 6 + ')'}
            d="M57 121Q72 108 88 122T120 122T152 122T184 122V145H57Z"
            fill={n % 2 ? p[2] : p[1]}
            stroke={p[3]}
          />
        ))}
        {/* Due tratti aperti formano le ali. Con fill="none" resta visibile solo il contorno. */}
        <path
          d="M93 107q4 -3 8 2q4 -5 8 -2M112 100q3 -2 6 2q4 -4 7 -2"
          fill="none"
          stroke={p[1]}
        />
      </g>
    ),
    forest: (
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
    ),
  }

  // Il ternario sceglie fra foto e illustrazione. lazy rimanda il download delle foto lontane.
  return (
    <div className="art" style={{ backgroundColor: photo ? '#f0ede6' : p[0] }}>
      {photo ? (
        <img
          src={beer.foto_path}
          alt={beer.nome}
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        // Il viewBox stabilisce un sistema di coordinate largo 220 e alto 230. Il centro orizzontale è x=110.
        <svg
          viewBox="0 0 220 230"
          role="img"
          aria-label="Illustrazione della lattina"
        >
          {/* Definisce sfumature e sagoma riutilizzabili. Diventano visibili quando un elemento le richiama per ID. */}
          <defs>
            {/* La sfumatura metal alterna grigi e bianco da sinistra a destra per simulare l'alluminio. */}
            <linearGradient id={id + 'metal'}>
              {/* Il grigio scuro iniziale segna il bordo sinistro del metallo. */}
              <stop stopColor="#656562" />
              {/* Al 14% della larghezza una striscia bianca simula il riflesso più intenso. */}
              <stop offset=".14" stopColor="#fff" />
              {/* Al 33% il grigio attenua il riflesso sinistro. */}
              <stop offset=".33" stopColor="#aaa" />
              {/* Al 58% il grigio chiaro crea un secondo punto di luce. */}
              <stop offset=".58" stopColor="#eee" />
              {/* All'81% il metallo si scurisce verso il fianco destro. */}
              <stop offset=".81" stopColor="#838381" />
              {/* Al 95% una sottile fascia chiara evidenzia il bordo. */}
              <stop offset=".95" stopColor="#ddd" />
              {/* Al 100% il grigio scuro chiude il profilo metallico. */}
              <stop offset="1" stopColor="#666" />
            </linearGradient>
            {/* La sfumatura shine combina ombre e luci trasparenti per dare volume alla grafica dell'etichetta. */}
            <linearGradient id={id + 'shine'}>
              {/* Sul lato sinistro il nero predefinito al 33% di opacità crea ombra. */}
              <stop stopOpacity=".33" />
              {/* All'8% della larghezza l'ombra si attenua fino al 6% di opacità. */}
              <stop offset=".08" stopOpacity=".06" />
              {/* Al 20% il bianco al 28% di opacità crea il riflesso principale. */}
              <stop offset=".2" stopColor="white" stopOpacity=".28" />
              {/* Al 39% il riflesso bianco diventa quasi invisibile. */}
              <stop offset=".39" stopColor="white" stopOpacity=".02" />
              {/* Al 59% la trasparenza totale lascia intatti i colori sottostanti. */}
              <stop offset=".59" stopOpacity="0" />
              {/* All'87% il nero al 25% di opacità suggerisce la curvatura destra. */}
              <stop offset=".87" stopOpacity=".25" />
              {/* Al 96% una luce bianca sottile stacca il fianco dal bordo. */}
              <stop offset=".96" stopColor="white" stopOpacity=".15" />
              {/* Al 100% il nero al 33% di opacità scurisce il bordo destro. */}
              <stop offset="1" stopOpacity=".33" />
            </linearGradient>
            {/* Definisce il contorno che limiterà la grafica al corpo della lattina. */}
            <clipPath id={id + 'body'}>
              {/* Le curve Q arrotondano le spalle, V traccia il fianco e i segmenti L restringono la base. */}
              <path d="M66 31 Q66 27 73 18H147Q154 27 154 31V195L148 205H72L66 195Z" />
            </clipPath>
          </defs>
          {/* L'ellisse larga e bassa con bordi sfocati disegna l'ombra sotto la lattina. */}
          <ellipse
            cx="116"
            cy="210"
            rx="56"
            ry="5"
            fill="#302110"
            opacity=".24"
            style={{ filter: 'blur(4px)' }}
          />
          {/* I due rettangoli figli ereditano il riempimento metal grazie al riferimento url con ID univoco. */}
          <g fill={'url(#' + id + 'metal)'}>
            {/* Il rettangolo inferiore arrotondato con rx=5 simula il fondello metallico. */}
            <rect x="71" y="196" width="78" height="13" rx="5" />
            {/* Il rettangolo alto solo 6 unità disegna il bordo del coperchio. */}
            <rect x="70" y="14" width="80" height="6" rx="3" />
          </g>
          {/* Applica il ritaglio body a tutti i disegni interni. I tratti che superano il contorno restano nascosti. */}
          <g clipPath={'url(#' + id + 'body)'}>
            {/* Stende il colore principale p[1] su tutta l'area dell'etichetta. */}
            <rect x="66" y="18" width="88" height="190" fill={p[1]} />
            {/* Ogni M inizia un nuovo tratto. Le quattro H disegnano due filetti sopra e due sotto. */}
            <path
              d="M66 31H154M66 35H154M66 188H154M66 192H154"
              stroke={p[3]}
              strokeWidth="1"
            />
            {/* Condivide colore, font e allineamento centrale fra le tre scritte superiori. */}
            <g fill={p[3]} textAnchor="middle" fontFamily="Barlow Condensed">
              {/* Le tre stelle decorano la parte alta. letterSpacing regola lo spazio fra i simboli. */}
              <text x="110" y="45" fontSize="9" letterSpacing="3">
                ✦ ✦ ✦
              </text>
              {/* Centra il nome e adatta lettere e spazi alla larghezza di 76 unità. */}
              <text
                x="110"
                y="73"
                fontSize="28"
                textLength="76"
                lengthAdjust="spacingAndGlyphs"
              >
                {brand}
              </text>
              {/* La linea di base di BIRRA è a y=83. Il raggio verticale più alto arriva a y=90. */}
              <text x="110" y="83" fontSize="7" letterSpacing="1.5">
                B I R R A
              </text>
            </g>

            {/* Inseriamo qui il paesaggio scelto, sopra lo sfondo e sotto la fascia della gradazione. */}
            {svgImage[svgNames]}
            
            {/* Copre il margine inferiore del paesaggio con una fascia uniforme per la gradazione. */}
            <rect x="66" y="166" width="88" height="20" fill={p[1]} />
            {/* Centra la percentuale di alcol nella fascia usando il valore abv della birra. */}
            <text
              x="110"
              y="180"
              textAnchor="middle"
              fontSize="9"
              letterSpacing="1.6"
              fontFamily="Barlow Condensed"
              fill={p[3]}
            >
              {beer.abv} %
            </text>
            {/* Scrive il nome del motivo e il numero della birra con almeno tre cifre. */}
            <text
              x="110"
              y="200"
              textAnchor="middle"
              fontSize="7"
              letterSpacing="1.6"
              fontFamily="Barlow Condensed"
              fill={p[0]}
            >
              {svgNames + ` N° ${String(beer.id).padStart(3, '0')}`}
            </text>
            {/* Sovrappone shine per ultimo, così il riflesso attraversa sia il disegno sia il testo. */}
            <rect
              x="66"
              y="18"
              width="88"
              height="190"
              fill={'url(#' + id + 'shine)'}
            />
          </g>
        </svg>
      )}
    </div>
  )
}
