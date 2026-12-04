import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildCatalog, catalogFilterTypes, catalogSubtypeOptions, filterDesktopCatalog } from './catalog.js';

const names = item => [item.name];
const readJson = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));

test('catalog subtype options use item categories and existing gear slots', async () => {
    const [itemData, sourceData, gearData] = await Promise.all([
        readJson('./items.json'),
        readJson('./item-sources.json'),
        readJson('../bonuses/sources/gear.json')
    ]);
    const items = buildCatalog(itemData, sourceData, {}, gearData.bonuses.map(source => ({
        ...source, type: source.type ?? gearData.type
    })));
    const options = catalogSubtypeOptions(items, catalogFilterTypes(items));
    assert.deepEqual([...options.keys()].sort(), ['curio', 'gear', 'pet', 'rune']);
    assert.equal(options.get('gear').size, 12);
    assert.ok(items.filter(item => item.types.includes('gear')).every(item => item.subtypes.get('gear')?.length === 1));
    assert.ok(options.get('curio').has('curio_legendary'));
    assert.ok(options.get('pet').has('pet_slyme'));
    assert.ok(options.get('rune').has('rune_phys_defence'));
});

const items = [
    { id: 'axe', name: 'Iron Axe', types: ['gear'], subtypes: new Map([['gear', ['axe']]]), mechanics: new Set(['smith']) },
    { id: 'belt', name: 'Iron Belt', types: ['gear'], subtypes: new Map([['gear', ['belt']]]), mechanics: new Set(['smith']) },
    { id: 'ring', name: 'Iron Ring', types: ['gear'], subtypes: new Map([['gear', ['ring']]]), mechanics: new Set(['smith']) },
    { id: 'rune', name: 'Iron Rune', types: ['rune'], subtypes: new Map([['rune', ['rune_attack']]]), mechanics: new Set(['shop']) },
    { id: 'wood', name: 'Oak Wood', types: ['material'], mechanics: new Set(['tree']) }
];

test('subtypes restrict their parent and combine with search and mechanics', () => {
    const selections = {
        type: new Set(['gear', 'rune', 'material']),
        mechanic: new Set(),
        subtypes: new Map([['gear', new Set(['axe', 'belt'])], ['rune', new Set(['rune_attack'])]])
    };
    const filteredIds = query => filterDesktopCatalog(items, query, selections, names).filtered.map(item => item.id);
    assert.deepEqual(filteredIds(''), ['axe', 'belt', 'rune', 'wood']);
    assert.deepEqual(filteredIds('iron'), ['axe', 'belt', 'rune']);
    selections.mechanic.add('smith');
    assert.deepEqual(filteredIds('iron'), ['axe', 'belt']);
    selections.subtypes.delete('gear');
    assert.deepEqual(filteredIds('iron'), ['axe', 'belt', 'ring']);
});

test('subtype counts ignore sibling selections and respect search and mechanics', () => {
    const selections = {
        type: new Set(['gear', 'rune']),
        mechanic: new Set(['smith']),
        subtypes: new Map([['gear', new Set(['axe'])]])
    };
    const result = filterDesktopCatalog(items, 'iron', selections, names);
    assert.deepEqual([...result.counts.subtypes.get('gear')], [['axe', 1], ['belt', 1], ['ring', 1]]);
    assert.equal(result.counts.subtypes.has('rune'), false);
    assert.deepEqual([...result.counts.mechanic], [['smith', 1], ['shop', 1]]);
    const empty = filterDesktopCatalog(items, 'iron ring', selections, names);
    assert.deepEqual(empty.filtered, []);
    assert.deepEqual([...empty.counts.subtypes.get('gear')], [['ring', 1]]);
    assert.ok(selections.subtypes.get('gear').has('axe'));
});
