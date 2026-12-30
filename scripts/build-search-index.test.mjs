import { expectedRu } from '../i18n/fixtures-ru.js';
import { publicationRoot } from './lib/build-config.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, statSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildSearchIndex, publishSearchIndex, serializeSearchIndex } from './build-search-index.js';

const index = buildSearchIndex();
const recordsOf = kind => index.records.filter(row => index.kinds[row[0]] === kind);
const find = (kind, id) => recordsOf(kind).find(row => row[1] === id);

test('current data produces 760 distinct, navigable records across the supported kinds', () => {
    assert.equal(index.v, 1);
    assert.deepEqual(index.kinds.map(kind => [kind, recordsOf(kind).length]), [
        ['item', 539], ['stat', 112], ['monster', 51], ['resource', 10],
        ['pond', 9], ['card', 5], ['guide', 28], ['tool', 6]
    ]);
    assert.equal(index.records.length, 760);
    assert.equal(new Set(index.records.map(row => row[0] + ':' + row[1])).size, 760);
    assert(index.records.every(row => row[2] && row[4].startsWith('/')));
    assert.equal(find('tool', 'curio-gacha'), undefined);
    assert.deepEqual(recordsOf('tool').map(row => row[4]).sort(),
        ['a', 'c', 'e', 'f', 'h', 's'].map(key => '/tools?x=' + key));
    assert.deepEqual(recordsOf('card').map(row => row[4]),
        ['/cards?c=a1h&m=h', '/cards?c=a1n&m=nm', '/cards?c=a2h&m=h', '/cards?c=a2n&m=nm', '/cards?c=a3h&m=h']);
});

test('stat links use full IDs for all definitions with ambiguous route keys', () => {
    for (const id of ['rune_socket', 'engineer_runic_blueprint_production_speed', 'maximum_rune_stack',
        'sand_generator_speed', 'sand_income']) {
        assert.equal(find('stat', id)[4], '/bonuses?b=' + id);
    }
    const hp = find('stat', 'hp');
    assert.deepEqual(hp.slice(2, 5), ['HP', expectedRu.buildsearchindextest1, '/bonuses?b=hp']);
});

test('localized records preserve source artwork, location aliases, and Smithing joins', () => {
    const sword = find('item', 'copper_sword');
    assert.deepEqual(sword.slice(2, 5), ['Copper Sword', expectedRu.buildsearchindextest2, '/items?i=csw']);
    assert.match(sword[5], /^\/items\/images\/gear\/act1\/copper_sword\.png$/);
    assert.deepEqual(sword[7].smith, ['/smith?a=a1&i=csw']);
    assert.equal(recordsOf('item').filter(row => row[7]?.smith).length, 118);
    assert.deepEqual(find('item', 'rune_rys').slice(2, 4), ['RYS', null]);
    const aboutGame = find('guide', 'about-game');
    assert.deepEqual(aboutGame.slice(2, 5),
        ['What is Evitania Online?', expectedRu.buildsearchindextest3, '/#ag']);
    assert.match(aboutGame[5], /^\/shell\/images\/mechanics\/evitania-online\.png$/);
    const flask = find('item', 'upgrade_flask');
    assert.deepEqual(flask.slice(2, 5), ['Upgrade Flask', expectedRu.buildsearchindextest4, '/items?i=ufl']);
    const items = JSON.parse(readFileSync(new URL('../items/items.json', import.meta.url), 'utf8'));
    const flaskArtwork = items.find(item => item.id === 'upgrade_flask').icon;
    assert.equal(new URL(flask[5], 'https://test.invalid').pathname, '/items/images/usables/upgrade_flask.png');
    assert.equal(flask[5], '/items/' + flaskArtwork);
    assert.deepEqual(find('guide', 'fishing').slice(2, 5), ['Fishing', expectedRu.buildsearchindextest5, '/#fi']);
    assert.deepEqual(find('tool', 'camp').slice(2, 5), ['Camp Calculator', expectedRu.buildsearchindextest6, '/tools?x=c']);
    assert.deepEqual(find('tool', 'offline-fishing').slice(2, 5),
        ['Offline Fishing Calculator', expectedRu.buildsearchindextest7, '/tools?x=f']);

    const boar = find('monster', 'boar');
    assert.deepEqual(boar.slice(2, 5), ['Boar', expectedRu.buildsearchindextest8, '/cards?c=bo']);
    assert.deepEqual(boar[6], ['Act 1 Zone 1', expectedRu.buildsearchindextest9, 'Boars', expectedRu.buildsearchindextest10]);
    assert.deepEqual(boar[7], { itemId: 'boar_card', sourceIds: ['act1_zone_1'], act: 1, zone: 1, thumbX: 0 });
    assert.equal(find('item', 'boar_card')[4], '/items?i=bo');
    assert.deepEqual(find('resource', 'copper_vein')[7].sourceIds, ['copper_vein']);
    assert.deepEqual(find('pond', 'pond_shallows')[7].sourceIds, ['fishing_pond_1_1']);
});

