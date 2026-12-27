import { useRef, useState } from 'react';
import GuidedBattle from './GuidedBattle.jsx';
import { PUZZLE_BY_ID, createPuzzleState } from '../data/puzzles.js';
import { isPuzzleSolved } from '../game/puzzles.js';

export default function PuzzleBattle({ puzzleId, profile, onSolved, onExit }) {
  const puzzle = PUZZLE_BY_ID[puzzleId];
  const [initial] = useState(() => createPuzzleState(puzzleId));
  const solvedRef = useRef(false);
  const [wasSolved] = useState(() => isPuzzleSolved(profile, puzzleId));

  if (!puzzle) return null;

  function handleWin() {
    if (solvedRef.current) return;
    solvedRef.current = true;
    if (onSolved) onSolved(puzzleId);
  }

  return (
    <GuidedBattle
      initialState={initial}
      tag="PUZZLE"
      title={puzzle.name}
      subtitle={puzzle.description}
      getGuide={() => ({
        text: wasSolved ? 'Puzzle already solved — replay for practice.' : `Hint: ${puzzle.hint}`,
      })}
      winTitle="Puzzle Solved!"
      winText={
        wasSolved
          ? 'Nice solve — this puzzle was already cleared, so no repeat reward.'
          : `First solve reward: +${puzzle.rewardCoins} coins · +${puzzle.rewardDust} dust · +40 XP`
      }
      exitLabel="Back to Puzzles"
      onWin={handleWin}
      onExit={onExit}
    />
  );
}
