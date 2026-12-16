<script setup>
import { computed, ref, useId } from 'vue'
const props = defineProps({ beer: Object })
const id = useId()
const broken = ref(false)
// La palette è stabile per ogni birra, anche dopo aver riordinato il catalogo.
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
const i = computed(() => (59 - (props.beer.id % 8)) % 8)
const p = computed(() => palettes[i.value])
const brand = computed(() =>
  props.beer.nome.split(' ')[0].toUpperCase().slice(0, 16),
)
const photo = computed(
  () =>
    /^\/foto\/[\w-]+\.(webp|png|jpe?g)$/i.test(props.beer.foto_path) &&
    !broken.value,
)
</script>

<template>
  <div class="art" :style="{ backgroundColor: photo ? '#f0ede6' : p[0] }">
    <img
      v-if="photo"
      :src="beer.foto_path"
      :alt="beer.nome"
      loading="lazy"
      @error="broken = true"
    />
    <svg
      v-else
      viewBox="0 0 220 230"
      role="img"
      aria-label="Illustrazione della lattina"
    >
      <defs>
        <linearGradient :id="id + 'metal'">
          <stop stop-color="#656562" />
          <stop offset=".14" stop-color="#fff" />
          <stop offset=".33" stop-color="#aaa" />
          <stop offset=".58" stop-color="#eee" />
          <stop offset=".81" stop-color="#838381" />
          <stop offset=".95" stop-color="#ddd" />
          <stop offset="1" stop-color="#666" />
        </linearGradient>
        <linearGradient :id="id + 'shine'">
          <stop stop-opacity=".33" />
          <stop offset=".08" stop-opacity=".06" />
          <stop offset=".2" stop-color="white" stop-opacity=".28" />
          <stop offset=".39" stop-color="white" stop-opacity=".02" />
          <stop offset=".59" stop-opacity="0" />
          <stop offset=".87" stop-opacity=".25" />
          <stop offset=".96" stop-color="white" stop-opacity=".15" />
          <stop offset="1" stop-opacity=".33" />
        </linearGradient>
        <clipPath :id="id + 'body'">
          <path
            d="M66 31 Q66 27 73 18H147Q154 27 154 31V195L148 205H72L66 195Z"
          />
        </clipPath>
      </defs>
      <ellipse
        cx="116"
        cy="210"
        rx="56"
        ry="5"
        fill="#302110"
        opacity=".24"
        style="filter: blur(4px)"
      />
      <g :fill="'url(#' + id + 'metal)'">
        <rect x="71" y="196" width="78" height="13" rx="5" />
        <rect x="70" y="14" width="80" height="6" rx="3" />
      </g>
      <g :clip-path="'url(#' + id + 'body)'">
        <rect x="66" y="18" width="88" height="190" :fill="p[1]" />
        <path
          d="M66 31H154M66 35H154M66 188H154M66 192H154"
          :stroke="p[3]"
          stroke-width="1"
        />
        <g :fill="p[3]" text-anchor="middle" font-family="Barlow Condensed">
          <text x="110" y="51" font-size="9" letter-spacing="3">✦ ✦ ✦</text>
          <text
            x="110"
            y="78"
            font-size="28"
            textLength="76"
            lengthAdjust="spacingAndGlyphs"
          >
            {{ brand }}
          </text>
          <text x="110" y="89" font-size="7" letter-spacing="1.5">
            B I R R A
          </text>
        </g>
        <circle cx="110" cy="124" r="26" :fill="p[3]" />
        <g v-if="i % 3 === 0">
          <path d="M60 138L86 110 96 119 117 96 160 146V166H60Z" :fill="p[2]" />
          <path
            d="M85 133L117 96 111 119 119 116 102 139 126 122 162 150V169H60V151Z"
            :fill="p[1]"
          />
          <path
            d="M58 148L86 128 113 153 145 128 160 141V167H58Z"
            :fill="p[2]"
          />
          <path
            v-for="x in [66, 76, 85, 96, 123, 136, 149]"
            :key="x"
            :transform="'translate(' + x + ' ' + (128 + (x % 15)) + ')'"
            d="M0 0L-6 13H-3L-9 24H-4L-11 38H11L4 24H9L3 13H6Z"
            :fill="p[1]"
          />
        </g>
        <g v-else-if="i % 3 === 1">
          <path
            v-for="n in 20"
            :key="n"
            d="M109 117L106 80H114L111 117Z"
            :transform="'rotate(' + n * 18 + ' 110 124)'"
            :fill="p[2]"
          />
          <circle cx="110" cy="124" r="15" :fill="p[3]" />
          <path d="M55 150Q75 128 102 144T163 134V168H55Z" :fill="p[2]" />
          <path d="M55 151Q85 168 115 147T164 153V168H55Z" :fill="p[1]" />
        </g>
        <g v-else>
          <path
            v-for="n in 7"
            :key="n"
            :transform="'translate(0 ' + n * 6 + ')'"
            d="M57 121Q72 108 88 122T120 122T152 122T184 122V145H57Z"
            :fill="n % 2 ? p[2] : p[1]"
            :stroke="p[3]"
          />
          <path
            d="M93 107q4 -3 8 2q4 -5 8 -2M112 100q3 -2 6 2q4 -4 7 -2"
            fill="none"
            :stroke="p[1]"
          />
        </g>
        <rect x="66" y="166" width="88" height="20" :fill="p[1]" />
        <text
          x="110"
          y="180"
          text-anchor="middle"
          font-size="9"
          letter-spacing="1.6"
          font-family="Barlow Condensed"
          :fill="p[3]"
        >
          N° {{ String(beer.id).padStart(3, '0') }}
        </text>
        <rect
          x="66"
          y="18"
          width="88"
          height="190"
          :fill="'url(#' + id + 'shine)'"
        />
      </g>
    </svg>
  </div>
</template>
