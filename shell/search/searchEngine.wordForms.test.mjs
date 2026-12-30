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

test('different Russian forms find the same ore without relying on short-query typo matching', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const query of [expectedRu.searchEnginewordFormstest1, expectedRu.searchEnginewordFormstest2, expectedRu.searchEnginewordFormstest3]) {
            const ids = engine.search(query, { locale }).flatMap(group => group.results.map(result => result.id));
            assert(ids.includes('copper_ore'), query);
            assert(ids.includes('iron_ore'), query);
        }
    }
});

test('word forms combine with English words and typos in multiword queries', async () => {
    const engine = await load();
    for (const query of [expectedRu.searchEnginewordFormstest4, expectedRu.searchEnginewordFormstest5, expectedRu.searchEnginewordFormstest6, expectedRu.searchEnginewordFormstest7]) {
        assert.equal(engine.search(query)[0]?.results[0]?.id, 'copper_ore', query);
    }
    assert.equal(engine.search(expectedRu.searchEnginewordFormstest8)[0]?.results[0]?.id, 'mining_power');
});

test('literal matches outrank word forms, which outrank typo matches', () => {
    const entries = [
        ['typo', expectedRu.searchEnginewordFormstest9],
        ['form', expectedRu.searchEnginewordFormstest10],
        ['prefix', expectedRu.searchEnginewordFormstest11],
        ['exact', expectedRu.searchEnginewordFormstest12],
        ['unrelated', expectedRu.searchEnginewordFormstest13]
    ];
    const records = entries.map(([id, name]) => [0, id, id, name, '/' + id, null, null, null]);
    const engine = createSearchEngine({ v: 1, kinds: ['item'], records }, Fuse);
    assert.deepEqual(engine.search(expectedRu.searchEnginewordFormstest14, { locale: 'ru' })[0].results.map(row => row.id),
        ['exact', 'prefix', 'form', 'typo']);
});
