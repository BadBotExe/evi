import { renderGuideSprite, stageHomepageImages } from '../ui/guideIcons.js?v=1f9ae0730e';
import { renderGuidePlot } from '../ui/guidePlots.js?v=7824861aa3';
import { gameTerm, translateLabel } from '../../i18n/locale.js?v=fd40c64119';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';
import { formatFixedNumber } from '../../bonuses/lib/utils.js?v=5f3b0e9795';
import { fishingDropRows, fishingLandingChanceAtWeight } from '../../cards/app/fishingOdds.js?v=3770d7c2a4';
import {
    FISHING_BUCKET_COUNT, FISHING_BUCKET_SECONDS, FISHING_FOCUS_INTERVAL_SECONDS, FISHING_FOCUS_MAX_STACKS,
    fishWeightModel, fishingExperience, fishingFocus, fishingLimit, fishingMultiloot,
    rollFishWeight, speciesLanding, trophyChance, trophyWeightBonus
} from './homepageFishingMath.js?v=e4267d9b1c';

const isRussian = () => localeState.current === 'ru';
export const copy = (en, ru) => isRussian() ? ru : en;
export const html = value => String(value).replace(/[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const fmt = value => formatFixedNumber(value, {
    maximumFractionDigits: 6, wholeNumberFrom: Infinity, groupSeparator: ''
}).replace('.', copy('.', ','));
const num = value => fmt(value).replace(',', '{,}');
const kg = value => fmt(value) + copy(' kg', ' кг');
const pct = value => fmt(100 * value) + '%';
const eq = tex => `<div class="ui-guide-formula"><span data-fishing-display data-fishing-tex="${html(tex)}"></span></div>`;
const big = value => `<p class="home-fishing-value ui-guide-value ui-guide-positive">${html(value)}</p>`;
const row = (columns, tag, numericColumns) => '<tr>' + columns.map((value, index) =>
    `<${tag}${numericColumns.includes(index) ? ' class="ui-numeric-cell"' : ''}>${value}</${tag}>`).join('') + '</tr>';
export function table(headers, rows, numericColumns = []) {
    return '<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact"><thead>' +
        row(headers, 'th', numericColumns) + '</thead><tbody>' +
        rows.map(values => row(values, 'td', numericColumns)).join('') + '</tbody></table>';
}

const colors = ['var(--guide-positive)', 'var(--link-accent)', 'var(--muted)'];
function bars(weights, palette = colors) {
    return '<div class="ui-bar-track home-fishing-bar">' + weights.map((probability, i) =>
        `<span style="width:${probability * 100}%;background:${palette[Math.min(i, palette.length - 1)]}" title="${pct(probability)}">${probability > .06 ? pct(probability) : ''}</span>`
    ).join('') + '</div>';
}

export function plot(shapes, width, height, labels = [], caption = copy('Fishing calculation chart', 'График расчёта рыбалки')) {
    return `<div class="ui-diagram-scroll"><div class="ui-diagram-canvas home-fishing-chart">
        ${renderGuidePlot(width, height, shapes, ` role="img" aria-label="${html(caption)}"`)}
        ${labels.map(([x, y, label]) => `<span class="ui-diagram-label home-fishing-chart-label" style="--diagram-x:${100 * x / width}%;--diagram-y:${100 * y / height}%">${label}</span>`).join('')}
        </div></div>`;
}

function weightCurve(model, threshold) {
    const { center, spread } = model;
    const axisMax = Math.max(center * 2, threshold * 1.1);
    const x = w => 25 + 300 * w / axisMax;
    const y = w => {
        if (!w) return 170;
        const ratio = w / center;
        return 170 - 130 * Math.exp(-(Math.log(ratio) ** 2) / (2 * spread ** 2)) / ratio / Math.exp(spread ** 2 / 2);
    };
    const curve = Array.from({ length: 201 }, (_, i) => axisMax * i / 200)
        .map(w => `L${x(w)} ${y(w)}`).join(' ');
    const labels = [[Math.min(300, x(threshold)), 15, kg(threshold)],
        ...[0, .25, .5, .75, 1].map(fraction => [x(axisMax * fraction), 190, fmt(axisMax * fraction)])];
    return plot([
        ['path', '--link-accent', '', '', .35, '', `M25 170 ${curve} L325 170 Z`],
        ['path', '', '--gold-lt', 1, '', '4 3', `M${x(threshold)} 20 V170`],
        ['path', '', '--muted', 1, '', '', 'M25 170 H325']
    ], 350, 210, labels);
}

export function biteRows(data, location, dropQuantity = 0) {
    const pond = data.fishing.ponds[location];
    const card = data.categories.find(category => category.id === 'fishing').cards.find(entry => entry.id === location);
    const fish = Object.keys(pond.fish).map(item => ({ item }));
    return fishingDropRows(data.fishing.settings, pond, card.item_id,
        [...fish, { item: card.item_id }], dropQuantity);
}

export function overviewBiteBars(data, dropQuantity) {
    const [primary, secondary, ...extra] = biteRows(data, 'river_shallows', dropQuantity);
    const values = [primary.rollChance, secondary.rollChance,
        extra.reduce((total, outcome) => total + outcome.rollChance, 0)];
    return values.map((chance, index) => {
        const label = formatFixedNumber(chance * 100, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
            .replace('.', copy('.', ','));
        return `<span style="width:${chance * 100}%;background:${colors[index]}" title="${label}%">${index === 2 ? '' : label + '%'}</span>`;
    }).join('');
}

export function itemName(data, id) {
    return gameTerm('item', id, data.items[id]?.name ?? id);
}

export function fishingItemLabel(data, id) {
    const image = data.items[id]?.image?.replace(/^\.\.\//, '/');
    return `<span class="ui-panel-with-icon ui-guide-info-row" data-fishing-item="${html(id)}">${image ? stageHomepageImages(renderGuideSprite(image)) : ''}<span>${html(itemName(data, id))}</span></span>`;
}

export function fishingSpecies(data) {
    const { ponds } = data.fishing;
    const locations = data.categories.find(category => category.id === 'fishing').cards
        .filter(card => Object.hasOwn(ponds, card.id))
        .sort((left, right) => ponds[left.id].act - ponds[right.id].act);
    return new Map(locations.flatMap(({ id }) => Object.entries(ponds[id].fish)));
}

function bites(data, fields) {
    const { location, D } = fields;
    const base = biteRows(data, location);
    const rows = biteRows(data, location, D);
    const q = rows.map(row => row.rollChance / rows[0].rollChance);
    const sum = q.reduce((total, coefficient) => total + coefficient, 0);
    const b0 = num(base[0].rollChance);
    const b1 = num(base[1].rollChance);
    const labels = rows.map(row => fishingItemLabel(data, row.item));
    return eq(`q_1=\\frac{${b1}(100+${num(D)})}{100\\cdot${b0}+${b1}\\cdot${num(D)}}=${num(q[1])}`) +
        table([copy('Outcome', 'Результат'), copy('Weight', 'Коэффициент')],
            labels.map((name, i) => [name, fmt(q[i])]).concat([[copy('Total', 'Сумма'), fmt(sum)]]), [1]) +
        eq(`P_1=\\frac{${num(q[1])}}{${num(sum)}}`) + big(pct(rows[1].rollChance)) +
        table([copy('Outcome', 'Результат'), 'MF 0', 'MF ' + fmt(D)],
            labels.map((name, i) => [name, pct(base[i].rollChance), pct(rows[i].rollChance)]), [1, 2]) +
        bars(base.map(row => row.rollChance)) + bars(rows.map(row => row.rollChance));
}

function trophyBonus(base, record) {
    const ratio = record / base;
    const bonus = trophyWeightBonus(ratio);
    const points = [0, 1, 2, 12, 36].map(r => `L${25 + r / 36 * 300} ${170 - trophyWeightBonus(r) / 1500 * 140}`).join(' ');
    const graph = plot([
        ['path', '', '--guide-positive', 2, '', '', `M25 170 ${points}`],
        ['circle', '--gold-lt', '', '', '', '', 25 + Math.min(36, ratio) / 36 * 300, 170 - bonus / 1500 * 140, 5]
    ], 350, 200);
    return eq(`r=\\frac{${num(record)}}{${num(base)}}=${num(ratio)}`) + big('+' + fmt(bonus) + '%') + graph +
        table([copy('Ratio', 'Отношение'), copy('Record, kg', 'Рекорд, кг'), copy('Bonus', 'Бонус')],
            [1, 1.5, 2, 5, 10, 12, 24, 36].map(r => [fmt(r), fmt(r * base), pct(trophyWeightBonus(r) / 100)]));
}

function fishWeight(model, fields, settings, difficulty) {
    const { base, center, focus, trophy } = model;
    const sample = [-2, -1, 0, 1, 2].map(z => {
        const { raw, awarded } = rollFishWeight(model, z);
        return [z, fmt(raw), fmt(awarded)];
    });
    const comparison = [0, 100, 200, 300, 500].map(bonus =>
        [bonus + '%', kg(fishWeightModel(settings, base, difficulty, bonus, fields.R, fields.focus).center)]);
    return eq(`C=${num(base)}\\cdot${num(settings.centerFactor)}\\cdot${num(difficulty)}\\cdot${num(focus)}
        \\left(1+\\frac{${num(fields.W)}+${num(trophy)}}{100}\\right)`) +
        big(kg(center)) + weightCurve(model, center) +
        table(['z', copy('Raw weight, kg', 'Сырой вес, кг'), copy('Awarded weight, kg', 'Итог, кг')], sample) +
        table([translateLabel('Fish Weight'), copy('Central weight', 'Центральный вес')], comparison);
}

function trophyOdds(model, fields, settings, difficulty) {
    const { threshold, boundary, probability } = trophyChance(model, fields.tier);
    const rows = [
        [copy('Base weight', 'Базовый вес'), kg(model.base)],
        [copy('Trophy bonus', 'Трофейный бонус'), pct(model.trophy / 100)],
        [copy('Central weight', 'Центральный вес'), kg(model.center)],
        [copy('Threshold', 'Порог'), kg(threshold)],
        [copy('Rounding boundary', 'Граница округления'), kg(boundary)]
    ];
    const comparison = [0, 2].map(ratio => {
        const record = ratio * model.base;
        const variant = fishWeightModel(settings, model.base, difficulty, fields.W, record, fields.focus);
        return [ratio ? kg(record) : '&lt;' + kg(model.base), pct(variant.trophy / 100), pct(trophyChance(variant, fields.tier).probability)];
    });
    const formula = probability === 0 || probability === 1 ? `P=${probability}`
        : `P=1-\\Phi\\left(\\frac{1}{${num(model.spread)}}\\ln\\frac{${num(boundary)}}{${num(model.center)}}\\right)`;
    return table([copy('Parameter', 'Параметр'), copy('Value', 'Значение')], rows) +
        eq(formula) + big(pct(probability)) + weightCurve(model, boundary) +
        table([copy('Record', 'Рекорд'), copy('Bonus', 'Бонус'), copy('Probability ', 'Вероятность ') + '★'.repeat([1, 1.5, 2, 12].indexOf(fields.tier) + 1)], comparison);
}

function fixedLanding(settings, { FP, w }) {
    const chance = weight => pct(fishingLandingChanceAtWeight(settings, FP, weight));
    const rate = settings.hpPerKg;
    return eq(`FP_{\\min}=${num(rate)}\\cdot${num(w)}=${num(rate * w)}`) + big(chance(w)) +
        eq(`w_{\\max}=\\frac{${num(FP)}}{${num(rate)}}=${num(FP / rate)}`) +
        table([copy('Weight', 'Вес'), copy('Required power', 'Требуемая сила'), copy('Chance', 'Шанс')],
            [5, 8, 10, 12, 15].map(weight => [kg(weight), fmt(rate * weight), chance(weight)]));
}

function variableLanding(settings, model, { FP }) {
    const { boundary, probability } = speciesLanding(settings, model, FP);
    const rows = [
        [copy('Trophy bonus', 'Трофейный бонус'), pct(model.trophy / 100)],
        [copy('Central weight', 'Центральный вес'), kg(model.center)],
        [copy('Maximum weight', 'Предельный вес'), kg(FP / settings.hpPerKg)],
        [copy('Rounding boundary', 'Граница округления'), kg(boundary)]
    ];
    const formula = probability === 0 || probability === 1 ? `P=${probability}`
        : `P=\\Phi\\left(\\frac{1}{${num(model.spread)}}\\ln\\frac{${num(boundary)}}{${num(model.center)}}\\right)`;
    return table([copy('Parameter', 'Параметр'), copy('Value', 'Значение')], rows) +
        eq(formula) + big(pct(probability)) + weightCurve(model, boundary) +
        bars([probability, 1 - probability], ['var(--guide-positive)', 'var(--guide-critical)']);
}

function multiloot(fields, talents) {
    const { total, guaranteed, extra, averageWeight } = fishingMultiloot({
        bonus: fields.R, online: fields.mode !== 2, manual: fields.manual, minutes: fields.minutes,
        talents: fields.n, firstRank: fields.r1, fourthRank: fields.r4, weight: fields.w
    }, talents);
    return big(copy('Multiloot ', 'Мультидроп ') + pct(total / 100)) +
        eq(`N=1+\\left\\lfloor\\frac{${num(total)}}{100}\\right\\rfloor=${num(guaranteed)}`) +
        table([copy('Fish', 'Рыб'), copy('Probability', 'Вероятность'), copy('Weight', 'Вес')],
            [[guaranteed, pct(1 - extra), kg(guaranteed * fields.w)], [guaranteed + 1, pct(extra), kg((guaranteed + 1) * fields.w)]]) +
        big(copy('Average catch: ', 'Средний улов: ') + kg(averageWeight)) +
        table([copy('Multiloot', 'Мультидроп'), copy('Guaranteed', 'Гарантировано'), copy('One extra', 'Ещё одна'), copy('Average weight', 'Средний вес')],
            [0, 50, 100, 150, 200, 250, 300, 500].map(bonus => {
                const expected = fishingMultiloot({ bonus, weight: fields.w });
                return [pct(bonus / 100), expected.guaranteed, pct(expected.extra), kg(expected.averageWeight)];
            }));
}

function focus({ minutes, n }, talents) {
    const { stacks, multiloot, weightPercent } = fishingFocus(minutes, n, talents);
    const intervalMinutes = FISHING_FOCUS_INTERVAL_SECONDS / 60;
    return eq(`S=\\min\\left(${FISHING_FOCUS_MAX_STACKS},\\left\\lfloor\\frac{${num(minutes * 60)}}{${FISHING_FOCUS_INTERVAL_SECONDS}}\\right\\rfloor\\right)=${stacks}`) +
        big(copy('Multiloot +', 'Мультидроп +') + fmt(multiloot) + copy('%; weight +', '%, вес +') + fmt(weightPercent) + '%') +
        table([copy('Minutes', 'Минуты'), copy('Stacks', 'Уровень'), copy('Multiloot', 'Мультидроп'), copy('Weight', 'Вес')],
            Array.from({ length: FISHING_FOCUS_MAX_STACKS + 1 }, (_, stack) => {
                const stepMinutes = stack * intervalMinutes;
                const step = fishingFocus(stepMinutes, n, talents);
                return [stepMinutes, step.stacks, pct(step.multiloot / 100), pct(step.weightPercent / 100)];
            })) +
        table([copy('Talents', 'Навыки'), copy('Max Multiloot', 'Макс. мультидроп'), copy('Weight', 'Вес')],
            [0, 1, 2].map(talent => {
                const maximum = fishingFocus(FISHING_FOCUS_MAX_STACKS * intervalMinutes, talent, talents);
                return [talent, pct(maximum.multiloot / 100), pct(maximum.weightPercent / 100)];
            }));
}

function limit(fields) {
    const buckets = Array.from({ length: FISHING_BUCKET_COUNT }, (_, index) => Math.floor(fields['b' + index]));
    const { used, limit, seconds, restored } = fishingLimit(buckets, Math.min(FISHING_BUCKET_SECONDS / 60, fields.e));
    const fraction = Math.min(1, used / limit);
    return big(fmt(used) + '/' + fmt(limit)) + bars([fraction, 1 - fraction], ['var(--guide-positive)', 'var(--guide-critical)']) +
        eq(`T=${num(seconds)}\\,\\mathrm{s}`) + big(copy('Wait: ', 'Ожидание: ') + fmt(seconds / 60) + copy(' min', ' мин')) +
        '<p>' + copy('Available after recovery: ', 'Доступно после восстановления: ') + fmt(restored) + '</p>';
}

function xp({ Q, A, F }) {
    return eq(`XP=10\\cdot${num(Q)}\\left(1+\\frac{${num(A)}+${num(F)}}{100}\\right)`) +
        big(fmt(fishingExperience(Q, A, F)) + ' XP');
}

export function calculate(id, fields, data, species, talents) {
    if (id === '1') return bites(data, fields);
    if (id === '6') return multiloot(fields, talents);
    if (id === '7') return focus(fields, talents);
    if (id === '8') return limit(fields);
    if (id === '9') return xp(fields);
    const { settings, weightByDifficulty } = data.fishing;
    if (id === '5') return fixedLanding(settings, fields);
    const base = species.get(fields.species);
    if (id === '2') return trophyBonus(base, fields.R);
    const difficulty = weightByDifficulty[fields.d];
    const model = fishWeightModel(settings, base, difficulty, fields.W, fields.R, fields.focus);
    if (id === '3') return fishWeight(model, fields, settings, difficulty);
    if (id === '4') return trophyOdds(model, fields, settings, difficulty);
    return variableLanding(settings, model, fields);
}

export function referenceTable(page, data, species, fields) {
    if (page === 1) {
        return table([copy('Outcome', 'Результат'), copy('Probability', 'Вероятность'), copy('Fraction', 'Доля')],
            biteRows(data, fields.location).map(row => [fishingItemLabel(data, row.item), pct(row.rollChance), fmt(row.rollChance)]), [1, 2]);
    }
    const weights = [...species].map(([id, weight]) => [fishingItemLabel(data, id), kg(weight)]);
    if (page === 2) return table([copy('Species', 'Вид'), copy('Weight', 'Вес')], weights, [1]);
    return table([copy('Parameter', 'Параметр'), copy('Value', 'Значение')], [
        ...weights,
        ...Object.entries(data.fishing.weightByDifficulty).map(([id, multiplier]) =>
            [html(gameTerm('difficulty', id)), '×' + fmt(multiplier)]),
        [copy('Focus', 'Концентрация'), [0, 1, 2].map(talents =>
            '×' + fmt(1 + talents / 100)).join(' / ')]
    ], [1]);
}
