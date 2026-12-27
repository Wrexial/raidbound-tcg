import { useState } from 'react';
import GuidedBattle from './GuidedBattle.jsx';
import { createTutorialState, getTutorialGuide } from '../game/tutorial.js';

export default function TutorialBattle({ onExit }) {
  const [initial] = useState(() => createTutorialState());
  return (
    <GuidedBattle
      initialState={initial}
      tag="TUTORIAL"
      title="Guided Tutorial Battle"
      subtitle="Follow the steps to channel Might, play a boss, use your Raid Leader and land a 2-Might weakness hit."
      getGuide={getTutorialGuide}
      winTitle="Tutorial Complete!"
      winText="You channelled Might, played a boss onto your bench, used Anduin's leader power and landed a super-effective 2-Might attack. You're ready to raid!"
      exitLabel="Enter the Raid"
      onExit={onExit}
    />
  );
}
