import type { GameErrorCode, Locale, RoomPhase } from '@linq/shared';

export interface Messages {
  appName: string;
  tagline: string;
  createRoom: string;
  joinRoom: string;
  joinAsDisplay: string;
  playerNameLabel: string;
  playerNamePlaceholder: string;
  roomCodeLabel: string;
  roomCodePlaceholder: string;
  avatarLabel: string;
  roomLanguageLabel: string;
  connecting: string;
  leaveRoom: string;
  copyCode: string;
  copied: string;
  scanToJoin: string;
  playersCount: string;
  minPlayersHint: string;
  hostSettings: string;
  targetScore: string;
  turnTimer: string;
  timerOff: string;
  missionChiefOption: string;
  sevenEightHintOption: string;
  startGame: string;
  tableOrderTitle: string;
  tableOrderHint: string;
  moveUp: string;
  moveDown: string;
  kick: string;
  waitingForHost: string;
  roundLabel: string;
  phaseLabels: Record<RoomPhase, string>;
  holdToRevealTitle: string;
  holdToRevealSub: string;
  releaseToHide: string;
  youAreSpy: string;
  youAreInnocent: string;
  secretWordLabel: string;
  spyInstruction: string;
  innocentInstruction: string;
  innocentHintLabel: string;
  roleSeen: string;
  chooseConstraint: string;
  missionConstraintLabel: string;
  beginRound1: string;
  waitingConstraint: string;
  yourTurn: string;
  waitingForPlayer: string;
  cluePlaceholder: string;
  sendClue: string;
  readyTitle: string;
  readySub: string;
  imReady: string;
  readyDone: string;
  voteTitle: string;
  voteSpyInstruction: string;
  voteInnocentInstruction: string;
  selectedTargets: string;
  submitVote: string;
  voteSubmitted: string;
  waitingForVotes: string;
  resultsTitle: string;
  secretWordWas: string;
  spiesMatchedWin: string;
  spiesBlocked: string;
  spiesMissed: string;
  innocentsSabotage: string;
  nextRound: string;
  gameOverTitle: string;
  winnersLabel: string;
  playAgain: string;
  scoreboard: string;
  centerScreenLabel: string;
  ghostLabel: string;
  firstPlayerBadge: string;
  hostBadge: string;
  offlineBadge: string;
  soundOn: string;
  soundOff: string;
  wakeLockOn: string;
  reasonLabels: Record<
    | 'SPY_MATCH_WIN'
    | 'SPY_MATCH_BLOCKED'
    | 'SPY_NO_MATCH'
    | 'INNOCENT_FOUND_BOTH'
    | 'INNOCENT_SABOTAGE'
    | 'INNOCENT_MISSED'
    | 'GHOST',
    string
  >;
  errors: Record<GameErrorCode, string>;
}

