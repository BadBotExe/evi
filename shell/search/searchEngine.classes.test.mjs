import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readPublishedJson } from '../../scripts/lib/build-config.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchLoader } from './searchLoader.js';

test('short class queries lead to the bilingual class guide without unrelated fuzzy results', async () => {
    const load = createSearchLoader({
        fetchImpl: async url => ({ ok: true, json: () => readPublishedJson(url) })
    });
    const engine = await load();
    const groups = engine.search(expectedRu.searchEngineclassestest1, { locale: 'ru' });
    assert.deepEqual(groups.flatMap(group => group.results.map(result => result.id)), ['classes-talents']);
    assert.equal(groups[0].results[0].href, '/#ct');
    assert.equal(engine.search('warrior')[0]?.results[0]?.id, 'classes-talents');
    assert.equal(engine.search(expectedRu.searchEngineclassestest2)[0]?.results[0]?.id, 'fishing');
});
