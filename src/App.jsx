import { useEffect, useState } from 'react';
import Game from './components/Game.jsx';
import TopNav from './components/TopNav.jsx';
import PlayScreen from './components/PlayScreen.jsx';
import DeckBuilder from './components/DeckBuilder.jsx';
import PacksScreen from './components/PacksScreen.jsx';
import CollectionScreen from './components/CollectionScreen.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import {
  loadProfile,
  saveProfile,
  recordGameResult,
  recordQuestProgress,
  ensureDaily,
} from './game/collection.js';

export default function App() {
  const [profile, setProfile] = useState(() => loadProfile());
  const [tab, setTab] = useState('play');
  const [builderDeckId, setBuilderDeckId] = useState(null);
  const [match, setMatch] = useState(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  function startBattle({ playerDeck, aiDeck }) {
    setMatch({ playerDeck, aiDeck, serial: Date.now() });
  }

  function goToDecks(deckId = null) {
    setBuilderDeckId(deckId);
    setTab('decks');
  }

  useEffect(() => {
    // Roll the daily quests over when the player navigates around on a new day.
    setProfile((prev) => ensureDaily(prev));
  }, [tab]);

  function handleGameResult(winner) {
    setProfile((prev) => recordGameResult(prev, winner).profile);
  }

  function handleQuestProgress(metric) {
    setProfile((prev) => recordQuestProgress(prev, metric));
  }

  if (match) {
    return (
      <Game
        key={match.serial}
        playerDeck={match.playerDeck}
        aiDeck={match.aiDeck}
        coins={profile.coins}
        onExit={() => setMatch(null)}
        onResult={handleGameResult}
        onQuestProgress={handleQuestProgress}
        onOpenPacks={() => {
          setMatch(null);
          setTab('packs');
        }}
      />
    );
  }

  return (
    <div className="app">
      <TopNav
        tab={tab}
        onTab={(next) => {
          setTab(next);
          if (next !== 'decks') setBuilderDeckId(null);
        }}
        coins={profile.coins}
        dust={profile.dust}
        onRules={() => setShowRules(true)}
      />

      {tab === 'play' && (
        <PlayScreen
          profile={profile}
          onStart={startBattle}
          onEditDeck={goToDecks}
          onGoDecks={() => goToDecks(null)}
        />
      )}

      {tab === 'decks' && (
        <DeckBuilder
          profile={profile}
          setProfile={setProfile}
          initialDeckId={builderDeckId}
          onGoPlay={() => setTab('play')}
        />
      )}

      {tab === 'collection' && (
        <CollectionScreen profile={profile} setProfile={setProfile} />
      )}

      {tab === 'packs' && (
        <PacksScreen profile={profile} setProfile={setProfile} onGoPlay={() => setTab('play')} />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
