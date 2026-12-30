import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setLocale } from '../../i18n/locale.js';
import { bonusMethods } from './bonuses.js';
import { itemBonusMethods } from './ItemBonus.js';
import { formulaMethods } from './formula.js';

assert.equal(
    bonusMethods._applyFormula({ type: 'exponential', init: 3750, growth: 1.1, max_tier: 1, init_at_unlock_tier: true }, 1),
    3750,
    'exponential formula keeps init value at level 1'
);

assert.ok(
    Math.abs(
        bonusMethods._applyFormula({ type: 'exponential', init: 3750, growth: 1.1, max_tier: 50, init_at_unlock_tier: true }, 1)
        - 400196.08936259925
    ) < 1e-9,
    'exponential formula applies growth once per level after level 1'
);

assert.equal(
    bonusMethods._applyFormula({ type: 'exponential', init: 80, growth: 1.1, max_tier: 30, init_at_unlock_tier: true, rounding: 'ceil' }, 1),
    1270,
    'exponential formula supports existing formula rounding modes'
);

const twoStageFormula = {
    type: 'exponential',
    init: 953000000000,
    growth: 1.3311,
    growth2_from: 26,
    growth2: 1.4619,
    init_at_unlock_tier: true
};
assert.equal(
    bonusMethods._applyFormula({ ...twoStageFormula, max_tier: 26 }, 1),
    953000000000 * (1.3311 ** 25),
    'two-stage exponential uses the first growth through tier 26'
);
assert.equal(
    bonusMethods._applyFormula({ ...twoStageFormula, max_tier: 27 }, 1),
    953000000000 * (1.3311 ** 25) * 1.4619,
    'two-stage exponential switches growth when advancing past tier 26'
);

const itemBonusContext = {
    ...bonusMethods,
    ...itemBonusMethods,
    ...formulaMethods,
    data: {
        tier_preview_limit: 5,
        bonus_types: [
            { id: 'sands_of_time_per_hour', units: { flat: '' } },
            { id: 'rift_xp_required', units: { flat: '' } },
            { id: 'curio_price', units: { flat: '' } }
        ]
    },
    tierPopoverColThreshold: 10,
    tierTabSelections: {},
    tierPreviewExpansions: {},
    selectedBonus: 'sands_of_time_per_hour',
    normalizeValue(value, digits = 2) {
        const multiplier = 10 ** digits;
        return Math.round(Number(value) * multiplier) / multiplier;
    },
    bonusDisplayDecimals() {
        return 2;
    },
    unitFor() {
        return '';
    }
};

assert.equal(
    itemBonusContext._formatItemFormula(
        { tiers_formula: { label_prefix: 'Level' } },
        { bonus: 'sands_of_time_per_hour', unit_type: 'flat', tiers_formula: { ...twoStageFormula, max_tier: 80 } }
    ),
    'x1.3311 until tier 26, then x1.4619 per level (levels 1-80)',
    'two-stage exponential formula describes both game growth factors'
);

const sandsPerHour = {
    bonus: 'sands_of_time_per_hour',
    unit_type: 'flat',
    tiers_formula: {
        type: 'exponential',
        init: 3750,
        growth: 1.1,
        max_tier: 50,
        init_at_unlock_tier: true
    }
};
const xpRequired = {
    bonus: 'rift_xp_required',
    unit_type: 'flat',
    label: 'XP Required',
    tiers_formula: {
        type: 'exponential',
        init: 300,
        growth: 1.1,
        max_tier: 50,
        init_at_unlock_tier: true
    },
    show_tier_formula: true,
    show_tier_totals: true
};
const hourglass = JSON.parse(readFileSync(new URL('../sources/hourglass.json', import.meta.url), 'utf8'));
const curioShop = hourglass.bonuses.find(source => source.id === 'hourglass_shop_curio');
const curioPurchasePrices = curioShop.bonuses[0].tiers_formula;
assert.equal(curioPurchasePrices.type, 'exponential');
assert.equal(curioPurchasePrices.max_tier, 10);
assert.equal(bonusMethods._applyFormula({ ...curioPurchasePrices, max_tier: 1 }), 100);
assert.ok(bonusMethods._applyFormula({ ...curioPurchasePrices, max_tier: 2 }) < 130);

const curioPrice = {
    bonus: 'Curio Price',
    unit_type: 'flat',
    label: 'Curio Price',
    image: 'images/hourglass/shop_curio.png?v=34903098e9',
    tiers_formula: {
        type: 'exponential',
        init: 100,
        growth: 1.3,
        max_tier: 10,
        init_at_unlock_tier: true
    },
    show_tier_formula: true,
    show_tier_totals: true
};
const expectedSandsRange = itemBonusContext.formatBonusValueRange(
    sandsPerHour.bonus,
    sandsPerHour.unit_type,
    3750,
    400196.08936259925
);

