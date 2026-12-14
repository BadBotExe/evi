import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BonusSourceResolver } from './sourceResolver.js';
import { resourceBreakdownMethods } from './resourceBreakdown.js';

const resolver = new BonusSourceResolver({
    bonusesBaseUrl: 'http://localhost:8081/bonuses/',
    data: {
        item_sources: new Map([
            ['act1_zone_1', { id: 'act1_zone_1', type: 'zone', name: 'Act 1 Zone 1', act: 1, zone: 1, zone_name: 'Boars' }],
            ['act1_zone_2', { id: 'act1_zone_2', type: 'zone', name: 'Act 1 Zone 2', act: 1, zone: 2, zone_name: 'Wasps' }],
            ['act1_zone_3', { id: 'act1_zone_3', type: 'zone', name: 'Act 1 Zone 3', act: 1, zone: 3, zone_name: 'Pebbles' }],
            ['act1_zones_1_2', { id: 'act1_zones_1_2', type: 'source_group', name: 'Act 1 Zones 1-2', source_refs: ['act1_zone_1', 'act1_zone_2'] }],
            ['act1_nested_all', { id: 'act1_nested_all', type: 'source_group', name: 'Act 1 All Zones', source_refs: ['act1_zones_1_2', 'act1_zone_3'] }],
            ['cyclic_a', { id: 'cyclic_a', type: 'source_group', name: 'Cyclic A', source_refs: ['cyclic_b'] }],
            ['cyclic_b', { id: 'cyclic_b', type: 'source_group', name: 'Cyclic B', source_refs: ['cyclic_a'] }],
            ['night_event', { id: 'night_event', type: 'event', name: 'Night Event' }]
        ]),
        image_atlas_manifest: {
            atlases: {
                bonuses: {
                    path: '../images/__atlas.png?v=atlas-bonuses',
                    width: 54,
                    height: 55
                },
                items: {
                    path: '../../items/images/__atlas.png?v=atlas-items',
                    width: 48,
                    height: 88
                }
            },
            entries: {
                'bonuses:salvage': {
                    atlas: 'bonuses',
                    x: 8,
                    y: 8,
                    width: 16,
                    height: 16,
                    source: {
                        root: 'bonuses',
                        dir: 'images',
                        name: 'salvage',
                        extension: 'png'
                    }
                },
                'items:gold': {
                    atlas: 'items',
                    x: 8,
                    y: 8,
                    width: 32,
                    height: 32,
                    source: {
                        root: 'items',
                        dir: 'images',
                        name: 'gold',
                        extension: 'png'
                    }
                }
            }
        }
    }
});

assert.equal(
    resolver.resolveRelativeAssetPath('./', 'images/progression/warrior_max_hp.png?v=1'),
    '/bonuses/images/progression/warrior_max_hp.png?v=1',
    'bonus source images resolve from the bonuses root'
);

assert.equal(
    resolver.resolveRelativeAssetPath('sources/base_stats.json?v=1', 'images/progression/warrior_max_hp.png?v=1'),
    '/bonuses/sources/images/progression/warrior_max_hp.png?v=1',
    'file-relative resolution would incorrectly point inside sources'
);

assert.deepEqual(
    resolver.resolveBonusEntryAssetRefs('./', {
        bonus: 'Cost',
        icon: 'images/gem_shop/gem.png?v=7baa400b18'
    }),
    {
        bonus: 'Cost',
        icon: '/bonuses/images/gem_shop/gem.png?v=7baa400b18',
        image: undefined
    },
    'bonus entry icons resolve from the bonuses root'
);

const breakdownContext = {
    _sourceResolver: resolver,
    _resolveResourceBreakdownImage: resourceBreakdownMethods._resolveResourceBreakdownImage,
    data: {
        items: new Map([
            ['gold', {
                id: 'gold',
                icon: 'images/gold.png?v=68c77ec774',
                _asset_base_path: '../items/items.json'
            }]
        ])
    },
    hasPriceBreakdown() {
        return true;
    },
    getResourceBreakdownMeta: resourceBreakdownMethods.getResourceBreakdownMeta
};

