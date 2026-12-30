import { expectedRu } from '../../i18n/fixtures-ru.js';
import { createSearchLoader } from './searchLoader.js';
import { publicationRoot, readPublishedJson } from '../../scripts/lib/build-config.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Fuse from '../vendor/fuse/7.1.0/fuse.min.mjs';
import { createSearchEngine } from './searchEngine.js';

const manifest = new URL('shell/search/manifest.json', publicationRoot);
const { file } = JSON.parse(readFileSync(manifest, 'utf8'));
const index = JSON.parse(readFileSync(new URL(file, manifest), 'utf8'));
const engine = createSearchEngine(index, Fuse);
const results = (query, options) => engine.search(query, options).flatMap(group => group.results);
const first = (query, options) => results(query, options)[0];

test('finds English and Russian names in either locale and preserves result data', () => {
    const english = first(expectedRu.searchEnginetest1);
    const russian = first('Copper Sword', { locale: 'ru' });
    assert.equal(english.name, 'Copper Sword');
    assert.equal(russian.name, expectedRu.searchEnginetest2);
    assert.deepEqual(russian, { ...english, name: english.nameRu });
    assert.equal(english.href, '/items?i=csw');
    assert.match(english.icon, /^\/items\/images\/gear\/act1\/copper_sword\.png\?v=/);
    assert.deepEqual(english.metadata.smith, ['/smith?a=a1&i=csw']);
    assert.equal(first('rys', { locale: 'ru' }).name, 'RYS');
});

test('folds fullwidth characters, Unicode composition, case, separators, and Russian yo', () => {
    assert.equal(first('  ＣＯＰＰＥＲ__ sword  ').id, 'copper_sword');
    assert.equal(first(expectedRu.searchEnginetest3).id, 'black_friday_belt');
    assert.equal(first(expectedRu.searchEnginetest4).id, 'black_friday_belt');
    assert.equal(first('Act_1 / Zone-1').id, 'boar');
});

test('matches typos, word prefixes, interior fragments and mixed-language tokens', () => {
    for (const [query, id] of [
        ['coper sword', 'copper_sword'],
        [expectedRu.searchEnginetest5, 'black_friday_belt'],
        ['copp swo', 'copper_sword'],
        ['opper wor', 'copper_sword'],
        [expectedRu.searchEnginetest6, 'copper_sword'],
        [expectedRu.searchEnginetest7, 'copper_sword']
    ]) {
        assert.equal(first(query).id, id, query);
    }
});

test('short abbreviations stay literal and an empty normalized query returns no groups', () => {
    assert.equal(first('ATK').id, 'attack');
    assert.equal(first(expectedRu.searchEnginetest8).id, 'hp');
    const fuzzyTokens = [];
    class TrackingFuse extends Fuse {
        search(token) {
            fuzzyTokens.push(token);
            return super.search(token);
        }
    }
    const tracked = createSearchEngine(index, TrackingFuse);
    assert.equal(tracked.search('atk')[0].results[0].id, 'attack');
    assert.equal(tracked.search(expectedRu.searchEnginetest7)[0].results[0].id, 'copper_sword');
    assert.deepEqual(fuzzyTokens, ['coper']);
    for (const query of [undefined, '', ' ', '  - / _  ']) assert.deepEqual(engine.search(query), []);
});

test('preserves ambiguous entities and orders categories by their best result', () => {
    const sameName = results('animated armor').filter(record => record.nameEn === 'Animated Armor');
    assert.deepEqual(sameName.map(record => [record.kind, record.id]),
        [['item', 'pet_animated_armor'], ['monster', 'animated_armor']]);
    const groups = engine.search('boar');
    assert.equal(groups[0].kind, 'monster');
    assert.equal(groups[0].results[0].id, 'boar');
    assert(groups.find(group => group.kind === 'item').results.some(row => row.id === 'boar_card'));
    assert.deepEqual(engine.search('boar'), groups);
});

test('enforces ranking tiers and deduplicates by entity identity before grouping', () => {
    const row = (kind, id, name, aliases = null) => [kind, id, name, null, '/' + id, null, aliases, null];
    const records = [
        row(1, 'fuzzy', 'Coppre'),
        row(0, 'substring', 'Uncoppered'),
        row(1, 'prefix', 'Raw Copperstone'),
        row(0, 'alias', 'Metal', ['Copper']),
        row(1, 'exact', 'Copper'),
        row(1, 'exact', 'Copper')
    ];
    const fixture = { v: 1, kinds: ['metal', 'material'], records };
    const custom = createSearchEngine(fixture, Fuse);
    assert.deepEqual(custom.search('copper').map(group => [group.kind, group.results.map(result => result.id)]),
        [['material', ['exact', 'prefix', 'fuzzy']], ['metal', ['alias', 'substring']]]);
    const oneGroup = createSearchEngine({ ...fixture, records: records.map(entry => [0, ...entry.slice(1)]) }, Fuse);
    assert.deepEqual(oneGroup.search('copper')[0].results.map(result => result.id),
        ['exact', 'alias', 'prefix', 'substring', 'fuzzy']);
});

test('default imports load the pinned Fuse module and the actual generated dataset', async () => {
    const load = createSearchLoader({ fetchImpl: url => ({ ok: true, json: async () => readPublishedJson(url) }) });
    const search = await load();
    assert.equal(search.search('coper sword')[0].results[0].id, 'copper_sword');
});