const FR: Messages = {
  appName: 'LINQ',
  tagline: 'Infiltration, mots-indices et déduction autour de la table',
  createRoom: 'Créer une salle',
  joinRoom: 'Rejoindre',
  joinAsDisplay: 'Écran central',
  playerNameLabel: 'Ton pseudo',
  playerNamePlaceholder: 'Ex. Alexia',
  roomCodeLabel: 'Code de salle',
  roomCodePlaceholder: 'K7XP',
  avatarLabel: 'Avatar',
  roomLanguageLabel: 'Langue des mots',
  connecting: 'Connexion au serveur…',
  leaveRoom: 'Quitter',
  copyCode: 'Copier le code',
  copied: 'Copié !',
  scanToJoin: 'Scannez pour rejoindre la table',
  playersCount: 'Joueurs',
  minPlayersHint: '3 à 8 joueurs (mode Fantôme automatique à 3 joueurs)',
  hostSettings: 'Réglages de la partie',
  targetScore: 'Score cible',
  turnTimer: 'Timer par tour',
  timerOff: 'Désactivé',
  missionChiefOption: 'Variante Chef·fe de mission',
  sevenEightHintOption: 'Indice Innocent (7–8 joueurs)',
  startGame: 'Lancer la partie',
  tableOrderTitle: 'Ordre autour de la table',
  tableOrderHint: 'Ajuste dans le sens horaire pour coller au placement réel.',
  moveUp: 'Monter',
  moveDown: 'Descendre',
  kick: 'Retirer',
  waitingForHost: 'En attente que l’hôte lance la partie…',
  roundLabel: 'Manche',
  phaseLabels: {
    LOBBY: 'Salle d’attente',
    ROLE_REVEAL: 'Distribution',
    WORD_ROUND_1: 'Tour d’indices 1',
    WORD_ROUND_2: 'Tour d’indices 2',
    READY_CHECK: 'Tout le monde prêt ?',
    VOTING: 'Vote secret',
    ROUND_RESULTS: 'Révélation',
    GAME_OVER: 'Fin de partie',
  },
  holdToRevealTitle: 'Maintenir pour voir ton rôle',
  holdToRevealSub: 'Relâche dès que tu as mémorisé',
  releaseToHide: 'Relâche pour masquer',
  youAreSpy: 'ESPION',
  youAreInnocent: 'INNOCENT',
  secretWordLabel: 'Mot de passe secret',
  spyInstruction: 'Donne 2 indices subtils pour retrouver ton partenaire sans te faire repérer.',
  innocentInstruction: 'Tu ne connais pas le mot. Bluffe si besoin et démasque les 2 Espions.',
  innocentHintLabel: 'Indice garanti Innocent',
  roleSeen: 'Rôle vu',
  chooseConstraint: 'Chef·fe de mission : choisis la contrainte',
  missionConstraintLabel: 'Contrainte',
  beginRound1: 'Démarrer le tour 1',
  waitingConstraint: 'En attente du choix de contrainte et du départ…',
  yourTurn: 'À toi de jouer !',
  waitingForPlayer: 'Tour de',
  cluePlaceholder: 'Un seul mot…',
  sendClue: 'Valider',
  readyTitle: 'Les 2 tours sont terminés',
  readySub: 'Discutez si vous le souhaitez, puis validez quand vous êtes prêt à voter.',
  imReady: 'Je suis prêt·e à voter',
  readyDone: 'Prêt·e — en attente des autres',
  voteTitle: 'Vote secret (2 cibles)',
  voteSpyInstruction: 'Sélectionne-toi + le joueur que tu penses être ton partenaire.',
  voteInnocentInstruction: 'Sélectionne les 2 joueurs que tu penses être les 2 Espions.',
  selectedTargets: 'Cibles sélectionnées',
  submitVote: 'Confirmer mon vote',
  voteSubmitted: 'Vote enregistré — en attente de la table',
  waitingForVotes: 'Votes reçus',
  resultsTitle: 'Résultat de la manche',
  secretWordWas: 'Mot de passe',
  spiesMatchedWin: 'Les Espions se sont retrouvés sans être démasqués !',
  spiesBlocked: 'Les Espions se sont trouvés, mais un Innocent les a démasqués !',
  spiesMissed: 'Les Espions ne se sont pas retrouvés.',
  innocentsSabotage: 'Mission sabotée : +1 pt pour chaque Innocent !',
  nextRound: 'Manche suivante',
  gameOverTitle: 'Partie terminée',
  winnersLabel: 'Victoire',
  playAgain: 'Nouvelle partie',
  scoreboard: 'Classement',
  centerScreenLabel: 'Écran central',
  ghostLabel: 'Fantôme',
  firstPlayerBadge: '1er',
  hostBadge: 'Hôte',
  offlineBadge: 'Hors ligne',
  soundOn: 'Son actif',
  soundOff: 'Son coupé',
  wakeLockOn: 'Écran maintenu allumé',
  reasonLabels: {
    SPY_MATCH_WIN: 'Rencontre réussie',
    SPY_MATCH_BLOCKED: 'Démasqués par un Innocent',
    SPY_NO_MATCH: 'Partenaire manqué',
    INNOCENT_FOUND_BOTH: '2 Espions démasqués',
    INNOCENT_SABOTAGE: 'Mission sabotée',
    INNOCENT_MISSED: 'Raté cette manche',
    GHOST: 'Carnet fantôme',
  },
  errors: {
    ROOM_NOT_FOUND: 'Salle introuvable. Vérifie le code.',
    ROOM_FULL: 'Cette salle est complète (8 joueurs max).',
    INVALID_PLAYER_NAME: 'Choisis un pseudo entre 1 et 20 caractères.',
    NOT_HOST: 'Seul l’hôte peut faire cette action.',
    GAME_ALREADY_STARTED: 'La partie a déjà commencé.',
    NOT_ENOUGH_PLAYERS: 'Il faut au moins 3 joueurs pour démarrer.',
    INVALID_PHASE: 'Action indisponible à cette étape.',
    NOT_YOUR_TURN: 'Ce n’est pas ton tour.',
    INVALID_CONSTRAINT: 'Contrainte invalide.',
    INVALID_VOTE: 'Vote invalide.',
    MUST_SELECT_SELF_AS_SPY: 'En tant qu’Espion, tu dois obligatoirement te sélectionner.',
    CANNOT_VOTE_SAME_TWICE: 'Sélectionne 2 cibles différentes.',
    PLAYER_NOT_FOUND: 'Joueur introuvable.',
    SESSION_INVALID: 'Session expirée, rejoins à nouveau la salle.',
    WORD_EMPTY: 'Écris un mot avant de valider.',
    WORD_TOO_LONG: 'Mot trop long (32 caractères max).',
    WORD_MULTIPLE: 'Un seul mot autorisé par tour (tirets acceptés).',
    WORD_INVALID_CHARS: 'Caractères invalides (lettres, chiffres, tiret ou apostrophe).',
    WORD_CONTAINS_SECRET: 'Interdit d’écrire le mot de passe secret (ou un mot qui le contient).',
  },
};