assert.deepEqual(
    resourceBreakdownMethods.getResourceBreakdownBadges.call(breakdownContext, {}),
    [
        {
            kind: 'enhancement',
            icon: {
                kind: 'atlas',
                ref: 'items:gold',
                url: '/items/images/__atlas.png?v=atlas-items',
                x: 8,
                y: 8,
                width: 32,
                height: 32,
                sheetWidth: 48,
                sheetHeight: 88
            },
            ariaLabel: 'Open enhancement price breakdown popover'
        },
        {
            kind: 'disenchantment',
            icon: {
                kind: 'atlas',
                ref: 'bonuses:salvage',
                url: '/bonuses/images/__atlas.png?v=atlas-bonuses',
                x: 8,
                y: 8,
                width: 16,
                height: 16,
                sheetWidth: 54,
                sheetHeight: 55
            },
            ariaLabel: 'Open disenchantment return breakdown popover'
        }
    ],
    'resource breakdown badge icons resolve to atlas assets'
);

assert.deepEqual(
    resourceBreakdownMethods.resourceBreakdownResourceImage.call(breakdownContext, 'gold'),
    {
        kind: 'atlas',
        ref: 'items:gold',
        url: '/items/images/__atlas.png?v=atlas-items',
        x: 8,
        y: 8,
        width: 32,
        height: 32,
        sheetWidth: 48,
        sheetHeight: 88
    },
    'resource breakdown resource icons resolve through atlas-aware item assets'
);

assert.deepEqual(
    resolver.resolveItemSourceFileRefs({
        sources: [
            { id: 'group', type: 'source_group', source_refs: [' act1_zone_1 ', 'act1_zone_1', '', 'act1_zone_2'] }
        ]
    }),
    [
        { id: 'group', type: 'source_group', source_refs: ['act1_zone_1', 'act1_zone_2'] }
    ],
    'item source refs are normalized while preserving the rest of the source definition'
);

const nestedGroupItem = resolver.resolveItemSources({
    id: 'test-item',
    source_refs: [
        { ref: 'act1_nested_all', modes: ['hard'], during_refs: ['night_event'] },
        'act1_zone_1'
    ]
});

assert.equal(nestedGroupItem.sources[0].id, 'act1_nested_all');
assert.deepEqual(
    nestedGroupItem.sources[0].group_sources.map(source => source.id),
    ['act1_zones_1_2', 'act1_zone_3'],
    'top-level source groups resolve child refs in order'
);
assert.deepEqual(
    nestedGroupItem.sources[0].group_sources[0].group_sources.map(source => source.id),
    ['act1_zone_1', 'act1_zone_2'],
    'nested source groups resolve recursively'
);
assert.deepEqual(
    nestedGroupItem.sources[0].during_sources.map(source => source.id),
    ['night_event'],
    'group refs preserve during sources'
);
assert.deepEqual(
    resolver.itemSourceDisplayEntries(nestedGroupItem),
    [
        {
            kind: 'source',
            key: 'act1_nested_all|during:night_event|modes:hard',
            label: 'Act 1 All Zones during Night Event [Hard]'
        },
        {
            kind: 'zone-group',
            key: ':zone:1:Zone:Act',
            label: 'Act 1 Zone 1 (Boars)'
        }
    ],
    'display entries keep explicit group labels and leaf zone labels'
);

const unnamedGroupLabel = resolver.itemSourceLabel({
    id: 'unnamed_group',
    type: 'source_group',
    group_sources: [
        { id: 'act1_zone_1', type: 'zone', name: 'Act 1 Zone 1', act: 1, zone: 1, zone_name: 'Boars' },
        { id: 'act1_zone_2', type: 'zone', name: 'Act 1 Zone 2', act: 1, zone: 2, zone_name: 'Wasps' }
    ],
    during_sources: [],
    modes: []
});

assert.equal(
    unnamedGroupLabel,
    'Act 1 Zone 1 (Boars), Act 1 Zone 2 (Wasps)',
    'unnamed source groups derive a label from nested sources'
);

const cyclicGroup = resolver.resolveItemSourceEntry('cyclic_a');
assert.deepEqual(
    cyclicGroup.group_sources.map(source => source.id),
    ['cyclic_b'],
    'group recursion retains direct children'
);
assert.deepEqual(
    cyclicGroup.group_sources[0].group_sources,
    [],
    'group recursion stops when it detects a cycle'
);

