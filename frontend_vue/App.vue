<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import {
  Hop,
  Plus,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
  Heart,
  ArrowDownUp,
  ChevronDown,
  Star,
  LogOut,
  MapPin,
  Factory,
  Beer,
  ScanBarcode,
  Check,
  ArrowUpRight,
  Library,
  Camera,
} from '@lucide/vue'
import Can from './Can.vue'
import { api, all, session } from './client.js'

const beers = ref([]),
  user = ref(null),
  loading = ref(true),
  loadError = ref('')
const saved = ref(JSON.parse(localStorage.getItem('savedBeers') || '[]'))
const favorites = ref(false),
  search = ref(''),
  sort = ref('recent'),
  limit = ref(12)
const brewery = ref(''),
  style = ref(''),
  origin = ref(''),
  filters = ref(false)
const modal = ref(),
  view = ref(''),
  current = ref(),
  next = ref('')
const draft = ref({}),
  reviews = ref([]),
  options = ref({}),
  photo = ref(null)
const busy = ref(false),
  error = ref(''),
  notice = ref(''),
  pending = ref(false)
const labels = {
  login: 'Accedi',
  account: 'Area personale',
  beers: 'Aggiungi birra',
  breweries: 'Aggiungi birrificio',
  locations: 'Aggiungi location',
}
const links = {
  breweries: 'birrificio_id',
  locations: 'location_id',
  styles: 'stile_id',
}
const relations = {
  breweries: 'Birrificio',
  locations: 'Location',
  styles: 'Stile',
}
const actions = { beers: Beer, breweries: Factory, locations: MapPin }
const unique = (get) =>
  [...new Set(beers.value.map(get).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'it'),
  )
const normalized = (s) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const active = computed(
  () => [brewery.value, style.value, origin.value].filter(Boolean).length,
)
const results = computed(() => {
  const term = normalized(search.value.trim())
  const rows = beers.value.filter(
    (b) =>
      (!favorites.value || saved.value.includes(b.id)) &&
      (!brewery.value || b.birrificio?.nome === brewery.value) &&
      (!style.value || b.stile?.nome === style.value) &&
      (!origin.value || b.birrificio?.nazione === origin.value) &&
      normalized(
        [b.nome, b.birrificio?.nome, b.stile?.nome, b.codice].join(' '),
      ).includes(term),
  )
  if (sort.value === 'name')
    rows.sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
  if (sort.value === 'abv') rows.sort((a, b) => (b.abv ?? -1) - (a.abv ?? -1))
  return rows
})
watch(results, () => (limit.value = 12))
function switchTab(onlyFavorites) {
  favorites.value = onlyFavorites
  reset()
}
function choosePhoto(event) {
  photo.value = event.target.files[0]
  delete draft.value.foto_path
}
function reset() {
  search.value = brewery.value = style.value = origin.value = ''
}
function toggle(id) {
  saved.value = saved.value.includes(id)
    ? saved.value.filter((i) => i !== id)
    : [...saved.value, id]
  localStorage.setItem('savedBeers', JSON.stringify(saved.value))
}
const abv = (b) =>
  b.abv == null ? '' : Number(b.abv).toLocaleString('it-IT') + '%'
const volume = (b) => (/^\d+$/.test(b.formato) ? b.formato + ' cl' : b.formato)
const date = (value) =>
  new Date(value).toLocaleDateString('it-IT', { timeZone: 'UTC' })
let timer
function notify(text) {
  notice.value = text
  clearTimeout(timer)
  timer = setTimeout(() => (notice.value = ''), 3500)
}
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    beers.value = await all('beers', false)
  } catch {
    loadError.value =
      'Catalogo non disponibile. Controlla la connessione al server.'
  } finally {
    loading.value = false
  }
}
function logout() {
  session.token = null
  user.value = null
  reviews.value = []
  options.value = {}
  close()
}
window.addEventListener('expired', () => {
  logout()
  notify('Sessione scaduta. Accedi di nuovo.')
})
onMounted(async () => {
  if (session.token) {
    try {
      user.value = await api('auth/me')
    } catch {
      logout()
    }
  }
  await load()
})

