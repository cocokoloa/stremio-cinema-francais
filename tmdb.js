// Minimal TMDB client: GET with retry, IMDb id lookup with cache, concurrency limiter.
const API = 'https://api.themoviedb.org/3'
const IMG = 'https://image.tmdb.org/t/p'

const key = process.env.TMDB_API_KEY || ''
// Accept either a v3 API key or a v4 "read access token" (long JWT).
const isBearer = key.length > 40

async function get(path, params = {}) {
	const url = new URL(API + path)
	for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
	if (!isBearer) url.searchParams.set('api_key', key)
	const headers = isBearer ? { Authorization: `Bearer ${key}` } : {}

	for (let attempt = 0; attempt < 3; attempt++) {
		const res = await fetch(url, { headers })
		if (res.status === 429) { // rate limited: back off and retry
			await new Promise(r => setTimeout(r, 1000 * (attempt + 1)))
			continue
		}
		if (!res.ok) throw new Error(`TMDB ${res.status} on ${path}`)
		return res.json()
	}
	throw new Error(`TMDB rate limit on ${path}`)
}

// tmdbType: 'movie' | 'tv'. Each title is looked up once per process.
const imdbCache = new Map()
function imdbId(tmdbType, id) {
	const k = `${tmdbType}:${id}`
	if (!imdbCache.has(k)) {
		const p = get(`/${tmdbType}/${id}/external_ids`)
			.then(r => r.imdb_id || null)
			.catch(err => { imdbCache.delete(k); throw err })
		imdbCache.set(k, p)
	}
	return imdbCache.get(k)
}

// Run fn over items with at most `limit` in flight, to stay under TMDB's rate limit.
async function mapLimit(items, limit, fn) {
	const out = new Array(items.length)
	let next = 0
	const worker = async () => {
		while (next < items.length) {
			const idx = next++
			out[idx] = await fn(items[idx]).catch(() => null)
		}
	}
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
	return out
}

module.exports = { get, imdbId, mapLimit, IMG, hasKey: () => !!key }
