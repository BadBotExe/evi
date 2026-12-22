import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { bonusMethods } from './bonuses.js';
import { displayMethods } from './display.js';
import { itemBonusMethods } from './ItemBonus.js';

test('pet popover ranges progress toward the best value for each bonus', () => {
    const data = JSON.parse(readFileSync(new URL('../bonuses.json', import.meta.url), 'utf8'));
    const pets = JSON.parse(readFileSync(new URL('../sources/pets.json', import.meta.url), 'utf8'));
    const armor = pets.bonuses.find(source => source.id === 'pets_animated_armor');
    const source = {
        ...armor,
        pet_progression: pets.pet_progression,
        bonuses: armor.bonuses.flatMap(entry => pets.bonus_refs[entry.$ref.split('/').at(-1)])
    };
    const app = { ...bonusMethods, ...displayMethods, ...itemBonusMethods, data };
    const rows = app.popoverBonuses(source);
    assert.deepEqual(rows.slice(2).map(row => [row.bonus, row._display.text]), [
        ['respawn_time', '+0% -> -8%'],
        ['offline_gains', '+0% -> +8%']
    ]);
});


test('catalog item display mode is independent of the active bonuses view', () => {
    const source = { bonuses: [{ bonus: 'attack', scales_with: 'str' }] };
    const app = {
        ...itemBonusMethods,
        viewMode: 'bonus',
        itemBonusDisplay: (_source, _bonus, viewMode) => ({ viewMode })
    };
    assert.equal(app.itemBonusUsesFormula(source, source.bonuses[0]), false);
    assert.equal(app.itemBonusUsesFormula(source, source.bonuses[0], 'item'), true);
    assert.equal(app.popoverBonuses(source, 'item')[0]._display.viewMode, 'item');
    assert.equal(app.popoverBonuses(source)[0]._display.viewMode, 'bonus');
    assert.equal(app.viewMode, 'bonus');
});
