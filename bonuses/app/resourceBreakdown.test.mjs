import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resourceBreakdownMethods } from './resourceBreakdown.js';
import { bonusMethods } from './bonuses.js';
import { formulaMethods } from './formula.js';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';

const hunterUpgrades = JSON.parse(
    readFileSync(new URL('../sources/hunter_upgrades.json', import.meta.url), 'utf8')
);
const items = JSON.parse(
    readFileSync(new URL('../../items/items.json', import.meta.url), 'utf8')
);

const resolvedSources = resourceBreakdownMethods._resolveSourceRefs.call({
    ...resourceBreakdownMethods,
    _sourceResolver: {
        resolveSourceItemRef(source) { return source; },
        resolveImageAsset(_assetBasePath, _assetRef, assetPath) { return assetPath ?? null; },
        resolveBonusEntryAssetRefs(_assetBasePath, entry) { return entry; }
    }
}, hunterUpgrades, './').bonuses;
const resolvedSource = resolvedSources.find(source => source.id === 'hunter_upgrades_endurance_training');
const resolvedMovementSpeedSource = resolvedSources.find(source => source.id === 'hunter_upgrades_movement_speed_training');
const configuredModifierKeys = hunterUpgrades.cost_modifiers;

const context = {
    ...resourceBreakdownMethods,
    ...formulaMethods,
    data: {
        bonus_types: [
            { id: 'hunter_cost_reduction', key: 'cr' }
        ],
        sources: [resolvedSource],
        items: items.reduce((acc, item) => acc.set(item.id, item), new Map())
    },
    _sourceResolver: {
        resolveImageAsset(_assetBasePath, _assetRef, assetPath) { return assetPath ?? null; }
    },
    normalizeValue(value, digits = 2) {
        const multiplier = 10 ** digits;
        return Math.round(Number(value) * multiplier) / multiplier;
    }
};

const modifiers = context.getResourceBreakdownCostModifiers(resolvedSource, 'enhancement');
assert.deepEqual(
    modifiers.map(modifier => modifier.id),
    ['hunter_cost_breakdown', 'hunter_cost_reduction'],
    'hunter upgrades expose the configured cost modifiers in the declared order'
);
assert.deepEqual(
    modifiers.map(modifier => modifier.key),
    [
        configuredModifierKeys.hunter_cost_breakdown.key,
        configuredModifierKeys.hunter_cost_reduction.key
    ],
    'resource breakdown modifiers expose the configured compact URL keys'
);

const baseBreakdown = context.getResourceBreakdown(resolvedSource, 'enhancement', 1, 1);
assert.equal(baseBreakdown.rows[0].costs[0].amount, 1.7);

const modifiedBreakdown = context.getResourceBreakdown(
    resolvedSource,
    'enhancement',
    1,
    1,
    {
        hunter_cost_breakdown: 20,
        hunter_cost_reduction: 50
    }
);
assert.ok(
    Math.abs(modifiedBreakdown.rows[0].costs[0].amount - (1.7 * 0.8 * 100 / 150)) < 1e-9,
    'hunter modifiers are applied in declared order to the computed level cost'
);

const formulaView = context.getResourceBreakdownFormulaView(
    resolvedSource,
    'enhancement',
    {
        hunter_cost_breakdown: 20,
        hunter_cost_reduction: 50
    }
);
assert.match(
    formulaView.sections[0].costs[0].expression,
    /1 \* 1\.7\^lvl/,
    'formula view reflects the current configured base price formula'
);
assert.equal(formulaView.sections.length, 1, 'formula view does not append cost modifiers as extra formula sections');

const movementSpeedBreakdown = context.getResourceBreakdown(resolvedMovementSpeedSource, 'enhancement', 1, 1);
const movementSpeedFormula = resolvedMovementSpeedSource.enhancement.segments[0].costs[0].amount;
const movementSpeedLevelOneExpected = Number(movementSpeedFormula.base ?? 0)
    * Math.pow(Number(movementSpeedFormula.growth ?? 1), 1 - Number(movementSpeedFormula.level_offset ?? 1));
