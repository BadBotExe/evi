import assert from 'node:assert/strict';
import { MaxPanel } from './MaxPanel.js';

const displayItems = [
    { src: { type: 'gear' }, flat: 12 },
    { src: { type: 'card' }, flat: 3 },
    { src: { type: 'gear' }, flat: 15 }
];
const desktopGroups = MaxPanel.computed.displayGroups.call({ grouped: true, displayItems });
assert.deepEqual(desktopGroups, [
    { type: 'gear', items: [displayItems[0], displayItems[2]] },
    { type: 'card', items: [displayItems[1]] }
]);
assert.deepEqual(MaxPanel.computed.displayGroups.call({
    grouped: true, displayItems, app: { data: { types: { card: {}, gear: {}, progression: {} } } }
}).map(group => group.type), ['card', 'gear'], 'group labels follow the existing source category order');
assert.deepEqual(MaxPanel.computed.displayGroups.call({ grouped: false, displayItems }), [{ type: null, items: displayItems }]);
assert.deepEqual(MaxPanel.computed.filteredResult.call({
    displayItems, isDisabled: () => false, app: { _compoundTotal: items => items.map(item => item.value) }
}), [12, 3, 15], 'presentation grouping preserves calculation order');

assert.match(
    MaxPanel.template,
    /<sprite-image :image="deleteIcon" alt="" img-class="max-delete-icon"><\/sprite-image>/,
    'max panel delete action renders through SpriteImage instead of raw img src'
);

assert.doesNotMatch(
    MaxPanel.template,
    /update-tab', 'all'/,
    'max panel does not expose the removed all tab'
);

const deleteIcon = MaxPanel.computed.deleteIcon.call({
    app: {
        _sourceResolver: {
            resolveRelativeAssetPath(assetBasePath, assetPath) {
                return new URL(assetPath, new URL(assetBasePath, 'https://site.test/bonuses/')).href;
            }
        }
    }
});

assert.deepEqual(
    deleteIcon,
    'https://site.test/items/images/delete.png',
    'max panel delete icon is resolved relative to the item catalog'
);

assert.equal(
    MaxPanel.computed.shouldUseBreakdownAsTotal.call({
        filteredResult: { unit_type: 'percent', isMixed: true },
        totalBreakdownRows: [{ text: '+1,496%' }, { text: 'x3' }]
    }),
    true,
    'max panel reuses breakdown as total for multi-part non-flat totals'
);

assert.equal(
    MaxPanel.computed.shouldUseBreakdownAsTotal.call({
        filteredResult: { unit_type: 'flat', isMixed: true },
        totalBreakdownRows: [{ text: '+4,488' }, { text: '+1,496%' }, { text: 'x3' }]
    }),
    false,
    'max panel keeps aggregate total when flat exists'
);

assert.equal(
    MaxPanel.computed.shouldShowTotalBreakdown.call({
        totalBreakdownColumns: [{ value: '+1,496%', label: '%' }, { value: 'x3', label: 'Multiplier' }],
        isTotalEquivalentToBreakdown: true
    }),
    false,
    'max panel hides duplicate total breakdown when total already matches it'
);

assert.equal(
    MaxPanel.computed.shouldShowTotalBreakdown.call({
        totalBreakdownColumns: [{ value: '+4,488', label: 'Flat' }, { value: '+1,496%', label: '%' }, { value: 'x3', label: 'Multiplier' }],
        isTotalEquivalentToBreakdown: false
    }),
    true,
    'max panel keeps total breakdown for normal compound totals'
);

assert.equal(
    MaxPanel.computed.isTotalEquivalentToBreakdown.call({
        totalDisplayRows: [{ text: '+1,496%' }, { text: 'x3' }],
        totalBreakdownRows: [{ text: '+1,496%' }, { text: 'x3' }]
    }),
    true,
    'max panel treats identical total and breakdown rows as equivalent'
);

console.log('bonuses/components/MaxPanel.test.mjs passed');
