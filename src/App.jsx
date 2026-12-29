import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import TopNav from './components/TopNav.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import TutorialModal from './components/TutorialModal.jsx';
import UpdateBanner from './components/UpdateBanner.jsx';
import {
  loadProfile,
  saveProfile,
  recordGameResult,
  recordMatch,
  recordQuestProgress,
  ensureDaily,
  getDailyState,
  recordDailyLogin,
  getDailyLoginReward,
  getWeeklyState,
  getExpansionCompletion,
  recordBossMastery,
} from './game/collection.js';
import { EXPANSIONS } from './data/expansions.js';
import { recordArenaBattle, ARENA_MAX_WINS } from './game/arena.js';
import {
  recordCampaignResult,
  getMissionRewardPreview,
  getMissionRules,
} from './game/campaign.js';
import {
  RUSH_MAX_WAVES,
  advanceRushRun,
  settleRushRun,
} from './game/rush.js';
import { recordDailyChallengeResult, isDailyCleared } from './game/daily.js';
import { recordBrawlResult, isBrawlCleared } from './game/brawl.js';
import {
  recordRaidBossResult,
  isRaidBossCleared,
  getRaidBossClearedCount,
  RAID_BOSS_COUNT,
  RAID_BOSS_ALL_CLEAR_COINS,
  RAID_BOSS_ALL_CLEAR_DUST,
  getRaidBossDeck,
} from './game/raidBosses.js';
import { RAID_BOSSES } from './data/raidBosses.js';
import { recordPuzzleSolve, getSolvedCount } from './game/puzzles.js';
import { CRAWL_FIGHTS, advanceCrawlRun, settleCrawlRun } from './game/crawl.js';
import { PUZZLES } from './data/puzzles.js';
import { getAchievementsState } from './game/achievements.js';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_CHAPTER_BY_ID } from './data/campaign.js';
import { getCard } from './data/cards.js';
import { LEADERS } from './data/leaders.js';
import { playSound, ensureMusicStarted } from './audio.js';
import { useCloudSync } from './game/useCloudSync.js';

const Game = lazy(() => import('./components/Game.jsx'));
const PlayScreen = lazy(() => import('./components/PlayScreen.jsx'));
const DeckBuilder = lazy(() => import('./components/DeckBuilder.jsx'));
const PacksScreen = lazy(() => import('./components/PacksScreen.jsx'));
const CollectionScreen = lazy(() => import('./components/CollectionScreen.jsx'));
const ArenaScreen = lazy(() => import('./components/ArenaScreen.jsx'));
const CampaignScreen = lazy(() => import('./components/CampaignScreen.jsx'));
const RushScreen = lazy(() => import('./components/RushScreen.jsx'));
const AchievementsScreen = lazy(() => import('./components/AchievementsScreen.jsx'));
const DailyScreen = lazy(() => import('./components/DailyScreen.jsx'));
const PassPlayScreen = lazy(() => import('./components/PassPlayScreen.jsx'));
const PassPlayGame = lazy(() => import('./components/PassPlayGame.jsx'));
const BrawlScreen = lazy(() => import('./components/BrawlScreen.jsx'));
const PuzzlesScreen = lazy(() => import('./components/PuzzlesScreen.jsx'));
const TutorialBattle = lazy(() => import('./components/TutorialBattle.jsx'));
const PuzzleBattle = lazy(() => import('./components/PuzzleBattle.jsx'));
const CrawlScreen = lazy(() => import('./components/CrawlScreen.jsx'));
const SandboxScreen = lazy(() => import('./components/SandboxScreen.jsx'));
const RaidBossScreen = lazy(() => import('./components/RaidBossScreen.jsx'));
const TradeScreen = lazy(() => import('./components/TradeScreen.jsx'));
const PvpScreen = lazy(() => import('./components/PvpScreen.jsx'));

const ARENA_KEY = 'raidbound-arena-run-v1';
const RUSH_KEY = 'raidbound-rush-run-v1';
const CHAPTER_KEY = 'raidbound-campaign-chapter-v1';
const CRAWL_KEY = 'raidbound-crawl-run-v1';
const TUTORIAL_KEY = 'raidbound-tutorial-v1';

function readStored(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage failures
  }
}

function readChapter() {
  try {
    const id = localStorage.getItem(CHAPTER_KEY);
    return id && CAMPAIGN_CHAPTER_BY_ID[id] ? id : 'classic';
  } catch {
    return 'classic';
  }
}

function hasSeenTutorial() {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === '1';
  } catch {
    return false;
  }
}

function pickAiLeader(excludeId, aiDeck = null) {
  if (aiDeck?.leaderId && LEADERS.some((l) => l.id === aiDeck.leaderId)) {
    return aiDeck.leaderId;
  }
  const firstBossId = aiDeck?.bosses?.[0];
  if (firstBossId) {
    try {
      const firstBoss = getCard(firstBossId);
      const typeMatch =
        LEADERS.find((l) => l.type === firstBoss.type && l.id !== excludeId) ||
        LEADERS.find((l) => l.type === firstBoss.type);
      if (typeMatch) return typeMatch.id;
    } catch {
      // fall through to random
    }
  }
  const pool = LEADERS.filter((l) => l.id !== excludeId);
  const list = pool.length ? pool : LEADERS;
  return list[Math.floor(Math.random() * list.length)].id;
}

