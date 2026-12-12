import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildCardsData } from './cardsDataLoader.js';
import { decodeCardsRouteState, resolveCardsRouteState } from './urlState.js';

import {
    buildDesktopBrowserSections,
    buildMobileBrowserSections,
    cardMatchesBrowserFilters,
    countDesktopCardCategories,
    matchesCardSearchQuery,
    normalizeCardSearchQuery
} from './browserModel.js';

const categories = [
    {
        label: 'Forest',
        cards: [
            { id: 'gap', placeholder: true },
            { id: 'alpha', name: 'Alpha Wolf', short_name: 'Wolf', bonus_type: 'attack' },
            { id: 'beta', name: 'Beta Mage', short_name: 'Mage', bonus_type: 'health' }
        ]
    },
    {
        label: 'Desert',
        cards: [
            { id: 'gamma', name: 'Gamma', short_name: 'Sand', bonus_type: 'speed' }
        ]
    }
];

assert.equal(normalizeCardSearchQuery('  WoLf  '), 'wolf');
assert.equal(matchesCardSearchQuery(categories[0].cards[1], 'wolf'), true);
assert.equal(matchesCardSearchQuery(categories[0].cards[2], 'wolf'), false);

const activeFilters = new Set(['attack']);
assert.equal(cardMatchesBrowserFilters(categories[0].cards[1], activeFilters, ''), true);
assert.equal(cardMatchesBrowserFilters(categories[0].cards[2], activeFilters, ''), false);
assert.equal(cardMatchesBrowserFilters(categories[0].cards[0], activeFilters, ''), false);

const desktopDefault = buildDesktopBrowserSections(categories, {
    activeFilters: new Set(),
    query: '',
    selectedId: 'alpha'
});
assert.equal(desktopDefault.sections.length, 2);
assert.deepEqual(desktopDefault.sections[0].entries.map(entry => entry.kind), ['card', 'card']);
assert.equal(desktopDefault.sections[0].entries[0].isSelected, true);
assert.equal(desktopDefault.showEmptyMessage, false);

const desktopFiltered = buildDesktopBrowserSections(categories, {
    activeFilters,
    query: '',
    selectedId: null
});
assert.deepEqual(desktopFiltered.sections.map(section => section.label), ['Forest', 'Desert']);
assert.deepEqual(desktopFiltered.sections[0].entries.map(entry => entry.card.id), ['alpha', 'beta']);

const mobileSearch = buildMobileBrowserSections(categories, {
    activeFilters: new Set(),
    query: 'mage',
    selectedId: 'beta'
});
assert.deepEqual(mobileSearch.sections.map(section => section.label), ['Forest']);
assert.deepEqual(mobileSearch.sections[0].entries.map(entry => entry.card.id), ['beta']);
assert.equal(mobileSearch.sections[0].entries[0].isSelected, true);

const noResults = buildMobileBrowserSections(categories, {
    activeFilters: new Set(['defense']),
    query: 'zzz',
    selectedId: null
});
assert.equal(noResults.sections.length, 0);
assert.equal(noResults.showEmptyMessage, true);

