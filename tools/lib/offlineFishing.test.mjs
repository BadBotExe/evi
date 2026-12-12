import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { offlineCastsPerHour, offlineFishingPlan, offlineFishingRun, offlinePondDrops } from './offlineFishing.js';

const { fishing } = JSON.parse(readFileSync(new URL('../../cards/cards.json', import.meta.url), 'utf8'));
const inputs = {
    pond: 'pond_shallows', difficulty: 'nightmare', days: 1, power: 25000,
    weight: 60, speed: 0, efficiency: 150, dr: 0, multiloot: 15, records: [0, 0]
};

test('DR redistributes bite chances between both species and AFK controls the cast rate', () => {
    const baseline = offlineFishingPlan(fishing, inputs);
    const boosted = offlineFishingPlan(fishing, { ...inputs, dr: 300 });
    assert.equal(offlineCastsPerHour(0, 150), 120);
    assert.equal(baseline.casts, 2880);
    assert.ok(boosted.fish[0].chance < baseline.fish[0].chance);
    assert.ok(boosted.fish[1].chance > baseline.fish[1].chance);
});

test('offline fishing uses the same drop pool for cards, recipes and boots', () => {
    const drops = dr => offlinePondDrops(fishing, 'river_shallows', dr, 'river_shallows_card');
    const base = drops(0);
    const items = Object.fromEntries(base.filter(row => row.base === undefined).map(row => [row.id, row.chance]));
    assert.deepEqual(items, { river_shallows_card: 0.0004, recipe_pier_2: 0.00002, pet_orange_bubbler: 0.000002, old_boot: 0.01 });
    const boosted = drops(300);
    assert.ok(boosted.filter(row => row.base === undefined).every(row => row.chance > items[row.id]));
    assert.ok(Math.abs(boosted.reduce((sum, row) => sum + row.chance, 0) - 1) < 1e-12);
    const plan = offlineFishingPlan(fishing, { ...inputs, pond: 'river_shallows', cardItem: 'river_shallows_card' });
    assert.deepEqual(plan.items.map(row => [row.id, Number(row.expectedCount.toFixed(4))]), [
        ['river_shallows_card', 1.152], ['recipe_pier_2', 0.0576], ['pet_orange_bubbler', 0.0058], ['old_boot', 28.8]
    ]);
});

test('offline fishing tracks both haul weights and progressive records over the given duration', async () => {
    const plan = offlineFishingPlan(fishing, inputs);
    const result = await offlineFishingRun(plan, 42);
    assert.ok(result.totals.every(total => total > 0));
    assert.deepEqual(result.history[0], [0, 0]);
    assert.ok(result.history.at(-1).every(record => record > 1));
    assert.ok(result.history.every((row, i) => row.every((record, j) => !i || record >= result.history[i - 1][j])));
    const noPower = await offlineFishingRun(offlineFishingPlan(fishing, { ...inputs, power: 0 }), 42);
    assert.deepEqual(noPower.totals, [0, 0]);
});

test('record history is hourly for ten days, daily afterward, and ends at the exact simulation duration', async () => {
    const plan = offlineFishingPlan(fishing, { ...inputs, days: 11.5 });
    assert.deepEqual(plan.checkpoints[1], { day: 1 / 24, casts: 120 });
    assert.deepEqual(plan.checkpoints.slice(239).map(point => point.day), [239 / 24, 10, 11, 11.5]);
    assert.equal(plan.checkpoints.at(-1).casts, plan.casts);
    const result = await offlineFishingRun(plan, 42);
    const finalOnly = await offlineFishingRun({ ...plan, checkpoints: [plan.checkpoints.at(-1)] }, 42);
    assert.deepEqual(result.totals, finalOnly.totals);
    assert.deepEqual(result.history.at(-1), finalOnly.history.at(-1));
});

test('a run above one million casts yields without changing the result and can be canceled', async () => {
    const plan = offlineFishingPlan(fishing, { ...inputs, days: 350 });
    assert.equal(plan.casts, 1_008_000);
    const baseline = await offlineFishingRun(plan, 42);
    let pauses = 0;
    const interrupted = await offlineFishingRun(plan, 42, async () => { pauses++; return true; });
    assert.ok(pauses > 0);
    assert.deepEqual(interrupted, baseline);
    assert.equal(await offlineFishingRun(plan, 42, async () => false), null);
});
