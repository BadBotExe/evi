import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { localeState } from '../i18n/localeState.js';
import { setLocale, t } from '../i18n/locale.js';
import { buildItemUsage } from './itemUsage.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const ingredient = (item_id, quantity) => ({ item_id, quantity });

test('Smith requirements use only direct edges, including the recorded smelting cost', () => {
    const items = readJson('./items.json');
    const { recipes } = readJson('../smith/smith.json');
    const normalized = Object.fromEntries(Object.entries(recipes).map(([id, recipe]) => [
        id, { ingredients: recipe.ingredients.map(entry => ingredient(entry.$ref.slice(5), entry.quantity)) }
    ]));
    const usage = buildItemUsage(items, { recipes: normalized });
    assert.deepEqual(usage.get('thorium_ore').crafting.map(({ target, quantity }) => [target, quantity]), [
        ['thorium_bar', 42],
        ['infinite_pickaxe_1', 1000000],
        ['infinite_axe_1', 1000000]
    ]);
    assert.ok(usage.get('thorium_bar').crafting.some(({ target }) => target === 'thorium_longsword'));
    assert.deepEqual(usage.get('curio_essence'), { crafting: [], other: [] });
});

test('duplicate ingredients add together, while self-edges and unresolved inputs are ignored', () => {
    const items = [{ id: 'a' }, { id: 'b' }];
    const usage = buildItemUsage(items, {
        recipes: {
            a: { ingredients: [ingredient('b', 2), ingredient('b', 3), ingredient('a', 1)] },
            b: { ingredients: [ingredient('a', 4), ingredient('missing', 5), ingredient('a', -1)] }
        }
    });
    assert.equal(usage.get('a').crafting[0].target, 'b');
    assert.equal(usage.get('a').crafting[0].quantity, 4);
    assert.equal(usage.get('b').crafting.length, 1);
    assert.equal(usage.get('b').crafting[0].quantity, 5);
    assert.equal(usage.has('missing'), false);
});

test('engineering, cycling costs, per-level costs, fusion variants and socket counts keep distinct meanings', () => {
    const input = { id: 'input' };
    const ingredients = [{ item: 'input', quantity: 3 }];
    const output = { id: 'output', sources: [{ id: 'rune_merge', recipes: [
        { chance: 50, ingredients }, { chance: 100, ingredients: [{ item: 'input', quantity: 6 }] },
        { chance: 50, ingredients }
    ] }] };
    const usage = buildItemUsage([input, output, { id: 'word' }], {
        production: new Map([['output', ingredients]]),
        sources: [
            { id: 'input_rune', item_id: 'input', type: 'runes' },
            { id: 'word_source', item_id: 'word', type: 'runes', runes: ['input_rune', 'input_rune'] },
            { id: 'upgrade', enhancement: { segments: [
                { cycling_items: ['input'], costs: [{ amount: 12 }] },
                { per_level: [[{ item: 'input', amount: 20 }]] }
            ] } },
            { id: 'example', type: 'cost_example', enhancement: { segments: [{ costs: [{ item: 'input', amount: 42 }] }] } }
        ]
    });
    assert.deepEqual(usage.get('input').crafting, []);
    assert.deepEqual(usage.get('input').other.map(({ kind, quantity, chance }) => [kind, quantity, chance]), [
        ['production', 3, undefined], ['fusion', 3, 50], ['fusion', 6, 100],
        ['role', undefined, undefined], ['runeword', 2, undefined], ['enhancement', undefined, undefined]
    ]);
});


test('Awakening uses the first Act 3 monster drops and the additional recorded materials', () => {
    const items = readJson('./items.json');
    const { categories } = readJson('../cards/cards.json');
    const usage = buildItemUsage(items, { cards: categories });
    const awakeningItems = [...usage].filter(([, entries]) => entries.other.some(entry => entry.kind === 'awakening'));
    assert.equal(awakeningItems.length, 17);
    for (const id of ['palm_tree_log', 'sunstone_ore', 'gate_building_blocks', 'prism_beacon', 'bow_tie', 'sceptre_shards']) {
        assert.equal(usage.get(id).other.filter(entry => entry.kind === 'awakening').length, 1, id);
    }
    for (const id of ['orange_chroma', 'sunstone_bar', 'palm_face', 'boar_meat']) {
        assert.ok(!usage.get(id).other.some(entry => entry.kind === 'awakening'), id);
    }
});


test('reforge materials reflect eligible trinket rarities', () => {
    const items = readJson('./items.json');
    const flask = items.find(item => item.id === 'upgrade_flask');
    const feather = items.find(item => item.id === 'reforge_feather');
    assert.ok(flask.equipment_uses.reforge.includes('captive_sun'));
    assert.ok(!flask.equipment_uses.reforge.includes('moon_pearl'));
    assert.ok(feather.equipment_uses.reforge.includes('void_knot'));
    assert.ok(feather.equipment_uses.reforge.includes('abyssal_heart'));
    assert.ok(!feather.equipment_uses.reforge.includes('captive_sun'));
});

test('hourglass usage covers all three acts in both languages', () => {
    const original = localeState.current;
    try {
        setLocale('en');
        assert.equal(t('catalog.usage.hourglassTimeskip'), 'Skips time in locations in Acts 1, 2 and 3.');
        setLocale('ru');
        assert.match(t('catalog.usage.hourglassTimeskip'), /I, II .* III/);
    } finally {
        setLocale(original);
    }
});
