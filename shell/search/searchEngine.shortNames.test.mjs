import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readPublishedJson } from '../../scripts/lib/build-config.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import Fuse from '../vendor/fuse/7.1.0/fuse.min.mjs';
import { createSearchEngine } from './searchEngine.js';
import { createSearchLoader } from './searchLoader.js';

const load = createSearchLoader({
    fetchImpl: async url => ({ ok: true, json: () => readPublishedJson(url) })
});

test('two-character queries return only exact names and aliases from the live index', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const query of ['RO', 'ro', 'ＲＯ']) {
            const rows = engine.search(query, { locale }).flatMap(group => group.results);
            assert.deepEqual(rows.map(row => [row.id, row.href]), [['rune_ro', '/items?i=ruro']]);
        }
        assert.deepEqual(engine.search(expectedRu.searchEngineshortNamestest1, { locale })[0].results.map(row => row.id), ['hp']);
        for (const query of [expectedRu.searchEngineshortNamestest2, expectedRu.searchEngineshortNamestest3, expectedRu.searchEngineshortNamestest4]) assert.deepEqual(engine.search(query, { locale }), []);
    }
});

test('the exact lookup is derived from supplied names and aliases and ranks names first', () => {
    const records = [
        [0, 'a', 'Arcane', null, '/arcane', null, ['AX'], null],
        [0, 'b', 'AX', null, '/ax', null, ['ax'], null],
        [0, 'c', 'Poleaxe', null, '/poleaxe', null, null, null]
    ];
    const engine = createSearchEngine({ v: 1, kinds: ['item'], records }, Fuse);
    assert.deepEqual(engine.search('ax')[0].results.map(row => row.id), ['b', 'a']);
});
