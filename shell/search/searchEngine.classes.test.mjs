import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSearchLoader } from '../../dist/shell/search/searchLoader.js';

test('short class queries lead to the bilingual class guide without unrelated fuzzy results', async () => {
    const load = createSearchLoader({
        fetchImpl: async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) })
    });
    const engine = await load();
    const groups = engine.search('воин', { locale: 'ru' });
    assert.deepEqual(groups.flatMap(group => group.results.map(result => result.id)), ['classes-talents']);
    assert.equal(groups[0].results[0].href, '/#ct');
    assert.equal(engine.search('warrior')[0]?.results[0]?.id, 'classes-talents');
    assert.equal(engine.search('рыблка')[0]?.results[0]?.id, 'fishing');
});
