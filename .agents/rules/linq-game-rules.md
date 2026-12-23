---
trigger: always_on
description: Règles métier officielles de LINQ (édition 2024), machine à états, matrice de scoring, variantes et contrat anti-triche.
---

# Règles métier officielles — LINQ (Édition 2024)

## 1. Joueurs et rôles secrets
- **Nombre de joueurs :** 4 à 8 en mode standard ; variante officielle à **3 joueurs** (« Carnet fantôme »).
- **Distribution à chaque manche :**
  - Exactement **2 rôles d'Espion** reçoivent le même mot de passe secret (un nom commun simple, ex. « Chaise » / « Chair »), sans savoir qui est leur partenaire.
  - Tous les autres joueurs sont des **Innocents** (contre-espions) qui ne connaissent pas le mot de passe.
- **Objectifs :**
  - **Espions :** Se reconnaître mutuellement grâce à des indices subtils sans se faire démasquer.
  - **Innocents :** Démasquer les 2 Espions, ou brouiller les pistes pour faire échouer leur rencontre.

## 2. Machine à états d'une manche
1. `LOBBY` : Rejoindre (code 4 caractères / QR Code), choisir langue, mode/variantes, score cible, timer optionnel, réorganiser l'ordre des sièges (`tableOrder`).
2. `ROLE_REVEAL` : Distribution secrète. En mode Chef·fe de mission, le premier joueur sélectionne (ou tire) la contrainte collective avant le tour 1.
3. `WORD_ROUND_1` : En partant de `firstPlayerIndex` dans le sens horaire, chaque joueur soumet 1 seul mot visible de tous.
4. `WORD_ROUND_2` : Même ordre, 2e mot par joueur.
5. `READY_CHECK` : Chaque joueur valide qu'il est prêt (équivalent de lever les deux mains). Transition vers `VOTING` quand tous les joueurs humains actifs sont prêts (ou expiration du timer si configuré).
6. `VOTING` : Vote simultané et secret de **2 cibles exactement** :
   - Un **Espion** sélectionne **lui-même + le joueur qu'il pense être son coéquipier**.
   - Un **Innocent** sélectionne **les 2 joueurs qu'il pense être les 2 Espions**.
   - À 3 joueurs, le **Carnet fantôme** (`ghost`) est une cible sélectionnable.
7. `ROUND_RESULTS` : Révélation complète des rôles, du mot de passe, des votes (flèches d'accusation) et attribution des points. `firstPlayerIndex` avance de 1 cran dans le sens horaire à la manche suivante.
8. `GAME_OVER` : Atteint dès qu'au moins un joueur atteint `targetScore` (3 par défaut, configurable : 3, 4 ou nombre fixe de manches). Les ex æquo partagent la victoire.

## 3. Règles de validation des mots
- **1 seul mot** par tour (aucun espace interne après trim).
- **Autorisés :** noms propres et mots composés avec tiret (`-`) ou apostrophe (`'`) selon la langue.
- **Interdiction stricte pour un Espion :** écrire le mot de passe exact, ou un mot qui contient le mot de passe normalisé (normalisation : minuscules, suppression des accents/diacritiques, gestion des tirets/apostrophes).
- **Si un Innocent joue en premier :** il écrit un mot libre pour bluffer.

## 4. Matrice de scoring officielle
Soient $S = \{s_1, s_2\}$ les 2 vrais Espions (pouvant inclure `ghost` à 3 joueurs).
- **Espions ont réussi la rencontre (`spiesMatched`)** : $s_1$ vote $\{s_1, s_2\}$ ET $s_2$ vote $\{s_2, s_1\}$. (Cas particulier à 3 joueurs avec 1 ou 2 rôles sur `ghost` : préciser la règle retenue et la couvrir par tests.)
- **Au moins un Innocent a démasqué la paire (`anyInnocentFoundBoth`)** : il existe un Innocent $i$ dont le vote exact est $S$.

| Rôle | Condition | Points |
|---|---|---:|
| Espion | `spiesMatched` ET NON `anyInnocentFoundBoth` | **+2** |
| Espion | Sinon | **0** |
| Innocent | A voté exactement la paire $S$ | **+2** |
| Innocent | NON `anyInnocentFoundBoth` ET NON `spiesMatched` (mission sabotée) | **+1** |
| Innocent | A trouvé 0 ou 1 Espion alors que les Espions ont gagné (`spiesMatched`) | **0** |

## 5. Les 3 variantes officielles (options de salle)
1. **7–8 joueurs (« L'Indice » / The Tip) :** Activée automatiquement (ou optionnellement) à 7–8 joueurs. Chaque Innocent reçoit secrètement le nom d'un autre joueur garanti Innocent (interdit de le révéler à voix haute).
2. **3 joueurs (« Carnet fantôme » / Ghost Player) :** Le serveur ajoute un 4e joueur virtuel `ghost` au centre de la map. Ce fantôme peut recevoir 0, 1 ou 2 rôles d'Espion ; les joueurs peuvent voter pour `ghost`.
3. **« Chef·fe de mission » (Mission Chief) :** Le premier joueur de la manche impose une contrainte d'écriture collective pour les deux tours (tirée ou choisie parmi un pool bilingue FR/EN : mots dangereux, lieux, verbes, une syllabe, qui font du bruit, etc.).

## 6. Contrat de sécurité anti-triche (`getClientView`)
- **Avant `ROUND_RESULTS` :**
  - `Innocent` : `role: 'INNOCENT'`, `secretWord: null`, `innocentHintPlayerId` uniquement si variante 7–8j active, jamais les rôles des autres, jamais les votes des autres.
  - `Spy` : `role: 'SPY'`, `secretWord: string`, jamais l'identité de l'autre Espion, jamais les votes des autres.
  - `TABLE_DISPLAY` : `role: 'TABLE_DISPLAY'`, `secretWord: null`, aucun rôle, aucun indice privé, aucun vote individuel (uniquement le compteur `votedCount` / `readyCount`).
- **À partir de `ROUND_RESULTS` (et `GAME_OVER`) :** Révélation complète (`secretWord`, rôles, votes, delta de points, gagnants).

## 7. Profils d'appareils
- `HOST_PLAYER` : Crée la salle, configure les options, réorganise `tableOrder`, lance les manches, peut kick un joueur inactif, et joue comme un `PLAYER`.
- `PLAYER` : Rejoint et joue depuis son téléphone.
- `TABLE_DISPLAY` (optionnel) : Écran partagé sans rôle secret (QR Code lobby, contrainte, projecteur joueur actif, 2 mots par joueur, décompte, flèches animées de révélation, Screen Wake Lock).
