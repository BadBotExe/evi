import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSearchLoader } from '../../dist/shell/search/searchLoader.js';

const load = createSearchLoader({
    fetchImpl: async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) })
});

test('Latin search matches Jotunn names and prefixes with or without the umlaut', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        const results = engine.search('Jotunn', { locale });
        assert.deepEqual(results, engine.search('Jötunn', { locale }));
        assert.deepEqual(engine.search('Jot', { locale }), engine.search('Jöt', { locale }));
        const ids = results.flatMap(group => group.results.map(row => row.id));
        for (const id of ['jotunn', 'jotunn_card', 'jotunn_eye', 'jotunn_soul']) {
            assert(ids.includes(id), 'Missing Jotunn result: ' + id);
        }
        assert.equal(results[0].results[0].href, '/cards?c=jo');
        assert.equal(results[0].results[0].nameEn, 'Jötunn, son of Jötunn');
    }
});
