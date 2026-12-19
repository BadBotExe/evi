import assert from 'node:assert/strict';

import {
    buildSmithGridEntries,
    buildSmithBrowseSections,
    buildSmithTabSummaries,
    resolveSelectedSmithItemId
} from './browserModel.js';

const data = {
    tabs: [
        { id: 'act1', label: 'Act 1', item_ids: ['a', 'b', 'c', 'd'] },
        { id: 'inf', label: 'Inf', item_ids: ['x', 'y'] }
    ],
    itemsById: {
        a: { id: 'a', name: 'Alpha' },
        b: { id: 'b', name: 'Beta' },
        c: { id: 'c', name: 'Gamma' },
        d: { id: 'd', name: 'Delta' },
        x: { id: 'x', name: 'Xeno' },
        y: { id: 'y', name: 'Yotta' }
    }
};

assert.equal(resolveSelectedSmithItemId(data, 'c', new Set(['act1'])), 'c');
assert.equal(resolveSelectedSmithItemId(data, 'c', new Set(['inf'])), 'c');
assert.equal(resolveSelectedSmithItemId(data, 'missing', new Set(['act1'])), 'a');
assert.equal(resolveSelectedSmithItemId(data, '', new Set(['inf'])), 'x');
assert.equal(resolveSelectedSmithItemId(data, ''), 'a');

const entries = buildSmithGridEntries(data.tabs[0], data.itemsById, 'c');
assert.deepEqual(entries.map(entry => entry.item.id), ['a', 'b', 'c', 'd']);
assert.equal(entries[2].isSelected, true);
assert.equal(entries[3].isSelected, false);

assert.deepEqual(
    buildSmithTabSummaries(data, new Set(['inf'])),
    [
        { id: 'act1', label: 'Act 1', isActive: false, count: 4 },
        { id: 'inf', label: 'Inf', isActive: true, count: 2 }
    ]
);

const mobileSections = buildSmithBrowseSections(data, 'y');
assert.deepEqual(mobileSections.map(section => section.label), ['Act 1', 'Inf']);
assert.deepEqual(mobileSections[1].entries.map(entry => entry.item.id), ['x', 'y']);
assert.equal(mobileSections[1].entries[1].isSelected, true);

const searchData = {
    tabs: [
        { id: 'act1', label: 'Act 1', item_ids: ['copper_sword'] },
        { id: 'smeltery', label: 'Smeltery', item_ids: ['copper_bar'] }
    ],
    itemsById: {
        copper_sword: { id: 'copper_sword', name: 'Copper Sword' },
        copper_bar: { id: 'copper_bar', name: 'Copper Bar' }
    }
};
assert.deepEqual(buildSmithTabSummaries(searchData, new Set(['smeltery']), 'copper sword'), [
    { id: 'act1', label: 'Act 1', isActive: false, count: 1 },
    { id: 'smeltery', label: 'Smeltery', isActive: true, count: 0 }
]);
assert.deepEqual(buildSmithTabSummaries(searchData, new Set(), 'copper').map(tab => tab.count), [1, 1]);
assert.deepEqual(buildSmithTabSummaries(searchData, new Set(), 'missing').map(tab => tab.count), [0, 0]);

const results = buildSmithBrowseSections(searchData, 'copper_bar', '  COPPER  ');
assert.deepEqual(results.map(section => section.actId), ['act1', 'smeltery']);
assert.equal(results[1].entries[0].isSelected, true);
assert.deepEqual(buildSmithBrowseSections(searchData, '', '\u043c\u0435\u0434\u043d\u044b\u0439').map(section => section.actId), ['act1', 'smeltery']);
assert.deepEqual(buildSmithBrowseSections(searchData, '', 'copper', new Set(['smeltery'])).map(section => section.actId), ['smeltery']);
assert.deepEqual(buildSmithBrowseSections(searchData, '', 'copper sword').map(section => section.actId), ['act1']);
assert.deepEqual(buildSmithBrowseSections(searchData, '', 'does not exist'), []);
assert.deepEqual(buildSmithBrowseSections(searchData, '', '   ').map(section => section.actId), ['act1', 'smeltery']);

assert.deepEqual(buildSmithTabSummaries(searchData, new Set()).map(tab => tab.isActive), [false, false]);
assert.deepEqual(buildSmithTabSummaries(searchData, new Set(['act1', 'smeltery'])).map(tab => tab.isActive), [true, true]);
assert.deepEqual(buildSmithBrowseSections(searchData, '', '', new Set(['act1', 'smeltery'])).map(section => section.actId), ['act1', 'smeltery']);
assert.deepEqual(buildSmithBrowseSections(searchData, '', 'copper sword', new Set(['act1', 'smeltery'])).map(section => section.actId), ['act1']);
assert.deepEqual(buildSmithBrowseSections(searchData, '', '', new Set(['smeltery'])).map(section => section.actId), ['smeltery']);

console.log('smith/app/browserModel.test.mjs passed');