const rawCatalogItems = JSON.parse(readFileSync(new URL('../../items/items.json', import.meta.url), 'utf8'));
const rawCatalogSources = JSON.parse(readFileSync(new URL('../../items/item-sources.json', import.meta.url), 'utf8'));
const catalogSourceResolver = new BonusSourceResolver({
    data: { item_sources: new Map(rawCatalogSources.sources.map(source => [source.id, source])) }
});

for (const itemId of ['pet_monkeycopter', 'enhance_stone_1', 'enhance_stone_2', 'enhance_stone_3']) {
    const item = rawCatalogItems.find(entry => entry.id === itemId);
    assert.deepEqual(item.source_refs.find(entry => entry.ref === 'guild_shop'), { ref: 'guild_shop', manual: true });
    assert.ok(catalogSourceResolver.resolveItemSources(item).sources.some(source => source.id === 'guild_shop'));
}

const spiney = rawCatalogItems.find(item => item.id === 'pet_spiney');
assert.deepEqual(spiney.source_refs.find(entry => entry.during_refs.includes('halloween_event_2')), {
    ref: 'event_reward', manual: true, during_refs: ['halloween_event_2']
});
assert.ok(catalogSourceResolver.resolveItemSources(spiney).sources.some(source =>
    source.id === 'event_reward' && source.during_sources.some(event => event.id === 'halloween_event_2')
));

const historicalMonths = new Set(['262', '263', '264', '265'].map(month => 'monthly_rewards_' + month));
const protectedMonths = new Set();
for (const item of rawCatalogItems) {
    for (const entry of item.source_refs ?? []) {
        const ref = typeof entry === 'string' ? entry : entry.ref;
        if (!historicalMonths.has(ref)) continue;
        assert.equal(entry.manual, true, item.id + ' must preserve its historical calendar link');
        assert.ok(catalogSourceResolver.resolveItemSources(item).sources.some(source => source.id === ref));
        protectedMonths.add(ref);
    }
}
assert.deepEqual(protectedMonths, historicalMonths);

const runeMergeLinks = rawCatalogItems.flatMap(item => (item.source_refs ?? [])
    .filter(entry => entry === 'rune_merge' || entry.ref === 'rune_merge'));
assert.equal(runeMergeLinks.length, 24);
for (const entry of runeMergeLinks) {
    assert.equal(entry.manual, true, 'rune merge links are maintained manually');
    assert.ok(entry.recipes.length > 0, 'rune merge links retain the recipes');
    assert.equal(catalogSourceResolver.resolveItemSourceEntry(entry).id, 'rune_merge');
}

const hourglassCharm = rawCatalogItems.find(item => item.id === 'hourglass_charm');
assert.deepEqual(hourglassCharm.source_refs, [{ ref: 'unobtainable', manual: true }]);
assert.deepEqual(catalogSourceResolver.resolveItemSources(hourglassCharm).sources.map(source => source.type), ['unobtainable']);

const towerRing = rawCatalogItems.find(item => item.id === 'tower_ring');
assert.deepEqual(catalogSourceResolver.resolveItemSources(towerRing).sources.map(({ id, type, name }) => ({ id, type, name })), [
    { id: 'infinite_tower_floor_6_reward', type: 'reward', name: 'Infinite Tower Floor 6 Reward' }
]);

for (const [itemId, sourceId, eventId] of [
    ['carrot_ring', 'event_shop', 'party_dungeons_event'],
    ['steam_belt', 'event_reward', 'steam_event'],
    ['steam_belt', 'event_shop', 'steam_event'],
    ['bountiful_tusk', 'event_reward', 'harvest_event_2'],
    ['generous_cornucopia', 'event_reward', 'harvest_event_2'],
    ['plentiful_bihorn', 'event_reward', 'harvest_event_2'],
    ['abundant_overgrowth', 'event_reward', 'harvest_event_2'],
    ['halloween_boots', 'event_shop', 'halloween_event_2'],
    ['harvest_hat', 'event_shop', 'harvest_event_2'],
    ['xmas_belt', 'event_shop', 'christmas_event'],
]) {
    const item = rawCatalogItems.find(entry => entry.id === itemId);
    const manualSource = item.source_refs.find(entry => entry.ref === sourceId && entry.during_refs.includes(eventId));
    assert.equal(manualSource.manual, true);
    assert.deepEqual(catalogSourceResolver.resolveItemSourceEntry(manualSource).during_sources.map(event => event.id), [eventId]);
}

console.log('bonuses/app/sourceResolver.test.mjs passed');
