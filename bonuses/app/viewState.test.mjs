import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { viewStateComputed } from './viewState.js';
import { setLocale, translateLabel } from '../../i18n/locale.js';

for (const locale of ['en', 'ru']) {
    setLocale(locale);
    const context = {
        data: { bonus_types: [
            { id: 'attack', label: 'ATK' },
            { id: 'attack_speed', label: 'Attack Speed' },
            { id: 'hp', label: 'HP' }
        ] },
        $label: translateLabel
    };
    for (const query of [expectedRu.viewStatetest1, expectedRu.viewStatetest2, 'ATK', 'Attack', expectedRu.viewStatetest3, 'attac', expectedRu.viewStatetest4]) {
        context.bonusSearch = query;
        assert.deepEqual(viewStateComputed.filteredBonusTypes.call(context).map(entry => entry.id).sort(),
            ['attack', 'attack_speed'], locale + ' bonus search: ' + query);
        const names = ['ATK', 'Attack', expectedRu.viewStatetest1, expectedRu.viewStatetest5, 'HP'];
        const result = viewStateComputed.filteredGroupedSources.call({
            groupedSources: { gear: names.map(name => ({ src: { name } })) },
            bonusSourceSearch: query,
            sourceSearchText: src => src.name.toLowerCase()
        });
        assert.deepEqual(result.gear.map(entry => entry.src.name), names.slice(0, 4),
            locale + ' source search: ' + query);
    }
}
for (const locale of ['ru', 'en']) {
    setLocale(locale);
    for (const [id, label, queries] of [
        ['hp', 'HP', [expectedRu.viewStatetest6, expectedRu.viewStatetest7, 'health points', 'hit points']],
        ['mining_power', 'Mining Power', [expectedRu.viewStatetest8, expectedRu.viewStatetest9, expectedRu.viewStatetest10]],
        ['hp_regeneration', 'HP Regeneration', [expectedRu.viewStatetest11, expectedRu.viewStatetest12]],
        ['movement_speed', 'Movement Speed', [expectedRu.viewStatetest13, expectedRu.viewStatetest14]],
        ['crit_damage', 'Crit Damage', [expectedRu.viewStatetest15, 'critical damage']],
        ['phys_defence', 'Phys. Defence', [expectedRu.viewStatetest16, 'physical defence']]
    ]) {
        for (const bonusSearch of queries) {
            const results = viewStateComputed.filteredBonusTypes.call({
                data: { bonus_types: [{ id, label }, { id: 'mana', label: 'Mana' }] },
                bonusSearch, $label: translateLabel
            });
            assert.deepEqual(results.map(entry => entry.id), [id], locale + ': ' + bonusSearch);
        }
    }
}
setLocale('en');

function attachComputed(context, names) {
    for (const name of names) {
        Object.defineProperty(context, name, {
            configurable: true,
            get() {
                return viewStateComputed[name].call(this);
            }
        });
    }
    return context;
}

{
    const context = attachComputed({
        data: {
            sources: [
                { id: 'p1', type: 'pet', category: 'combat', name: 'Wolf' },
                { id: 'p2', type: 'pet', name: 'Cat' }
            ],
            categories: [
                { id: 'combat', label: 'Combat', color: '#f00' }
            ],
            types: {
                pet: { label: 'Pets', tag_style: { color: '#0f0' } }
            }
        },
        itemType: 'pet',
        itemSearch: '',
        itemTypeLabel(id) {
            return id === 'pet' ? 'Pets' : id;
        },
        typeColor() {
            return '#0f0';
        },
        sourceSearchText(src) {
            return src.name.toLowerCase();
        }
    }, [
        'visibleSourceTypes',
        'itemTypeEntries',
        'activeItemType',
        'filteredItemSources',
        'itemSubfilterMode',
        'itemSubfilterEntries',
        'itemSections'
    ]);

    assert.equal(context.itemSubfilterMode, 'category');
    assert.deepEqual(
        context.itemSubfilterEntries.map(entry => entry.id),
        ['combat', '__default__'],
        'default category bucket is created for uncategorized items'
    );
    assert.deepEqual(
        context.itemSections.map(section => ({
            id: section.id,
            count: section.items.length
        })),
        [
            { id: 'combat', count: 1 },
            { id: '__default__', count: 1 }
        ],
        'category item sections split sources by category and default bucket'
    );
}

