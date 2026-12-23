import { useState } from 'react';
import { I18nProvider } from './i18n/I18nContext.js';
import { useLinqSocket } from './hooks/useLinqSocket.js';
import { HomeView } from './views/HomeView.js';
import { LobbyView } from './views/LobbyView.js';
import { PlayerGameView } from './views/PlayerGameView.js';
import { TableDisplayView } from './views/TableDisplayView.js';

function LinqApp() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const linq = useLinqSocket(soundEnabled);

  if (!linq.view) {
    return (
      <HomeView
        connected={linq.connected}
        error={linq.lastError}
        onClearError={linq.clearError}
        onCreate={async (payload) => {
          await linq.createRoom(payload);
        }}
        onJoinPlayer={async (payload) => {
          await linq.joinRoom({ ...payload, role: 'PLAYER' });
        }}
        onJoinDisplay={async (roomCode) => {
          await linq.joinRoom({ roomCode, role: 'TABLE_DISPLAY' });
        }}
      />
    );
  }

  if (linq.view.viewerKind === 'TABLE_DISPLAY') {
    return (
      <TableDisplayView
        view={linq.view}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onUpdateConfig={linq.updateConfig}
        onStartGame={linq.startGame}
        onBeginRound1={linq.beginRound1}
        onNextRound={linq.nextRound}
        onNextInPersonRound={linq.nextInPersonRound}
        onRestart={linq.restartGame}
        onLeave={linq.leaveRoom}
      />
    );
  }

  if (linq.view.phase === 'LOBBY') {
    return (
      <LobbyView
        view={linq.view}
        error={linq.lastError}
        onUpdateConfig={linq.updateConfig}
        onReorderTable={linq.reorderTable}
        onKickPlayer={linq.kickPlayer}
        onStartGame={linq.startGame}
        onLeave={linq.leaveRoom}
      />
    );
  }

  return (
    <PlayerGameView
      view={linq.view}
      error={linq.lastError}
      onClearError={linq.clearError}
      onSelectConstraint={linq.selectConstraint}
      onConfirmRole={linq.confirmRole}
      onBeginRound1={linq.beginRound1}
      onSubmitClue={linq.submitClue}
      onSetReady={linq.setReady}
      onSubmitVote={linq.submitVote}
      onNextRound={linq.nextRound}
      onNextInPersonRound={linq.nextInPersonRound}
      onRestart={linq.restartGame}
      onLeave={linq.leaveRoom}
    />
  );
}

export function App() {
  return (
    <I18nProvider>
      <LinqApp />
    </I18nProvider>
  );
}
