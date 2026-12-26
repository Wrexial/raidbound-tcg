import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BOSS_LIST, BOSS_POOLS, RARITY_ORDER } from '../src/data/cards.js';
import {
  EXPANSIONS,
  EXPANSION_BY_ID,
  EXPANSION_BOSS_POOLS,
  EXPANSION_BOSS_COUNTS,
  RAID_EXPANSION,
  DUNGEON_EXPANSION,
  expansionForRaid,
  expansionForDungeon,
  expansionForBoss,
  locationForBoss,
} from '../src/data/expansions.js';

test('every boss, raid and dungeon maps to a valid expansion', () => {
  assert.equal(EXPANSIONS.length, 11);
  assert.equal(new Set(EXPANSIONS.map((e) => e.id)).size, 11);
  for (const id of Object.keys(RAID_EXPANSION)) assert.ok(EXPANSION_BY_ID[RAID_EXPANSION[id]], id);
  for (const id of Object.keys(DUNGEON_EXPANSION)) assert.ok(EXPANSION_BY_ID[DUNGEON_EXPANSION[id]], id);
  // all 56 raids and 29 dungeons are mapped
  assert.equal(Object.keys(RAID_EXPANSION).length, 56);
  assert.equal(Object.keys(DUNGEON_EXPANSION).length, 29);
  assert.equal(new Set(BOSS_LIST.map((b) => b.raid).filter(Boolean)).size, 56);
  assert.equal(new Set(BOSS_LIST.map((b) => b.dungeon).filter(Boolean)).size, 29);
  for (const boss of BOSS_LIST) {
    assert.ok(boss.raid || boss.dungeon, `${boss.id} needs a location`);
    assert.ok(locationForBoss(boss), boss.id);
    const exp = expansionForBoss(boss);
    assert.ok(EXPANSION_BY_ID[exp], `${boss.id} on ${locationForBoss(boss)}`);
  }
  const raids = BOSS_LIST.filter((b) => b.raid);
  const dungeons = BOSS_LIST.filter((b) => b.dungeon);
  assert.equal(raids.length + dungeons.length, BOSS_LIST.length);
  assert.ok(dungeons.length >= 30);
  assert.equal(expansionForRaid('Not A Real Raid'), 'classic');
  assert.equal(expansionForDungeon('Not A Real Dungeon'), 'classic');
});

test('every expansion has at least 13 bosses and all four rarities', () => {
  let sum = 0;
  for (const exp of EXPANSIONS) {
    const pools = EXPANSION_BOSS_POOLS[exp.id];
    const total = RARITY_ORDER.reduce((n, r) => n + pools[r].length, 0);
    assert.ok(total >= 13, `${exp.id} has only ${total} bosses`);
    assert.equal(total, EXPANSION_BOSS_COUNTS[exp.id]);
    for (const rarity of RARITY_ORDER) {
      assert.ok(pools[rarity].length >= 1, `${exp.id} has no ${rarity} bosses`);
    }
    sum += total;
  }
  assert.equal(sum, BOSS_LIST.length);
  assert.equal(BOSS_LIST.length, 156);
});

test('expansion pools match the boss data exactly', () => {
  for (const exp of EXPANSIONS) {
    for (const rarity of RARITY_ORDER) {
      const expected = BOSS_LIST.filter(
        (b) => expansionForBoss(b) === exp.id && b.rarity === rarity,
      ).map((b) => b.id);
      assert.deepEqual(EXPANSION_BOSS_POOLS[exp.id][rarity], expected);
    }
  }
});

test('boss roster is balanced: 26 of each type and even total HP', () => {
  const types = ['fire', 'frost', 'nature', 'shadow', 'arcane', 'fel'];
  const totals = [];
  for (const type of types) {
    const list = BOSS_LIST.filter((b) => b.type === type);
    assert.equal(list.length, 26, type);
    const hp = list.reduce((sum, b) => sum + b.hp, 0);
    totals.push(hp);
    assert.ok(hp >= 2850 && hp <= 3150, `${type} total HP ${hp}`);
  }
  assert.ok(Math.max(...totals) - Math.min(...totals) <= 120);
  assert.equal(BOSS_LIST.length, 156);
  // rarities remain well represented overall
  for (const rarity of RARITY_ORDER) assert.ok(BOSS_POOLS[rarity].length >= 15, rarity);
});
