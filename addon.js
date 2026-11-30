const { addonBuilder } = require('stremio-addon-sdk')
const tmdb = require('./tmdb')
const pkg = require('./package.json')

// TMDB genre ids with French labels (stable lists, hardcoded to keep the manifest static).
const MOVIE_GENRES = {
	Action: 28, Aventure: 12, Animation: 16, 'Comédie': 35, Crime: 80, Documentaire: 99,
	Drame: 18, Familial: 10751, Fantastique: 14, Histoire: 36, Horreur: 27, Musique: 10402,
	'Mystère': 9648, Romance: 10749, 'Science-Fiction': 878, 'Téléfilm': 10770,
	Thriller: 53, Guerre: 10752, Western: 37,
}
const TV_GENRES = {
	'Action & Aventure': 10759, Animation: 16, 'Comédie': 35, Crime: 80, Documentaire: 99,
	Drame: 18, Familial: 10751, Enfants: 10762, 'Mystère': 9648, 'Actualités': 10763,
	'Téléréalité': 10764, 'Science-Fiction & Fantastique': 10765, Feuilleton: 10766,
	'Talk-show': 10767, 'Guerre & Politique': 10768, Western: 37,
}
const GENRE_NAME = {
	movie: Object.fromEntries(Object.entries(MOVIE_GENRES).map(([n, id]) => [id, n])),
	tv: Object.fromEntries(Object.entries(TV_GENRES).map(([n, id]) => [id, n])),
}

const today = () => new Date().toISOString().slice(0, 10)

// Each catalog: Stremio type, TMDB type, discover params, and whether it accepts search.
const CATALOGS = {
	'fr-movies-popular': {
		type: 'movie', tmdb: 'movie', name: 'Films français – Populaires', search: true,
		params: () => ({ sort_by: 'popularity.desc' }),
	},
	'fr-movies-new': {
		type: 'movie', tmdb: 'movie', name: 'Films français – Nouveautés',
		params: () => ({ sort_by: 'primary_release_date.desc', 'primary_release_date.lte': today(), 'vote_count.gte': 20 }),
	},
	'fr-movies-top': {
		type: 'movie', tmdb: 'movie', name: 'Films français – Les mieux notés',
		params: () => ({ sort_by: 'vote_average.desc', 'vote_count.gte': 300 }),
	},
	'fr-series-popular': {
		type: 'series', tmdb: 'tv', name: 'Séries françaises – Populaires', search: true,
		params: () => ({ sort_by: 'popularity.desc' }),
	},
	'fr-series-top': {
		type: 'series', tmdb: 'tv', name: 'Séries françaises – Les mieux notées',
		params: () => ({ sort_by: 'vote_average.desc', 'vote_count.gte': 100 }),
	},
}

const manifest = {
	id: 'community.cinema-francais',
	version: pkg.version,
	name: 'Cinéma Français',
	logo: 'https://raw.githubusercontent.com/cocokoloa/stremio-cinema-francais/main/logo.png',
	description: 'Films et séries français (langue originale française) : populaires, nouveautés, mieux notés, par genre. '
		+ 'French-language films and series catalogs, powered by TMDB. Catalog only: streams come from your other addons.',
	resources: ['catalog'],
	types: ['movie', 'series'],
	idPrefixes: ['tt'],
	catalogs: Object.entries(CATALOGS).map(([id, c]) => ({
		id,
		type: c.type,
		name: c.name,
		extra: [
			...(c.search ? [{ name: 'search', isRequired: false }] : []),
			{ name: 'genre', isRequired: false, options: Object.keys(c.tmdb === 'movie' ? MOVIE_GENRES : TV_GENRES) },
			{ name: 'skip', isRequired: false },
		],
	})),
}

// Stremio sends skip = number of items already loaded. Every page except the last holds exactly
// PAGE_SIZE titles, so skip/PAGE_SIZE is the page number and pages never overlap.
const PAGE_SIZE = 100
const TMDB_PER_PAGE = 20
const TMDB_MAX_PAGE = 500 // TMDB discover refuses pages above 500
const CACHE_SECONDS = 6 * 60 * 60

function toMeta(item, c, imdb) {
	const date = item.release_date || item.first_air_date || ''
	return {
		id: imdb,
		type: c.type,
		name: item.title || item.name,
		poster: item.poster_path ? `${tmdb.IMG}/w500${item.poster_path}` : undefined,
		background: item.backdrop_path ? `${tmdb.IMG}/w1280${item.backdrop_path}` : undefined,
		description: item.overview || undefined,
		releaseInfo: date.slice(0, 4) || undefined,
		genres: (item.genre_ids || []).map(id => GENRE_NAME[c.tmdb][id]).filter(Boolean),
	}
}

