import { gameTerm, t, translateLabel } from '../../i18n/locale.js?v=d4fa2391a3';

import { CAMP } from '../../tools/lib/campData.js';
import { campHiringGuide } from '../../tools/lib/campCalculator.js';

const coreBuildings = [
    ['hall', 'Town Hall', 'cphall'],
    ['tavern', 'Tavern', 'cptavern'],
    ['store', 'Storehouse', 'cpstore'],
    ['house', 'Housing', 'cphouse']
];
const productionBuildings = [
    ['hunt', 'Hunting Lodge', 'cphunt'],
    ['pier', 'Pier', 'cppier'],
    ['lumber', 'Nursery', 'cplumber'],
    ['mine', 'Mine', 'cpmine']
];
const catPortraits = ['greya', 'goldy', 'tabi'].map(name => '/shell/images/mechanics/camp-cat-' + name + '.png');
const ores = ['copper_ore', 'tin_ore', 'iron_ore'];
const fish = ['orange_snapper', 'tube_zander', 'horned_snapper'];
const rarities = ['Common', 'Uncommon', 'Rare', 'Epic'];
const stars = [1, 2, 3];
const catalog = '/bonuses?v=i&iy=cp';

const message = key => 'home.camp.' + key;
const buildingPath = id => '/bonuses/images/camp/' + id + '.png';
const itemPath = (folder, id) => '/items/images/materials/' + folder + '/' + id + '.png';

function panel(content, stacked = true) {
    return `<div class="ui-guide-panel ui-surface-pad-sm${stacked ? ' home-camp-stack' : ''}">${content}</div>`;
}

function cell(content, classes = '') {
    return `<div class="ui-guide-cell home-camp-centered${classes}">${content}</div>`;
}

function arrow(direction = 'right') {
    return `<span class="ui-diagram-arrow ui-diagram-arrow-${direction}" aria-hidden="true"></span>`;
}

function diagramLabel(content, classes = 'ui-diagram-text') {
    return `<span class="${classes}">${content}</span>`;
}

function starLabel(count) {
    return diagramLabel('★'.repeat(count), 'ui-diagram-text ui-guide-accent');
}

function flow(steps, separator = '') {
    return `<div class="home-camp-flow">${steps.map(step => `<div class="home-camp-step">${step}</div>`).join(separator)}</div>`;
}

