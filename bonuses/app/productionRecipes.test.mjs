import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BonusDataLoader } from './dataLoader.js';

test('engineering sources use the default browser cache with their catalog URLs', async t => {
    const catalog = JSON.parse(readFileSync(new URL('../bonuses.json', import.meta.url), 'utf8'));
    const paths = catalog.source_files.filter(path => ['sources/engineer_upgrades.json',
        'sources/engineering_production.json'].includes(path.split('?')[0]));
    assert.equal(paths.length, 2);
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({ json: () => ({}) }));
    await new BonusDataLoader({}).loadFiles(paths);
    assert.deepEqual(fetchMock.mock.calls.map(call => call.arguments[0].href),
        paths.map(path => new URL('../' + path, import.meta.url).href));
    for (const call of fetchMock.mock.calls) assert.equal(call.arguments[1]?.cache, undefined);
});

test('production slots provide recipes only for currencies with ingredients', () => {
    const data = JSON.parse(readFileSync(new URL('../sources/engineering_production.json', import.meta.url), 'utf8'));
    const recipes = new BonusDataLoader({}).buildProductionRecipes([{ data }, { data: [] }]);

    assert.equal(recipes.has('idea'), false);
    assert.deepEqual(recipes.get('blueprint'), [{ item: 'idea', quantity: 30 }]);
    assert.deepEqual(recipes.get('runic_blueprint'), [
        { item: 'idea', quantity: 70 },
        { item: 'blueprint', quantity: 1 }
    ]);
    assert.deepEqual(recipes.get('sun_scroll'), [
        { item: 'blueprint', quantity: 14 },
        { item: 'runic_blueprint', quantity: 10 }
    ]);
});
