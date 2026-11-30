<p align="center"><img src="logo.png" width="140" alt="Logo Cinéma Français : une baguette avec un drapeau français"></p>

# Cinéma Français — addon Stremio

**Français** · [English](README.en.md)

Addon de catalogue pour Stremio qui rassemble les **films et séries en langue originale française** (France, Belgique, Québec, Suisse…), à partir des données de TMDB.

C'est un addon de catalogue uniquement : il ajoute des rangées et des filtres dans Stremio, sans fournir de vidéo. Les titres utilisent les identifiants IMDb, donc Stremio ouvre la fiche habituelle et lit le contenu via les addons de streaming ou les services que vous avez déjà.

| Catalogue | Type | Options |
|---|---|---|
| Films français – Populaires | film | genre, recherche |
| Films français – Nouveautés | film | genre |
| Films français – Les mieux notés | film | genre |
| Séries françaises – Populaires | série | genre, recherche |
| Séries françaises – Les mieux notées | série | genre |

## 1. Le lancer sur son ordinateur

1. Obtenez une clé TMDB gratuite : créez un compte sur themoviedb.org, puis allez dans Paramètres → API. La clé v3 comme le jeton v4 fonctionnent.
2. Copiez `.env.example` en `.env` et collez la clé après `TMDB_API_KEY=`.
3. Installez et testez :
   ```
   npm install
   npm run check   # test rapide : chaque catalogue doit afficher OK
   npm start       # http://127.0.0.1:7000/manifest.json
   ```

## 2. L'ajouter à son Stremio

Dans l'application Stremio sur ordinateur, ouvrez **Addons**, collez `http://127.0.0.1:7000/manifest.json` dans la barre de recherche et cliquez sur **Installer**. Les rangées françaises apparaissent sur l'accueil et dans Découvrir.

L'adresse locale ne fonctionne que sur ce PC, tant que `npm start` tourne. Pour votre téléphone, votre TV ou vos amis, mettez l'addon en ligne (étape suivante).

## 3. Le mettre en ligne gratuitement (BeamUp, l'hébergement de Stremio)

Il faut un compte GitHub avec une clé SSH.

```
npm install -g beamup-cli
cd stremio-cinema-francais
beamup                                   # la première fois, il demande l'hôte et votre nom GitHub, puis déploie
beamup secrets TMDB_API_KEY <votre-clé>  # la clé est stockée sur le serveur, jamais dans le code
```

BeamUp affiche une adresse du type `https://xxxxxxxx-cinema-francais.baby-beamup.club`. L'addon est à `<cette adresse>/manifest.json`. Pour le mettre à jour, faites un commit puis relancez `beamup` (ou `git push beamup main`).

Autres options : Render.com ou Koyeb. Créez un service web depuis le dépôt GitHub, avec `npm start` comme commande de démarrage, et ajoutez `TMDB_API_KEY` comme variable d'environnement.

## 4. Le partager

- **Entre amis :** envoyez-leur `stremio://<hôte>/manifest.json`, qui ouvre directement l'écran d'installation de Stremio, ou le lien `https://<hôte>/manifest.json` à coller dans Addons.
- **Liste publique :** soumettez l'adresse du manifest une seule fois. Utilisez le formulaire <https://stremio.github.io/stremio-publish-addon/>, ou lancez :
  ```
  PUBLISH_URL=https://<hôte>/manifest.json node server.js
  ```
  L'addon apparaît alors dans les **Addons communautaires** de Stremio, pour tout le monde.

## Comment ça marche

- `addon.js` : le manifest et le gestionnaire de catalogues. Il interroge TMDB discover avec `with_original_language=fr` et `language=fr-FR`, récupère l'identifiant IMDb de chaque titre et renvoie 100 titres par page.
- `tmdb.js` : le client TMDB. Il réessaie en cas de limite de requêtes, garde les identifiants IMDb en mémoire et limite à 10 requêtes en parallèle.
- `server.js` : le serveur HTTP, avec `publishToCentral` en option.
- Les réponses sont mises en cache 6 h, en mémoire et via `Cache-Control`.

Données fournies par [TMDB](https://www.themoviedb.org/). Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.
