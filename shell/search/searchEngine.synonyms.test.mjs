import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createSearchLoader } from '../../dist/shell/search/searchLoader.js';

const load = createSearchLoader({
    fetchImpl: async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) })
});

test('each offline synonym finds the combat calculator and all five offline stats', async () => {
    const engine = await load();
    const expected = ['combat_offline_gains', 'fishing_offline_gains', 'mining_offline_gains',
        'offline_gains', 'woodcutting_offline_gains', 'afk-combat'];
    for (const locale of ['en', 'ru']) {
        for (const query of ['AFK', 'Offline', 'АФК', 'офлайн']) {
            const ids = engine.search(query, { locale }).flatMap(group => group.results.map(row => row.id));
            for (const id of expected) assert(ids.includes(id), query + ' must find ' + id);
        }
    }
});

test('localized multiword queries find offline entries without changing their display names', async () => {
    const engine = await load();
    for (const query of ['АФК рыбалки', 'AFK рыбалки', 'Fishing офлайн']) {
        const first = engine.search(query, { locale: 'ru' })[0]?.results[0];
        assert.equal(first?.id, 'fishing_offline_gains');
        assert.equal(first.name, 'Офлайн доход рыбалки');
    }
});

test('attack and curio synonyms match their records in either locale', async () => {
    const engine = await load();
    for (const locale of ['en', 'ru']) {
        for (const query of ['атака', 'ATK', 'АТК', 'Attack']) {
            const first = engine.search(query, { locale })[0]?.results[0];
            assert.equal(first?.id, 'attack', query);
            assert.equal(first.href, '/bonuses?b=a');
        }
        for (const query of ['курио', 'диковинка', 'диковинки', 'Curio', 'Curios']) {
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
            ['hp', ['ОЗ', 'очки здоровья', 'health points']],
            ['mining_power', ['сила горн. дела', 'сила горн дела', 'сила горного дела']],
            ['hp_regeneration', ['регенерация очков здоровья', 'реген оз']],
            ['movement_speed', ['скорость движения']],
            ['crit_chance', ['критический шанс', 'critical chance']],
            ['phys_defence', ['физическая защита', 'physical defence']]
        ]) {
            for (const query of queries) {
                const results = engine.search(query, { locale }).flatMap(group => group.results);
                assert(results.some(result => result.id === id), locale + ': ' + query);
            }
        }
    }
});
