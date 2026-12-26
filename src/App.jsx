import { useEffect, useState } from 'react';
import Game from './components/Game.jsx';
import TopNav from './components/TopNav.jsx';
import PlayScreen from './components/PlayScreen.jsx';
import DeckBuilder from './components/DeckBuilder.jsx';
import PacksScreen from './components/PacksScreen.jsx';
import CollectionScreen from './components/CollectionScreen.jsx';
import ArenaScreen from './components/ArenaScreen.jsx';
import CampaignScreen from './components/CampaignScreen.jsx';
import RushScreen from './components/RushScreen.jsx';
import AchievementsScreen from './components/AchievementsScreen.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import {
  loadProfile,
  saveProfile,
  recordGameResult,
  recordQuestProgress,
  ensureDaily,
} from './game/collection.js';
import { recordArenaBattle, ARENA_MAX_WINS } from './game/arena.js';
import {
  recordCampaignResult,
  getMissionRewardPreview,
} from './game/campaign.js';
import {
  RUSH_MAX_WAVES,
  advanceRushRun,
  settleRushRun,
} from './game/rush.js';
import { CAMPAIGN_CHAPTER_BY_ID } from './data/campaign.js';
import { getCard } from './data/cards.js';
import { playSound } from './audio.js';

export default function App() {
  const [profile, setProfile] = useState(() => loadProfile());
  const [tab, setTab] = useState('play');
  const [builderDeckId, setBuilderDeckId] = useState(null);
  const [match, setMatch] = useState(null);
  const [showRules, setShowRules] = useState(false);
  const [arena, setArena] = useState(null);
  const [rush, setRush] = useState(null);
  const [campaignChapterId, setCampaignChapterId] = useState('classic');

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  function startBattle({ playerDeck, aiDeck }) {
    setMatch({ playerDeck, aiDeck, mode: 'casual', serial: Date.now() });
  }

  function goToDecks(deckId = null) {
    setBuilderDeckId(deckId);
    setTab('decks');
  }

  useEffect(() => {
    // Roll the daily quests over when the player navigates around on a new day.
    setProfile((prev) => ensureDaily(prev));
  }, [tab]);

  function startArenaBattle(playerDeck, aiDeck) {
    setMatch({
      playerDeck,
      aiDeck,
      serial: Date.now(),
      arena: true,
      mode: 'arena',
    });
  }

  function startCampaignBattle(mission, playerDeck) {
    const preview = getMissionRewardPreview(profile, mission.id);
    const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
    const bits = [];
    if (preview.coins) bits.push(`+${preview.coins} coins`);
    if (preview.dust) bits.push(`+${preview.dust} dust`);
    if (preview.cardId) bits.push(`1× ${getCard(preview.cardId).name}`);
    setMatch({
      playerDeck,
      aiDeck: mission.enemyDeck,
      rules: mission.rules,
      mode: 'campaign',
      campaign: mission,
      serial: Date.now(),
      modeInfo: {
        label: `Campaign · ${chapter.short} ${mission.index}/4`,
        winSubtitle: preview.chapterComplete
          ? `Chapter complete! ${chapter.name} is yours.`
          : 'Mission complete — the chapter remembers your name.',
        loseSubtitle: 'Mission failed — adjust your deck and try again.',
        rewardNote: preview.firstClear
          ? `First clear rewards: ${bits.join(' · ')}${
              preview.chapterComplete ? ' (chapter bonus included)' : ''
            }`
          : 'Already cleared — replay for practice (no first-clear reward).',
      },
    });
  }

  function startRushBattle(payload) {
    const wave = payload.rushWave || 1;
    const final = wave >= RUSH_MAX_WAVES;
    setMatch({
      ...payload,
      mode: 'rush',
      serial: Date.now(),
      modeInfo: {
        label: `Boss Rush · Wave ${wave}/${RUSH_MAX_WAVES}`,
        winSubtitle: final
          ? `Wave ${RUSH_MAX_WAVES} cleared — the gauntlet is complete!`
          : `Wave ${wave} cleared!`,
        loseSubtitle: `The gauntlet ends at wave ${wave}.`,
        winNote: final
          ? 'Return to Boss Rush to bank your champion payout.'
          : 'Return to Boss Rush for the next wave.',
        loseNote: 'Return to Boss Rush to collect your payout.',
      },
    });
  }

  function handleArenaResult(winner) {
    if (!arena || arena.finished) return;
    const won = winner === 'player';
    const next = recordArenaBattle(arena, won);
    setArena(next);
    setProfile((prev) => {
      let updated = {
        ...prev,
        stats: {
          ...prev.stats,
          wins: (prev.stats.wins || 0) + (won ? 1 : 0),
          losses: (prev.stats.losses || 0) + (won ? 0 : 1),
        },
      };
      if (won) updated = recordQuestProgress(updated, 'wins');
      if (next.finished) {
        updated = {
          ...updated,
          coins: updated.coins + next.payout,
          stats: {
            ...updated.stats,
            arenaRuns: (updated.stats.arenaRuns || 0) + 1,
            arenaChampions:
              (updated.stats.arenaChampions || 0) +
              (next.wins >= ARENA_MAX_WINS ? 1 : 0),
          },
        };
      }
      return updated;
    });
    if (next.finished) {
      setTimeout(() => playSound('coin'), 700);
    }
  }

  function handleCampaignResult(winner) {
    const missionId = match?.campaign?.id;
    if (!missionId) return;
    setProfile((prev) => recordCampaignResult(prev, missionId, winner).profile);
  }

  function handleRushResult(winner) {
    if (!rush || rush.finished) return;
    const won = winner === 'player';
    const next = advanceRushRun(rush, won, Math.random);
    setRush(next);
    setProfile((prev) => {
      let updated = {
        ...prev,
        stats: {
          ...prev.stats,
          wins: (prev.stats.wins || 0) + (won ? 1 : 0),
          losses: (prev.stats.losses || 0) + (won ? 0 : 1),
        },
      };
      if (won) updated = recordQuestProgress(updated, 'wins');
      if (next.finished) updated = settleRushRun(updated, next).profile;
      return updated;
    });
    if (next.finished) {
      setTimeout(() => playSound('coin'), 700);
    }
  }

  function handleGameResult(winner) {
    if (match?.arena || match?.mode === 'arena') {
      handleArenaResult(winner);
      return;
    }
    if (match?.mode === 'campaign') {
      handleCampaignResult(winner);
      return;
    }
    if (match?.mode === 'rush') {
      handleRushResult(winner);
      return;
    }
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
        arenaMode={!!match.arena || match.mode === 'arena'}
        rules={match.rules || null}
        mode={match.mode || 'casual'}
        modeInfo={match.modeInfo || null}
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

      {tab === 'campaign' && (
        <CampaignScreen
          profile={profile}
          chapterId={campaignChapterId}
          onSelectChapter={setCampaignChapterId}
          onStartMission={startCampaignBattle}
          onGoDecks={() => goToDecks(null)}
        />
      )}

      {tab === 'rush' && (
        <RushScreen
          profile={profile}
          setProfile={setProfile}
          rush={rush}
          setRush={setRush}
          onStartBattle={startRushBattle}
          onGoDecks={() => goToDecks(null)}
        />
      )}

      {tab === 'arena' && (
        <ArenaScreen
          profile={profile}
          setProfile={setProfile}
          arena={arena}
          setArena={setArena}
          onStartBattle={startArenaBattle}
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
        <PacksScreen
          profile={profile}
          setProfile={setProfile}
          onGoPlay={() => setTab('play')}
          onGoCollection={() => setTab('collection')}
        />
      )}

      {tab === 'achievements' && (
        <AchievementsScreen profile={profile} setProfile={setProfile} />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
