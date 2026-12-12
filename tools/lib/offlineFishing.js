import { fishingDropRows } from '../../cards/app/fishingOdds.js?v=679b3b36f2';
import { fishingUnitsToKg } from '../../bonuses/lib/utils.js?v=29d356a9d8';
import { fishWeightModel, rollFishWeight } from '../../shell/routes/homepageFishingMath.js?v=a9a5f61f7f';

const OFFLINE_CYCLE_SECONDS = 45;
const OFFLINE_SLOWDOWN = 1.5;
const OFFLINE_TAPS_PER_SECOND = 6;
const MAX_FISHING_CHART_POINTS = 5000;
const HOURLY_CHART_DAYS = 10;
const FISHING_CAST_BATCH = 65_536;

export function offlineCastsPerHour(speed, efficiency) {
    return 3600 / OFFLINE_CYCLE_SECONDS * (1 + speed / 100) * efficiency / 100;
}

export function offlineLandingChance(settings, power, weight) {
    if (power <= 0) return 0;
    const hp = weight * settings.hpPerKg;
    if (power >= hp) return 1;
    const { startingTension, tensionLimit, pullCount, pullSpread } = settings;
    const needed = (1 - startingTension) * tensionLimit * OFFLINE_SLOWDOWN / OFFLINE_TAPS_PER_SECOND * hp / power;
    return Math.max(0, Math.min(1, (pullCount * (1 + pullSpread) - needed) / (2 * pullCount * pullSpread)));
}

export function offlinePondDrops(fishing, pondId, dr, cardItem = pondId) {
    const pond = fishing.ponds[pondId];
    if (!pond) return [];
    const drops = [...Object.keys(pond.fish), cardItem].map(item => ({ item }));
    return fishingDropRows(fishing.settings, pond, cardItem, drops, dr)
        .map(row => ({ id: row.item, base: row.fishKg, chance: row.rollChance }));
}

export function offlineFishingPlan(fishing, values) {
    const { settings, weightByDifficulty } = fishing;
    const difficulty = weightByDifficulty[values.difficulty];
    const drops = offlinePondDrops(fishing, values.pond, values.dr, values.cardItem);
    const fishDrops = drops.filter(drop => drop.base !== undefined);
    const fish = fishDrops.map(({ id, base, chance }, index) => {
        const record = values.records[index];
        const model = fishWeightModel(settings, base, difficulty, values.weight, record, 0);
        return { id, record, model, chance };
    });
    const rate = offlineCastsPerHour(values.speed, values.efficiency);
    const casts = Math.floor(values.days * 24 * rate);
    const items = drops.filter(drop => drop.base === undefined)
        .map(({ id, chance }) => ({ id, expectedCount: casts * chance }));
    const hourly = Math.ceil(Math.min(values.days, HOURLY_CHART_DAYS) * 24);
    const daily = Math.ceil(Math.max(0, values.days - HOURLY_CHART_DAYS));
    const count = hourly + daily;
    const checkpoints = Number.isFinite(count) && count >= 0 && count < MAX_FISHING_CHART_POINTS
        ? Array.from({ length: count + 1 }, (_, index) => {
            const day = index === count ? values.days : index <= hourly ? index / 24 : HOURLY_CHART_DAYS + index - hourly;
            return { day, casts: Math.min(casts, Math.floor(day * 24 * rate)) };
        })
        : [];
    return { settings, values, difficulty, rate, casts, checkpoints, fish, items };
}

function fishingRandom(seed) {
    let spare;
    function uniform() {
        seed = (seed + 0x6D2B79F5) | 0;
        let value = Math.imul(seed ^ seed >>> 15, seed | 1);
        value ^= value + Math.imul(value ^ value >>> 7, value | 61);
        return ((value ^ value >>> 14) >>> 0) / 4294967296;
    }
    return {
        uniform,
        normal() {
            if (spare !== undefined) {
                const value = spare;
                spare = undefined;
                return value;
            }
            const radius = Math.sqrt(-2 * Math.log(1 - uniform()));
            const angle = 2 * Math.PI * uniform();
            spare = Math.max(-7.03449, Math.min(7.03449, radius * Math.sin(angle)));
            return Math.max(-7.03449, Math.min(7.03449, radius * Math.cos(angle)));
        }
    };
}

export async function offlineFishingRun(plan, seed, pause) {
    const { fish, values, settings, checkpoints } = plan;
    const rng = fishingRandom(seed);
    const records = fish.map(entry => entry.record);
    const models = fish.map(entry => ({ ...entry.model }));
    const totals = [0, 0];
    const copies = 1 + Math.floor(values.multiloot / 100);
    const extra = (values.multiloot % 100) / 100;
    const landing = new Map();
    const fishChance = fish[0].chance + fish[1].chance;
    let cast = 0;
    let nextPause = FISHING_CAST_BATCH;
    const history = [];
    for (const checkpoint of checkpoints) {
        for (; cast < checkpoint.casts && values.power > 0; cast++) {
            if (pause && cast === nextPause) {
                if (!await pause()) return null;
                nextPause += FISHING_CAST_BATCH;
            }
            const bite = rng.uniform();
            if (bite >= fishChance) continue;
            const index = Number(bite >= fish[0].chance);
            const model = models[index];
            const { awarded } = rollFishWeight(model, rng.normal());
            if (!landing.has(awarded)) landing.set(awarded, offlineLandingChance(settings, values.power, awarded));
            const chance = landing.get(awarded);
            if (!chance || (chance < 1 && rng.uniform() >= chance)) continue;
            totals[index] += Math.round(awarded * 10) * (copies + Number(extra > 0 && rng.uniform() < extra));
            if (awarded > records[index]) {
                records[index] = awarded;
                model.center = fishWeightModel(settings, model.base, plan.difficulty,
                    values.weight, awarded, 0).center;
            }
        }
        history.push([...records]);
    }
    return { totals: totals.map(fishingUnitsToKg), history };
}

export function fishingPercentiles(values) {
    const ordered = [...values].sort((a, b) => a - b);
    return [0.1, 0.5, 0.9].map(p => ordered[Math.ceil(p * ordered.length) - 1]);
}
