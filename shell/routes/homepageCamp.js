import { gameTerm, t, translateLabel } from '../../i18n/locale.js?v=d4fa2391a3';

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

function panel(content) {
    return `<div class="ui-guide-panel ui-surface-pad-sm home-camp-stack">${content}</div>`;
}

function cell(content) {
    return `<div class="ui-guide-cell home-camp-centered">${content}</div>`;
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
