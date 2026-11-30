<p align="center"><img src="logo.png" width="140" alt="Cinéma Français logo: a baguette with a French flag"></p>

# Cinéma Français — Stremio addon

[Français](README.md) · **English**

Catalog addon for Stremio that lists **French-language films and series** (original language French: France, Belgium, Québec, Switzerland…), using TMDB data.

It is a catalog-only addon. It adds rows and filters to Stremio and does not supply video. Titles use IMDb ids, so Stremio opens the normal detail page and plays from whatever stream addons or services you already have.

| Catalog | Type | Extras |
|---|---|---|
| Films français – Populaires | movie | genre, search |
| Films français – Nouveautés | movie | genre |
| Films français – Les mieux notés | movie | genre |
| Séries françaises – Populaires | series | genre, search |
| Séries françaises – Les mieux notées | series | genre |

## 1. Run it locally

1. Get a free TMDB key: create an account at themoviedb.org, then go to Settings → API. Either the v3 key or the v4 read token works.
2. Copy `.env.example` to `.env` and paste the key after `TMDB_API_KEY=`.
3. Install and test:
   ```
   npm install
   npm run check   # smoke test: every catalog should print OK
   npm start       # http://127.0.0.1:7000/manifest.json
   ```

## 2. Add it to your Stremio

In the Stremio desktop app, open **Addons**, paste `http://127.0.0.1:7000/manifest.json` into the search/URL box, and click **Install**. The French rows appear on the Board and in Discover.

The local URL only works on this PC while `npm start` is running. For your phone, TV or friends, deploy it (next step).

## 3. Deploy it for free (BeamUp, Stremio's own hosting)

Requirements: a GitHub account with an SSH key added to it.

```
npm install -g beamup-cli
cd stremio-cinema-francais
beamup                                   # first run asks for the host and your GitHub username, then deploys
beamup secrets TMDB_API_KEY <your-key>   # the key is set on the server, not committed
```

BeamUp prints a URL such as `https://xxxxxxxx-cinema-francais.baby-beamup.club`. Your addon is at `<that URL>/manifest.json`. To update it later, commit and run `beamup` again (or `git push beamup main`).

Alternatives: Render.com or Koyeb. Create a web service from the GitHub repo, set the start command to `npm start`, and add `TMDB_API_KEY` as an environment variable.

## 4. Share it

- **Friends:** send them `stremio://<host>/manifest.json`, which opens Stremio straight to the install screen, or the `https://<host>/manifest.json` link to paste into Addons.
- **Public listing:** submit the manifest URL once. Either use the web form at <https://stremio.github.io/stremio-publish-addon/>, or run:
  ```
  PUBLISH_URL=https://<host>/manifest.json node server.js
  ```
  The addon then appears under **Community Addons** in Stremio for everyone.

## How it works

- `addon.js`: the manifest plus the catalog handler. It calls TMDB discover with `with_original_language=fr` and `language=fr-FR`, looks up each title's IMDb id, and returns 100 items per page.
- `tmdb.js`: the TMDB client. It retries on rate limits, caches IMDb ids in memory, and caps requests at 10 in parallel.
- `server.js`: the HTTP server, with an optional `publishToCentral`.
- Responses are cached for 6 h, both in memory and through `Cache-Control`.

Data provided by [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
