import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readPublishedJson } from '../../scripts/lib/build-config.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchLoader } from './searchLoader.js';

test('Fishing queries exclude Harvest Shirt and still find the guide with a typo', async () => {
    const load = createSearchLoader({
        fetchImpl: async url => ({ ok: true, json: () => readPublishedJson(url) })
    });
    const engine = await load();
    const groups = engine.search(expectedRu.searchEnginefishingtest1, { locale: 'ru' });
    assert.equal(groups[0]?.results[0]?.href, '/#fi');
    assert(!groups.flatMap(group => group.results).some(result => result.id === 'harvest_shirt'));

    const typo = engine.search(expectedRu.searchEnginefishingtest2, { locale: 'ru' });
    assert.equal(typo[0]?.results[0]?.href, '/#fi');
});
