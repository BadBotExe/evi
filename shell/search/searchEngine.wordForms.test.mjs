import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Fuse from '../vendor/fuse/7.1.0/fuse.min.mjs';
import { createSearchEngine } from './searchEngine.js';
import { createSearchLoader } from '../../dist/shell/search/searchLoader.js';

const load = createSearchLoader({
    fetchImpl: async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) })
});

test('different Russian forms find the same ore without relying on short-query typo matching', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const query of ['руда', 'руды', 'рудой']) {
            const ids = engine.search(query, { locale }).flatMap(group => group.results.map(result => result.id));
            assert(ids.includes('copper_ore'), query);
            assert(ids.includes('iron_ore'), query);
        }
    }
});

test('word forms combine with English words and typos in multiword queries', async () => {
    const engine = await load();
    for (const query of ['медной руды', 'медную руду', 'copper руды', 'coper руды']) {
        assert.equal(engine.search(query)[0]?.results[0]?.id, 'copper_ore', query);
    }
    assert.equal(engine.search('сила горного дела')[0]?.results[0]?.id, 'mining_power');
});

test('literal matches outrank word forms, which outrank typo matches', () => {
    const entries = [
        ['typo', 'Мечон'],
        ['form', 'Меч'],
        ['prefix', 'Удар мечом'],
        ['exact', 'Мечом'],
        ['unrelated', 'Мечник']
    ];
    const records = entries.map(([id, name]) => [0, id, id, name, '/' + id, null, null, null]);
    const engine = createSearchEngine({ v: 1, kinds: ['item'], records }, Fuse);
    assert.deepEqual(engine.search('мечом', { locale: 'ru' })[0].results.map(row => row.id),
        ['exact', 'prefix', 'form', 'typo']);
});
