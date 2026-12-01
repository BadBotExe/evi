import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fishingLandingChanceAtWeight } from '../../cards/app/fishingOdds.js';
import {
    fishWeightModel, fishingExperience, fishingFocus, fishingLimit, fishingMultiloot,
    fishingTalentModel, rollFishWeight, speciesLanding, trophyChance, trophyWeightBonus
} from './homepageFishingMath.js';

const { settings } = JSON.parse(readFileSync(new URL('../../cards/cards.json', import.meta.url), 'utf8')).fishing;

const progression = JSON.parse(readFileSync(new URL('../../bonuses/sources/progression.json', import.meta.url), 'utf8'));
const talents = fishingTalentModel(progression);

test('trophy weight bonuses join at each record boundary', () => {
    assert.deepEqual([0, 1, 1.5, 2, 12, 24, 36, 40].map(trophyWeightBonus), [0, 0, 20, 40, 460, 980, 1500, 1500]);
});

test('weight is clamped before the shared Cards rounding is applied', () => {
    const fish = fishWeightModel(settings, 98.3, 2, 300, 0, 2);
    assert.equal(fish.center, 401.064);
    assert.equal(rollFishWeight(fish, -999).awarded, 4.9);
    assert.equal(rollFishWeight(fish, 999).awarded, 3540);
    assert.equal(trophyChance(fish, 12).boundary, 1175);
    assert.equal(trophyChance(fish, 37).probability, 0);
});

test('trophy odds account for the game rounding boundary and keep small probabilities', () => {
    const fish = fishWeightModel(settings, 1.9, 1, 0, 0, 0);
    const result = trophyChance(fish, 1);
    assert.ok(Math.abs(result.boundary - 1.85) < 1e-14);
    assert.ok(Math.abs(result.probability - 0.00043051028493897416) < 1e-15);
    assert.ok(trophyChance(fish, 12).probability > 0);
});

test('species landing odds use the Cards tension model and stacked weight modifiers', () => {
    const fish = fishWeightModel(settings, 3.8, 1.5, 100, 7.6, 2);
    const power = 650;
    const { guaranteedWeight, boundary, probability } = speciesLanding(settings, fish, power);
    assert.equal(guaranteedWeight, 6.5);
    assert.equal(boundary, 6.55);
    assert.equal(fishingLandingChanceAtWeight(settings, power, 6.5), 1);
    assert.equal(fishingLandingChanceAtWeight(settings, power, 6.6), 0);
    assert.ok(Math.abs(probability + trophyChance(fish, 6.6 / fish.base).probability - 1) < 1e-14);
    assert.ok(probability > 0 && probability < 1);
});

test('focus and minigame multiloot apply only in the relevant online conditions', () => {
    assert.deepEqual(fishingFocus(4.999, 2, talents), { stacks: 0, multiloot: 0, weightPercent: 0 });
    const timeline = [0, 5, 10, 15, 20, 25, 30].map(minutes => fishingFocus(minutes, 2, talents));
    assert.deepEqual(timeline.map(step => step.stacks), [0, 1, 2, 3, 4, 5, 6]);
    assert.deepEqual(timeline.map(step => step.multiloot), [0, 20, 40, 60, 80, 100, 120]);
    assert.deepEqual(timeline.map(step => step.weightPercent), [0, 2, 2, 2, 2, 2, 2]);
    assert.deepEqual(fishingFocus(5, 1, talents), { stacks: 1, multiloot: 10, weightPercent: 1 });
    assert.deepEqual(fishingFocus(29.999, 2, talents), { stacks: 5, multiloot: 100, weightPercent: 2 });
    assert.deepEqual(fishingFocus(90, 2, talents), { stacks: 6, multiloot: 120, weightPercent: 2 });
    assert.deepEqual(fishingFocus(30, 2, talents), { stacks: 6, multiloot: 120, weightPercent: 2 });
    const base = { bonus: 50, minutes: 30, talents: 2, firstRank: 4, fourthRank: 2, weight: 5 };
    assert.deepEqual(fishingMultiloot({ ...base, online: true, manual: true }, talents),
        { total: 200, guaranteed: 3, extra: 0, averageWeight: 15 });
    assert.equal(fishingMultiloot({ ...base, online: true }, talents).total, 170);
    assert.equal(fishingMultiloot({ ...base, online: false, manual: true }, talents).total, 50);
});

test('manual cap expires the oldest buckets and XP uses total awarded weight', () => {
    assert.deepEqual(fishingLimit([80, 0, 0, 0, 0, 100], 7),
        { used: 180, limit: 180, available: 0, restored: 100, seconds: 180 });
    assert.equal(fishingLimit([180, 0, 0, 0, 0, 0], 9).seconds, 3060);
    assert.equal(fishingLimit([179, 0, 0, 0, 0, 0], 0).available, 1);
    assert.deepEqual(fishingLimit([170, 0, 0, 0, 10, 5], 7),
        { used: 185, limit: 180, available: 0, restored: 10, seconds: 780 });
    assert.equal(fishingExperience(10, 15, 30), 145);
});