assert.ok(
    Math.abs(movementSpeedBreakdown.rows[0].costs[0].amount - movementSpeedLevelOneExpected) < 1e-9,
    'movement speed training level 1 cost matches its configured exponential formula'
);
const movementSpeedFormulaView = context.getResourceBreakdownFormulaView(
    resolvedMovementSpeedSource,
    'enhancement'
);
assert.match(
    movementSpeedFormulaView.sections[0].costs[0].expression,
    /900 \* 1\.55\^lvl/,
    'movement speed training formula view renders its inline exponential formula'
);

const modifierFormulaRows = context.getResourceBreakdownCostModifierFormulaRows(
    resolvedSource,
    'enhancement',
    {
        hunter_cost_breakdown: 20,
        hunter_cost_reduction: 50
    }
);
assert.match(
    modifierFormulaRows[0].expression,
    /Price \* \(100 - Breakdown\) \/ 100/,
    'breakdown modifier exposes its own symbolic formula'
);
assert.match(
    modifierFormulaRows[1].expression,
    /Price \* 100 \/ \(100 \+ Reduction\)/,
    'reduction modifier exposes its own symbolic formula'
);

context.resourceBreakdownModifierValues = {
    hunter_cost_breakdown: 20,
    hunter_cost_reduction: 50
};
assert.deepEqual(
    context.getPersistedResourceBreakdownModifierValues(),
    {
        hunter_cost_breakdown: 20,
        hunter_cost_reduction: 50
    },
    'persisted modifier values keep only non-default normalized entries'
);

context.setResourceBreakdownModifierValue(resolvedSource, 'enhancement', 'hunter_cost_breakdown', 0);
context.setResourceBreakdownModifierValue(resolvedSource, 'enhancement', 'hunter_cost_reduction', 50);
assert.deepEqual(
    context.resourceBreakdownModifierValues,
    {
        hunter_cost_reduction: 50
    },
    'setting a modifier drops default values and keeps non-default values for URL persistence'
);

console.log('bonuses/app/resourceBreakdown.test.mjs passed');


test('camp fish costs show kilograms in level, range and formula views', () => {
    const camp = JSON.parse(readFileSync(new URL('../sources/camp_production.json', import.meta.url), 'utf8'));
    const nursery = camp.bonuses.find(source => source.id === 'camp_lumber_fish_3');
    const display = cost => context.formatResourceBreakdownAmount(cost.amount, cost.item);
    const firstLevel = context.getResourceBreakdown(nursery, 'enhancement', 1, 1).rows[0].costs[0];
    assert.equal(firstLevel.amount, 1520);
    assert.equal(display(firstLevel), '152 kg');

    const [rangeCost] = context._buildResourceBreakdownTotalsForRange(nursery, 'enhancement', 1, 2);
    assert.equal(display(rangeCost), '456 kg');
    assert.equal(context.formatResourceBreakdownAmount(100001, 'ghost_snapper'), '10,000.1 kg');
    assert.equal(context.formatResourceBreakdownAmount(100001, 'ash_log'), '100,001');

    const formula = context.getResourceBreakdownFormulaView(nursery, 'enhancement').sections[0].costs[0];
    assert.match(formula.expression, /^\(round\(.+\)\) \/ 10$/);
    assert.equal(formula.unit, 'kg');

    const previousLocale = localeState.current;
    try {
        localeState.current = 'ru';
        assert.equal(context.formatResourceBreakdownAmount(100001, 'ghost_snapper'), '10,000.1 \u043a\u0433');
    } finally {
        localeState.current = previousLocale;
    }
});

