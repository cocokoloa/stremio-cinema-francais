require('dotenv').config()
const { serveHTTP, publishToCentral } = require('stremio-addon-sdk')
const tmdb = require('./tmdb')
const addonInterface = require('./addon')

if (!tmdb.hasKey()) console.warn('ATTENTION : TMDB_API_KEY manquante, les catalogues seront vides (voir .env.example). / WARNING: TMDB_API_KEY is not set; catalogs will be empty.')

serveHTTP(addonInterface, { port: process.env.PORT || 7000 })

// À lancer une fois après la mise en ligne, pour apparaître dans les Addons communautaires de Stremio.
// Run once after deploying, to list the addon in Stremio's Community Addons:
//   PUBLISH_URL=https://your-host/manifest.json node server.js
if (process.env.PUBLISH_URL) {
	publishToCentral(process.env.PUBLISH_URL)
		.then(() => console.log('Publié dans les Addons communautaires / Published to Community Addons:', process.env.PUBLISH_URL))
		.catch(err => console.error('Échec de publishToCentral / publishToCentral failed:', err.message))
}
