import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildSearchIndex, publishSearchIndex, serializeSearchIndex } from './build-search-index.js';

const index = buildSearchIndex();
const recordsOf = kind => index.records.filter(row => index.kinds[row[0]] === kind);
const find = (kind, id) => recordsOf(kind).find(row => row[1] === id);

test('current data produces 704 distinct, navigable records across the supported kinds', () => {
    assert.equal(index.v, 1);
    assert.deepEqual(index.kinds.map(kind => [kind, recordsOf(kind).length]), [
        ['item', 493], ['stat', 112], ['monster', 46], ['resource', 10],
        ['pond', 9], ['card', 4], ['guide', 25], ['tool', 5]
    ]);
    assert.equal(index.records.length, 704);
    assert.equal(new Set(index.records.map(row => row[0] + ':' + row[1])).size, 704);
    assert(index.records.every(row => row[2] && row[4].startsWith('/')));
    assert.equal(find('tool', 'curio-gacha'), undefined);
    assert.deepEqual(recordsOf('tool').map(row => row[4]).sort(),
        ['a', 'c', 'e', 'h', 's'].map(key => '/tools?x=' + key));
    assert.deepEqual(recordsOf('card').map(row => row[4]),
        ['/cards?c=a1h&m=h', '/cards?c=a1n&m=nm', '/cards?c=a2h&m=h', '/cards?c=a2n&m=nm']);
});

test('stat links use full IDs for all definitions with ambiguous route keys', () => {
    for (const id of ['rune_socket', 'engineer_runic_blueprint_production_speed', 'maximum_rune_stack',
        'sand_generator_speed', 'sand_income']) {
        assert.equal(find('stat', id)[4], '/bonuses?b=' + id);
    }
    const hp = find('stat', 'hp');
    assert.deepEqual(hp.slice(2, 5), ['HP', 'ОЗ', '/bonuses?b=hp']);
});

test('localized records preserve source artwork, location aliases, and Smithing joins', () => {
    const sword = find('item', 'copper_sword');
    assert.deepEqual(sword.slice(2, 5), ['Copper Sword', 'Медный Меч', '/items?i=csw']);
    assert.match(sword[5], /^\/items\/images\/gear\/act1\/copper_sword\.png\?v=/);
    assert.deepEqual(sword[7].smith, ['/smith?a=a1&i=csw']);
    assert.equal(recordsOf('item').filter(row => row[7]?.smith).length, 101);
    assert.deepEqual(find('item', 'rune_rys').slice(2, 4), ['RYS', null]);
    assert.deepEqual(find('guide', 'fishing').slice(2, 5), ['Fishing', 'Рыбалка', '/#fi']);
    assert.deepEqual(find('tool', 'camp').slice(2, 5), ['Camp Calculator', 'Калькулятор лагеря', '/tools?x=c']);

    const boar = find('monster', 'boar');
    assert.deepEqual(boar.slice(2, 5), ['Boar', 'Кабан', '/cards?c=bo']);
    assert.deepEqual(boar[6], ['Act 1 Zone 1', 'Акт 1, зона 1', 'Boars', 'Кабаны']);
    assert.deepEqual(boar[7], { itemId: 'boar_card', sourceIds: ['act1_zone_1'], act: 1, zone: 1, thumbX: 0 });
    assert.equal(find('item', 'boar_card')[4], '/items?i=bo');
    assert.deepEqual(find('resource', 'copper_vein')[7].sourceIds, ['copper_vein']);
    assert.deepEqual(find('pond', 'pond_shallows')[7].sourceIds, ['fishing_pond_1_1']);
});

test('generation is deterministic and checked-in files match the source data', () => {
    const artifact = serializeSearchIndex(index);
    assert.deepEqual(serializeSearchIndex(), artifact);
    assert.deepEqual(JSON.parse(artifact.payload), index);
    const directory = new URL('../generated/search/', import.meta.url);
    assert.equal(readFileSync(new URL('manifest.json', directory), 'utf8'), artifact.manifest);
    assert.equal(readFileSync(new URL(artifact.filename, directory), 'utf8'), artifact.payload);
    assert.deepEqual(readdirSync(directory, { encoding: 'utf8' }).sort(), [artifact.filename, 'manifest.json']);
});

test('publication retains a valid manifest on payload failure and cleans only obsolete payloads', () => {
    const directory = mkdtempSync(join(tmpdir(), 'evi-search-index-'), { encoding: 'utf8' });
    const first = serializeSearchIndex(index);
    const next = serializeSearchIndex({ ...index, records: index.records.slice(1) });
    const blockedPath = join(directory, next.filename);
    const manifestPath = join(directory, 'manifest.json');
    try {
        publishSearchIndex(directory, first);
        writeFileSync(join(directory, 'notes.json'), '{}', { encoding: 'utf8' });
        mkdirSync(blockedPath);
        assert.throws(() => publishSearchIndex(directory, next));
        assert.equal(readFileSync(manifestPath, 'utf8'), first.manifest);
        assert.equal(readFileSync(join(directory, first.filename), 'utf8'), first.payload);
        rmdirSync(blockedPath);

        publishSearchIndex(directory, next);
        assert.equal(readFileSync(manifestPath, 'utf8'), next.manifest);
        assert.equal(readFileSync(blockedPath, 'utf8'), next.payload);
        assert.deepEqual(readdirSync(directory, { encoding: 'utf8' }).sort(),
            [next.filename, 'manifest.json', 'notes.json']);
    } finally {
        for (const entry of readdirSync(directory, { withFileTypes: true, encoding: 'utf8' })) {
            const path = join(directory, entry.name);
            if (entry.isDirectory()) rmdirSync(path);
            else unlinkSync(path);
        }
        rmdirSync(directory);
    }
});
