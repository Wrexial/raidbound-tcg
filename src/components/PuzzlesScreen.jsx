import { useState } from 'react';
import { PUZZLES } from '../data/puzzles.js';
import {
  isPuzzleSolved,
  getSolvedCount,
  getWeeklyRushPuzzle,
  isWeeklyRushCleared,
  PUZZLE_RUSH_BONUS_COINS,
  PUZZLE_RUSH_BONUS_DUST,
} from '../game/puzzles.js';
import { CoinIcon, DustIcon } from './icons.jsx';
import { formatWeekKey } from '../game/format.js';
import { playSound } from '../audio.js';

const DIFF_CLASS = { Easy: 'is-easy', Medium: 'is-medium', Hard: 'is-hard' };

export default function PuzzlesScreen({ profile, onStartPuzzle }) {
  const [puzzleFilter, setPuzzleFilter] = useState('all');
  const solved = getSolvedCount(profile);
  const weeklyRush = getWeeklyRushPuzzle(new Date());
  const weeklyCleared = isWeeklyRushCleared(profile);
  const puzzleEntries = PUZZLES.map((puzzle, idx) => ({
    puzzle,
    idx,
    done: isPuzzleSolved(profile, puzzle.id),
  }));
  const filteredPuzzles = puzzleEntries
    .filter(({ done }) => {
      if (puzzleFilter === 'unsolved') return !done;
      if (puzzleFilter === 'solved') return done;
      return true;
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || a.idx - b.idx);

  return (
    <div className="menu puzzles-screen">
      <header className="page-head">
        <div className="section-label">Puzzle Boards</div>
        <h1 className="page-title">Win This Turn</h1>
        <p className="page-sub">
          Fixed boards, fixed hands, one turn to win. Find the exact sequence using your leader
          power, spells, attacks, keywords and passives. First solve pays coins, dust and XP.
        </p>
        <div className="reward-strip">
          <span className="reward-chip">One-turn challenges</span>
        </div>
        <div className="puzzle-progress" aria-label={`${solved} of ${PUZZLES.length} puzzles solved`}>
          <div className="ach-progress__bar">
            <span style={{ width: `${(solved / PUZZLES.length) * 100}%` }} />
          </div>
          <span>
            {solved} / {PUZZLES.length} solved
          </span>
        </div>
      </header>

      <section className={`weekly-rush-banner ${weeklyCleared ? 'is-cleared' : ''}`}>
        <div>
          <div className="section-label">Weekly Puzzle Rush · {formatWeekKey(weeklyRush.weekKey)}</div>
          <b>{weeklyRush.puzzle.name}</b>
          <span>
            Clear the featured puzzle this week for an extra +{PUZZLE_RUSH_BONUS_COINS} coins and +
            {PUZZLE_RUSH_BONUS_DUST} dust.
          </span>
        </div>
        <div className="weekly-rush-banner__right">
          <span className={`weekly-rush-status ${weeklyCleared ? 'is-done' : ''}`}>
            {weeklyCleared ? (
              'Cleared this week ✓'
            ) : (
              <>
                <CoinIcon size={12} /> +{PUZZLE_RUSH_BONUS_COINS} · <DustIcon size={12} /> +
                {PUZZLE_RUSH_BONUS_DUST}
              </>
            )}
          </span>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onStartPuzzle(weeklyRush.puzzleId)}
          >
            {weeklyCleared ? 'Replay' : 'Play Weekly Rush'}
          </button>
        </div>
      </section>

      <div className="puzzle-toolbar">
        <div className="filter-chips" role="group" aria-label="Filter puzzles">
          {[
            ['all', `All (${PUZZLES.length})`],
            ['unsolved', `Unsolved (${PUZZLES.length - solved})`],
            ['solved', `Solved (${solved})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-chip ${puzzleFilter === id ? 'is-active' : ''}`}
              onClick={() => setPuzzleFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredPuzzles.length === 0 ? (
        <p className="collection-empty">No puzzles match this filter.</p>
      ) : (
      <div className="puzzle-grid">
        {filteredPuzzles.map(({ puzzle, idx, done }) => {
          return (
            <article
              key={puzzle.id}
              className={`puzzle-card ${done ? 'is-solved' : ''}`}
            >
              <div className="puzzle-card__head">
                <span className="puzzle-card__num">Puzzle {idx + 1}</span>
                <span className={`puzzle-card__diff ${DIFF_CLASS[puzzle.difficulty] || ''}`}>
                  {puzzle.difficulty}
                </span>
              </div>
              <h2 className="puzzle-card__name">{puzzle.name}</h2>
              <p className="puzzle-card__desc">{puzzle.description}</p>
              <details className="puzzle-hint">
                <summary>Show hint</summary>
                <p>{puzzle.hint}</p>
              </details>
              <div className="puzzle-card__rewards">
                <span className="reward-chip">
                  <CoinIcon size={11} /> +{puzzle.rewardCoins}
                </span>
                <span className="reward-chip">
                  <DustIcon size={11} /> +{puzzle.rewardDust}
                </span>
                {done && <span className="puzzle-card__solved">Solved ✓</span>}
              </div>
              <button
                type="button"
                className="btn puzzle-card__btn"
                onClick={() => {
                  playSound('click');
                  onStartPuzzle(puzzle.id);
                }}
              >
                {done ? 'Replay Puzzle' : 'Solve Puzzle →'}
              </button>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