assert.equal(
    itemBonusContext._formatItemFormulaValueRange({ tiers_formula: { label_prefix: 'Level' } }, sandsPerHour),
    expectedSandsRange,
    'item bonus range renders first and last exponential tier values'
);

const lateRiftXp = {
    bonus: 'rift_xp_required',
    unit_type: 'flat',
    label: 'XP Required',
    tiers_formula: { ...twoStageFormula, init: 94200000000, max_tier: 80 },
    show_tier_formula: true,
    show_tier_totals: true
};
const lateRiftSource = {
    category: 'hourglass_rift',
    tiers_formula: { label_prefix: 'Level' },
    bonuses: [lateRiftXp]
};
assert.match(
    itemBonusContext._formatItemFormulaValueRange(lateRiftSource, lateRiftXp),
    /^\+94\.2B -> \+\d(?:\.\d{1,2})?e\d+$/,
    'rift level ranges use the same engineering notation as prices'
);
assert.deepEqual(
    itemBonusContext.tierFormulaSections(lateRiftSource, lateRiftXp)[0].costs.map(cost => [cost.label, cost.expression]),
    [
        ['Levels 1-26', '94.2B * 1.3311^(Level - 1)'],
        ['Levels 27-80', '120.04T * 1.4619^(Level - 26)']
    ],
    'rift formula UI shows both exponential stages as separate readable rows'
);
assert.match(
    itemBonusContext.tierTotalsForRange(lateRiftSource, lateRiftXp, 1, 80)[0].amountText,
    /^\d(?:\.\d{1,2})?e\d+$/,
    'rift totals use the same engineering notation as prices'
);
const [lateRiftTierGroup] = itemBonusContext.getTierGroups({
    src: lateRiftSource,
    bonuses: [lateRiftXp]
});
assert.equal(
    lateRiftTierGroup.tabs[0].rows.at(-1).valText,
    '+9.66e22',
    'rift level values in the popover use the same engineering notation as prices'
);

assert.deepEqual(
    itemBonusContext.tierFormulaSections({ tiers_formula: { label_prefix: 'Level' } }, sandsPerHour),
    [],
    'tier formula sections are hidden unless enabled by JSON'
);

const [formulaSection] = itemBonusContext.tierFormulaSections(
    { tiers_formula: { label_prefix: 'Level' } },
    { ...sandsPerHour, show_tier_formula: true }
);
assert.deepEqual(
    formulaSection.costs.map(cost => [cost.label, cost.expression]),
    [
        ['Formula', '3750 * 1.1^(Level - 1)']
    ],
    'tier formula sections contain only formula rows'
);
assert.match(
    formulaSection.costs[0].expressionHtml,
    /price-breakdown-formula-math/,
    'tier formula expression is formatted by the shared formula renderer'
);
assert.equal(
    formulaSection.costs.some(cost => cost.label === 'Range'),
    false,
    'tier formula tab does not duplicate the value range'
);

const tierEntry = {
    src: {
        id: 'hourglass_sands_of_time_rift',
        tiers_formula: { label_prefix: 'Level' },
        bonuses: [{ ...sandsPerHour, show_tier_formula: true }]
    },
    bonuses: [{ ...sandsPerHour, show_tier_formula: true }]
};
let [tierGroup] = itemBonusContext.getTierGroups(tierEntry);
assert.deepEqual(
    tierGroup.tabs.map(tab => [tab.label, tab.kind]),
    [
        ['Levels', 'levels'],
        ['Formula', 'formula']
    ],
    'tier popover exposes Formula as a normal tab when JSON enables it'
);
assert.equal(tierGroup.activeTab.label, 'Levels', 'tier popover opens on levels by default');

itemBonusContext.setActiveTierTab(tierEntry, tierEntry.bonuses[0], 'Formula');
[tierGroup] = itemBonusContext.getTierGroups(tierEntry);
assert.equal(tierGroup.activeTab.kind, 'formula', 'tier popover can switch to formula tab through existing tab state');

const previousTierPopoverColThreshold = itemBonusContext.tierPopoverColThreshold;
itemBonusContext.tierPopoverColThreshold = 3;
assert.equal(
    itemBonusContext.tierPopoverUsesTwoCol(tierEntry),
    true,
    'tier popover wide state is based on group data instead of active tab DOM'
);
itemBonusContext.tierPopoverColThreshold = previousTierPopoverColThreshold;