test('engineer upgrade levels follow the current warehouse capacity and exact price boundary', () => {
    const upgrades = JSON.parse(readFileSync(new URL('../sources/engineer_upgrades.json', import.meta.url), 'utf8'));
    const production = JSON.parse(readFileSync(new URL('../sources/engineering_production.json', import.meta.url), 'utf8'));
    const stockpiles = Object.fromEntries(production.planner.slots.map(slot => [slot.id, slot.max_stockpile]));
    const expected = new Map([
        ['Mining Industries', 190], ['Johnny Treeman', 190],
        ['Smelting Patterns', 197], ['Combat Experience', 197],
        ['Bonfire Prototyping', 189], ['Pet Training', 189], ['Gold Research', 180]
    ]);
    for (const source of upgrades.bonuses.filter(entry => entry.enhancement.stockpile_limited)) {
        const resolved = resourceBreakdownMethods.resolveEngineeringUpgradeStockpile(source, stockpiles);
        const level = expected.get(source.name);
        assert.equal(resolved.enhancement.max_level, level);
        assert.equal(resolved.bonuses[0].tiers_formula.max_tier, level);
        assert.equal(resolved.stockpile_capacity, stockpiles[source.category]);
        const price = resourceBreakdownMethods._resolveEnhancementLevelCosts(source, level)[0].amount;
        const nextPrice = resourceBreakdownMethods._resolveEnhancementLevelCosts(source, level + 1)[0].amount;
        assert.ok(price <= stockpiles[source.category]);
        assert.ok(nextPrice > stockpiles[source.category]);
        assert.equal(resourceBreakdownMethods.resolveEngineeringUpgradeStockpile(source, {
            ...stockpiles, [source.category]: nextPrice
        }).enhancement.max_level, level + 1);
    }
    const mining = upgrades.bonuses.find(source => source.name === 'Mining Industries');
    assert.ok(resourceBreakdownMethods.resolveEngineeringUpgradeStockpile(mining, {
        ...stockpiles, idea: 100000000
    }).enhancement.max_level > 200);
    const vendor = upgrades.bonuses.find(source => source.name === 'Vendor Stock' && source.category === 'idea');
    assert.equal(resourceBreakdownMethods.resolveEngineeringUpgradeStockpile(vendor, stockpiles).enhancement.max_level, 3);
    assert.equal(resourceBreakdownMethods.resolveEngineeringUpgradeStockpile(vendor, { ...stockpiles, idea: 3200 }).enhancement.max_level, 2);
});

test('Awakening multipliers and price totals follow the displayed level ranges', () => {
    const file = JSON.parse(readFileSync(new URL('../sources/hourglass.json', import.meta.url), 'utf8'));
    const upgrades = file.bonuses.filter(source => source.category === 'hourglass_awakening');
    assert.equal(upgrades.length, 6);
    for (const source of upgrades) {
        const config = context.getResourceBreakdownDisplayConfig(source);
        const engine = source.id === 'hourglass_awakening_boss';
        const limit = engine ? 18 : 200;
        const formula = source.bonuses[0].tiers_formula;
        assert.equal(formula.max_tier, limit);
        assert.equal(bonusMethods._applyFormula(formula), engine ? 5.5 : 1 + limit * 0.05);
        assert.equal(config.levels.limit, limit);
        assert.equal(config.totals.upto_level, limit);
        assert.equal(config.totals.group_by, engine ? 3 : 50);
        const totals = context.getResourceBreakdownTotalsView(source);
        assert.equal(totals.groups.length, limit / config.totals.group_by);
        assert.ok(context._resolveEnhancementLevelCosts(source, limit)[0].amount > 0);
    }
    const price = (index, level) => context._resolveEnhancementLevelCosts(upgrades[index], level)[0];
    assert.deepEqual(price(0, 4), { item: 'kangaroo_boomerang', amount: 100 });
    assert.deepEqual(price(0, 5), { item: 'sun_essence', amount: 1000 });
    assert.equal(price(0, 9).amount, 1160);
    assert.equal(price(1, 4).amount, 10);
    assert.equal(price(2, 2).amount, 108);
});
