import assert from 'node:assert/strict';
import { test } from 'node:test';
import { petReferenceMethods } from './petReference.js';

test('pet sacrifice tables use the December tier bases from T0 to T6', () => {
    const tables = petReferenceMethods.buildPetSacrificeTables();
    assert.deepEqual(tables.map(table => table.tabLabel), ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6']);
    assert.deepEqual(tables.map(table => Number(table.splitTables[0].rows[0].value)),
        [51, 101, 151, 251, 401, 601, 851]);
    assert.deepEqual(tables.map(table => Number(table.splitTables[1].rows.at(-1).value)),
        [100, 150, 200, 300, 450, 650, 900]);
});

test('pet reference presents the same base table for sacrifice and salvage', () => {
    const app = { ...petReferenceMethods, _formatFormulaExpressionHtml: expression => expression };
    const { actions } = app.petReferencePanel();
    const sacrifice = actions.find(action => action.id === 'sacrifice');
    const [formula, bases] = sacrifice.formulaSections[0].costs;
    assert.match(sacrifice.description, /same amount in Pet Dust/);
    assert.equal(formula.expression, '(Tier Base + Level) * Slyme Feeding Multiplier');
    assert.equal(bases.expression, '50, 100, 150, 250, 400, 600, 850');
});