function leadTypeOf(deck) {
  try {
    const id = deck?.bosses?.[0];
    return id ? getCard(id).type : '';
  } catch {
    return '';
  }
}

const MODE_TABS = [
  { id: 'campaign', label: 'Campaign', blurb: '12 chapters · 48 missions', group: 'raids', icon: '⚔️' },
  { id: 'rush', label: 'Boss Rush', blurb: '8-wave escalating gauntlet', group: 'raids', icon: '🔥' },
  { id: 'raidboss', label: 'Raid Boss', blurb: 'One giant boss vs your deck', group: 'raids', icon: '👹' },
  { id: 'crawl', label: 'Raid Crawl', blurb: '7-fight roguelike run', group: 'raids', icon: '🏰' },
  { id: 'daily', label: 'Daily Challenge', blurb: 'One seeded fight per day', group: 'challenges', icon: '📅' },
  { id: 'brawl', label: 'Tavern Brawl', blurb: 'Weekly rotating ruleset', group: 'challenges', icon: '🍺' },
  { id: 'puzzles', label: 'Puzzles', blurb: 'Win this turn challenges', group: 'challenges', icon: '🧩' },
  { id: 'arena', label: 'Arena Draft', blurb: 'Draft a deck · 3 wins', group: 'more', icon: '🃏' },
  { id: 'pvp', label: 'PvP Duel', blurb: 'Online friend-code battles', group: 'more', icon: '⚔' },
  { id: 'pass', label: 'Pass & Play', blurb: 'Local 2-player hotseat', group: 'more', icon: '👥' },
  { id: 'sandbox', label: 'Sandbox', blurb: 'Custom game lab', group: 'more', icon: '🧪' },
];

const MODE_GROUPS = [
  { id: 'raids', label: 'Campaigns & Runs', icon: '🗺️' },
  { id: 'challenges', label: 'Daily & Challenges', icon: '🎯' },
  { id: 'more', label: 'Draft & Multiplayer', icon: '🎲' },
];

const PLAY_VIEWS = [
  { id: 'battle', label: 'Battle', icon: '⚔️' },
  ...MODE_GROUPS,
];

function readPvpCode() {
  try {
    return new URLSearchParams(window.location.search).get('pvp');
  } catch {
    return null;
  }
}

function readTradeCode() {
  try {
    return new URLSearchParams(window.location.search).get('trade');
  } catch {
    return null;
  }
}

