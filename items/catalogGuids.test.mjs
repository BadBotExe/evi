import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const items = JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8'));

test('catalog item IDs and recorded game GUIDs are unique', () => {
    const ids = new Set();
    const guids = new Set();
    for (const { id, guid } of items) {
        assert.ok(!ids.has(id), 'Duplicate item ID: ' + id);
        ids.add(id);
        if (!guid) continue;
        assert.match(guid, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
        const normalized = guid.toLowerCase();
        assert.ok(!guids.has(normalized), 'Duplicate game GUID for ' + id);
        guids.add(normalized);
    }
});


test('Christmas 2026 rewards and shop acquisitions preserve their separate identities', () => {
    const byId = new Map(items.map(item => [item.id, item]));
    const eventReward = { ref: 'event_reward', during_refs: ['christmas2_event'] };
    const manualReward = { ...eventReward, manual: true };
    const eventShop = { ref: 'event_shop', during_refs: ['christmas2_event'] };
    for (const id of ['moon_pearl', 'captive_sun', 'void_knot', 'abyssal_heart']) {
        assert.deepEqual(byId.get(id).source_refs, [manualReward]);
    }
    assert.deepEqual(byId.get('pet_rolf').source_refs, [eventShop, manualReward]);
    assert.deepEqual(byId.get('xmas_2026_helmet').source_refs, [eventReward]);
    assert.equal(byId.get('xmas_2026_helmet').guid, 'e7ed11a2-14a3-4b03-8ad7-4685205902ce');
    assert.equal(byId.get('xmas_helmet').guid, '7505d2ba-8d4f-405f-951e-921746ad98d3');
    assert.ok(byId.get('xmas_helmet').source_refs.includes('monthly_rewards_2612'));
    assert.ok(!items.some(item => item.guid === '3ec05da9-df3a-476f-996e-5bd1c3025d1a'));
});
