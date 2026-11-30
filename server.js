require('dotenv').config()
const { serveHTTP, publishToCentral } = require('stremio-addon-sdk')
const tmdb = require('./tmdb')
const addonInterface = require('./addon')

if (!tmdb.hasKey()) console.warn('WARNING: TMDB_API_KEY is not set; catalogs will be empty. See .env.example')

serveHTTP(addonInterface, { port: process.env.PORT || 7000 })

// Run once after deploying, to list the addon in Stremio's Community Addons:
//   PUBLISH_URL=https://your-host/manifest.json node server.js
if (process.env.PUBLISH_URL) {
	publishToCentral(process.env.PUBLISH_URL)
		.then(() => console.log('Published to Stremio Community Addons:', process.env.PUBLISH_URL))
		.catch(err => console.error('publishToCentral failed:', err.message))
}
