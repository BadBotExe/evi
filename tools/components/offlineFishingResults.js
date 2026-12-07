import { fishingUnitsToKg, formatFixedNumber } from '../../bonuses/lib/utils.js?v=29d356a9d8';
import { fishingWeightUnits } from '../../cards/app/fishingOdds.js?v=483d1c7554';
import { gameTerm, translateLabel } from '../../i18n/locale.js?v=b19221c185';
import { copy, plot } from '../../shell/routes/homepageFishingResults.js?v=1b481ffc74';
import { fishingPercentiles } from '../lib/offlineFishing.js?v=c020a11103';

export const recordPlotBounds = { width: 350, left: 52, right: 324 };
const { width, left, right } = recordPlotBounds;
const plotTop = 34;
const plotBottom = 169;
const plotHeight = 221;

export function formatFishingWeight(value) {
    return translateLabel('{0} kg', [formatFixedNumber(value, { maximumFractionDigits: 1, wholeNumberFrom: Infinity })]);
}

export function formatFishingChance(chance) {
    return formatFixedNumber(chance * 100) + '%';
}

export function formatFishingTime(days) {
    const minutes = Math.round(days * 24 * 60);
    const units = [
        [Math.floor(minutes / 1440), '{0} d'],
        [Math.floor(minutes / 60) % 24, '{0} h'],
        [minutes % 60, '{0} min']
    ];
    return units.filter(([value]) => value > 0).map(([value, unit]) =>
        translateLabel(unit, [formatFixedNumber(value)])).join(' ') || translateLabel('{0} h', [0]);
}

export function nearestRecordPoint(points, day) {
    return points.reduce((nearest, point, index) =>
        Math.abs(point.day - day) < Math.abs(points[nearest].day - day) ? index : nearest, 0);
}

export function offlineRecordPlot(plan, runs, index, name) {
    const { checkpoints } = plan;
    const duration = plan.values.days;
    const records = checkpoints.map((_, point) => fishingPercentiles(runs.map(run => run.history[point][index])));
    const gameWeightLimit = fishingUnitsToKg(fishingWeightUnits(plan.fish[index].model.max));
    const highestRecord = records.at(-1)[2];
    const rawStep = (highestRecord ? highestRecord * 1.1 : 1) / 4;
    const order = 10 ** Math.floor(Math.log10(rawStep));
    const interval = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(value => value >= rawStep / order) * order;
    const max = interval * 4;
    const x = step => left + (right - left) * (duration ? checkpoints[step].day / duration : 0);
    const y = weight => plotBottom - (plotBottom - plotTop) * weight / max;
    const points = (column, reverse = false) => {
        const path = records.map((row, i) => `${x(i)} ${y(row[column])}`);
        return (reverse ? path.reverse() : path).join(' L');
    };
    const medianPath = records.map((row, i) => i ? `H${x(i)} V${y(row[1])}` : `M${x(i)} ${y(row[1])}`).join(' ');
    const weightTicks = Array.from({ length: 5 }, (_, i) => i * interval);
    const shapes = [
        ...weightTicks.slice(1).map(weight => ['path', '', '--muted', .65, .32, '', `M${left} ${y(weight)} H${right}`]),
        ['path', '--guide-positive', '', '', .18, '', `M${points(2)} L${points(0, true)} Z`],
        ['path', '', '--muted', .65, '', '', `M${left} ${plotTop} V${plotBottom} H${right}`],
        ['path', '', '--guide-positive', 1, '', '', medianPath]
    ];
    if (gameWeightLimit < max) {
        shapes.push(['path', '', '--gold-lt', 1, '', '4 3', `M${left} ${y(gameWeightLimit)} H${right}`]);
    }
    const labels = [
        [left, 22, copy('Weight, kg', 'Вес, кг')],
        ...weightTicks.map(weight => [left / 2, y(weight) + 6, formatFixedNumber(weight)]),
        ...[0, 0.5, 1].map(fraction => [
            left + (right - left) * fraction, 190, formatFishingTime(duration * fraction)
        ]),
        [(left + right) / 2, 211, copy('Fishing time', 'Время рыбалки')]
    ];
    const caption = copy('Trophy record growth', 'Рост трофейного рекорда');
    return {
        markup: `<h4 class="ui-guide-heading">${caption}</h4>` + plot(shapes, width, plotHeight, labels, caption + ' · ' + name),
        limitLabel: translateLabel('Game weight limit: {0}', [formatFishingWeight(gameWeightLimit)]),
        duration,
        records: records.map((values, i) => ({
            day: checkpoints[i].day,
            low: values[0], median: values[1], high: values[2],
            chartX: 100 * x(i) / width, chartY: 100 * y(values[1]) / plotHeight
        }))
    };
}

export function offlineFishingResults(plan, runs, data) {
    const median = values => fishingPercentiles(values)[1];
    const fish = plan.fish.map(({ id, chance }, i) => {
        const item = data.items.get(id);
        return {
            id, name: gameTerm('item', id, item?.name ?? id), image: item?.image,
            chance: formatFishingChance(chance),
            catchWeight: formatFishingWeight(median(runs.map(run => run.totals[i]))),
            record: formatFishingWeight(median(runs.map(run => run.history.at(-1)[i])))
        };
    });
    const items = plan.items.map(({ id, expectedCount }) => {
        const item = data.items.get(id);
        return {
            id, name: gameTerm('item', id, item?.name ?? id), image: item?.image,
            count: formatFixedNumber(expectedCount, { maximumFractionDigits: 6 })
        };
    });
    if (!items.some(({ id }) => id.startsWith('recipe_'))) {
        items.push({ id: 'recipe', name: translateLabel('Recipe'), count: formatFixedNumber(0) });
    }
    return {
        fish, items,
        totalWeight: formatFishingWeight(median(runs.map(run => run.totals[0] + run.totals[1]))),
        summary: `${formatFixedNumber(plan.rate)} ${copy('casts/hour', 'забросов в час')} · ${formatFixedNumber(runs.length)} ${copy('simulations', 'прогонов')}`
    };
}