export function renderCampDetail({ labelMarkup, renderResourceLink, renderDetailHeading, renderGuideSprite, escapeMarkup }) {
    const copy = (key, tag) => labelMarkup({ label: message(key), localized: true }, tag);
    const prose = key => copy(key, 'p');
    const icon = src => renderGuideSprite(src, 'small');
    const sprite = (src, alt) => renderGuideSprite(src, 'diagram', alt);
    const resource = (folder, id) => sprite(itemPath(folder, id), gameTerm('item', id));
    const buildingIcon = id => icon(buildingPath(id));
    const buildingName = title => escapeMarkup(gameTerm('display', title));
    const catIcon = icon(catPortraits[0]);
    const cats = catPortraits.map(src => sprite(src));
    const link = (key, href) => renderResourceLink({ label: message(key), localized: true, plain: true, href });
    const reference = link('reference', catalog);

    const section = (key, image, content) => `<section class="home-camp-section">
        ${renderDetailHeading(message(key), null, { image, localized: true, variant: 'ui-guide-heading' })}
        ${content}
    </section>`;

    const tiles = entries => `<div class="home-camp-pair">${entries.map(([id, title, filter]) =>
        panel(`<b>${buildingIcon(id)} ${buildingName(title)}</b>${prose(id + 'Copy')}
            ${link('upgradesLink', catalog + '&is=' + filter)}`)
    ).join('')}</div>`;

    const rarityPanel = panel(flow(rarities.map(tier =>
        `${cats[0]}<br>${diagramLabel(escapeMarkup(translateLabel(tier)), 'ui-diagram-text ui-rarity-' + tier.toLowerCase())}`
    )));
    const trainingPanel = panel(flow([
        [cats[0], 'work'],
        ['<span class="ui-diagram-symbol ui-diagram-symbol-large" aria-hidden="true">⬆</span>', 'levelGrowth'],
        [sprite('/items/images/camp_rp.png'), 'outputGrowth']
    ].map(([image, key]) => `${image}<br>${diagramLabel(copy(key))}`), arrow()));

    const assignmentComparison = [
        ['sameResources', ores.map(() => ores[0])],
        ['differentResources', ores]
    ].map(([key, resources]) => cell(diagramLabel(copy(key)) + flow(resources.map((id, index) =>
        cats[index] + arrow('down') + resource('act1', id)
    )))).join('');
    const assignmentPanel = panel(`<div class="home-camp-centered">
            ${sprite(buildingPath('mine'))} ${diagramLabel(copy('assignmentExample'))}
        </div><div class="home-camp-pair">${assignmentComparison}</div>`);

    const limits = [
        ['housing', buildingIcon('house')],
        ['jobs', buildingIcon('mine')],
        ['activeCats', catIcon]
    ];
    const constraintsPanel = panel(limits.map(([key, image]) =>
        `<div class="ui-guide-divider">${image} ${copy(key, 'b')}<br>${copy(key + 'Copy')}</div>`
    ).join('') + link('activeSources', '/bonuses?v=b&b=ccat&c=w'));

    const effectsPanel = panel([...coreBuildings, ['hunt']].map(([id, title]) =>
        `<div class="ui-guide-divider home-camp-effect">
            <b>${buildingIcon(id)} ${title ? buildingName(title) : copy('production')}</b>
            ${arrow('up')}${copy(id + 'Effect')}
        </div>`
    ).join(''));
    const progressionPanel = panel(copy('mineProgression') + flow(stars.map(count => {
        const portraits = cats.slice(0, count).map(image => `<span class="home-camp-worker">${image}</span>`).join('');
        return cell(`${starLabel(count)}<br>${sprite(buildingPath('mine'))}<br>
            <span class="home-camp-workers">${portraits}</span><br>${diagramLabel(copy('cats' + count))}`);
    }), arrow()));

    const locked = `<span class="ui-diagram-symbol" role="img" aria-label="${escapeMarkup(t(message('locked')))}">🔒</span>`;
    const fishPanel = panel(stars.map(count => `<div class="ui-guide-divider home-camp-fish">
        ${starLabel(count)}${fish.map((id, index) => cell(index < count ? resource('fishing', id) : locked)).join('')}
    </div>`).join(''));

    const storagePanel = panel(`<div class="home-camp-meter-label" id="camp-storage-capacity">
            ${copy('capacity')} <b class="ui-guide-critical">${diagramLabel('100%')}</b>
        </div>
        <div class="ui-bar-track" role="meter" aria-labelledby="camp-storage-capacity" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100">
            <div class="ui-bar ui-guide-critical"></div>
        </div>
        <p class="ui-guide-accent"><span aria-hidden="true">⚠</span> ${copy('fullWarning')}</p>`);

    return `<article class="home-camp-stack home-camp-content">
        ${prose('intro')}${prose('shared')}${reference}
        ${section('core', buildingIcon('hall'), tiles(coreBuildings))}
        ${section('production', buildingIcon('hunt'), tiles(productionBuildings))}
        ${section('recruitment', catIcon, prose('recruitmentCopy') + rarityPanel + prose('experience') +
            trainingPanel + prose('rarityCopy') + reference)}
        ${section('assignment', catIcon, prose('assignmentCopy') + assignmentPanel + prose('constraints') + constraintsPanel)}
        ${section('upgrades', '<span aria-hidden="true">⬆</span>', prose('upgradesCopy') + effectsPanel +
            prose('newSlot') + progressionPanel + reference)}
        ${section('fish', icon(itemPath('fishing', fish[0])), prose('fishCopy') + fishPanel + prose('fishDetails') + reference)}
        ${section('storage', buildingIcon('store'), prose('storageCopy') + storagePanel + link('storageLink', catalog + '&is=cpstore'))}
        ${section('planning', '<span aria-hidden="true">🧮</span>', prose('planningCopy') +
            renderResourceLink({ href: '/tools?x=c', label: message('calculator'), localized: true }, true, true))}
    </article>`;
}

