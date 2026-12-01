import { gameTerm, t, translateLabel } from '../../i18n/locale.js?v=a7f69be5b3';

import { CAMP } from '../../tools/lib/campData.js?v=c51ac3dd24';
import { campHiringGuide } from '../../tools/lib/campCalculator.js?v=43fb503695';

const catPortraits = [
    '/shell/images/mechanics/camp-cat-greya.png?v=9c996a08e2',
    '/shell/images/mechanics/camp-cat-goldy.png?v=498ae6bf17',
    '/shell/images/mechanics/camp-cat-tabi.png?v=4ef031966d',
];
const ores = [
    ['copper_ore', '/items/images/materials/act1/copper_ore.png?v=74a0a85972'],
    ['tin_ore', '/items/images/materials/act1/tin_ore.png?v=40295ec77d'],
    ['iron_ore', '/items/images/materials/act1/iron_ore.png?v=eceb35aaa5'],
];
const fish = [
    ['orange_snapper', '/items/images/materials/fishing/orange_snapper.png?v=de3461023a'],
    ['tube_zander', '/items/images/materials/fishing/tube_zander.png?v=cda0f09bc4'],
    ['horned_snapper', '/items/images/materials/fishing/horned_snapper.png?v=b8410e138b'],
];
const rarities = ['Common', 'Uncommon', 'Rare', 'Epic'];
const stars = [1, 2, 3];

const message = key => 'home.camp.' + key;

function cell(content) {
    return `<div class="ui-guide-cell ui-diagram-centered">${content}</div>`;
}

function diagramLabel(content, classes = 'ui-diagram-text') {
    return `<span class="${classes}">${content}</span>`;
}

function starLabel(count) {
    return diagramLabel('★'.repeat(count), 'ui-diagram-text ui-guide-accent');
}

function renderCampFlow(renderDiagramFlow, renderDiagramStep, steps, separator) {
    return renderDiagramFlow(steps.map(step => renderDiagramStep(step, 'ui-diagram-step-wrap')), {
        classes: 'ui-diagram-flow-tight', separator
    });
}

export function createCampVisuals({
    labelMarkup, renderGuideSprite,
    renderDiagramArrow, renderDiagramFlow, renderDiagramStep, escapeMarkup
}) {
    const copy = (key, tag) => labelMarkup({ label: message(key), localized: true }, tag);
    const flow = (steps, separator) => renderCampFlow(renderDiagramFlow, renderDiagramStep, steps, separator);
    const icon = src => renderGuideSprite(src);
    const sprite = (src, alt) => renderGuideSprite(src, 'diagram', alt);
    const resource = ([id, src]) => sprite(src, gameTerm('item', id));
    const catIcon = icon(catPortraits[0]);
    const cats = catPortraits.map(src => sprite(src));
    const rarity = () => flow(rarities.map(tier =>
        `${cats[0]}<br>${diagramLabel(escapeMarkup(translateLabel(tier)), 'ui-diagram-text ui-rarity-' + tier.toLowerCase())}`
    ));
    const training = () => flow([
        [cats[0], 'work'],
        ['<span class="ui-diagram-symbol ui-diagram-symbol-large" aria-hidden="true">⬆</span>', 'levelGrowth'],
        [sprite('/items/images/camp_rp.png?v=d129d591e1'), 'outputGrowth']
    ].map(([image, key]) => `${image}<br>${diagramLabel(copy(key))}`), renderDiagramArrow('right'));

    const assignment = () => {
        const assignmentComparison = [
            ['sameResources', ores.map(() => ores[0])],
            ['differentResources', ores]
        ].map(([key, resources]) => cell(diagramLabel(copy(key)) + flow(resources.map((id, index) =>
            cats[index] + renderDiagramArrow('down') + resource(id)
        )))).join('');
        return `<div class="ui-diagram-centered">
            ${sprite('/bonuses/images/camp/mine.png?v=8d0eeb4af1')} ${diagramLabel(copy('assignmentExample'))}
        </div><div class="ui-guide-pair ui-guide-pair-tight">${assignmentComparison}</div>`;
    };

    const progression = () => flow(stars.map(count => {
        const portraits = cats.slice(0, count).map(image => `<span class="home-camp-worker">${image}</span>`).join('');
        return cell(`${starLabel(count)}<br>${sprite('/bonuses/images/camp/mine.png?v=8d0eeb4af1')}<br>
            <span class="home-camp-workers">${portraits}</span><br>${diagramLabel(copy('cats' + count))}`);
    }), renderDiagramArrow('right'));

    const locked = `<span class="ui-diagram-symbol" role="img" aria-label="${escapeMarkup(t(message('locked')))}">🔒</span>`;
    const fishRows = () => stars.map(count => `<div class="ui-guide-divider home-camp-fish">
        ${starLabel(count)}${fish.map((id, index) => cell(index < count ? resource(id) : locked)).join('')}
    </div>`).join('');

    const storage = () => `<div class="home-camp-meter-label" id="camp-storage-capacity">
            ${copy('capacity')} <b class="ui-guide-critical">${diagramLabel('100%')}</b>
        </div>
        <div class="ui-bar-track" role="meter" aria-labelledby="camp-storage-capacity" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
            <div class="ui-bar ui-guide-critical"></div>
        </div>`;

    return {
        rarity, training, assignment, progression, fish: fishRows, storage,
        upArrow: () => renderDiagramArrow('up', { spaced: true })
    };
}