// Attach IMDb ids and drop titles without one (Stremio needs tt ids to show details and find streams).
async function withImdb(c, results) {
	const ids = await tmdb.mapLimit(results, 10, r => tmdb.imdbId(c.tmdb, r.id))
	return results.map((r, i) => ids[i] && toMeta(r, c, ids[i])).filter(Boolean)
}

async function searchCatalog(c, query) {
	const pages = await Promise.all([1, 2, 3].map(page =>
		tmdb.get(`/search/${c.tmdb}`, { query, language: 'fr-FR', include_adult: 'false', page })))
	return withImdb(c, pages.flatMap(p => p.results).filter(r => r.original_language === 'fr'))
}

const cache = new Map() // key -> { at, value } (a Promise, so concurrent requests share one fetch)
function cached(key, fn) {
	const hit = cache.get(key)
	if (hit && Date.now() - hit.at < CACHE_SECONDS * 1000) return hit.value
	if (cache.size > 5000) { // drop expired entries so a long-running server doesn't grow forever
		for (const [k, v] of cache) if (Date.now() - v.at >= CACHE_SECONDS * 1000) cache.delete(k)
	}
	const value = fn()
	value.catch(() => cache.delete(key))
	cache.set(key, { at: Date.now(), value })
	return value
}

// Page n of a discover catalog: { metas, end, done }. `end` is the raw TMDB position where it stopped,
// so page n+1 starts exactly there. Earlier pages come from the cache (or are rebuilt once after a restart).
function discoverPage(c, catalogId, genre, n) {
	return cached(`page|${catalogId}|${genre}|${n}`, async () => {
		const start = n === 0 ? { end: 0, done: false } : await discoverPage(c, catalogId, genre, n - 1)
		if (start.done) return { metas: [], end: start.end, done: true }

		const genres = c.tmdb === 'movie' ? MOVIE_GENRES : TV_GENRES
		const base = {
			...c.params(),
			with_original_language: 'fr',
			language: 'fr-FR',
			include_adult: 'false',
			...(genres[genre] ? { with_genres: genres[genre] } : {}),
		}
		const fetchPage = p => cached(`discover|${catalogId}|${genre}|${p}`, () => tmdb.get(`/discover/${c.tmdb}`, { ...base, page: p }))

		const metas = []
		const seen = new Set()
		let pos = start.end
		let done = false
		// Prefetch the next 5 TMDB pages in parallel (usually enough for 100 titles), then continue one by one.
		const first = Math.floor(pos / TMDB_PER_PAGE) + 1
		for (let p = first; p < first + 5 && p <= TMDB_MAX_PAGE; p++) fetchPage(p).catch(() => {})

		while (metas.length < PAGE_SIZE) {
			const tmdbPage = Math.floor(pos / TMDB_PER_PAGE) + 1
			if (tmdbPage > TMDB_MAX_PAGE) { done = true; break }
			const res = await fetchPage(tmdbPage)
			const offset = pos % TMDB_PER_PAGE
			const slice = res.results.slice(offset)
			if (!slice.length) { done = true; break }

			const ids = await tmdb.mapLimit(slice, 10, r => tmdb.imdbId(c.tmdb, r.id))
			// Walk the slice in order so we know exactly where this page ends.
			for (let i = 0; i < slice.length && metas.length < PAGE_SIZE; i++) {
				pos++
				if (ids[i] && !seen.has(ids[i])) { seen.add(ids[i]); metas.push(toMeta(slice[i], c, ids[i])) }
			}
			const lastTmdbPage = tmdbPage >= (res.total_pages || 0) || res.results.length < TMDB_PER_PAGE
			if (lastTmdbPage && pos >= (tmdbPage - 1) * TMDB_PER_PAGE + res.results.length) { done = true; break }
		}
		return { metas, end: pos, done }
	})
}

async function catalog({ type, id, extra = {} }) {
	const c = CATALOGS[id]
	if (!c || c.type !== type) return { metas: [] }
	const skip = parseInt(extra.skip, 10) || 0

	if (extra.search) {
		if (skip > 0) return { metas: [], cacheMaxAge: CACHE_SECONDS } // search returns everything on page one
		const metas = await cached(`search|${id}|${extra.search.toLowerCase()}`, () => searchCatalog(c, extra.search))
		return { metas, cacheMaxAge: CACHE_SECONDS }
	}

	// A skip that isn't a multiple of 100 means the previous page was the last, partial one.
	if (skip % PAGE_SIZE !== 0) return { metas: [], cacheMaxAge: CACHE_SECONDS }
	const page = await discoverPage(c, id, extra.genre || '', skip / PAGE_SIZE)
	return { metas: page.metas, cacheMaxAge: CACHE_SECONDS }
}

const builder = new addonBuilder(manifest)
builder.defineCatalogHandler(args => catalog(args).catch(err => {
	console.error(`catalog ${args.id} failed:`, err.message)
	return { metas: [] }
}))

module.exports = builder.getInterface()