const xpTierEntry = {
    src: {
        id: 'hourglass_sands_of_time_rift',
        tiers_formula: { label_prefix: 'Level' },
        bonuses: [xpRequired]
    },
    bonuses: [xpRequired]
};
const [xpTierGroup] = itemBonusContext.getTierGroups(xpTierEntry);
assert.deepEqual(
    xpTierGroup.tabs.map(tab => [tab.label, tab.kind]),
    [
        ['Levels', 'levels'],
        ['Totals', 'totals'],
        ['Formula', 'formula']
    ],
    'rift XP required exposes Totals through the existing tier tab system'
);
assert.deepEqual(
    itemBonusContext.tierTotalsForRange(xpTierEntry.src, xpRequired, 1, 3).map(cost => [cost.label, cost.amount]),
    [['XP Required', 993]],
    'rift XP required totals sum the per-level formula values over the selected range'
);

assert.equal(
    bonusMethods._applyFormula({ ...curioPrice.tiers_formula, max_tier: 1 }, 1),
    100,
    'curio shop price starts at 100 on purchase 1'
);
assert.ok(
    Math.abs(bonusMethods._applyFormula({ ...curioPrice.tiers_formula, max_tier: 3 }, 1) - 169) < 1e-9,
    'curio shop price grows by 1.3 per purchase'
);

const curioTierEntry = {
    src: {
        id: 'hourglass_shop_curio',
        tiers_formula: { label_prefix: 'Purchase' },
        bonuses: [curioPrice]
    },
    bonuses: [curioPrice]
};
const [curioTierGroup] = itemBonusContext.getTierGroups(curioTierEntry);
assert.deepEqual(
    curioTierGroup.tabs.map(tab => [tab.label, tab.kind]),
    [
        ['Levels', 'levels'],
        ['Totals', 'totals'],
        ['Formula', 'formula']
    ],
    'curio shop price exposes Levels, Totals, and Formula through the existing tier tab system'
);
assert.deepEqual(
    itemBonusContext.tierFormulaSections(curioTierEntry.src, curioPrice)[0].costs.map(cost => [cost.label, cost.expression]),
    [
        ['Formula', '100 * 1.3^(Purchase - 1)']
    ],
    'curio shop price formula is rendered with purchase labels'
);
assert.deepEqual(
    itemBonusContext.tierTotalsForRange(curioTierEntry.src, curioPrice, 1, 3).map(cost => [cost.label, cost.amount]),
    [['Curio Price', 399]],
    'curio shop totals sum purchase prices over the selected range'
);
assert.equal(
    itemBonusContext.tierTotalsForRange(curioTierEntry.src, curioPrice, 1, 3)[0].image,
    'images/hourglass/shop_curio.png?v=34903098e9',
    'curio shop totals use the bonus image when JSON provides one'
);

setLocale('ru');
try {
    const source = { ...curioShop, _file_tiers_formula: hourglass.tiers_formula };
    const price = source.bonuses[0];
    const [group] = itemBonusContext.getTierGroups({ src: source, bonuses: [price] });
    assert.equal(group.rows[0].label, expectedRu.bonusFormulatest1);
    assert.match(group.rows.at(-1).valText, /^\+1\s060,45$/);
    assert.equal(group.totalsConfig.title, expectedRu.bonusFormulatest2);
    assert.equal(group.totalsConfig.note, expectedRu.bonusFormulatest3);
    assert.match(itemBonusContext.tierTotalsForRange(source, price, 1, 10)[0].amountText, /^4\s261,95$/);
    const [{ costs: [formula] }] = group.formulaSections;
    assert.match(formula.expressionHtml, expectedRu.bonusFormulatest4);
    assert.match(formula.expressionHtml, />1[.]29999995</);

    const rift = hourglass.bonuses.find(entry => entry.id === 'hourglass_merge_rift');
    const riftSource = { ...rift, _file_tiers_formula: hourglass.tiers_formula };
    for (const bonus of rift.bonuses.slice(0, 2)) {
        const [{ costs: [riftFormula] }] = itemBonusContext.tierFormulaSections(riftSource, bonus);
        assert.equal(riftFormula.expression, expectedRu.bonusFormulatest5);
    }
    const stepped = { ...rift.bonuses[0], tiers_formula: { type: 'linear', label_prefix: 'Tier', coeff: 2, step: 3, max_tier: 10 } };
    assert.equal(itemBonusContext._formatItemFormula(riftSource, stepped), expectedRu.bonusFormulatest6);
} finally {
    setLocale('en');
}

console.log('bonuses/app/bonusFormula.test.mjs passed');
