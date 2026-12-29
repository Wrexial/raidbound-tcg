import { TYPES, TYPE_ORDER, BOSS_LIST, SPELL_LIST } from '../data/cards.js';
import { KEYWORDS, KEYWORD_IDS } from '../data/keywords.js';
import {
  WIN_REWARD,
  LOSS_REWARD,
  PACK_COST,
  PACK_SIZE,
  PACK_EXPANSION_SLOTS,
  RANDOM_PACK_SIZE,
} from '../game/collection.js';
import { TypeIcon } from './icons.jsx';

export function TypeChip({ type, small = false }) {
  const t = TYPES[type];
  return (
    <span
      className={`type-chip ${small ? 'type-chip--small' : ''}`}
      style={{ color: t.color, borderColor: `${t.color}66`, background: `${t.color}14` }}
    >
      <TypeIcon type={type} size={small ? 9 : 11} /> {t.name}
    </span>
  );
}

export function RulesModal({ onClose }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="modal__panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <h2 className="modal__title">How to Play</h2>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="rules">
          <h3>The Goal</h3>
          <p>
            Knock out <b>every boss</b> your opponent controls. If all of your bosses fall, you lose.
          </p>

          <h3>On Your Turn</h3>
          <ul>
            <li>
              <b>Draw</b> 1 card at the start of your turn.
            </li>
            <li>
              <b>Channel Might</b> — once per turn, attach 1 Might to any of your bosses.
              Might stays attached and fuels attacks.
            </li>
            <li>
              <b>Play bosses</b> — boss cards go onto your bench (3 slots max). You may play
              as many as you like.
            </li>
            <li>
              <b>Cast one spell</b> per turn — spell cards have powerful one-off effects.
            </li>
            <li>
              <b>Retreat</b> — once per turn, discard 1 Might from your active boss to swap it
              with a benched boss.
            </li>
            <li>
              <b>Attack</b> — your active boss uses one of its attacks if it has enough Might.
              Attacking <b>ends your turn</b>.
            </li>
          </ul>

          <h3>The Type Wheel</h3>
          <p>
            Every boss has a type. An attack is <b>super effective</b> and deals{' '}
            <b>double damage</b> when the attacker&rsquo;s type is strong against the
            defender&rsquo;s type. Each card lists the type it is weak to.
          </p>
          <div className="wheel">
            {TYPE_ORDER.map((type, i) => (
              <span className="wheel__item" key={type}>
                <TypeChip type={type} />
                <span className="wheel__arrow">{i < TYPE_ORDER.length - 1 ? '▸' : '↺'}</span>
              </span>
            ))}
          </div>
          <p className="rules__note">
            Fire beats Frost, Frost beats Nature, Nature beats Shadow, Shadow beats Arcane,
            Arcane beats Fel, Fel beats Holy, Holy beats Physical, Physical beats Fire — and
            then back to Fire.
          </p>

          <h3>Boss Keywords</h3>
          <p>
            Some bosses have a signature keyword printed on their card. Keyword effects are
            automatic — no extra actions needed.
          </p>
          <ul className="rules__keywords">
            {KEYWORD_IDS.map((id) => (
              <li key={id}>
                <b>
                  {KEYWORDS[id].glyph} {KEYWORDS[id].name}
                </b>{' '}
                — {KEYWORDS[id].description}
                {id === 'battlecry' ? (
                  <span className="rules__note">
                    {' '}
                    Battlecries vary per boss: gain Might, deal damage, heal, or draw a card.
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="rules__note">
            Example: a damaged boss with <b>Enrage</b> deals +10 attack damage; a boss with{' '}
            <b>Spell Shield</b> ignores the first enemy spell that targets it; an active{' '}
            <b>Taunt</b> boss stops the opposing boss from retreating or switching out; a boss
            with <b>Summon</b> puts a 50 HP token minion onto your bench when played; a boss
            with <b>Momentum</b> gains +1 Might at the start of your turn.
          </p>
          <p className="rules__note">
            A dozen iconic bosses also have a unique passive printed on their card — Ferocious
            (+5 attack damage), Thorns (10 damage back when attacked and it survives), Undying
            (survives lethal once with 10 HP), Spell Power (+10 damaging spell damage while
            active) and Giant Slayer (+10 damage against a boss with more max HP).
          </p>

          <h3>Knockouts</h3>
          <p>
            When a boss&rsquo;s HP reaches 0 it is defeated and sent to its owner&rsquo;s
            discard pile. If it was the active boss, its owner sends in a benched boss. If
            they have no benched boss left, they lose the battle.
          </p>

          <h3>Good to Know</h3>
          <ul>
            <li>On turn 1, the first player cannot use 1-Might attacks — a <b>2+ Might attack</b> is allowed if they can afford it (e.g. with leader/terrain/spell Might).</li>
            <li>Attacks do not consume Might — only retiring a boss costs 1 Might.</li>
            <li>Each deck contains 6 bosses, 5 spells and 1 terrain card, with at most 2 copies of any card. If your deck runs out, you simply stop drawing.</li>
            <li>Spells ignore type matchups.</li>
            <li>
              Extra copies beyond 2 can be dusted for <b>Arcane Dust</b> in the Collection tab
              and spent to craft missing cards.
            </li>
            <li>
              Claim a free pack every day and complete daily and weekly quests on the Packs tab
              for bonus coins and dust.
            </li>
            <li>
              <b>Battle Arenas / Terrain</b> — each deck includes 1 terrain card (a raid/dungeon
              location). Both decks&rsquo; terrain cards modify the fight for both players (for
              example, Molten Core gives Fire bosses +10 attack damage).
            </li>
            <li>
              <b>Bench matchups</b> — bench bosses show an <b>▲ Strong</b> or <b>▼ Weak</b> badge
              comparing their type to the opposing active boss, so you can see who counters the
              current threat before promoting or retreating.
            </li>
            <li>
              <b>Arena Draft</b> (Battle → Draft &amp; Multiplayer) lets you draft 6 bosses, 5 spells and 1 terrain from
              scratch and chase 3 wins for coin prizes — entry costs 100 coins.
            </li>
            <li>
              <b>Raid Leaders</b> — every deck has its own Raid Leader, chosen per deck in the
              Deck Builder (and per Arena draft deck). Each has a free, once-per-game power such as
              dealing damage, healing, drawing
              a card, granting Might or removing enemy Might.
            </li>
            <li>
              <b>Campaign</b> (Battle → Campaigns &amp; Runs) has 12 expansion chapters with four preset encounters
              each. First clears award coins, dust and a Legendary card on chapter completion;
              later missions add battle modifiers like extra enemy HP or attack damage.
            </li>
            <li>
              <b>Boss Rush</b> (Battle → Campaigns &amp; Runs → Boss Rush) is an eight-wave gauntlet with escalating enemy bonuses.
              Each cleared wave builds your payout — retire early to bank it, or risk it all to
              become Gauntlet Champion.
            </li>
            <li>
              <b>Daily Challenge</b> (Battle → Daily &amp; Challenges → Daily Challenge) is one seeded encounter per day with
              a global modifier. First clear pays coins, dust and XP; the seed is shareable.
            </li>
            <li>
              <b>Pass &amp; Play</b> (Battle → Draft &amp; Multiplayer → Pass &amp; Play) is local hotseat for two players on one
              device. Both pick from your collected deck list and the screen prompts you when to
              pass it over.
            </li>
            <li>
              <b>Tavern Brawl</b> (Battle → Daily &amp; Challenges → Tavern Brawl) rotates a shared rules modifier every
              week and pays coins/dust/XP on first clear. <b>Puzzles</b> (Battle → Daily &amp; Challenges → Puzzles) are
              &quot;win this turn&quot; boards with fixed hands and boards.
            </li>
            <li>
              <b>Achievements</b> (Awards tab) track long-term goals, grant coins, dust and cosmetic
              titles you can equip next to your name on the Battle screen. The Stats &amp; Save tab
              shows your level, match history, cosmetics and save backup tools.
            </li>
            <li>
              {BOSS_LIST.length} bosses and {SPELL_LIST.length} spells to collect — every raid
              in WoW history is represented, plus dungeon bosses from across the expansions.
              Boss cards come from packs; spells are crafted only in the Collection tab.
            </li>
            <li>
              Win battles to earn coins: <b>+{WIN_REWARD} for a win</b> and{' '}
              <b>+{LOSS_REWARD} for a loss</b>. Packs cost {PACK_COST} coins: expansion packs
              contain {PACK_SIZE} boss cards ({PACK_EXPANSION_SLOTS} from your chosen expansion
              plus 1 wildcard boss from any expansion), while the Random Pack contains{' '}
              {RANDOM_PACK_SIZE} boss cards from any expansion for the same price.
            </li>
          </ul>

          <h3>Keyboard Shortcuts</h3>
          <ul>
            <li><b>?</b> — open or close this How to Play guide.</li>
            <li><b>Alt + 1–6</b> — jump between Battle, Decks, Collection, Trade, Packs and Awards.</li>
            <li><b>Esc</b> — close dialogs or cancel targeting in battle.</li>
            <li><b>M</b> — toggle Channel Might during your turn.</li>
            <li><b>E</b> — End Turn during your turn.</li>
            <li><b>L</b> — use your Raid Leader power during your turn.</li>
          </ul>

          <h3>More Modes, Trading &amp; Accessibility</h3>
          <ul>
            <li><b>Raid Boss</b> — one colossal boss with Phase 2 and Enrage timers against your full deck; fastest clear turns are tracked per boss.</li>
            <li><b>Raid Crawl</b> — a 7-fight roguelike run with rewards between fights.</li>
            <li><b>PvP Duel</b> — sign in, create or join a friend-code match, and share invite links; turns sync live with a polling fallback.</li>
            <li><b>Trade Post</b> — create async offers with escrowed cards, share invite links, and use wishlist matching to spot good trades. The Daily Trade Caravan offers offline barter deals.</li>
            <li><b>Cloud Sync</b> — optional Supabase save sync in Awards → Stats, Cosmetics &amp; Save; local saves keep working offline.</li>
            <li><b>Display options</b> — High Contrast, Larger Text, Reduced Motion and Legendary Foil Effects can be toggled in Awards → Stats, Cosmetics &amp; Save.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
