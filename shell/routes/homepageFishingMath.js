import { fishingLandingChanceAtWeight, fishingWeightUnits, guaranteedFishingWeight } from '../../cards/app/fishingOdds.js?v=8fc42548a0';
import { fishingUnitsToKg } from '../../bonuses/lib/utils.js?v=29d356a9d8';

export function trophyWeightBonus(ratio) {
    if (ratio <= 1) return 0;
    if (ratio <= 2) return 40 * (ratio - 1);
    if (ratio <= 12) return 42 * ratio - 44;
    if (ratio < 36) return (130 * ratio - 180) / 3;
    return 1500;
}

export function fishingTalentModel(progression) {
    const nodes = id => progression.bonuses.find(source => source.id === id).bonuses.map(node => node.tiers_formula);
    return {
        focus: nodes('progression_fishing_focus'),
        manual: nodes('progression_fishing_manual_multiloot')
    };
}

export const FISHING_FOCUS_INTERVAL_SECONDS = 300;
export const FISHING_FOCUS_MAX_STACKS = 6;
export const FISHING_MANUAL_LIMIT = 180;
export const FISHING_BUCKET_COUNT = 6;
export const FISHING_BUCKET_SECONDS = 600;

export function fishingFocus(minutes, talents, model) {
    const stacks = Math.min(FISHING_FOCUS_MAX_STACKS, Math.floor(minutes * 60 / FISHING_FOCUS_INTERVAL_SECONDS));
    const perStack = model.focus.slice(0, talents).reduce((sum, node) => sum + node.coeff, 0);
    return { stacks, multiloot: perStack * stacks, weightPercent: stacks ? talents : 0 };
}

export function fishWeightModel(settings, base, difficulty, weightBonus, record, focusPercent) {
    const trophy = trophyWeightBonus(record / base);
    const focus = 1 + focusPercent / 100;
    const center = base * settings.centerFactor * difficulty * focus * (1 + (weightBonus + trophy) / 100);
    return { base, trophy, focus, center, min: base * settings.minWeightRatio,
        max: base * settings.maxWeightRatio, spread: settings.weightSpread };
}

export function rollFishWeight(model, z) {
    const raw = model.center * Math.exp(model.spread * z);
    return { raw, awarded: fishingUnitsToKg(fishingWeightUnits(Math.min(model.max, Math.max(model.min, raw)))) };
}

function upperNormalTail(z) {
    // Use the convergent normal integral series centrally and the
    // incomplete gamma continued fraction for small tail probabilities.
    const x = Math.abs(z);
    if (x === Infinity) return z > 0 ? 0 : 1;
    let tail;
    if (x < Math.sqrt(3)) {
        let term = x;
        let sum = term;
        for (let k = 1; k < 100; k++) {
            term *= -x * x / (2 * k);
            const add = term / (2 * k + 1);
            sum += add;
            if (Math.abs(add) < Number.EPSILON) break;
        }
        tail = 0.5 - sum / Math.sqrt(2 * Math.PI);
    } else {
        const y = x * x / 2;
        let b = y + 0.5;
        let c = 1e300;
        let d = 1 / b;
        let fraction = d;
        for (let k = 1; k <= 200; k++) {
            const a = -k * (k - 0.5);
            b += 2;
            d = 1 / (a * d + b);
            c = b + a / c;
            const change = c * d;
            fraction *= change;
            if (Math.abs(change - 1) < 4 * Number.EPSILON) break;
        }
        tail = Math.exp(-y) * Math.sqrt(y / Math.PI) * fraction / 2;
    }
    return z < 0 ? 1 - tail : tail;
}

export function trophyChance(model, tier) {
    const threshold = model.base * tier;
    return { threshold, ...chanceAtWeight(model, threshold) };
}

function chanceAtWeight(model, threshold) {
    const minAward = fishingUnitsToKg(fishingWeightUnits(model.min));
    const maxAward = fishingUnitsToKg(fishingWeightUnits(model.max));
    const step = threshold <= 100 ? 1 : threshold <= 1000 ? 10 : 100;
    const boundary = (2 * Math.ceil(threshold * 10 / step - 1e-10) - 1) * step / 20;
    const z = Math.log(boundary / model.center) / model.spread;
    if (threshold <= minAward) return { boundary, probability: 1, below: 0 };
    if (threshold > maxAward) return { boundary, probability: 0, below: 1 };
    return { boundary, probability: upperNormalTail(z), below: upperNormalTail(-z) };
}

function nextRoundedWeight(weight) {
    const incrementInTenths = weight < 100 ? 1 : weight < 1000 ? 10 : 100;
    return (Math.round(weight * 10) + incrementInTenths) / 10;
}

export function speciesLanding(settings, model, power) {
    const guaranteedWeight = guaranteedFishingWeight(settings, power);
    const grid = guaranteedWeight < 100 ? 0.1 : guaranteedWeight < 1000 ? 1 : 10;
    const lastGuaranteed = Math.floor(guaranteedWeight / grid + 1e-10) * grid;
    const firstAbove = nextRoundedWeight(lastGuaranteed);
    const above = chanceAtWeight(model, firstAbove);
    let probability = above.below;
    // Future tension settings can allow additional outcomes above the guaranteed weight.
    const max = fishingUnitsToKg(fishingWeightUnits(model.max));
    for (let weight = firstAbove; weight <= max;) {
        const chance = fishingLandingChanceAtWeight(settings, power, weight);
        if (!chance) break;
        const next = nextRoundedWeight(weight);
        probability += chance * (chanceAtWeight(model, weight).probability - chanceAtWeight(model, next).probability);
        weight = next;
    }
    return { guaranteedWeight, boundary: above.boundary, probability: Math.max(0, Math.min(1, probability)) };
}

export function fishingMultiloot({ bonus, online, manual, minutes, talents, firstRank, fourthRank, weight }, model) {
    const focus = online ? fishingFocus(minutes, talents, model).multiloot : 0;
    const minigame = online && manual ? model.manual[0].coeff * firstRank + model.manual[1].coeff * fourthRank : 0;
    const total = bonus + focus + minigame;
    return { total, guaranteed: 1 + Math.floor(total / 100), extra: (total % 100) / 100,
        averageWeight: weight * (1 + total / 100) };
}

export function fishingLimit(buckets, elapsedMinutes) {
    const limit = FISHING_MANUAL_LIMIT;
    let remaining = buckets.reduce((sum, catches) => sum + catches, 0);
    const used = remaining;
    let expired = 0;
    while (remaining >= limit && expired < buckets.length) {
        remaining -= buckets[buckets.length - ++expired];
    }
    return { used, limit, available: Math.max(0, limit - used), restored: limit - remaining,
        seconds: expired ? Math.max(0, FISHING_BUCKET_SECONDS * expired - 60 * elapsedMinutes) : 0 };
}

export function fishingExperience(weight, allXp, fishingXp) {
    return 10 * weight * (1 + (allXp + fishingXp) / 100);
}
