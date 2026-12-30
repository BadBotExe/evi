import { expectedRu } from '../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { filterDesktopCatalog } from './catalog.js';
import { catalogSplitWidth, createCatalogTabs } from './catalogDesktop.js';

const items = [
    { id: 'a', name: expectedRu.catalogDesktoptest1, types: ['wood', 'material'], mechanics: new Set(['logging']) },
    { id: 'b', name: 'Ore', types: ['ore', 'material'], mechanics: new Set(['mining', 'craft']) },
    { id: 'c', name: 'Iron Axe', types: ['gear'], mechanics: new Set(['logging', 'craft']) },
    { id: 'd', name: 'Iron Coin', types: ['currency'], mechanics: new Set(['shop']) }
];
const names = item => [item.name];

test('catalog combines search, OR within categories, and AND across categories', () => {
    const selections = { type: new Set(['wood', 'gear']), mechanic: new Set(['logging', 'shop']) };
    const all = filterDesktopCatalog(items, '', selections, names);
    assert.deepEqual(all.filtered.map(item => item.id), ['a', 'c']);
    assert.deepEqual([...all.counts.type], [['wood', 1], ['material', 1], ['gear', 1], ['currency', 1]]);
    assert.deepEqual([...all.counts.mechanic], [['logging', 2], ['craft', 1]]);
    const searched = filterDesktopCatalog(items, expectedRu.catalogDesktoptest2, selections, names);
    assert.deepEqual(searched.filtered.map(item => item.id), ['a']);
    assert.equal(searched.counts.type.get('gear') ?? 0, 0);
    assert.equal(searched.counts.mechanic.get('shop') ?? 0, 0);
});

test('each count ignores selections in its own category and retains zero-count selections', () => {
    const selections = { type: new Set(['ore']), mechanic: new Set(['logging']) };
    const result = filterDesktopCatalog(items, '', selections, names);
    assert.deepEqual(result.filtered, []);
    assert.deepEqual([...result.counts.type], [['wood', 1], ['material', 1], ['gear', 1]]);
    assert.deepEqual([...result.counts.mechanic], [['mining', 1], ['craft', 1]]);
    assert.deepEqual([...selections.type], ['ore']);
    assert.deepEqual([...selections.mechanic], ['logging']);
});

test('item tabs deduplicate, activate, close, and retain state while hidden', () => {
    const tabs = createCatalogTabs();
    tabs.open('a');
    tabs.open('b');
    tabs.open('a');
    assert.deepEqual([...tabs.ids], ['a', 'b']);
    assert.equal(tabs.active, 'a');
    tabs.close('b');
    assert.equal(tabs.active, 'a');
    tabs.open('c');
    tabs.hide();
    assert.equal(tabs.visible, false);
    assert.deepEqual([...tabs.ids], ['a', 'c']);
    tabs.show();
    assert.equal(tabs.active, 'c');
    tabs.close('c');
    assert.equal(tabs.active, 'a');
    tabs.close('a');
    assert.equal(tabs.active, null);
    assert.equal(tabs.visible, false);
});

test('closing an active item returns to the last active tab still open', () => {
    const tabs = createCatalogTabs();
    tabs.open('luminor');
    tabs.open('sunstone_chestplate');
    tabs.open('sunstone_bar');
    tabs.close('sunstone_bar');
    assert.equal(tabs.active, 'sunstone_chestplate');
    assert.deepEqual([...tabs.ids], ['luminor', 'sunstone_chestplate']);

    tabs.open('luminor');
    tabs.open('sunstone_bar');
    tabs.close('luminor');
    tabs.close('sunstone_bar');
    assert.equal(tabs.active, 'sunstone_chestplate');
});

test('desktop splitter leaves room for both panes', () => {
    assert.equal(catalogSplitWidth(80, 1000), 260);
    assert.equal(catalogSplitWidth(430, 1000), 430);
    assert.equal(catalogSplitWidth(800, 1000), 628);
    assert.equal(catalogSplitWidth(630, 880), 508);
});