export function createOptimizeCampVisuals({
    labelMarkup, renderGuideSprite,
    renderDiagramArrow, renderDiagramFlow, renderDiagramStep, renderDiagramCanvas, escapeMarkup
}) {
    const keyFor = key => 'home.optimizeCamp.' + key;
    const copy = (key, tag) => labelMarkup({ label: keyFor(key), localized: true }, tag);

    const flow = (steps, separator) => renderCampFlow(renderDiagramFlow, renderDiagramStep, steps, separator);
    const cats = catPortraits.map(src => renderGuideSprite(src, 'diagram'));
    const up = renderDiagramArrow('up', { color: 'currentColor' });
    const building = title => escapeMarkup(gameTerm('display', title));
    const perk = id => escapeMarkup(translateLabel(CAMP.perkNames[id]));
    const factorMarker = renderDiagramArrow('up', { spaced: true });
    const recruitment = () => flow([
        `${renderGuideSprite('/bonuses/images/camp/hall.png?v=c53d891ad8', 'diagram')}<br><b>${building('Town Hall')}</b><br>${copy('hallStep')}`,
        `${renderGuideSprite('/bonuses/images/camp/tavern.png?v=7745531f8c', 'diagram')}<br><b>${building('Tavern')}</b><br>${copy('tavernStep')}`,
        `${cats[0]}<br><b>${copy('cats')}</b><br>${copy('catsStep')}`
    ], renderDiagramArrow('right'));

    const catComparison = affectedCount => renderDiagramFlow(cats.map((portrait, index) => {
            const affected = index < affectedCount;
            const highlight = affected ? ' ui-guide-cell-positive' : '';
            const benefit = affected ? `<br>${diagramLabel(up + ' ' + copy('power'), 'ui-diagram-text ui-guide-positive')}` : '';
            return renderDiagramStep(portrait + benefit, 'ui-diagram-step-wrap ui-guide-cell' + highlight);
        }), { classes: 'ui-diagram-flow-tight ui-diagram-flow-stretch ui-diagram-flow-spaced' });

    const guideRows = rows => rows.map(([graphic, content], index) => `<div
        class="ui-panel-with-icon ui-guide-info-row ui-guide-info-row-roomy${index < rows.length - 1 ? ' ui-guide-divider' : ''}">
        ${graphic}<div>${content}</div>
    </div>`).join('');
    const huntingLodge = CAMP.buildings.find(({ id }) => id === 'hunt');
    const recommendations = () => guideRows(campHiringGuide(huntingLodge).map(({ stars, crew }) => [
        `<div class="ui-guide-accent" style="--gold-lt: var(--tool-link-accent); flex: 0 0 min(108px, 40%)">
            ${starLabel(stars)}<br><span class="home-camp-workers">${cats.slice(0, stars).map(portrait => `<span class="home-camp-worker">${portrait}</span>`).join('')}</span>
        </div>`,
        crew.map(({ job, perk: extra, count }) => `<div>
            <b>${count} × ${copy('catCharacteristics')}</b><br>${perk(job)}<br>
            <span class="ui-guide-positive">+ ${perk(extra)}</span>
        </div>`).join('')
    ]));

    const idleStorage = () => renderDiagramCanvas(`<svg width="100%" height="28" role="img" aria-label="${escapeMarkup(t(keyFor('eightHoursDescription')))}">
            <rect width="100%" height="100%" rx="5" fill="var(--diagram-critical-fill)"/>
            <svg width="33.333%" height="100%" fill="var(--guide-positive)">
                <rect width="100%" height="100%" rx="5"/>
                <rect x="50%" width="50%" height="100%"/>
            </svg>
            <text x="16.667%" y="50%" text-anchor="middle" dominant-baseline="central" fill="var(--diagram-positive-text)" font-size="var(--ui-diagram-text-size)">${escapeMarkup(t(keyFor('production')))}</text>
            <text x="66.667%" y="50%" text-anchor="middle" dominant-baseline="central" fill="var(--diagram-critical-text)" font-size="var(--ui-diagram-text-size)">${escapeMarkup(t(keyFor('idle')))}</text>
        </svg>`);
    const continuousStorage = () => renderDiagramCanvas(`<svg width="100%" height="28" role="img" aria-label="${escapeMarkup(t(keyFor('continuous')))}">
            <rect width="100%" height="100%" rx="5" fill="var(--guide-positive)"/>
            <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="var(--diagram-positive-text)" font-size="var(--ui-diagram-text-size)">${escapeMarkup(t(keyFor('continuous')))}</text>
        </svg>`);

    return {
        performanceArrow: () => renderDiagramArrow('rising'),
        factorMarker: () => factorMarker, recruitment, catComparison, recommendations, idleStorage, continuousStorage
    };
}