const EN: Messages = {
  appName: 'LINQ',
  tagline: 'Undercover clues, bluffing, and table deduction',
  createRoom: 'Create Room',
  joinRoom: 'Join Room',
  joinAsDisplay: 'Center Screen',
  playerNameLabel: 'Your name',
  playerNamePlaceholder: 'e.g. Alexia',
  roomCodeLabel: 'Room code',
  roomCodePlaceholder: 'K7XP',
  avatarLabel: 'Avatar',
  roomLanguageLabel: 'Word pack language',
  connecting: 'Connecting to server…',
  leaveRoom: 'Leave',
  copyCode: 'Copy code',
  copied: 'Copied!',
  scanToJoin: 'Scan to join the table',
  playersCount: 'Players',
  minPlayersHint: '3–8 players (Ghost variant activates automatically at 3)',
  hostSettings: 'Game settings',
  targetScore: 'Target score',
  turnTimer: 'Turn timer',
  timerOff: 'Off',
  missionChiefOption: 'Mission Chief variant',
  sevenEightHintOption: 'Innocent Tip (7–8 players)',
  startGame: 'Start game',
  tableOrderTitle: 'Seating order',
  tableOrderHint: 'Match clockwise seating around the real table.',
  moveUp: 'Move up',
  moveDown: 'Move down',
  kick: 'Remove',
  waitingForHost: 'Waiting for the host to start…',
  roundLabel: 'Round',
  phaseLabels: {
    LOBBY: 'Lobby',
    ROLE_REVEAL: 'Role reveal',
    WORD_ROUND_1: 'Clue round 1',
    WORD_ROUND_2: 'Clue round 2',
    READY_CHECK: 'Ready check',
    VOTING: 'Secret vote',
    ROUND_RESULTS: 'Reveal',
    GAME_OVER: 'Game over',
  },
  holdToRevealTitle: 'Hold to reveal your role',
  holdToRevealSub: 'Release as soon as you memorize it',
  releaseToHide: 'Release to hide',
  youAreSpy: 'SPY',
  youAreInnocent: 'INNOCENT',
  secretWordLabel: 'Secret password',
  spyInstruction: 'Give 2 subtle clues to find your partner without getting caught.',
  innocentInstruction: 'You don’t know the word. Bluff if needed and catch both Spies.',
  innocentHintLabel: 'Guaranteed Innocent',
  roleSeen: 'Seen',
  chooseConstraint: 'Mission Chief: pick a constraint',
  missionConstraintLabel: 'Constraint',
  beginRound1: 'Start clue round 1',
  waitingConstraint: 'Waiting for constraint pick and start…',
  yourTurn: 'Your turn!',
  waitingForPlayer: 'Turn:',
  cluePlaceholder: 'Single word…',
  sendClue: 'Submit',
  readyTitle: 'Both clue rounds are done',
  readySub: 'Discuss if you wish, then confirm when you are ready to vote.',
  imReady: 'I’m ready to vote',
  readyDone: 'Ready — waiting for others',
  voteTitle: 'Secret vote (2 targets)',
  voteSpyInstruction: 'Select yourself + the player you think is your Spy partner.',
  voteInnocentInstruction: 'Select the 2 players you think are the Spies.',
  selectedTargets: 'Selected targets',
  submitVote: 'Lock in vote',
  voteSubmitted: 'Vote locked — waiting for the table',
  waitingForVotes: 'Votes in',
  resultsTitle: 'Round results',
  secretWordWas: 'Secret word',
  spiesMatchedWin: 'Spies found each other without getting caught!',
  spiesBlocked: 'Spies matched, but an Innocent caught them both!',
  spiesMissed: 'Spies failed to find each other.',
  innocentsSabotage: 'Mission sabotaged: +1 pt for every Innocent!',
  nextRound: 'Next round',
  gameOverTitle: 'Game over',
  winnersLabel: 'Winners',
  playAgain: 'Play again',
  scoreboard: 'Scoreboard',
  centerScreenLabel: 'Center Screen',
  ghostLabel: 'Ghost',
  firstPlayerBadge: '1st',
  hostBadge: 'Host',
  offlineBadge: 'Offline',
  soundOn: 'Sound on',
  soundOff: 'Muted',
  wakeLockOn: 'Screen awake',
  reasonLabels: {
    SPY_MATCH_WIN: 'Matched undetected',
    SPY_MATCH_BLOCKED: 'Caught by an Innocent',
    SPY_NO_MATCH: 'Missed partner',
    INNOCENT_FOUND_BOTH: 'Caught both Spies',
    INNOCENT_SABOTAGE: 'Mission sabotaged',
    INNOCENT_MISSED: 'Missed this round',
    GHOST: 'Ghost slot',
  },
  errors: {
    ROOM_NOT_FOUND: 'Room not found. Check the code.',
    ROOM_FULL: 'This room is full (8 players max).',
    INVALID_PLAYER_NAME: 'Pick a name between 1 and 20 characters.',
    NOT_HOST: 'Only the host can do that.',
    GAME_ALREADY_STARTED: 'The game has already started.',
    NOT_ENOUGH_PLAYERS: 'At least 3 players are needed to start.',
    INVALID_PHASE: 'Action not available in this phase.',
    NOT_YOUR_TURN: 'It is not your turn.',
    INVALID_CONSTRAINT: 'Invalid constraint.',
    INVALID_VOTE: 'Invalid vote.',
    MUST_SELECT_SELF_AS_SPY: 'As a Spy, you must include yourself.',
    CANNOT_VOTE_SAME_TWICE: 'Pick 2 different targets.',
    PLAYER_NOT_FOUND: 'Player not found.',
    SESSION_INVALID: 'Session expired, please rejoin the room.',
    WORD_EMPTY: 'Enter a word first.',
    WORD_TOO_LONG: 'Word is too long (32 characters max).',
    WORD_MULTIPLE: 'Only one word allowed per turn (hyphens allowed).',
    WORD_INVALID_CHARS: 'Invalid characters (letters, numbers, hyphen or apostrophe).',
    WORD_CONTAINS_SECRET: 'Cannot submit the secret password or a word containing it.',
  },
};

export const MESSAGES: Record<Locale, Messages> = { fr: FR, en: EN };
