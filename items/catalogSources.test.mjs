import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildCatalog, catalogBonusSourceHref, catalogSourceGroups } from './catalog.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('Crimson Sap lists each Nightmare tree once and retains the card drop links', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    const sap = items.find(item => item.id === 'crimson_sap');
    const groups = catalogSourceGroups(sap);
    assert.deepEqual([...groups.keys()], ['tree']);
    const sources = groups.get('tree');
    assert.deepEqual(sources.map(entry => entry.source.id), ['ash_tree', 'goak_tree', 'pyrewood_tree']);
    assert.ok(sources.every(entry => entry.drop && entry.modes.length === 1 && entry.modes[0] === 'nightmare'));
});

test('Gem is a currency from daily quests, the premium shop, monthly and Christmas rewards', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    const gem = items.find(item => item.id === 'gem');
    assert.ok(gem.types.includes('currency'));
    const groups = catalogSourceGroups(gem);
    assert.deepEqual([...groups.values()].flat().map(({ source }) => source.id), [
        'daily_quest_reward', 'event_reward', 'premium_shop', 'monthly_rewards'
    ]);
    assert.equal(groups.get('monthly_reward')[0].source.name, 'Monthly Rewards');
    assert.deepEqual(groups.get('reward').find(({ source }) => source.id === 'event_reward').source.during.map(event => event.id), ['christmas2_event']);
});

test('event consumables list the shared recurring event reward', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    for (const id of ['fate_spiral', 'hunting_key', '8_hour_hourglass', '24_hour_hourglass']) {
        const item = items.find(entry => entry.id === id);
        assert.ok(item.mechanics.has('event'), id);
        const reward = catalogSourceGroups(item).get('reward').find(({ source }) => source.id === 'common_event_reward');
        assert.deepEqual(reward?.source.during, [], id);
    }
});

test('Orange Chroma lists both Hourglass rifts and the Act 3 zones', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    const chroma = items.find(item => item.id === 'orange_chroma');
    const groups = catalogSourceGroups(chroma);
    assert.deepEqual(groups.get('production').map(({ source }) => source.id), [
        'hourglass_yellow_chroma_rift', 'hourglass_yellow_chroma_rift_2'
    ]);
    const zones = chroma.sources.find(source => source.id === 'act3_all_zones');
    assert.ok(zones);
    const hourglass = read('../bonuses/sources/hourglass.json');
    const { types } = read('../bonuses/bonuses.json');
    const bonusData = { types, sources: hourglass.bonuses.map(source => ({ ...source, type: hourglass.type })) };
    const rifts = groups.get('production').map(({ source }) => source);
    assert.deepEqual(rifts.map(source => source.bonus_source_ref), rifts.map(source => source.id));
    for (const rift of rifts) {
        assert.equal(catalogBonusSourceHref(rift, bonusData), '/bonuses?v=i&iy=hg');
    }
    assert.equal(catalogBonusSourceHref(zones, bonusData), null);
});

test('December 2026 monthly rewards include Christmas Helmet and Mimic', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    const mimic = items.find(item => item.id === 'pet_mimic');
    assert.ok(mimic.mechanics.has('event'));
    assert.deepEqual(catalogSourceGroups(mimic).get('monthly_reward').map(({ source }) => source.id), [
        'monthly_rewards_266', 'monthly_rewards_2612'
    ]);
    const rewards = items.flatMap(item => {
        const sources = catalogSourceGroups(item).get('monthly_reward') ?? [];
        return sources
            .filter(({ source }) => source.id === 'monthly_rewards_2612')
            .map(({ source }) => [item.id, source.name]);
    });
    assert.deepEqual(rewards, [
        ['xmas_helmet', 'Monthly Rewards Dec 2026'],
        ['pet_mimic', 'Monthly Rewards Dec 2026'],
    ]);
});

test('catalog lists individual bosses once when they cover a source group', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    const stone = items.find(item => item.id === 'enhance_stone_1');
    const group = stone.sources.find(source => source.id === 'act1_all_bosses');
    const groups = catalogSourceGroups(stone);
    assert.equal(groups.has('source_group'), false);
    assert.deepEqual(groups.get('boss').map(entry => entry.source.id), ['act1_boss_1', 'act1_boss_2', 'act1_boss_3']);
    assert.ok(groups.get('boss').every(entry => entry.drop));

    const partial = { ...stone, drops: stone.drops.slice(0, -1) };
    assert.equal(catalogSourceGroups(partial).get('source_group')[0].source.id, group.id);

    const withModes = modes => ({ ...stone, sources: [{ ...group, modes }] });
    assert.equal(catalogSourceGroups(withModes(['normal'])).has('source_group'), false);
    assert.deepEqual(catalogSourceGroups(withModes(['normal', 'hard'])).get('source_group')[0].modes, ['normal', 'hard']);
});

test('timeskip hourglasses use only the common reward for event sources', () => {
    const items = buildCatalog(read('./items.json'), read('./item-sources.json'), read('../cards/cards.json'));
    for (const item of items.filter(entry => entry.id.endsWith('_hour_hourglass'))) {
        for (const { source } of [...catalogSourceGroups(item).values()].flat()) {
            assert.ok(!source.during?.length && source.type !== 'event', item.id);
            if (source.mechanic === 'event' || source.id.startsWith('event_')) {
                assert.equal(source.id, 'common_event_reward', item.id);
            }
        }
    }
});
