import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSearchLoader } from '../../dist/shell/search/searchLoader.js';

test('Fishing queries exclude Harvest Shirt and still find the guide with a typo', async () => {
    const load = createSearchLoader({
        fetchImpl: async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) })
    });
    const engine = await load();
    const groups = engine.search('рыбалка', { locale: 'ru' });
    assert.equal(groups[0]?.results[0]?.href, '/#fi');
    assert(!groups.flatMap(group => group.results).some(result => result.id === 'harvest_shirt'));

    const typo = engine.search('рыблка', { locale: 'ru' });
    assert.equal(typo[0]?.results[0]?.href, '/#fi');
});