export default function App() {
  const [profile, setProfile] = useState(() => loadProfile());
  const [tab, setTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('deck')) return 'decks';
      if (params.get('pvp')) return 'play';
      if (params.get('trade')) return 'trade';
      const requested = params.get('tab');
      if (requested === 'modes') return 'play';
      if (['play', 'decks', 'collection', 'trade', 'packs', 'achievements'].includes(requested)) {
        return requested;
      }
      return 'play';
    } catch {
      return 'play';
    }
  });
  const [playView, setPlayView] = useState(() => {
    try {
      if (readPvpCode()) return 'more';
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('tab');
      if (requested === 'modes') return 'raids';
      if (MODE_GROUPS.some((g) => g.id === requested)) return requested;
      const requestedMode = MODE_TABS.find((m) => m.id === params.get('mode'));
      if (requestedMode) return requestedMode.group;
      if (requested === 'campaign') return 'raids';
      if (requested === 'daily' || requested === 'brawl' || requested === 'puzzles') return 'challenges';
      if (['pvp', 'arena', 'pass', 'sandbox'].includes(requested)) return 'more';
    } catch {
      // fall through to quick battle
    }
    return 'battle';
  });
  const [modeTab, setModeTab] = useState(() => {
    if (readPvpCode()) return 'pvp';
    try {
      const requestedMode = new URLSearchParams(window.location.search).get('mode');
      if (MODE_TABS.some((m) => m.id === requestedMode)) return requestedMode;
    } catch {
      // fall through to campaign
    }
    return 'campaign';
  });
  const lastModeByGroup = useRef({});
  const [builderDeckId, setBuilderDeckId] = useState(null);
  const [match, setMatch] = useState(null);
  const [passPlay, setPassPlay] = useState(null);
  const [guidedBattle, setGuidedBattle] = useState(null);
  const [initialImportCode, setInitialImportCode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('deck') || null;
    } catch {
      return null;
    }
  });
  const [showRules, setShowRules] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => !hasSeenTutorial());
  const [arena, setArena] = useState(() => readStored(ARENA_KEY));
  const [rush, setRush] = useState(() => readStored(RUSH_KEY));
  const [crawl, setCrawl] = useState(() => readStored(CRAWL_KEY));
  const [campaignChapterId, setCampaignChapterId] = useState(readChapter);
  const cloudSync = useCloudSync(profile, setProfile);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const [loginNotice, setLoginNotice] = useState(null);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('high-contrast', !!profile.settings?.highContrast);
    root.classList.toggle('large-text', !!profile.settings?.largeText);
    root.classList.toggle('reduced-motion', !!profile.settings?.reducedMotion);
    root.classList.toggle('no-foil', profile.settings?.foilEffects === false);
  }, [
    profile.settings?.highContrast,
    profile.settings?.largeText,
    profile.settings?.reducedMotion,
    profile.settings?.foilEffects,
  ]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!loginNotice) return undefined;
    const timer = setTimeout(() => setLoginNotice(null), 7000);
    return () => clearTimeout(timer);
  }, [loginNotice]);

  useEffect(() => {
    ensureMusicStarted();
  }, []);

  // Global keyboard shortcut: ? toggles the rules reference, Esc closes modals.
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const digits = ['play', 'decks', 'collection', 'trade', 'packs', 'achievements'];
      if (e.altKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        const next = digits[Number(e.key) - 1];
        if (next) {
          if (next === 'play') setPlayView('battle');
          setTab(next);
          if (next !== 'decks') setBuilderDeckId(null);
          playSound('click');
        }
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShowRules((v) => !v);
      } else if (e.key === 'Escape' && showRules) {
        setShowRules(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRules]);

  useEffect(() => {
    writeStored(ARENA_KEY, arena);
  }, [arena]);

  useEffect(() => {
    writeStored(RUSH_KEY, rush);
  }, [rush]);

  useEffect(() => {
    writeStored(CRAWL_KEY, crawl);
  }, [crawl]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAPTER_KEY, campaignChapterId);
    } catch {
      // ignore
    }
  }, [campaignChapterId]);

  function closeTutorial() {
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_KEY, '1');
    } catch {
      // ignore
    }
  }

  function startBattle({ playerDeck, aiDeck, rules = null, modifierName = null }) {
    const playerLeaderId = playerDeck.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      playerDeck,
      aiDeck,
      rules,
      mode: 'casual',
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, aiDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: modifierName ? { label: `Casual · ${modifierName}` } : null,
      serial: Date.now(),
    });
  }

  function goToDecks(deckId = null) {
    setBuilderDeckId(deckId);
    setTab('decks');
  }

  useEffect(() => {
    // Roll daily quests over and record a new-day login streak when navigating around.
    const info = getDailyLoginReward(profile);
    if (!info.alreadyClaimed) {
      setLoginNotice({ reward: info.reward, streak: info.streak });
    }
    setProfile((prev) => recordDailyLogin(ensureDaily(prev)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function startArenaBattle(playerDeck, aiDeck) {
    const playerLeaderId = playerDeck.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      playerDeck,
      aiDeck,
      serial: Date.now(),
      arena: true,
      mode: 'arena',
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, aiDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
    });
  }

  function startCampaignBattle(mission, playerDeck, difficulty = 'normal') {
    const preview = getMissionRewardPreview(profile, mission.id, difficulty);
    const chapter = CAMPAIGN_CHAPTER_BY_ID[mission.chapterId];
    const chapterIdx = CAMPAIGN_CHAPTERS.findIndex((c) => c.id === mission.chapterId);
    let nextMission = null;
    let nextLabel = null;
    if (mission.index < chapter.missions.length) {
      nextMission = chapter.missions[mission.index];
      nextLabel = 'Next Mission →';
    } else if (chapterIdx + 1 < CAMPAIGN_CHAPTERS.length) {
      nextMission = CAMPAIGN_CHAPTERS[chapterIdx + 1].missions[0];
      nextLabel = 'Next Chapter →';
    }
    const bits = [];
    if (preview.coins) bits.push(`+${preview.coins} coins`);
    if (preview.dust) bits.push(`+${preview.dust} dust`);
    if (preview.cardId) bits.push(`1× ${getCard(preview.cardId).name}`);
    const playerLeaderId = playerDeck.leaderId || profile.leaderId || 'ragnaros';
    setCampaignChapterId(mission.chapterId);
    setMatch({
      playerDeck,
      aiDeck: mission.enemyDeck,
      rules: getMissionRules(mission, difficulty),
      mode: 'campaign',
      campaign: mission,
      campaignDifficulty: difficulty,
      nextMission,
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, mission.enemyDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Campaign · ${chapter.short} ${mission.index}/4${difficulty === 'hard' ? ' · Hard' : ''}`,
        winSubtitle:
          preview.chapterComplete && mission.index === chapter.missions.length
            ? `Chapter complete! ${chapter.name} is yours.`
            : mission.index === chapter.missions.length
              ? 'Mission complete — the chapter is ready to close.'
              : 'Mission complete — the chapter remembers your name.',
        loseSubtitle: 'Mission failed — adjust your deck and try again.',
        rewardNote: preview.firstClear
          ? `First clear rewards: ${bits.join(' · ')}${
              preview.chapterComplete ? ' (chapter bonus included)' : ''
            }${
              preview.starBonusCoins
                ? ` · 3★ bonus up to +${preview.starBonusCoins} coins / +${preview.starBonusDust} dust`
                : ''
            }${difficulty === 'hard' ? ' · Hard +50% included' : ''}`
          : 'Already cleared — replay for practice (no first-clear reward).',
        nextLabel: nextMission ? nextLabel : null,
      },
    });
  }

  function startRushBattle(payload) {
    const wave = payload.rushWave || 1;
    const endless = !!payload.rushEndless;
    const finalNormal = !endless && wave >= RUSH_MAX_WAVES;
    const hasNext = endless || wave < RUSH_MAX_WAVES;
    const playerLeaderId = payload.playerDeck?.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      ...payload,
      mode: 'rush',
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, payload.aiDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Boss Rush · Wave ${wave}/${RUSH_MAX_WAVES}${endless ? ' · Endless' : ''}`,
        winSubtitle: finalNormal
          ? `Wave ${RUSH_MAX_WAVES} cleared — the gauntlet is complete!`
          : endless && wave >= RUSH_MAX_WAVES
            ? `Wave ${wave} cleared — Endless Mode continues!`
            : `Wave ${wave} cleared!`,
        loseSubtitle: `The gauntlet ends at wave ${wave}.`,
        winNote: finalNormal
          ? 'Return to Boss Rush to bank your champion payout.'
          : 'Return to Boss Rush or jump straight into the next wave.',
        loseNote: 'Return to Boss Rush to collect your payout.',
        nextLabel: hasNext ? 'Next Wave →' : null,
      },
    });
  }

  function startDailyBattle(payload) {
    const challenge = payload.daily;
    const firstClear = !isDailyCleared(profile);
    const playerLeaderId = payload.playerDeck?.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      playerDeck: payload.playerDeck,
      aiDeck: challenge.enemyDeck,
      rules: challenge.rules,
      mode: 'daily',
      daily: challenge,
      dailyKey: payload.dailyKey,
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, challenge.enemyDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Daily Challenge · ${challenge.dateKey}`,
        winSubtitle: firstClear
          ? `Daily Challenge cleared! ${challenge.name} is done for today.`
          : 'Daily Challenge replayed — good practice!',
        loseSubtitle: 'Daily Challenge failed — try again with a different deck.',
        rewardNote: firstClear
          ? `First clear rewards: +${challenge.rewardCoins} coins · +${challenge.rewardDust} dust · +${challenge.rewardXp} XP`
          : 'Already cleared today — replay for practice (no repeat reward).',
        nextLabel: null,
      },
    });
  }

  function startRaidBossBattle(payload) {
    const raid = payload.raidBoss;
    const firstClear = !isRaidBossCleared(profile, raid.id);
    const completesAll = firstClear && getRaidBossClearedCount(profile) === RAID_BOSS_COUNT - 1;
    const currentIdx = RAID_BOSSES.findIndex((r) => r.id === raid.id);
    const ordered = [
      ...RAID_BOSSES.slice(currentIdx + 1),
      ...RAID_BOSSES.slice(0, Math.max(0, currentIdx)),
    ];
    const nextRaidBoss = ordered.find((r) => !isRaidBossCleared(profile, r.id)) || null;
    const playerLeaderId = payload.playerDeck?.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      playerDeck: payload.playerDeck,
      aiDeck: payload.aiDeck,
      rules: null,
      mode: 'raidBoss',
      raidBoss: raid,
      nextRaidBoss,
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, payload.aiDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Raid Boss · ${raid.name}`,
        winSubtitle: firstClear
          ? `${raid.name} has fallen! The raid boss is defeated.`
          : `${raid.name} defeated again — practice makes perfect.`,
        loseSubtitle: `${raid.name} still stands. Adjust your deck and challenge them again.`,
        rewardNote: firstClear
          ? `First clear rewards: +${raid.rewardCoins} coins · +${raid.rewardDust} dust · +${raid.rewardXp} XP${
              completesAll
                ? ` · ALL-CLEAR BONUS: +${RAID_BOSS_ALL_CLEAR_COINS} coins · +${RAID_BOSS_ALL_CLEAR_DUST} dust · Raid Breaker card back`
                : ''
            }`
          : 'Already defeated — replay for practice XP only.',
        nextLabel: nextRaidBoss ? `Next Boss: ${nextRaidBoss.name} →` : null,
      },
    });
  }

  function startBrawlBattle(payload) {
    const brawl = payload.brawl;
    const firstClear = !isBrawlCleared(profile);
    const playerLeaderId = payload.playerDeck?.leaderId || profile.leaderId || 'ragnaros';
    setMatch({
      playerDeck: payload.playerDeck,
      aiDeck: brawl.enemyDeck,
      rules: brawl.rules,
      mode: 'brawl',
      brawl,
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, brawl.enemyDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Tavern Brawl · ${brawl.weekKey}`,
        winSubtitle: firstClear
          ? `Tavern Brawl cleared! ${brawl.modifierName} is yours this week.`
          : 'Tavern Brawl replayed — good practice!',
        loseSubtitle: 'The brawl got the better of you — tweak your deck and try again.',
        rewardNote: firstClear
          ? `First clear rewards: +${brawl.rewardCoins} coins · +${brawl.rewardDust} dust · +${brawl.rewardXp} XP`
          : 'Already cleared this week — replay for practice (no repeat reward).',
        nextLabel: null,
      },
    });
  }

  function finishBattleProfile(updated, meta, won) {
    let next = updated;
    if (won) next = recordBossMastery(next, match?.playerDeck?.bosses || []);
    if (meta?.replay) next = { ...next, lastReplay: meta.replay };
    return next;
  }

  function startCrawlBattle(payload) {
    const playerLeaderId = payload.playerDeck?.leaderId || 'ragnaros';
    setMatch({
      ...payload,
      mode: 'crawl',
      serial: Date.now(),
      playerLeaderId,
      aiLeaderId: pickAiLeader(playerLeaderId, payload.aiDeck),
      aiDifficulty: profile.settings?.aiDifficulty || 'normal',
      modeInfo: {
        label: `Raid Crawl · Fight ${payload.crawlFight || 1}/${CRAWL_FIGHTS}`,
        winSubtitle: `Fight ${payload.crawlFight || 1} cleared!`,
        loseSubtitle: `The Raid Crawl ends at fight ${payload.crawlFight || 1}.`,
        winNote: 'Return to Raid Crawl to pick your reward.',
        loseNote: 'Return to Raid Crawl to collect your payout.',
        nextLabel: null,
      },
    });
  }

  function startSandboxBattle(payload) {
    setMatch({
      ...payload,
      mode: 'sandbox',
      serial: Date.now(),
      playerLeaderId: payload.playerDeck.leaderId || 'ragnaros',
      aiLeaderId: payload.aiDeck.leaderId || 'ragnaros',
      aiDifficulty: payload.aiDifficulty || 'normal',
      rules: payload.rules || null,
      modeInfo: { label: 'Sandbox · Custom Game' },
    });
  }

  function handleCrawlResult(winner, meta = {}) {
    if (!crawl || crawl.finished) return;
    const won = winner === 'player';
    const next = advanceCrawlRun(crawl, won, Math.random);
    setCrawl(next);
    setProfile((prev) => {
      let updated = {
        ...prev,
        stats: {
          ...prev.stats,
          wins: (prev.stats.wins || 0) + (won ? 1 : 0),
          losses: (prev.stats.losses || 0) + (won ? 0 : 1),
          bestHit: Math.max(prev.stats.bestHit || 0, meta.maxHit || 0),
        },
        xp: (prev.xp || 0) + (won ? 30 : 15),
      };
      if (won) updated = recordQuestProgress(updated, 'wins');
      if (next.finished) updated = settleCrawlRun(updated, next).profile;
      updated = recordMatch(updated, {
        mode: 'crawl',
        won,
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || 'crawl-deck',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(updated, meta, won);
    });
    if (next.finished) setTimeout(() => playSound('coin'), 700);
  }

  function handleArenaResult(winner, meta = {}) {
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
          bestHit: Math.max(prev.stats.bestHit || 0, meta.maxHit || 0),
        },
        xp: (prev.xp || 0) + (won ? 35 : 15),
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
              (updated.stats.arenaChampions || 0) + (next.wins >= ARENA_MAX_WINS ? 1 : 0),
          },
        };
      }
      updated = recordMatch(updated, {
        mode: 'arena',
        won,
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || 'Arena Draft',
        opponentName: match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || 'arena-deck',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(updated, meta, won);
    });
    if (next.finished) setTimeout(() => playSound('coin'), 700);
  }

  function handleCampaignResult(winner, meta = {}) {
    const missionId = match?.campaign?.id;
    if (!missionId) return;
    setProfile((prev) => {
      const res = recordCampaignResult(prev, missionId, winner, new Date(), {
        difficulty: match?.campaignDifficulty || 'normal',
        stars: meta.stars,
        maxHit: meta.maxHit,
      });
      const recorded = recordMatch(res.profile, {
        mode: 'campaign',
        won: winner === 'player',
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.campaign?.name || match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(recorded, meta, winner === 'player');
    });
  }

  function handleRushResult(winner, meta = {}) {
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
          bestHit: Math.max(prev.stats.bestHit || 0, meta.maxHit || 0),
        },
        xp: (prev.xp || 0) + (won ? 25 : 10),
      };
      if (won) updated = recordQuestProgress(updated, 'wins');
      if (next.finished) updated = settleRushRun(updated, next).profile;
      updated = recordMatch(updated, {
        mode: 'rush',
        won,
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(updated, meta, won);
    });
    if (next.finished) setTimeout(() => playSound('coin'), 700);
  }

  function handleDailyResult(winner, meta = {}) {
    setProfile((prev) => {
      const res = recordDailyChallengeResult(prev, winner, new Date());
      const recorded = recordMatch(res.profile, {
        mode: 'daily',
        won: winner === 'player',
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.daily?.name || match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(recorded, meta, winner === 'player');
    });
  }

  function handleBrawlResult(winner, meta = {}) {
    setProfile((prev) => {
      const res = recordBrawlResult(prev, winner, new Date());
      const recorded = recordMatch(res.profile, {
        mode: 'brawl',
        won: winner === 'player',
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.brawl?.name || match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(recorded, meta, winner === 'player');
    });
  }

  function handleRaidBossResult(winner, meta = {}) {
    const raidId = match?.raidBoss?.id;
    if (!raidId) return;
    setProfile((prev) => {
      const res = recordRaidBossResult(prev, raidId, winner, new Date(), meta.turns || 0);
      const recorded = recordMatch(res.profile, {
        mode: 'raidBoss',
        won: winner === 'player',
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.raidBoss?.name || match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(recorded, meta, winner === 'player');
    });
    if (winner === 'player') setTimeout(() => playSound('coin'), 500);
  }

  function handleGameResult(winner, amount, meta = {}) {
    if (match?.mode === 'sandbox') return;
    if (match?.mode === 'crawl') {
      handleCrawlResult(winner, meta);
      return;
    }
    if (match?.arena || match?.mode === 'arena') {
      handleArenaResult(winner, meta);
      return;
    }
    if (match?.mode === 'campaign') {
      handleCampaignResult(winner, meta);
      return;
    }
    if (match?.mode === 'rush') {
      handleRushResult(winner, meta);
      return;
    }
    if (match?.mode === 'daily') {
      handleDailyResult(winner, meta);
      return;
    }
    if (match?.mode === 'brawl') {
      handleBrawlResult(winner, meta);
      return;
    }
    if (match?.mode === 'raidBoss') {
      handleRaidBossResult(winner, meta);
      return;
    }
    setProfile((prev) => {
      const updated = recordGameResult(prev, winner, new Date(), { maxHit: meta.maxHit }).profile;
      const recorded = recordMatch(updated, {
        mode: 'casual',
        won: winner === 'player',
        turns: meta.turns || 0,
        deckName: match?.playerDeck?.name || '',
        opponentName: match?.aiDeck?.name || '',
        maxHit: meta.maxHit || 0,
        deckId: match?.playerDeck?.id || '',
        playerType: leadTypeOf(match?.playerDeck),
        opponentType: leadTypeOf(match?.aiDeck),
        log: meta.log || [],
      });
      return finishBattleProfile(recorded, meta, winner === 'player');
    });
  }

  function handleNext() {
    if (!match) return;
    if (match.mode === 'campaign' && match.nextMission) {
      startCampaignBattle(match.nextMission, match.playerDeck, match.campaignDifficulty || 'normal');
      return;
    }
    if (match.mode === 'raidBoss' && match.nextRaidBoss) {
      startRaidBossBattle({
        playerDeck: match.playerDeck,
        aiDeck: getRaidBossDeck(match.nextRaidBoss),
        raidBoss: match.nextRaidBoss,
      });
      return;
    }
    if (match.mode === 'rush' && rush && !rush.finished && match.rushWave) {
      startRushBattle({
        playerDeck: match.playerDeck,
        aiDeck: rush.opponentDeck,
        rules: rush.waveRules,
        mode: 'rush',
        rushWave: rush.wave,
        rushEndless: rush.endless,
      });
    }
  }

  function handleQuestProgress(metric) {
    setProfile((prev) => recordQuestProgress(prev, metric));
  }

  if (match) {
    return (
      <Suspense fallback={<div className="menu"><p className="page-sub">Loading battle…</p></div>}>
        <Game
          key={match.serial}
          playerDeck={match.playerDeck}
          aiDeck={match.aiDeck}
          coins={profile.coins}
          arenaMode={!!match.arena || match.mode === 'arena'}
          rules={match.rules || null}
          mode={match.mode || 'casual'}
          modeInfo={match.modeInfo || null}
          playerLeaderId={match.playerLeaderId || null}
          aiLeaderId={match.aiLeaderId || null}
          aiDifficulty={match.aiDifficulty || 'normal'}
          cardBack={profile.cardBack || 'default'}
          highContrast={!!profile.settings?.highContrast}
          largeText={!!profile.settings?.largeText}
          onNext={handleNext}
          onExit={() => setMatch(null)}
          onResult={handleGameResult}
          onQuestProgress={handleQuestProgress}
          onOpenPacks={() => {
            setMatch(null);
            setTab('packs');
          }}
        />
      </Suspense>
    );
  }

  if (passPlay) {
    return (
      <Suspense fallback={<div className="menu"><p className="page-sub">Loading Pass &amp; Play…</p></div>}>
        <PassPlayGame
          key={passPlay.serial}
          playerDeck={passPlay.playerDeck}
          aiDeck={passPlay.aiDeck}
          playerLeaderId={passPlay.playerLeaderId}
          aiLeaderId={passPlay.aiLeaderId}
          playerLabel={passPlay.playerLabel || 'Player 1'}
          aiLabel={passPlay.aiLabel || 'Player 2'}
          cardBack={profile.cardBack || 'default'}
          highContrast={!!profile.settings?.highContrast}
          largeText={!!profile.settings?.largeText}
          onExit={() => setPassPlay(null)}
        />
      </Suspense>
    );
  }

  if (guidedBattle) {
    return (
      <Suspense fallback={<div className="menu"><p className="page-sub">Loading…</p></div>}>
        {guidedBattle.type === 'tutorial' ? (
          <TutorialBattle onExit={() => setGuidedBattle(null)} />
        ) : (
          <PuzzleBattle
            puzzleId={guidedBattle.puzzleId}
            profile={profile}
            onSolved={(puzzleId) => {
              setProfile((prev) => recordPuzzleSolve(prev, puzzleId).profile);
            }}
            onExit={() => setGuidedBattle(null)}
          />
        )}
      </Suspense>
    );
  }

  const dailyState = getDailyState(profile);
  const achState = getAchievementsState(profile);
  const weeklyState = getWeeklyState(profile);
  const expansionRewardReady = EXPANSIONS.some((exp) => {
    const completion = getExpansionCompletion(profile, exp.id);
    return completion.complete && !completion.claimed;
  });
  const modeBadges = {
    daily: !isDailyCleared(profile),
    brawl: !isBrawlCleared(profile),
    puzzles: getSolvedCount(profile) < PUZZLES.length,
  };
  const badges = {
    packs:
      dailyState.packAvailable ||
      dailyState.quests.some((q) => q.complete && !q.claimed) ||
      weeklyState.quests.some((q) => q.complete && !q.claimed) ||
      expansionRewardReady,
    trade: (profile.trades?.created || []).some((t) => t.status === 'accepted'),
    achievements: achState.some((a) => a.complete && !a.claimed),
    play: Object.values(modeBadges).some(Boolean),
  };

  const appClass = `app theme-${profile.theme || 'default'} ${
    profile.settings?.highContrast ? 'high-contrast' : ''
  } ${profile.settings?.largeText ? 'large-text' : ''} ${
    profile.settings?.reducedMotion ? 'reduced-motion' : ''
  } ${profile.settings?.foilEffects === false ? 'no-foil' : ''}`.trim();
  const syncInfo = (() => {
    if (cloudSync.conflict) {
      return { key: 'conflict', label: 'Sync conflict', title: 'Open Awards → Stats, Cosmetics & Save to resolve the save conflict.' };
    }
    switch (cloudSync.status) {
      case 'synced':
        return { key: 'synced', label: 'Synced', title: 'Cloud save is up to date.' };
      case 'syncing':
        return { key: 'syncing', label: 'Saving…', title: 'Saving your progress to the cloud.' };
      case 'error':
        return { key: 'error', label: 'Sync error', title: cloudSync.error || 'Cloud sync hit an error.' };
      case 'checking':
        return { key: 'checking', label: 'Checking…', title: 'Checking your cloud session.' };
      case 'disabled':
        return { key: 'local', label: 'Local save', title: 'Cloud sync is not configured — progress is saved on this device.' };
      default:
        return { key: 'local', label: 'Local save', title: 'Sign in via Awards → Stats, Cosmetics & Save → Cloud Sync to sync saves.' };
    }
  })();
  const cardBack = profile.cardBack || 'default';
  const activeGroup = MODE_GROUPS.find((g) => g.id === playView) || null;
  const activeGroupModes = activeGroup
    ? MODE_TABS.filter((m) => m.group === activeGroup.id)
    : [];
  const activeMode = activeGroup
    ? activeGroupModes.find((m) => m.id === modeTab) || activeGroupModes[0] || null
    : null;
  const visibleMode = activeMode ? activeMode.id : '';

  function selectPlayView(view) {
    playSound('click');
    setPlayView(view);
    if (view === 'battle') return;
    setModeTab((prev) => {
      const current = MODE_TABS.find((m) => m.id === prev);
      if (current?.group === view) return prev;
      return lastModeByGroup.current[view] || MODE_TABS.find((m) => m.group === view)?.id || prev;
    });
  }

  return (
    <div className={appClass} data-card-back={cardBack}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <TopNav
        tab={tab}
        onTab={(next) => {
          if (next === 'play') setPlayView('battle');
          setTab(next);
          if (next !== 'decks') setBuilderDeckId(null);
        }}
        coins={profile.coins}
        dust={profile.dust}
        badges={badges}
        sync={syncInfo}
        activeTitle={profile.activeTitle || ''}
        onRules={() => setShowRules(true)}
      />

      {!online && (
        <div className="connection-banner" role="status">
          ⚠️ You're offline — battles, packs and collection still work. PvP, cloud sync and Trade Post need a connection.
        </div>
      )}
      {loginNotice && (
        <div className="app-notice" role="status">
          🎁 Daily login reward: +{loginNotice.reward} coins · {loginNotice.streak}-day streak!
          <button
            type="button"
            className="app-notice__close"
            onClick={() => setLoginNotice(null)}
            aria-label="Dismiss daily login notice"
          >
            ×
          </button>
        </div>
      )}

      <main id="main-content" className="app-main" tabIndex={-1}>
      <Suspense fallback={<div className="menu"><p className="page-sub">Loading…</p></div>}>
        {tab === 'play' && (
          <div className="play-hub">
            <div className="modes-nav">
              <nav className="modes-groups play-subtabs" aria-label="Battle sections">
                {PLAY_VIEWS.map((view) => {
                  const viewModes =
                    view.id === 'battle'
                      ? []
                      : MODE_TABS.filter((m) => m.group === view.id);
                  const viewHasBadge = viewModes.some((m) => modeBadges[m.id]);
                  return (
                    <button
                      key={view.id}
                      type="button"
                      className={`modes-group-tab ${playView === view.id ? 'is-active' : ''}`}
                      aria-pressed={playView === view.id}
                      onClick={() => selectPlayView(view.id)}
                    >
                      <span className="modes-group-tab__icon" aria-hidden="true">
                        {view.icon}
                      </span>
                      <span className="modes-group-tab__label">{view.label}</span>
                      {view.id !== 'battle' && (
                        <span className="modes-group-tab__count">{viewModes.length}</span>
                      )}
                      {viewHasBadge && <span className="nav__badge" aria-hidden="true" />}
                    </button>
                  );
                })}
              </nav>

              {activeGroup && (
                <nav className="modes-modes" aria-label={`${activeGroup.label} modes`}>
                  {activeGroupModes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`modes-tab ${visibleMode === m.id ? 'is-active' : ''}`}
                      aria-current={visibleMode === m.id ? 'page' : undefined}
                      title={`${m.label} — ${m.blurb}`}
                      onClick={() => {
                        lastModeByGroup.current[m.group] = m.id;
                        setModeTab(m.id);
                        playSound('click');
                      }}
                    >
                      <span className="modes-tab__icon" aria-hidden="true">
                        {m.icon}
                      </span>
                      <span className="modes-tab__text">
                        <b>{m.label}</b>
                        <small>{m.blurb}</small>
                      </span>
                      {modeBadges[m.id] && <span className="nav__badge" aria-hidden="true" />}
                    </button>
                  ))}
                </nav>
              )}
            </div>

            {playView === 'battle' && (
              <PlayScreen
                profile={profile}
                setProfile={setProfile}
                onStart={startBattle}
                onEditDeck={goToDecks}
                onGoDecks={() => goToDecks(null)}
                onGoCollection={() => setTab('collection')}
                onTutorial={() => setShowTutorial(true)}
                onTutorialBattle={() => setGuidedBattle({ type: 'tutorial' })}
              />
            )}

            {activeGroup && (
              <div className="modes-hub">
            {visibleMode === 'campaign' && (
              <CampaignScreen
                profile={profile}
                setProfile={setProfile}
                chapterId={campaignChapterId}
                onSelectChapter={setCampaignChapterId}
                onStartMission={startCampaignBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'rush' && (
              <RushScreen
                profile={profile}
                setProfile={setProfile}
                rush={rush}
                setRush={setRush}
                onStartBattle={startRushBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'crawl' && (
              <CrawlScreen
                profile={profile}
                setProfile={setProfile}
                crawl={crawl}
                setCrawl={setCrawl}
                onStartBattle={startCrawlBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'pvp' && (
              <PvpScreen
                profile={profile}
                setProfile={setProfile}
                cloudSync={cloudSync}
                initialCode={readPvpCode()}
              />
            )}

            {visibleMode === 'sandbox' && (
              <SandboxScreen
                profile={profile}
                onStartSandbox={startSandboxBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'brawl' && (
              <BrawlScreen
                profile={profile}
                onStartBattle={startBrawlBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'raidboss' && (
              <RaidBossScreen
                profile={profile}
                onStartBattle={startRaidBossBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'puzzles' && (
              <PuzzlesScreen
                profile={profile}
                onStartPuzzle={(puzzleId) => setGuidedBattle({ type: 'puzzle', puzzleId })}
              />
            )}

            {visibleMode === 'arena' && (
              <ArenaScreen
                profile={profile}
                setProfile={setProfile}
                arena={arena}
                setArena={setArena}
                onStartBattle={startArenaBattle}
              />
            )}

            {visibleMode === 'daily' && (
              <DailyScreen
                profile={profile}
                onStartBattle={startDailyBattle}
                onGoDecks={() => goToDecks(null)}
              />
            )}

            {visibleMode === 'pass' && (
              <PassPlayScreen
                profile={profile}
                onStart={(config) => setPassPlay({ ...config, serial: Date.now() })}
                onGoDecks={() => goToDecks(null)}
              />
            )}
              </div>
            )}
          </div>
        )}

        {tab === 'decks' && (
          <DeckBuilder
            profile={profile}
            setProfile={setProfile}
            initialDeckId={builderDeckId}
            initialImportCode={initialImportCode}
            onImportCodeConsumed={() => setInitialImportCode(null)}
            onGoPlay={() => setTab('play')}
          />
        )}

        {tab === 'collection' && (
          <CollectionScreen profile={profile} setProfile={setProfile} />
        )}

        {tab === 'trade' && (
          <TradeScreen
            profile={profile}
            setProfile={setProfile}
            initialCode={readTradeCode()}
          />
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
          <AchievementsScreen
            profile={profile}
            setProfile={setProfile}
            cloudSync={cloudSync}
          />
        )}
      </Suspense>
      </main>

      <UpdateBanner />
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showTutorial && (
        <TutorialModal
          onClose={closeTutorial}
          onStartBattle={() => {
            closeTutorial();
            setGuidedBattle({ type: 'tutorial' });
          }}
        />
      )}
    </div>
  );
}
