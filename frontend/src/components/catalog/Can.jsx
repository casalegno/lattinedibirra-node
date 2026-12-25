// useId distingue le sfumature di ogni SVG. useState ricorda eventuali foto mancanti.
import { useId, useState } from 'react'
// Il registro associa ogni nome a un componente React indipendente.
import { svgImage, activeMotifs } from '../svg'

// Ogni riga contiene sfondo, colore della lattina, motivo e colore dei testi.
const palettes = [
  ['#e5d7ee', '#532680', '#fab5c2', '#f8e98c', '#9c6ade', '#2d1447'],
  ['#f5d6c3', '#b03920', '#ffbd5e', '#fff3ba', '#e06d3b', '#5c190e'],
  ['#d3e4ee', '#194f8c', '#79b8cd', '#ffe1a0', '#3d85b8', '#0e2c4f'],
  ['#efd7cd', '#a83229', '#ec7751', '#fff1bb', '#d45339', '#591712'],
  ['#e6e2bf', '#1e553d', '#b0bc58', '#ffe194', '#588c52', '#103022'],
  ['#eddccb', '#843d29', '#d58d57', '#fff1ce', '#b5633d', '#471e13'],
  ['#d4e5d9', '#10574f', '#65aea0', '#ffda7c', '#2f8275', '#09302b'],
  ['#ebd6de', '#83264f', '#da8094', '#ffd184', '#b84b70', '#471229'],
  ['#ebd6de', '#484848', '#261c0a', '#543f1d', '#8c7a6b', '#14110d'],
]

// La prop beer è il record ricevuto dal catalogo o dalla scheda di dettaglio.
/**
 * Mostra la foto disponibile oppure disegna una lattina con la palette della birra.
 * @param {object} props - Proprietà ricevute dal componente.
 * @param {object} props.beer - Record con ID, nome e percorso della foto.
 * @param {string} [props.motif] - Chiave del motivo SVG da usare al posto della scelta casuale.
 * @returns {import('react').ReactElement}
 * @see BeerCard (./BeerCard.jsx)
 * @see BeerDetail (./BeerDetail.jsx)
 */
export default function Can({ beer, motif }) {
  // Il prefisso impedisce interferenze fra due disegni presenti sulla stessa pagina.
  const id = useId()
  // Ricordiamo quale URL è fallito. Se cambia la foto, il browser potrà provare il nuovo URL.
  const [failedUrl, setFailedUrl] = useState(null)
  // Il modulo % assegna la stessa palette anche quando cambia l'ordinamento.
  const i = (59 - (beer.id % 8)) % 8
  // Usiamo l'indice calcolato per recuperare i quattro colori.
  const p = palettes[i]
  // Limitiamo la prima parola del nome a 16 caratteri per farla stare sulla lattina.
  const brand = beer.nome.split(' ')[0].toUpperCase().slice(0, 16)
  // Alcuni record contengono solo il nome del file, altri il percorso pubblico completo.
  // Il gruppo (?:/foto/)? è facoltativo. Il primo gruppo catturato contiene solo il nome.
  const match = /^(?:\/foto\/)?([\w-]+\.(?:webp|png|jpe?g))$/i.exec(
    beer.foto_path,
  )
  // Convertiamo entrambi i formati nella URL che Express espone, per esempio /foto/rossa.webp.
  const photoUrl = match ? '/foto/' + match[1] : null
  // La regex controlla il formato. Il browser verifica il file quando carica l'immagine.
  const photo = photoUrl && photoUrl !== failedUrl

  // Un nome esplicito, per esempio motif="sun", permette di provare un disegno preciso.
  // Altrimenti scegliamo a caso tra le varianti attive, come nel catalogo originale.
  const svgName = Object.hasOwn(svgImage, motif)
    ? motif
    : activeMotifs[Math.floor(Math.random() * activeMotifs.length)]
  // La maiuscola indica a React che Motif è un componente e non un tag HTML.
  const Motif = svgImage[svgName]

  const artStyle = photo
    ? {
        backgroundColor: '#3054D7',
        background: `linear-gradient(90deg,
     rgba(48, 84, 215, 1) 0%,
     rgba(96, 123, 224, 1) 28%,
     rgba(23, 44, 120, 1) 50%,
     rgba(23, 44, 120, 1) 55%,
     rgba(96, 123, 224, 1) 73%,
     rgba(48, 84, 215, 1) 100%)
     `,
      }
    : { backgroundColor: p[0] }
  // Il ternario sceglie fra foto e illustrazione. lazy rimanda il download delle foto lontane.
  return (
    <div className="art" style={artStyle}>
      {photo ? (
        <img
          src={photoUrl}
          alt={beer.nome}
          loading="lazy"
          onError={
            /**
             * Ricorda la foto irraggiungibile per mostrare il disegno.
             * @returns {void}
             * @see Can → onError
             */
            () => setFailedUrl(photoUrl)
          }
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

            {/* Passiamo i colori al solo disegno selezionato, sopra lo sfondo e sotto la fascia della gradazione. */}
            <Motif p={p} />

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
              {svgName + ` N° ${String(beer.id).padStart(3, '0')}`}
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
