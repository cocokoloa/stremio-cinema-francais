// Smoke test: calls every catalog through the addon interface and checks the results.
require('dotenv').config()
const addon = require('./addon')

;(async () => {
	let failed = false
	for (const c of addon.manifest.catalogs) {
		const { metas } = await addon.get('catalog', c.type, c.id, {})
		const bad = metas.filter(m => !/^tt\d+$/.test(m.id))
		const ok = metas.length >= 20 && bad.length === 0
		if (!ok) failed = true
		console.log(`${ok ? 'OK  ' : 'FAIL'} ${c.id}: ${metas.length} items; first: ${metas.slice(0, 3).map(m => `${m.name} (${m.releaseInfo})`).join(', ')}`)
	}
	const page2 = await addon.get('catalog', 'movie', 'fr-movies-popular', { skip: '100' })
	const page1 = await addon.get('catalog', 'movie', 'fr-movies-popular', {})
	const overlap = page2.metas.filter(m => page1.metas.some(p => p.id === m.id)).length
	console.log(`page 2: ${page2.metas.length} items, ${overlap} overlap with page 1`)
	const genre = await addon.get('catalog', 'series', 'fr-series-popular', { genre: 'Comédie' })
	console.log(`genre Comédie (series): ${genre.metas.length} items, e.g. ${genre.metas.slice(0, 3).map(m => m.name).join(', ')}`)
	const search = await addon.get('catalog', 'movie', 'fr-movies-popular', { search: 'amélie' })
	console.log(`search "amélie": ${search.metas.map(m => m.name).slice(0, 5).join(', ')}`)
	process.exit(failed ? 1 : 0)
})()