test('card category filters use catalog sources and combine with bonus filters', () => {
    const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
    const data = buildCardsData(read('../cards.json'), read('../../bonuses/sources/cards.json'),
        read('../../bonuses/bonuses.json'), read('../../items/items.json'), read('../../items/item-sources.json'));
    const stateFor = search => {
        const { filter } = decodeCardsRouteState(resolveCardsRouteState(search), { data });
        return { activeFilters: new Set(filter.split(',')), query: '', selectedId: null };
    };
    const expectedOre = ['copper_vein', 'tin_vein', 'iron_vein', 'thorium_vein', 'sunstone_vein'];
    for (const buildSections of [buildDesktopBrowserSections, buildMobileBrowserSections]) {
        const ids = search => buildSections(data.categories, stateFor(search)).sections
            .flatMap(section => section.entries.map(entry => entry.card.id));
        assert.deepEqual(ids('?f=ore'), expectedOre);
        const expectedFishing = ['pond_shallows', 'pond_depths', 'pond_pool', 'river_shallows', 'river_depths',
            'river_pool', 'sea_shallows', 'sea_depths', 'sea_pool'];
        assert.deepEqual(ids('?f=fishing'), expectedFishing);
        assert.deepEqual(ids('?f=fi'), expectedFishing);
        const monsters = ids('?f=monsters');
        assert.ok(monsters.includes('boar') && monsters.includes('the_crab'));
        assert.ok(monsters.every(id => !expectedOre.includes(id)));
        assert.deepEqual(ids('?f=monsters-ore').sort(), [...monsters, ...expectedOre].sort());
        assert.deepEqual(ids('?f=ore-mp'), buildSections === buildDesktopBrowserSections
            ? expectedOre
            : ['copper_vein', 'thorium_vein']);
    }
    const desktop = (search, query = '') => buildDesktopBrowserSections(data.categories, {
        ...stateFor(search), query
    });
    assert.deepEqual(desktop('?f=act2-act1', 'boar').sections.flatMap(section =>
        section.entries.map(entry => entry.card.id)), ['boar', 'iceboar']);
    assert.deepEqual(desktop('?f=act2-ore', 'copper').sections.flatMap(section =>
        section.entries.map(entry => entry.card.id)), ['copper_vein']);
    assert.equal(desktop('?f=act1', 'copper').showEmptyMessage, true);
    assert.deepEqual(Object.fromEntries(countDesktopCardCategories(data.categories, 'copper')), {
        act1: 0, act2: 0, act3: 0, act4: 0, ore: 1, trees: 0, fishing: 0, modes: 0
    });
    const categoryCounts = countDesktopCardCategories(data.categories, '');
    assert.equal(categoryCounts.get('ore'), expectedOre.length);
    assert.deepEqual(desktop('?f=act4').sections.flatMap(section =>
        section.entries.map(entry => entry.card.id)), ['ketos', 'harpy', 'urn_crab', 'hydra']);
    assert.equal(categoryCounts.get('modes'),
        data.categories.find(group => group.id === 'modes').cards.filter(card => !card.placeholder).length);
    assert.deepEqual(desktop('?f=tr').sections.map(section => section.label), ['Resources']);
    assert.deepEqual(desktop('?f=modes').sections.map(section => section.label), ['Modes']);
    assert.equal(cardMatchesBrowserFilters({ id: 'unrelated_vein' }, new Set(['ore']), ''), false);
    assert.equal(cardMatchesBrowserFilters({ id: 'unnamed_deposit', sourceMechanics: ['vein'] },
        new Set(['ore']), ''), true);
});

test('December combat and gathering updates resolve through the card catalog', () => {
    const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
    const source = read('../cards.json');
    const data = buildCardsData(source, read('../../bonuses/sources/cards.json'),
        read('../../bonuses/bonuses.json'), read('../../items/items.json'), read('../../items/item-sources.json'));
    const cards = new Map(data.categories.flatMap(({ cards }) => cards.map(card => [card.id, card])));
    const rates = (id, mode) => Object.fromEntries(cards.get(id).modes[mode].drops
        .map(({ item, baseRate }) => [item, baseRate]));

    assert.deepEqual(cards.get('the_crab').tiers, [1, 8, 24, 60, 360]);
    assert.deepEqual(cards.get('kepria').sourceMechanics, ['boss']);
    assert.equal(rates('kepria', 'normal').pet_pyramid_bud, 0.01);
    assert.equal(rates('kepria', 'hard').sunny_key_1, 0.00002);
    assert.equal(rates('sun_boy', 'hard').sunny_stone_1, 0.05);
    assert.equal(rates('sun_boy', 'hard').act3_hard_card, 0.00002);
    assert.deepEqual(cards.get('act_3_hard').tiers, [1, 18, 72, 150, 900]);
    assert.equal(rates('thorium_vein', 'hard').thorium_ore, 6);
    assert.equal(rates('ironwood_tree', 'hard').ironwood_log, 6);
    assert.equal(rates('sunstone_vein', 'hard').sunstone_ore, 6);
    assert.equal(rates('palm_tree', 'hard').palm_tree_log, 6);

    for (const { id, modes, tiers } of data.categories.find(group => group.id === 'act4').cards) {
        assert.deepEqual(Object.keys(modes), ['normal'], id);
        assert.deepEqual(tiers, [1, 30, 120, 250, 1500], id);
        assert.equal(rates(id, 'normal').pet_harpy, 0.0000001, id);
    }
});

console.log('cards/app/browserModel.test.mjs passed');
