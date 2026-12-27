import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogHref, catalogQueryLimit, parseCatalogFilters, parseCatalogSearch } from './catalog.js';

test('catalog filters round-trip with shared items and encode search as text', () => {
    const filters = { query: '<b>&m=boss #', type: 'recipe', mechanic: 'vein' };
    const url = new URL(catalogHref(['recipe_mine_2'], new Map([['recipe_mine_2', 'mi2']]), filters), 'https://example.test');
    assert.equal(url.pathname, '/items');
    assert.equal(url.hash, '');
    assert.equal(url.search.includes('<'), false);
    assert.deepEqual(parseCatalogSearch(url.search), { shared: true, ids: ['mi2'] });
    assert.deepEqual(parseCatalogFilters(url.search, ['recipe'], ['vein']), filters);
});

test('catalog accepts only visible filter choices and bounds search length', () => {
    const search = '?t=unknown&t=recipe&m=boss&q=' + 'a'.repeat(catalogQueryLimit + 1);
    assert.deepEqual(parseCatalogFilters(search, ['recipe'], ['vein']), {
        query: 'a'.repeat(catalogQueryLimit), type: '', mechanic: ''
    });
    assert.equal(catalogHref([], undefined, { shared: true, mechanic: 'vein' }), '/items?i=&m=vein');
});

test('a shared URL restores multiple filters and their parent-specific subtypes without history', () => {
    const types = ['gear', 'rune'];
    const mechanics = ['smith', 'shop'];
    const subtypes = [['gear', ['axe', 'belt']], ['rune', ['attack']]];
    const keys = { types: { gear: 'g', rune: 'r' }, mechanics: { smith: 's', shop: 'p' } };
    const href = catalogHref([], undefined, { types, mechanics, subtypes }, keys);
    assert.equal(href, '/items?t=g-r&m=s-p&s.g=axe-belt&s.r=attack');
    const restored = parseCatalogFilters(new URL(href, 'https://example.test').search, types, mechanics, keys);
    assert.deepEqual(restored.types, types);
    assert.deepEqual(restored.mechanics, mechanics);
    assert.deepEqual(restored.subtypes, subtypes);
});
