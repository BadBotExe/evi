import { acts } from './homepageQuests.js?v=e1c76d4e7c';
import { gameTerm, t } from '../../i18n/locale.js?v=59ff68a9c2';

const copy = key => t('home.account.' + key);
const locations = [
    ['boar', ['first', 'talents', 'auto']],
    ['town', ['smith', 'stash', 'shop', 'craft']],
    ['pebble', ['mining']],
    ['town', ['smeltery', 'map', 'hunter']],
    ['any', ['afk']],
    ['plant', ['premium']],
    ['bringer_of_death', ['second', 'award']],
    ['town', ['journal', 'enhance', 'tower']],
    ['bat', ['pet']],
    ['town', ['wood', 'engineer']],
    ['yrsainir', ['third', 'next']]
];

const conditions = {
    first: { level: 1 }, talents: { level: 2 }, auto: { level: 2 }, smith: 'visit', stash: 'visit', shop: 'visit',
    craft: 'craftCondition', mining: 6, smeltery: 7, map: 'mapCondition', hunter: { level: 10 }, afk: 11,
    premium: 'visit', second: 'boss', award: 'boss', journal: 'access',
    enhance: 15, tower: { level: 20 },
    pet: 22, wood: 21, engineer: { level: 40 }, third: 'boss', next: 'boss'
};

const guides = {
    first: 'classes-talents', talents: 'classes-talents',
    smith: 'smithing', craft: 'smithing',
    mining: 'mining', smeltery: 'smithing', hunter: 'hunter',
    second: 'lone-wolf', third: 'lone-wolf', pet: 'pets',
    wood: 'woodcutting', engineer: 'engineer'
};

const items = {
    map: { id: 'copper_boots', key: 'cbt' },
    award: { id: 'rename_feather', key: 'rnf' }
};

function storyQuest(number) {
    const objective = acts[0].rows[number - 1].objective.replace(/\s+×[\d\s.,]+$/u, '');
    return t('home.account.quest', { objective });
}

function condition(id, location) {
    const value = conditions[id];
    if (value.level) return t('home.account.characterLevel', value);
    if (typeof value === 'number') return storyQuest(value);
    if (value === 'visit') return t('home.account.visit', { place: location });
    if (id === 'map') return t('home.account.mapCondition', {
        quest: storyQuest(8), boss: gameTerm('card', 'bringer_of_death')
    });
    if (id === 'journal') return t('home.account.access', { quest: storyQuest(13) });
    return copy(value);
}

