import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale, translateLabel } from '../../i18n/locale.js';
import { formulaMethods } from '../app/formula.js';
import { TotalsCalculator } from './TotalsCalculator.js';
import { PriceBreakdownPopover } from './PriceBreakdownPopover.js';

test('price breakdown labels and rendered formula variables follow the site locale', () => {
    const formula = { ...formulaMethods, $label: translateLabel };
    const expression = '250 * (Tier + 1) + 0.8 * (Total invested Curio Coins)';
    const finite = { $label: translateLabel, totalsRangeMaxLevel: 50, displayConfig: { finiteMaxLevel: 50 } };
    const infinite = { ...finite, totalsRangeMaxLevel: 75, displayConfig: { finiteMaxLevel: null } };
    const { customTotalsSummary } = PriceBreakdownPopover.computed;
    try {
        setLocale('ru');
        assert.equal(translateLabel('Totals grouped by 50 levels.'), 'Итоги сгруппированы по уровням с шагом 50.');
        assert.match(translateLabel('Totals grouped by 25 levels.'), /25\.$/);
        assert.match(customTotalsSummary.call(finite), /Максимум - 50/);
        assert.equal(customTotalsSummary.call(infinite), 'Стоимость улучшений за выбранный диапазон уровней.');
        const localized = formula._formatFormulaExpressionHtml(expression);
        assert.match(localized, />Тир</);
        assert.match(localized, />Всего потрачено монет диковинок</);
        assert.match(formula._formatFormulaExpressionHtml('round(lvl + Level)'), />уровень</);
        assert.match(localized, /250/);
        assert.match(localized, /&times;/);
        setLocale('en');
        assert.equal(translateLabel('Totals grouped by 50 levels.'), 'Totals grouped by 50 levels.');
        assert.equal(customTotalsSummary.call(finite), 'Upgrade cost for the selected level range up to 50.');
        assert.match(formula._formatFormulaExpressionHtml(expression), /Total invested Curio Coins/);
    } finally {
        setLocale('en');
    }
});

test('manual totals exceed display limits only for uncapped upgrades', () => {
    const calculator = { ...TotalsCalculator.methods, maxLevel: null, initialLevel: 18 };
    calculator.resetRange();
    assert.equal(calculator.toLevel, 18);
    assert.equal(calculator.clampLevelInput(301), 301);
    calculator.maxLevel = 18;
    assert.equal(calculator.clampLevelInput(301), 18);
});
