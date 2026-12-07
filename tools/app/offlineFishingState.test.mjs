import assert from 'node:assert/strict';
import { test } from 'node:test';
import { persistOfflineFishingInputs, restoreOfflineFishingInputs } from './offlineFishingState.js';

test('offline fishing restores empty fields, zeroes, and values entered without calculating', () => {
    const values = new Map();
    const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
    const empty = restoreOfflineFishingInputs(storage);
    assert.ok(Object.values(empty).every(value => value === ''));
    const inputs = {
        ...empty, pond: 'pond_shallows', difficulty: 'nightmare',
        days: 12.5, power: 25000, efficiency: 150, dr: 0, primaryRecord: 10.8
    };
    persistOfflineFishingInputs(inputs, storage);
    assert.deepEqual(restoreOfflineFishingInputs(storage), inputs);
    persistOfflineFishingInputs({ ...inputs, primaryRecord: '' }, storage);
    assert.equal(restoreOfflineFishingInputs(storage).primaryRecord, '');
});

test('invalid saved numbers leave the matching offline fishing fields empty', () => {
    const inputs = restoreOfflineFishingInputs({ getItem: () => 'days=-1&power=NaN&speed=Infinity&dr=0' });
    assert.deepEqual([inputs.days, inputs.power, inputs.speed, inputs.dr], ['', '', '', 0]);
});
