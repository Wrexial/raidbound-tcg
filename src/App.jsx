import { useState } from 'react';
import DeckSelect from './components/DeckSelect.jsx';
import Game from './components/Game.jsx';

export default function App() {
  const [match, setMatch] = useState(null);

  if (!match) {
    return <DeckSelect onStart={(m) => setMatch({ ...m, serial: Date.now() })} />;
  }

  return (
    <Game
      key={match.serial}
      playerDeck={match.playerDeck}
      aiDeck={match.aiDeck}
      onExit={() => setMatch(null)}
    />
  );
}
