import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readPublishedJson } from '../../scripts/lib/build-config.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchLoader } from './searchLoader.js';

const load = createSearchLoader({
    fetchImpl: async url => ({ ok: true, json: () => readPublishedJson(url) })
});

test('each offline synonym finds the combat calculator and all five offline stats', async () => {
    const engine = await load();
    const expected = ['combat_offline_gains', 'fishing_offline_gains', 'mining_offline_gains',
        'offline_gains', 'woodcutting_offline_gains', 'afk-combat'];
    for (const locale of ['en', 'ru']) {
        for (const query of ['AFK', 'Offline', expectedRu.searchEnginesynonymstest1, expectedRu.searchEnginesynonymstest2]) {
            const ids = engine.search(query, { locale }).flatMap(group => group.results.map(row => row.id));
            for (const id of expected) assert(ids.includes(id), query + ' must find ' + id);
        }
    }
});

test('localized multiword queries find offline entries without changing their display names', async () => {
    const engine = await load();
    for (const query of [expectedRu.searchEnginesynonymstest3, expectedRu.searchEnginesynonymstest4, expectedRu.searchEnginesynonymstest5]) {
        const first = engine.search(query, { locale: 'ru' })[0]?.results[0];
        assert.equal(first?.id, 'fishing_offline_gains');
        assert.equal(first.name, expectedRu.searchEnginesynonymstest6);
    }
});

test('attack and curio synonyms match their records in either locale', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const query of [expectedRu.searchEnginesynonymstest7, 'ATK', expectedRu.searchEnginesynonymstest8, 'Attack']) {
            const first = engine.search(query, { locale })[0]?.results[0];
            assert.equal(first?.id, 'attack', query);
            assert.equal(first.href, '/bonuses?b=a');
        }
        for (const query of [expectedRu.searchEnginesynonymstest9, expectedRu.searchEnginesynonymstest10, expectedRu.searchEnginesynonymstest11, 'Curio', 'Curios']) {
            const groups = engine.search(query, { locale });
            assert.equal(groups[0]?.results[0]?.href, '/#cu', query);
            assert(groups.flatMap(group => group.results).some(result => result.id === 'curio_coin'));
        }
    }
});

test('stat abbreviations and their full forms share the same search destinations', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const [id, queries] of [
            ['hp', [expectedRu.searchEnginesynonymstest12, expectedRu.searchEnginesynonymstest13, 'health points']],
            ['mining_power', [expectedRu.searchEnginesynonymstest14, expectedRu.searchEnginesynonymstest15, expectedRu.searchEnginesynonymstest16]],
            ['hp_regeneration', [expectedRu.searchEnginesynonymstest17, expectedRu.searchEnginesynonymstest18]],
            ['movement_speed', [expectedRu.searchEnginesynonymstest19]],
            ['crit_chance', [expectedRu.searchEnginesynonymstest20, 'critical chance']],
            ['phys_defence', [expectedRu.searchEnginesynonymstest21, 'physical defence']]
        ]) {
            for (const query of queries) {
                const results = engine.search(query, { locale }).flatMap(group => group.results);
                assert(results.some(result => result.id === id), locale + ': ' + query);
            }
        }
    }
});