// Le richieste di una scheda chiusa non devono aggiornare quella successiva.
let generation = 0
function close() {
  generation++
  modal.value.close()
  view.value = ''
  draft.value = {}
  photo.value = null
}
async function open(page) {
  const request = ++generation
  error.value = ''
  pending.value = false
  draft.value = {}
  photo.value = null
  if (!user.value && page !== 'detail') {
    next.value = page
    page = 'login'
  }
  view.value = page
  if (!modal.value.open) modal.value.showModal()
  modal.value.scrollTop = 0
  try {
    if (page === 'detail') {
      reviews.value = []
      if (!user.value) return
      pending.value = true
      const rows = await all('reviews?beer_id=' + current.value.id)
      if (request === generation) reviews.value = rows
    }
    if (page === 'beers') {
      pending.value = true
      const entries = await Promise.all(
        Object.keys(links).map(async (key) => [key, await all(key)]),
      )
      if (request === generation) options.value = Object.fromEntries(entries)
    }
  } catch (e) {
    if (request === generation) error.value = e.message
  } finally {
    if (request === generation) pending.value = false
  }
}
function detail(b) {
  current.value = b
  open('detail')
}
function loginFromDetail() {
  next.value = 'detail'
  view.value = 'login'
  error.value = ''
  modal.value.scrollTop = 0
}
async function sendPhoto(file, route) {
  const body = new FormData()
  body.append('foto', file)
  return api(route, body)
}
async function scan(event) {
  const file = event.target.files[0]
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    const { codice } = await sendPhoto(file, 'photos/scan')
    if (codice.length > 250)
      throw new Error('Il codice supera i 250 caratteri consentiti.')
    draft.value.codice = codice
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
    event.target.value = ''
  }
}
async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const page = view.value
    if (page === 'login') {
      const result = await api('auth/login', draft.value, false)
      session.token = result.token
      user.value = await api('auth/me')
      await open(next.value)
    } else if (page === 'detail') {
      const row = await api('reviews', {
        ...draft.value,
        beer_id: current.value.id,
      })
      reviews.value.unshift(row)
      draft.value = {}
      notify('Recensione pubblicata')
    } else {
      const data = Object.fromEntries(
        Object.entries(draft.value).filter(([, v]) => v !== '' && v != null),
      )
      if (page === 'beers' && photo.value && !data.foto_path) {
        data.foto_path = (await sendPhoto(photo.value, 'photos')).foto_path
        draft.value.foto_path = data.foto_path
      }
      const row = await api(page, data)
      if (page === 'beers') {
        beers.value.unshift(row)
        reset()
        favorites.value = false
        sort.value = 'recent'
        detail(row)
      } else close()
      notify(row.nome + ' · Salvataggio completato')
    }
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <header>
    <nav>
      <button
        class="logo"
        @click="switchTab(false)"
      >
        <Hop :size="33" />Lattine di Birra
      </button>
      <div class="tabs">
        <button
          :class="{ selected: !favorites }"
          @click="switchTab(false)"
        >
          <Library />Catalogo
        </button>
        <button
          :class="{ selected: favorites }"
          @click="switchTab(true)"
        >
          <Heart />Preferite
        </button>
      </div>
      <button class="access" @click="open('account')">
        <UserRound />{{ user?.username || 'Accedi' }}
      </button>
    </nav>
  </header>
  <main>
    <div class="title">
      <h1>
        {{ favorites ? 'Le preferite' : 'Catalogo birre' }}
        <small v-if="!loading && !loadError">{{ results.length }}</small>
      </h1>
      <button class="primary" @click="open('beers')">
        <Plus /> Aggiungi birra
      </button>
    </div>
    <div class="tools">
      <label class="search"
        ><Search /><input
          v-model="search"
          type="search"
          aria-label="Cerca nel catalogo"
          placeholder="Cerca birra, birrificio o codice…"
      /></label>
      <button
        class="control"
        :class="{ on: active || filters }"
        :aria-expanded="filters"
        @click="filters = !filters"
      >
        <SlidersHorizontal />Filtri {{ active || '' }}
      </button>
      <label class="control"
        ><ArrowDownUp /><select aria-label="Ordina per" v-model="sort">
          <option value="recent">Più recenti</option>
          <option value="name">Nome A–Z</option>
          <option value="abv">Gradazione ↓</option></select
        ><ChevronDown
      /></label>
    </div>
    <div class="filters" v-if="filters">
      <select aria-label="Birrificio" v-model="brewery">
        <option value="">Tutti i birrifici</option>
        <option v-for="n in unique((b) => b.birrificio?.nome)" :key="n">
          {{ n }}
        </option>
      </select>
      <select aria-label="Stile" v-model="style">
        <option value="">Tutti gli stili</option>
        <option v-for="n in unique((b) => b.stile?.nome)" :key="n">
          {{ n }}
        </option>
      </select>
      <select aria-label="Paese" v-model="origin">
        <option value="">Tutti i Paesi</option>
        <option v-for="n in unique((b) => b.birrificio?.nazione)" :key="n">
          {{ n }}
        </option>
      </select>
      <button @click="reset">Azzera filtri</button>
    </div>
    <section class="grid">
      <article v-for="b in results.slice(0, limit)" :key="b.id">
        <button class="card" @click="detail(b)">
          <Can :beer="b" />
          <div class="info">
            <div class="eyebrow">
              {{ b.birrificio?.nome || 'Birrificio non indicato' }}
            </div>
            <h2>{{ b.nome }}</h2>
            <div class="spec">
              {{
                [b.stile?.nome, abv(b), volume(b)]
                  .filter(Boolean)
                  .join('   ·   ') || 'Vedi scheda'
              }}<ArrowUpRight />
            </div>
          </div>
        </button>
        <button
          class="heart"
          :aria-label="'Preferita ' + b.nome"
          :aria-pressed="saved.includes(b.id)"
          @click="toggle(b.id)"
        >
          <Heart :fill="saved.includes(b.id) ? 'currentColor' : 'none'" />
        </button>
      </article>
    </section>
    <div v-if="loading || loadError || !results.length" class="empty">
      <h2>
        {{
          loading
            ? 'Caricamento…'
            : loadError ||
              (favorites && !saved.length
                ? 'Usa il cuore per salvare qui le tue birre'
                : 'Nessuna birra trovata')
        }}
      </h2>
      <button v-if="loadError" @click="load">Riprova</button>
      <button
        v-else-if="!loading"
        @click="switchTab(false)"
      >
        Torna al catalogo
      </button>
    </div>
    <button
      v-if="results.length > limit"
      class="more control"
      @click="limit += 12"
    >
      Mostra altre birre <ChevronDown />
    </button>
  </main>
  <dialog
    ref="modal"
    @cancel.prevent="!busy && close()"
    @click.self="!busy && close()"
  >
    <div class="panel" v-if="view">
      <button class="close" aria-label="Chiudi" :disabled="busy" @click="close">
        <X />
      </button>
      <template v-if="view === 'detail'">
        <Can :beer="current" :key="current.id" />
        <p class="eyebrow">{{ current.birrificio?.nome }}</p>
        <h2>{{ current.nome }}</h2>
        <p class="description">{{ current.descrizione }}</p>
        <dl>
          <template
            v-for="(v, k) in {
              Stile: current.stile?.nome,
              Gradazione: abv(current),
              Formato: volume(current),
              Colore: current.colore,
              Paese: current.birrificio?.nazione,
              Location: current.location?.nome,
              Codice: current.codice,
              Acquisto: current.data_acquisto && date(current.data_acquisto),
              Prezzo:
                current.prezzo_acquisto &&
                Number(current.prezzo_acquisto).toFixed(2).replace('.', ',') +
                  ' €',
            }"
            :key="k"
          >
            <div v-if="v">
              <dt>{{ k }}</dt>
              <dd>{{ v }}</dd>
            </div>
          </template>
        </dl>
        <h3>Recensioni</h3>
        <button v-if="!user" class="primary" @click="loginFromDetail">
          Accedi per leggere e commentare
        </button>
        <form v-else @submit.prevent="submit">
          <div class="stars">
            <button
              v-for="n in 5"
              type="button"
              :key="n"
              :aria-label="n + ' stelle'"
              :aria-pressed="draft.voto === n"
              @click="draft.voto = n"
            >
              <Star :fill="n <= draft.voto ? 'currentColor' : 'none'" />
            </button>
          </div>
          <textarea
            aria-label="Commento"
            v-model.trim="draft.commento"
            placeholder="Cosa ne pensi di questa birra?"
            maxlength="10000"
            required
          ></textarea>
          <button
            class="primary"
            :disabled="busy || pending || !draft.voto || !draft.commento"
          >
            Pubblica recensione
          </button>
          <div v-for="r in reviews" :key="r.id" class="review">
            <b>{{ '★'.repeat(r.voto) }}</b> · {{ date(r.created_at) }}
            {{ r.user_id === user.id ? '· Tu' : '' }}
            <p>{{ r.commento }}</p>
          </div>
        </form>
      </template>
      <template v-else>
        <h2>{{ labels[view] }}</h2>
        <div v-if="view === 'account'" class="account">
          <p>
            {{ user.username }} ·
            {{ user.ruolo === 'admin' ? 'Amministratore' : 'Utente' }}
          </p>
          <button
            v-for="(icon, key) in actions"
            :key="key"
            class="control"
            @click="open(key)"
          >
            <component :is="icon" />{{ labels[key] }}
          </button>
          <button @click="logout"><LogOut />Esci</button>
        </div>
        <form v-else @submit.prevent="submit" :key="view">
          <template v-if="view === 'login'">
            <label
              >Nome utente<input
                v-model.trim="draft.username"
                autocomplete="username"
                required
                maxlength="100"
            /></label>
            <label
              >Password<input
                type="password"
                v-model="draft.password"
                autocomplete="current-password"
                required
            /></label>
          </template>
          <template v-else>
            <label
              >Nome *<input v-model.trim="draft.nome" required maxlength="250"
            /></label>
            <template v-if="view === 'breweries'">
              <label>Città<input v-model.trim="draft.citta" /></label>
              <label>Nazione<input v-model.trim="draft.nazione" /></label>
            </template>
            <template v-if="view === 'beers'">
              <label v-for="(field, key) in links" :key="field"
                >{{ relations[key] }}
                <select v-model="draft[field]">
                  <option :value="undefined">Seleziona</option>
                  <option
                    v-for="item in options[key]"
                    :key="item.id"
                    :value="item.id"
                  >
                    {{ item.nome
                    }}{{ item.ebc != null ? ' · ' + item.ebc + ' EBC' : '' }}
                  </option>
                </select>
              </label>
              <div class="pair">
                <label
                  >Gradazione (%)<input
                    type="number"
                    step=".01"
                    min="0"
                    max="100"
                    v-model="draft.abv"
                /></label>
                <label
                  >Formato<input
                    placeholder="33 cl"
                    v-model.trim="draft.formato"
                /></label>
                <label>Colore<input v-model.trim="draft.colore" /></label>
                <label
                  >Prezzo (€)<input
                    type="number"
                    min="0"
                    step=".01"
                    max="99999999.99"
                    v-model="draft.prezzo_acquisto"
                /></label>
              </div>
              <label
                >Data di acquisto<input
                  type="date"
                  v-model="draft.data_acquisto"
              /></label>
              <label
                >Codice<input v-model.trim="draft.codice" maxlength="250"
              /></label>
              <label class="pick"
                ><ScanBarcode />Leggi codice da una foto<input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  :disabled="busy"
                  @change="scan"
              /></label>
              <label
                ><span><Camera /> Foto della birra</span
                ><input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  @change="choosePhoto"
              /></label>
              <label
                >Descrizione<textarea
                  maxlength="10000"
                  v-model.trim="draft.descrizione"
                ></textarea>
              </label>
            </template>
          </template>
          <button class="primary" :disabled="busy || pending">
            {{ busy ? 'Attendi…' : view === 'login' ? 'Accedi' : 'Salva' }}
          </button>
        </form>
      </template>
      <p v-if="pending">Caricamento…</p>
      <p role="alert" v-if="error">{{ error }}</p>
      <div v-if="notice" role="status"><Check />{{ notice }}</div>
    </div>
  </dialog>
  <div v-if="notice && !view" role="status"><Check />{{ notice }}</div>
</template>