{
    const context = attachComputed({
        data: {
            sources: [
                { id: 's1', type: 'pet', name: 'Wolf Pup' },
                { id: 's2', type: 'pet', name: 'Cat Spirit' },
                { id: 's3', type: 'gear', name: 'Wolf Blade' }
            ],
            types: {
                pet: { label: 'Pets', tag_style: { color: '#0f0' } },
                gear: { label: 'Gear', tag_style: { color: '#999' } }
            }
        },
        selectedBonus: 'attack',
        bonusSourceSearch: 'wolf',
        _resolveBonusIds() {
            return ['attack'];
        },
        _bonusEntriesForBonusView(src) {
            return [{ src, bonus: 'attack' }];
        },
        sourceSearchText(src) {
            return src.name.toLowerCase();
        }
    }, [
        'groupedSources',
        'filteredGroupedSources',
        'visibleTypes'
    ]);

    assert.deepEqual(
        Object.fromEntries(Object.entries(context.filteredGroupedSources).map(([type, entries]) => [type, entries.map(entry => entry.src.id)])),
        {
            pet: ['s1'],
            gear: ['s3']
        },
        'bonus source search filters grouped source entries by source text'
    );
    assert.deepEqual(
        context.visibleTypes.map(([type]) => type),
        ['pet', 'gear'],
        'visible bonus source types are derived from filtered bonus source groups'
    );
}

{
    const context = attachComputed({
        data: {
            sources: [
                { id: 'g1', type: 'gear', slot: 'weapon', name: 'Sword' },
                { id: 'g2', type: 'gear', slot: 'helmet', name: 'Helm' }
            ],
            types: {
                gear: { label: 'Gear', tag_style: { color: '#999' } }
            }
        },
        itemType: 'gear',
        itemSearch: '',
        slotLabel(id) {
            return id.toUpperCase();
        },
        slotColor() {
            return '#999';
        },
        sourceSearchText(src) {
            return src.name.toLowerCase();
        }
    }, [
        'visibleSourceTypes',
        'itemTypeEntries',
        'activeItemType',
        'filteredItemSources',
        'itemSubfilterMode',
        'itemSubfilterEntries',
        'itemSections'
    ]);

    assert.equal(context.itemSubfilterMode, 'slot');
    assert.deepEqual(
        context.itemSubfilterEntries.map(entry => entry.id),
        ['weapon', 'helmet'],
        'slot mode exposes slot filters'
    );
    assert.deepEqual(
        context.itemSections.map(section => section.id),
        ['weapon', 'helmet'],
        'slot mode groups item sections by slot'
    );
}

{
    const context = attachComputed({
        data: {
            _base_sources: [{ id: 'base-a' }],
            sources: [{ id: 'actual-a' }]
        },
        selectedBonus: 'attack',
        maxTab: 'all',
        _calcItems(availableOnly, sourceList, scope) {
            return [{ availableOnly, sourceList, scope }];
        },
        _applyMaxPanelEdits(items, tab, scope) {
            return items.map(item => ({ ...item, tab, appliedScope: scope }));
        }
    }, [
        'maxItemsAvail',
        'maxItemsActual',
        'maxItems'
    ]);

    assert.equal(context.maxItemsAvail[0].availableOnly, true);
    assert.equal(context.maxItemsActual[0].scope, 'actual');
    assert.equal(context.maxItems[0].tab, 'avail', 'removed all max tab falls back to available items');
}

{
    const context = attachComputed({
        data: {
            _base_sources: [{ id: 'base-a' }],
            sources: [{ id: 'actual-a' }]
        },
        saveContext: { heroes: [] },
        selectedBonus: 'attack',
        maxTab: 'actual',
        _calcItems(availableOnly, sourceList, scope) {
            return [{ availableOnly, sourceList, scope }];
        },
        _applyMaxPanelEdits(items, tab, scope) {
            return items.map(item => ({ ...item, tab, appliedScope: scope }));
        }
    }, [
        'maxItemsAvail',
        'maxItemsActual',
        'maxItems'
    ]);

    assert.equal(context.maxItems[0].tab, 'actual', 'actual max tab remains available after save load');
}

{
    const context = attachComputed({
        data: {
            conditions: [
                { id: 'night', label: 'Night' },
                { id: 'day', label: 'Day' }
            ]
        },
        selectedBonus: 'attack',
        _resolveBonusIds() {
            return ['attack'];
        },
        _bonusEntriesForBonusView(src) {
            return src.bonuses;
        }
    }, [
        'groupedSources',
        'relevantConditions'
    ]);

    context.data.sources = [
        {
            id: 'src-1',
            type: 'pet',
            bonuses: [
                { bonus: 'attack', condition: 'night' }
            ]
        },
        {
            id: 'src-2',
            type: 'gear',
            bonuses: [
                { bonus: 'health', condition: 'day' }
            ]
        }
    ];

    assert.deepEqual(
        context.relevantConditions.map(condition => ({
            id: condition.id,
            disabled: condition.disabled
        })),
        [
            { id: 'night', disabled: false },
            { id: 'day', disabled: true }
        ],
        'only conditions referenced by the selected bonus stay enabled'
    );
}

console.log('bonuses/app/viewState.test.mjs passed');
