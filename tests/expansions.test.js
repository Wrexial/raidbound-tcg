import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BOSS_LIST, BOSS_POOLS, RARITY_ORDER, TYPE_ORDER, TYPES } from '../src/data/cards.js';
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
  assert.equal(EXPANSIONS.length, 12);
  assert.equal(new Set(EXPANSIONS.map((e) => e.id)).size, 12);
  for (const id of Object.keys(RAID_EXPANSION)) assert.ok(EXPANSION_BY_ID[RAID_EXPANSION[id]], id);
  for (const id of Object.keys(DUNGEON_EXPANSION)) assert.ok(EXPANSION_BY_ID[DUNGEON_EXPANSION[id]], id);
  // all 56 canonical raids and 29 legacy dungeons are mapped
  assert.equal(Object.keys(RAID_EXPANSION).length, 56);
  assert.equal(Object.keys(DUNGEON_EXPANSION).length, 29);
  const presentRaids = new Set(BOSS_LIST.map((b) => b.raid).filter(Boolean));
  const presentDungeons = new Set(BOSS_LIST.map((b) => b.dungeon).filter(Boolean));
  for (const raid of Object.keys(RAID_EXPANSION)) assert.ok(presentRaids.has(raid), raid);
  for (const dungeon of Object.keys(DUNGEON_EXPANSION)) assert.ok(presentDungeons.has(dungeon), dungeon);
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
    assert.ok(total >= 50, `${exp.id} has only ${total} bosses`);
    assert.equal(total, EXPANSION_BOSS_COUNTS[exp.id]);
    for (const rarity of RARITY_ORDER) {
      assert.ok(pools[rarity].length >= 1, `${exp.id} has no ${rarity} bosses`);
    }
    sum += total;
  }
  assert.equal(sum, BOSS_LIST.length);
  assert.equal(BOSS_LIST.length, 1136);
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

test('boss roster covers all 8 types with valid stats and balanced numbers', () => {
  assert.equal(TYPE_ORDER.length, 8);
  for (const type of TYPE_ORDER) {
    assert.ok(TYPES[type], type);
    assert.ok(TYPES[type].strong && TYPES[type].weak, type);
    const list = BOSS_LIST.filter((b) => b.type === type);
    assert.ok(list.length >= 50, `${type} has only ${list.length} bosses`);
  }
  // every type's strong/weak links form one 8-type cycle
  for (const type of TYPE_ORDER) {
    assert.equal(TYPES[TYPES[type].strong].weak, type, `${type} wheel mismatch`);
    assert.equal(TYPES[TYPES[type].weak].strong, type, `${type} wheel mismatch`);
  }
  assert.equal(BOSS_LIST.length, 1136);
  for (const boss of BOSS_LIST) {
    assert.ok(boss.hp >= 90 && boss.hp <= 150, `${boss.id} HP ${boss.hp}`);
    assert.equal(boss.attacks.length, 2, boss.id);
    for (const atk of boss.attacks) {
      assert.ok(atk.cost >= 1 && atk.cost <= 3, `${boss.id} ${atk.name}`);
      assert.ok(atk.damage >= 20 && atk.damage <= 90, `${boss.id} ${atk.name}`);
    }
  }
  // rarities remain well represented overall
  for (const rarity of RARITY_ORDER) assert.ok(BOSS_POOLS[rarity].length >= 100, rarity);
});

test('every expansion has its own pack theme and card back metadata', () => {
  const accents = new Set();
  for (const exp of EXPANSIONS) {
    assert.ok(exp.packEmblem, `${exp.id} needs a pack emblem`);
    assert.ok(exp.packFrom && exp.packTo && exp.packAccent && exp.packGlow, `${exp.id} needs pack colours`);
    accents.add(exp.packAccent);
  }
  assert.equal(accents.size, EXPANSIONS.length);
});