test('generation is deterministic and published files match the source data', () => {
    const artifact = serializeSearchIndex(index);
    assert.deepEqual(serializeSearchIndex(), artifact);
    assert.deepEqual(JSON.parse(artifact.payload), index);
    const directory = new URL('shell/search/', publicationRoot);
    const publishedManifest = readFileSync(new URL('manifest.json', directory), 'utf8');
    const { v, file } = JSON.parse(publishedManifest);
    const reference = /^index\.json(?:\?v=([0-9a-f]{10}))?$/.exec(file);
    assert.ok(reference, 'Manifest points to the local index.json');
    assert.equal(v, index.v);

    const publishedUrl = new URL(file, directory);
    const filename = publishedUrl.pathname.split('/').at(-1);
    assert.equal(filename, artifact.filename);
    const payload = readFileSync(publishedUrl, 'utf8');
    assert.match(payload, /copper_sword\.png\?v=[a-f0-9]{10}/);
    assert.match(payload, /evitania-online\.png\?v=[a-f0-9]{10}/);
    assert.equal(payload.replace(/\?v=[a-f0-9]{10}/g, ''), artifact.payload);
    if (reference[1]) {
        assert.equal(reference[1], createHash('sha1').update(payload, 'utf8').digest('hex').slice(0, 10));
    } else {
        assert.equal(publishedManifest, artifact.manifest);
    }
    assert.deepEqual(readdirSync(directory, { encoding: 'utf8' }).filter(name => name.endsWith('.json')).sort(), [filename, 'manifest.json']);
});

test('publication retains a valid manifest on payload failure and cleans only obsolete payloads', () => {
    const directory = mkdtempSync(join(tmpdir(), 'evi-search-index-'), { encoding: 'utf8' });
    const first = serializeSearchIndex(index);
    const next = serializeSearchIndex({ ...index, records: index.records.slice(1) });
    const blockedPath = join(directory, next.filename);
    const manifestPath = join(directory, 'manifest.json');
    const legacy = 'index.' + 'a'.repeat(64) + '.json';
    const legacyPath = join(directory, legacy);
    const legacyManifest = first.manifest.replace(first.filename, legacy);
    try {
        writeFileSync(legacyPath, first.payload, { encoding: 'utf8' });
        writeFileSync(manifestPath, legacyManifest, { encoding: 'utf8' });
        writeFileSync(join(directory, 'notes.json'), '{}', { encoding: 'utf8' });
        mkdirSync(blockedPath);
        assert.throws(() => publishSearchIndex(directory, next));
        assert.equal(readFileSync(manifestPath, 'utf8'), legacyManifest);
        assert.equal(readFileSync(legacyPath, 'utf8'), first.payload);
        rmdirSync(blockedPath);

        publishSearchIndex(directory, first);
        assert.equal(first.filename, next.filename);
        assert.equal(readFileSync(blockedPath, 'utf8'), first.payload);
        publishSearchIndex(directory, next);
        assert.equal(readFileSync(manifestPath, 'utf8'), next.manifest);
        assert.equal(readFileSync(blockedPath, 'utf8'), next.payload);
        const before = [blockedPath, manifestPath].map(path => statSync(path).mtimeMs);
        publishSearchIndex(directory, next);
        assert.deepEqual([blockedPath, manifestPath].map(path => statSync(path).mtimeMs), before);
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
