# LINQ Party App

Application web temps réel (PWA) fidèle aux règles officielles de **LINQ (édition 2024, Oldchap Editions)** : téléphones joueurs + écran central optionnel (`TABLE_DISPLAY`), interface **bilingue FR/EN** en mode sombre « espionnage / soirée ».

## Architecture
- `packages/shared` : types, dictionnaires FR/EN (250+ mots chacun), 24 contraintes Chef·fe de mission, validateur anti-mot-de-passe, moteur pur `LinqGameEngine` et projection anti-triche `getClientView`.
- `apps/server` : Node.js + Express + Socket.IO (`RoomManager` autoritaire en mémoire, reconnexion via `sessionToken`, transfert d'hôte automatique, nettoyage TTL, et service statique automatique de `apps/web/dist` en production).
- `apps/web` : React + Vite + Tailwind CSS + Framer Motion (PWA mobile-first, carte « Maintenir pour révéler », map circulaire avec flèches SVG de révélation, Screen Wake Lock, sons Web Audio limités à l'écran central ou à l'hôte).

## Jouer en local sur le même Wi-Fi (1 seul port)

```bash
npm install
npm run build
npm start
```

1. Récupère l’IP locale de l’ordinateur (ex. `192.168.1.42`).
2. Ouvre `http://192.168.1.42:3001` sur l’ordinateur (et **pas** `localhost:3001`, afin que le QR Code contienne l’IP du Wi-Fi).
3. Scanne le QR Code depuis chaque téléphone pour rejoindre la salle (3 à 8 joueurs + écran central optionnel).

> Le serveur expose `/api/network` : même si tu ouvres `http://localhost:3001`, le QR Code remplace automatiquement `localhost` par l’IP locale détectée.

## Jouer à distance / sans problème de pare-feu (Cloudflare Quick Tunnel)

Si ton partage de connexion bloque les connexions entre appareils ou si des joueurs sont en 4G/5G :

```bash
npm run build
npm run tunnel
```
*(Nécessite `cloudflared` : `brew install cloudflared` sur macOS ou `winget install Cloudflare.cloudflared` sur Windows.)*

Ouvre l’URL `https://….trycloudflare.com` affichée dans le terminal : le QR Code, Socket.IO et le Screen Wake Lock mobile fonctionnent directement.

## Développement (rechargement à chaud)

```bash
npm run dev
```
- Front Vite : `http://localhost:5173` (proxy automatique vers le serveur `3001`).
- API / WebSocket : `http://localhost:3001` (healthcheck : `/api/health`).

## Déploiement en ligne (HTTPS)
Un `Dockerfile` multi-stage prêt à l'emploi est fourni à la racine. Déploie-le directement sur **Railway**, **Render** ou **Fly.io** : l’application expose un seul port (`PORT`, par défaut `3001`) et le HTTPS débloque le **Screen Wake Lock** mobile ainsi que le jeu en 4G sans Wi-Fi commun.

## Vérification
```bash
npm run typecheck
npm test
npm run build
```