export function renderAccountTimeline({
    labelMarkup, renderGuideSprite, renderDetailOverlayLink, renderResourceLink, renderQuestLink,
    classGuideSprites, talentsSprite, detailSprites, homepageSections, renderDetailHeading, renderClassBranch
}) {
    const labels = Object.fromEntries(homepageSections.flatMap(section => section.cards)
        .filter(card => card.detail).map(card => [card.detail, card.label]));
    labels.hunter = 'home.hunter';
    const titles = {
        smith: 'nav:smith', hunter: 'home.hunter', mining: 'display:Mining',
        smeltery: 'display:Smeltery', wood: 'display:Woodcutting', engineer: 'display:Engineer'
    };
    const artwork = {
        first: classGuideSprites.beginner, talents: talentsSprite, auto: detailSprites.attack,
        smith: '/shell/images/mechanics/smithing.png?v=d7251243d6', stash: '/shell/images/mechanics/stash.png?v=ffafd4cbab',
        shop: '/items/images/gold.png?v=68c77ec774',
        craft: detailSprites.attack, mining: detailSprites.pickaxe, smeltery: detailSprites.smeltery,
        map: '/shell/images/mechanics/map.png?v=f1e397df2f',
        hunter: '/shell/images/mechanics/hunter.png?v=f86f6857cf', afk: detailSprites.time, premium: '/items/images/gem.png?v=7baa400b18',
        second: classGuideSprites.beginner, award: '/items/images/usables/rename_feather.png?v=85c9ec101a',
        journal: '/shell/images/mechanics/journal.png?v=1deb2dafe7', enhance: detailSprites.attack,
        pet: '/items/images/pets/basic_bat.png?v=4b0ffd915c', wood: detailSprites.axe,
        tower: '/shell/images/mechanics/tower.png?v=17ca5c4589',
        engineer: '/shell/images/mechanics/engineer.png?v=9fdd456e5e', third: classGuideSprites.beginner,
        next: '/shell/images/mechanics/act2-town.png?v=110f3f2f18'
    };
    const label = key => labelMarkup({ label: key, displayLabel: false });
    const sprite = id => renderGuideSprite('/cards/images/' + id + '.png', 'diagram');
    const classes = ['Warrior', 'Mage', 'Rogue'].map(name =>
        `<span>${renderGuideSprite(classGuideSprites[name.toLowerCase()], 'heading')}${label('display:' + name)}</span>`).join('');

    function description(id) {
        if (id === 'mining') return t('home.account.miningCopy', { ore: renderQuestLink(copy('ore'), '/items?i=coor') });
        if (id === 'wood') return t('home.account.woodCopy', {
            pickaxe: renderQuestLink(copy('pickaxe'), '/items?i=bpx'),
            fuel: renderQuestLink(copy('fuel'), '/items?i=sofu')
        });
        if (id === 'pet') return t('home.account.petCopy', {
            dust: renderQuestLink(copy('dust'), '/items?i=badu'),
            bat: renderQuestLink(copy('bat'), '/items?i=baba')
        });
        return copy(['second', 'third'].includes(id) ? 'additionalCopy' : id + 'Copy');
    }

    function body(id) {
        const parts = [`<p>${description(id)}</p>`];
        if (id === 'talents') parts.push(`<div class="home-account-tree ui-guide-gold">
            <span>${renderGuideSprite(classGuideSprites.beginner, 'heading')}${copy('novice')}</span>
            ${renderClassBranch()}<div>${classes}</div></div>`);
        if (id === 'journal') {
            parts.push(`<p>${t('home.account.accessCopy', { wolf: gameTerm('card', 'wolf') })}</p>`);
        }
        const item = items[id];
        if (item) parts.push(renderResourceLink({ href: '/items?i=' + item.key }, {
            content: gameTerm('item', item.id, copy('feather'))
        }));
        const detail = guides[id];
        if (detail) parts.push(renderDetailOverlayLink({ detail, label: labels[detail] }));
        return parts.join('');
    }

    function card(id, location) {
        const icon = renderGuideSprite(artwork[id], 'heading');
        return `<details class="ui-disclosure ui-guide-panel"><summary>${icon}<span class="home-account-heading">
            ${label(titles[id] ?? 'home.account.' + id)}<small class="ui-guide-muted">${condition(id, location)}</small></span></summary>
            <div class="ui-guide-divider ui-guide-divider-before ui-guide-stack-tight home-account-body">${body(id)}</div></details>`;
    }

    function stage([place, ids]) {
        const location = place === 'town' || place === 'any' ? copy(place) : gameTerm('card', place);
        const image = place === 'town' ? renderGuideSprite('/shell/images/mechanics/act1-town.png?v=779f98f1d0', 'diagram')
            : place === 'any' ? '' : sprite(place);
        return `<div class="home-account-stage"><div class="home-account-place" data-place="${place}">${image}${location}</div>
            <div class="home-account-axis" aria-hidden="true"></div><div class="home-account-cards">${ids.map(id => card(id, location)).join('')}</div></div>`;
    }

    return `<div class="ui-guide-stack">
        <div>${locations.map(stage).join('')}<div class="home-account-stage ui-guide-gold"><span></span>
        <div class="home-account-axis" aria-hidden="true"></div>${renderDetailHeading('home.quests.act2', null, { tag: 'h2' })}</div></div></div>`;
}
