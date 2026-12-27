import { PUZZLES } from '../data/puzzles.js';
import { isPuzzleSolved, getSolvedCount } from '../game/puzzles.js';
import { CoinIcon, DustIcon } from './icons.jsx';
import { playSound } from '../audio.js';

const DIFF_CLASS = { Easy: 'is-easy', Medium: 'is-medium', Hard: 'is-hard' };

export default function PuzzlesScreen({ profile, onStartPuzzle }) {
  const solved = getSolvedCount(profile);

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
          <span className="reward-chip">
            {solved} / {PUZZLES.length} puzzles solved
          </span>
          <span className="reward-chip">One-turn challenges</span>
        </div>
      </header>

      <div className="puzzle-grid">
        {PUZZLES.map((puzzle, idx) => {
          const done = isPuzzleSolved(profile, puzzle.id);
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
                className={`btn ${done ? '' : 'btn--primary'} btn--big`}
                onClick={() => {
                  playSound('click');
                  onStartPuzzle(puzzle.id);
                }}
              >
                {done ? 'Replay Puzzle' : 'Solve Puzzle'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
