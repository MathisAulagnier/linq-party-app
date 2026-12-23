# Projet : LINQ Party App (Multi-appareils + Écran central)

Application web temps réel (PWA) fidèle aux règles exactes de **LINQ (édition 2024, Oldchap Editions)** : modèle salle autoritaire sur serveur + téléphones joueurs + écran central optionnel (`TABLE_DISPLAY`).

## Stack & Structure
- Monorepo `npm workspaces` à la racine `linq-party-app/` :
  - `packages/shared` : types partagés, dictionnaires bilingues FR/EN, contraintes « Chef·fe de mission », validateur de mots, moteur pur `LinqGameEngine`, vues filtrées anti-triche.
  - `apps/server` : Node.js + Express + Socket.IO (état en mémoire avec TTL de nettoyage, architecture autoritaire).
  - `apps/web` : React + Vite + Tailwind CSS + Framer Motion + i18n FR/EN (PWA mobile-first, mode sombre « espionnage / soirée » à contraste élevé).
- Langage : TypeScript strict partout (`strict: true`, aucun `any`, `noUncheckedIndexedAccess: true`).
- Tests : Vitest pour `packages/shared` et `apps/server`, Playwright pour l'E2E.

## Langue & Direction Visuelle
- **Bilingue FR/EN dès le départ :** L'interface, les messages système et les dictionnaires (mots de passe + contraintes Chef·fe de mission) supportent `fr` et `en` via un mécanisme d'internationalisation léger et typé (langue de la salle choisie par l'hôte pour les mots/contraintes, langue d'UI sélectionnable par appareil).
- **Mode sombre « espionnage / soirée » :** Palette sombre élégante (fond anthracite/nuit, cartes contrastées, accents lumineux sobres pour les rôles/alertes), lisibilité maximale à distance sur `TABLE_DISPLAY`.

## Règles d'architecture (STRICT)
1. **Zéro fuite d'information :** Le serveur ne doit JAMAIS envoyer le mot de passe secret (`secretWord`), la liste des espions ni les indices privés aux joueurs Innocents ou à l'écran central (`TABLE_DISPLAY`) avant la phase `ROUND_RESULTS`.
2. **Moteur pur :** La logique du jeu LINQ vit dans `packages/shared/src/engine/` sous forme de fonctions pures déterministes testables sans Socket.IO.
3. **Extensibilité multi-jeux :** Séparer strictement la gestion générique des salles (`RoomManager`) de la logique métier (`LinqGameEngine`) via une interface `GameModule`.
4. **Reconnexion résiliente :** Chaque client s'identifie par un `sessionToken` persistant (`localStorage`), jamais uniquement par `socket.id`.
5. **Mode Écran central optionnel :** L'application reste 100 % jouable avec ou sans appareil connecté en `TABLE_DISPLAY`. Sans écran central, les téléphones affichent automatiquement le plateau complet en vue principale.

## Contraintes négatives
- Ne pas introduire de base de données externe (SQL/Mongo) pour le MVP : tout l'état des salles reste en mémoire avec TTL de nettoyage (ex. 2h d'inactivité).
- Ne pas bloquer l'interface sur un compte utilisateur / login : accès immédiat par pseudo + code de salle (4 caractères) ou QR Code.
- Ne jamais exposer les votes individuels avant la transition vers `ROUND_RESULTS`.
- Ne jamais faire confiance à la validation client : toute action (mot, prêt, vote, réorganisation, configuration) est vérifiée côté serveur.

## Boucle de vérification obligatoire
Après toute modification significative, exécuter `npm run typecheck` et `npm test` avant de conclure.