export function renderOptimizeCampDetail({ labelMarkup, renderResourceLink, renderDetailTool, renderGuideSprite, escapeMarkup }) {
    const keyFor = key => 'home.optimizeCamp.' + key;
    const copy = (key, tag) => labelMarkup({ label: keyFor(key), localized: true }, tag);
    const prose = key => copy(key, 'p');

    const sprite = src => `<img src="${escapeMarkup(src)}" width="15" height="15" alt="">`;
    const icon = id => sprite(buildingPath(id));
    const cats = catPortraits.map(src => renderGuideSprite(src, 'diagram'));
    const catIcon = sprite(catPortraits[0]);
    const arrowPaths = {
        up: 'M6 8V2m-3 3 3-3 3 3',
        right: 'M2 5h8M7 2l3 3-3 3',
        rising: 'm3 8 6-6M5 2h4v4'
    };
    const graphicArrow = (direction, color = 'var(--guide-positive)', spacing = '') =>
        `<svg width="12" height="10" viewBox="0 0 12 10" aria-hidden="true" focusable="false" data-arrow="${direction}"
            style="flex: none; vertical-align: middle${spacing}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="${arrowPaths[direction]}"/>
        </svg>`;
    const up = graphicArrow('up', 'currentColor');
    const building = title => escapeMarkup(gameTerm('display', title));
    const perk = id => escapeMarkup(translateLabel(CAMP.perkNames[id]));
    const link = (key, href = catalog) => renderResourceLink({ label: keyFor(key), localized: true, plain: true, href });
    const reference = link('reference');
    const pair = (first, second) => `<div class="home-camp-pair">${first}${second}</div>`;
    const section = (key, image, content) => `<section class="home-camp-section">
        <h3 class="ui-guide-heading"><span>${image}${image ? ' ' : ''}${copy(key)}</span></h3>
        ${content}
    </section>`;

    const factorArrow = graphicArrow('up', 'var(--guide-positive)', '; margin-inline-end: 4.125px');
    const factors = (heading, keys) => panel(`<b>${heading}</b><hr style="margin-block: .5em">
        ${keys.map(key => `<p style="margin-block: 1em">${factorArrow}${copy(key)}</p>`).join('')}`, false);
    const performance = pair(
        factors(icon('house') + ' ' + copy('building'), ['buildingLevel', 'fishUpgrades', 'assignedCats']),
        factors(catIcon + ' ' + copy('cats'), ['catRarity', 'catLevel', 'catBonuses'])
    );

    const recruitment = panel(flow([
        `${icon('hall')}<br><b>${building('Town Hall')}</b><br>${copy('hallStep')}`,
        `${icon('tavern')}<br><b>${building('Tavern')}</b><br>${copy('tavernStep')}`,
        `${catIcon}<br><b>${copy('cats')}</b><br>${copy('catsStep')}`
    ], graphicArrow('right', 'var(--tool-link-accent)')));

    const comparison = (id, affectedCount, description) => panel(`<b>${perk(id)}</b>
        <div class="home-camp-flow" style="align-items: stretch; margin-block: 12px">${cats.map((portrait, index) => {
            const affected = index < affectedCount;
            const highlight = affected ? ' style="--bg-guide: #365746"' : '';
            const benefit = affected ? `<br>${diagramLabel(up + ' ' + copy('power'), 'ui-diagram-text home-detail-mark is-positive')}` : '';
            return `<div class="ui-guide-cell home-camp-step"${highlight}>${portrait}${benefit}</div>`;
        }).join('')}</div>
        ${copy(description)}`);

    const guideRows = rows => panel(rows.map(([graphic, content], index) => `<div
        class="ui-panel-with-icon${index < rows.length - 1 ? ' ui-guide-divider' : ''}" style="align-items: center; gap: 16px; padding-block: 12px">
        ${graphic}<div>${content}</div>
    </div>`).join(''), false);
    const huntingLodge = CAMP.buildings.find(({ id }) => id === 'hunt');
    const recommendations = guideRows(campHiringGuide(huntingLodge).map(({ stars, crew }) => [
        `<div class="ui-guide-accent" style="--gold-lt: var(--tool-link-accent); flex: 0 0 min(108px, 40%)">
            ${starLabel(stars)}<br><span class="home-camp-workers">${cats.slice(0, stars).map(portrait => `<span class="home-camp-worker">${portrait}</span>`).join('')}</span>
        </div>`,
        crew.map(({ job, perk: extra, count }) => `<div>
            <b>${count} × ${copy('catCharacteristics')}</b><br>${perk(job)}<br>
            <span class="home-detail-mark is-positive">+ ${perk(extra)}</span>
        </div>`).join('')
    ]));

    const limits = guideRows([
        [icon('house'), 'housing', link('housingLink', catalog + '&is=cphouse')],
        [icon('hunt'), 'jobs', ''],
        [catIcon, 'activeCats', link('activeSources', '/bonuses?v=b&b=ccat&c=w')]
    ].map(([image, key, resource]) => [image, `${copy(key, 'b')}<br>${copy(key + 'Copy')}${resource ? `<br>${resource}` : ''}`]));

    const storage = panel(`${copy('collectionInterval')}
        ${prose('eightHours')}
        <svg width="100%" height="28" role="img" aria-label="${escapeMarkup(t(keyFor('eightHoursDescription')))}">
            <rect width="100%" height="100%" rx="5" fill="#704344"/>
            <svg width="33.333%" height="100%" fill="#86d3a0">
                <rect width="100%" height="100%" rx="5"/>
                <rect x="50%" width="50%" height="100%"/>
            </svg>
            <text x="16.667%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#20392b" font-size=".95rem">${escapeMarkup(t(keyFor('production')))}</text>
            <text x="66.667%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#ffd1c8" font-size=".95rem">${escapeMarkup(t(keyFor('idle')))}</text>
        </svg>
        ${prose('day')}
        <svg width="100%" height="28" role="img" aria-label="${escapeMarkup(t(keyFor('continuous')))}">
            <rect width="100%" height="100%" rx="5" fill="#86d3a0"/>
            <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#20392b" font-size=".95rem">${escapeMarkup(t(keyFor('continuous')))}</text>
        </svg>
        <div class="home-camp-meter-label">${copy('startTime')}${copy('endTime')}</div>`);

    return `<article class="home-camp-stack home-camp-content ui-guide">
        ${prose('intro')}
        ${section('performance', graphicArrow('rising'), performance + reference)}
        ${section('recruitment', catIcon, prose('rarityCopy') + prose('tavernCopy') + prose('hallCopy') + recruitment +
            link('hallLink', catalog + '&is=cphall') + link('tavernLink', catalog + '&is=cptavern'))}
        ${section('characteristics', '', prose('characteristicsCopy') +
            pair(comparison('jack', 1, 'personalPowerCopy'), comparison('lead', 3, 'groupPowerCopy')) +
            copy('recommended', 'b') + prose('huntingExample') +
            recommendations + prose('otherBuildings') + reference)}
        ${section('workers', '', prose('workersCopy') + limits)}
        ${section('storage', '', prose('storageCopy') + storage + prose('storageAdvice') + link('storageLink', catalog + '&is=cpstore'))}
        ${section('planning', '', prose('planningCopy') +
            renderDetailTool({ href: '/tools?x=c', label: message('calculator'), localized: true }))}
    </article>`;
}
