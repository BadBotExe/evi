import { resolveShellRoute } from '../routing/routeResolver.js?v=93682ee61f';
import { serializeCardsRouteState } from '../../cards/app/urlState.js?v=2dec42a3e8';
import { CAMP } from '../../tools/lib/campData.js?v=7be83b5cba';
import { createCampVisuals, createOptimizeCampVisuals } from './homepageCamp.js?v=e470811433';
import { questNavigation, questSections } from './homepageQuests.js?v=05bf90df20';
import { createHourglassVisuals, hourglassSections } from './homepageHourglass.js?v=91f19a7ad1';
import { createFishingSections, createFishingVisuals, fishingNavigation } from './homepageFishing.js?v=fdf55193d6';
import { trophyWeightBonus } from './homepageFishingMath.js?v=ee2fff0fd7';
import { formatFixedNumber } from '../../bonuses/lib/utils.js?v=c411872a46';

const route = (key, label) => ({ href: resolveShellRoute(key).href, label, route: key });
export const link = (label, href) => ({ label, href });
const tool = (label, key) => ({
    ...link(label, `/tools?x=${key}`), displayLabel: true, toolDescription: `home.tool.${key}`
});

export const homepageDetailKeys = {
    'account-progression': 'ap', 'about-game': 'ag', 'fishing': 'fi', 'hourglass': 'hh', 'optimize-camp': 'oc', 'camp': 'cp',
    'runes': 'rn', 'pets': 'pt', 'guild': 'gu', 'curio': 'cu',
    'engineer': 'en', 'improve-engineering': 'ie', 'quests': 'q', 'bonfire': 'b', 'hunter': 'h',
    'smithing': 'sf', 'craft': 'cr', 'mining': 'mi', 'mine-more-ore': 'mo',
    'woodcutting': 'wc', 'gather-more-wood': 'mw', 'catch-more-fish': 'mf', 'classes-talents': 'ct',
    'lone-wolf': 'lw', 'difficulties': 'df', 'combat': 'co', 'kill-faster': 'kf', 'monster-loot': 'ml'
};

export function homepageDetailHref(id, section = 0) {
    return '/#' + homepageDetailKeys[id] + (section ? section + 1 : '');
}

const detailLink = (label, detail) => ({ ...link(label, homepageDetailHref(detail)), detail });

const items = route('catalog', 'nav.catalog');
const cardsLink = (label, filter) =>
    link(label, `${resolveShellRoute('cards').href}?${serializeCardsRouteState({ filter })}`);
const monsterLoot = cardsLink('home.loot.monsters', 'act1-act2-act3-act4');
const smithPath = resolveShellRoute('smith').href;
const smithRecipes = link('home.smith.recipes', `${smithPath}?a=a1`);
const smelteryRecipes = link('home.smith.smelteryRecipes', `${smithPath}?a=sm`);
const craftGuide = detailLink('home.craft.guide', 'craft');
const smithMulticraft = link('display:Smeltery Multicraft', '/bonuses?b=sm');
const smithSpeed = link('stat:smeltery_speed', '/bonuses?b=sp');
const allTools = route('tools', 'home.allTools');
const afk = tool('AFK Combat Calculator', 'a');
const recipes = tool('Craft Planner', 's');
const camp = tool('Camp Calculator', 'c');
const hourglass = tool('Hourglass Rebirth Calculator', 'h');
const productionCalculator = {
    ...link('home.engineering.calculator', '/tools?x=e&em=c'), toolDescription: 'home.engineering.calculatorNote'
};
const productionUpgrades = link('home.engineering.productionUpgrades', '/bonuses?v=i&iy=ep');
const engineerUpgrades = link('home.engineering.upgrades', '/bonuses?v=i&iy=e');

const combat = ['attack', 'attack_speed', 'crit_chance', 'crit_damage', 'movement_speed', 'respawn_time'];
const loot = ['drop_quantity', 'combat_multiloot', 'card_drop_chance', 'rune_drop_chance'];

function hourglassTimeSkip(copy) {
    return {
        heading: 'home.timeSkip', icon: 'time', divided: true,
        inline: { parts: [link('home.timeSkip.hourglasses', '/items?i=1hh,8hh,24hh'), copy] }
    };
}

const miningIcon = ['⛏', 'copper_pickaxe', '/items/images/gear/act1/copper_pickaxe.png?v=70d0b2c4f4'];
const deposits = cardsLink('home.mining.deposits', 'ore');
const pickaxes = link('home.mining.pickaxes', '/bonuses?v=i&iy=g&is=px');
const mineGuide = detailLink('home.mining.guide', 'mine-more-ore');
const miningPower = ['mining_power', 'mining_crit_chance', 'mining_crit_damage'];
const miningSpeed = 'mining_speed';
const miningAfk = 'mining_offline_gains';

const woodIcon = ['🪓', 'copper_axe', '/items/images/gear/act1/copper_axe.png?v=c03dfe69fc'];
const trees = cardsLink('home.woodcutting.trees', 'trees');
const axes = link('home.woodcutting.axes', '/bonuses?v=i&iy=g&is=axe');
const woodGuide = detailLink('home.woodcutting.guide', 'gather-more-wood');
const woodPower = ['woodcutting_power', 'woodcutting_crit_chance', 'woodcutting_crit_damage'];
const woodSpeed = 'woodcutting_speed';
const woodLoot = 'woodcutting_multiloot';
const woodAfk = 'woodcutting_offline_gains';

const fishingSpots = link('home.fishGoal.spots', `${resolveShellRoute('cards').href}?f=fishing`);
const fishingRods = link('home.fishGoal.rods', '/bonuses?v=i&iy=g&is=fishing_rod');
const fishingTree = link('home.fishGoal.skills', '/bonuses?v=i&iy=pr&is=pfi');

const gathering = {
    fishing: {
        icon: ['≈', 'swordfish', '/items/images/materials/fishing/swordfish.png?v=224418a2f0'], detail: 'fishing',
        primary: link('home.fishingResources', '/items?m=fi'),
        related: [link('catalog.type.fish', '/items?m=fi&t=fi')],
        stats: ['fishing_power', 'fishing_speed', 'fishing_weight', 'fishing_multiloot',
            'fishing_manual_multiloot', 'fishing_focus_multiloot', 'fishing_offline_gains'],
        experience: 'fishing_experience'
    }
};

function gatheringMechanic(label, activity) {
    return { ...activity, label, stats: [...activity.stats, activity.experience] };
}

const combatIcon = ['⚔', 'copper_sword', '/items/images/gear/act1/copper_sword.png?v=09f867792a'];
export const classGuideSprites = {
    beginner: '/shell/images/mechanics/class-beginner.png?v=27411effd9',
    warrior: '/shell/images/mechanics/class-warrior.png?v=c720c87151',
    rogue: '/shell/images/mechanics/class-rogue.png?v=6830bd3dfd',
    mage: '/shell/images/mechanics/class-mage.png?v=6f494998d1'
};
export const talentsSprite = '/shell/images/mechanics/talents.png?v=892c1cc792';
const classesIcon = ['📖', null, talentsSprite];
export const difficultiesSprite = '/shell/images/mechanics/difficulties.png?v=068ba0cfac';
const smithIcon = ['⚒', null, '/shell/images/mechanics/smithing.png?v=d7251243d6'];

const campProduction = ['camp_ore_production', 'camp_wood_production', 'camp_fish_production'];
const campLimits = ['camp_rp_cap', 'camp_squad_size'];
const engineeringIcon = ['⚙', null, '/shell/images/mechanics/engineer.png?v=9fdd456e5e'];
const guildIcon = ['?', null, '/shell/images/mechanics/guild/guild.png?v=e980d01fcc'];
const campIcon = ['⌂', null, '/shell/images/mechanics/camp.png?v=c53d891ad8'];
const hourglassIcon = ['⌛', null, '/shell/images/mechanics/hourglass.png?v=ba8ea853ab'];

const annotated = (destination, note) => ({ ...destination, note });

export const homepageGoals = [
    { label: 'home.kill', description: 'home.killCopy', icon: combatIcon, detail: 'kill-faster',
        trigger: 'home.pilot.details', triggerLabel: 'home.pilot.killDetails', links: [afk] },
    { label: 'home.loot', description: 'home.lootCopy', icon: ['✦', 'gold', '/items/images/gold.png?v=68c77ec774'], detail: 'monster-loot',
        trigger: 'home.loot.details', links: [{ ...monsterLoot, label: 'home.loot.monstersLink' }] },
    { label: 'home.mine', description: 'home.mineCopy', icon: miningIcon, detail: 'mine-more-ore',
        trigger: mineGuide.label, links: [deposits] },
    { label: 'home.chop', description: 'home.chopCopy', icon: woodIcon, detail: 'gather-more-wood',
        trigger: woodGuide.label, links: [trees] },
    { label: 'home.fish', description: 'home.fishCopy', icon: gathering.fishing.icon, detail: 'catch-more-fish',
        trigger: 'home.fishGoal.open', links: [fishingSpots] },
    { label: 'home.craft', description: 'home.craftCopy', icon: smithIcon,
        detail: 'craft', trigger: craftGuide.label, links: [recipes] },
    { label: 'home.engineeringGoal', description: 'home.engineeringGoalCopy', icon: engineeringIcon,
        detail: 'improve-engineering', trigger: 'home.engineering.guide', links: [productionCalculator] },
    { label: 'home.campGoal', description: 'home.campGoalCopy', icon: campIcon,
        detail: 'optimize-camp', trigger: 'home.optimizeCamp.guide',
        links: [camp] }
];

export const homepageSections = [
    {
        id: 'startHere',
        cards: [
            { label: 'home.aboutGame.label', localized: true, icon: ['ℹ', null, '/shell/images/mechanics/evitania-online.png?v=22a4301635'], detail: 'about-game' },
            { label: 'home.account.title', localized: true, icon: ['♟', null, '/shell/images/mechanics/account-progression.png?v=6ea58cecf9'], detail: 'account-progression' },
        ]
    },
    {
        id: 'mechanics',
        cards: [
            { label: 'catalog.mechanic.zone', icon: combatIcon, detail: 'combat' },
            { label: 'home.classes.title', icon: classesIcon, detail: 'classes-talents' },
            { label: 'home.difficulties.title', icon: ['◇', null, difficultiesSprite], detail: 'difficulties' },
            { label: 'display:Mining', icon: miningIcon, detail: 'mining' },
            { label: 'display:Woodcutting', icon: woodIcon, detail: 'woodcutting' },
            gatheringMechanic('catalog.mechanic.fishing', gathering.fishing),
            { label: 'nav:smith', icon: smithIcon, detail: 'smithing' },
            { label: 'mechanic:hunter', icon: ['◎', null, '/shell/images/mechanics/hunter.png?v=f86f6857cf'], detail: 'hunter' },
            { label: 'home.quests.title', localized: true, icon: ['!', null, '/shell/images/mechanics/quests.png?v=0385d7c892'], detail: 'quests' },
            { label: 'mechanic:bonfire', icon: ['♨', null, '/shell/images/mechanics/bonfire.png?v=a5f843a585'], detail: 'bonfire' },
            { label: 'display:Engineer', icon: engineeringIcon, detail: 'engineer' },
            { label: 'display:Runes', icon: ['◇', null, '/shell/images/mechanics/runes.png?v=f515672ddb'], detail: 'runes' },
            { label: 'display:Curios', icon: ['✧', null, '/shell/images/mechanics/curios.png?v=24edd58f5f'], detail: 'curio' },
            { label: 'catalog.type.pet', icon: ['🐾', null, '/shell/images/mechanics/pets.png?v=c97029d64e'], detail: 'pets' },
            { label: 'display:Lone Wolf', icon: ['♟', null, '/shell/images/mechanics/lone-wolf.png?v=3f78290c42'], detail: 'lone-wolf', bonusSource: 'lone_wolf' },
            { label: 'home.guild.title', icon: guildIcon, detail: 'guild' },
            { label: 'home.camp', icon: campIcon, detail: 'camp', primary: camp,
                stats: [...campProduction, ...campLimits] },
            { label: 'home.hourglass', icon: hourglassIcon, primary: hourglass, detail: 'hourglass',
                stats: ['hourglass_echo_milestones', 'rift_worker'] }
        ]
    }
];

const damageStats = combat.slice(0, 4);
const movementStats = combat.slice(4);
const survivalStats = ['hp', 'phys_defence'];
const afkStat = 'combat_offline_gains';
const rewards = [afkStat, ...loot, 'gold_multiplier', 'combat_experience'];

const combatMode = (mode, paragraph, icon, checks) => ({
    heading: `home.pilot.${mode}`, paragraph: `home.pilot.${paragraph}`, icon, checks
});

const pilotTools = note => ({
    heading: 'home.pilot.tools', divided: true,
    tool: annotated(afk, `home.pilot.${note}`)
});

const hunterUpgrades = link('home.hunter.bonuses', '/bonuses?v=i&iy=h');
const hunterCostSources = link('home.hunter.costSources', '/bonuses?b=cr');


const campCatalog = '/bonuses?v=i&iy=cp';
const campCat = '/shell/images/mechanics/camp-cat-greya.png?v=9c996a08e2';
const simpleCampPanel = { tag: 'div', classes: 'ui-surface-pad-sm' };
const campPanel = { tag: 'div', classes: 'ui-surface-pad-sm ui-guide-stack ui-guide-stack-tight' };
const compactPanel = { classes: 'ui-guide-panel-block ui-guide-panel-compact' };
const petPanel = { classes: 'ui-guide-panel-block ui-guide-panel-compact ui-guide-panel-mobile-snug' };
const offsetPetPanel = { classes: petPanel.classes + ' ui-guide-panel-offset' };
const runePanel = { classes: 'ui-guide-panel-flow ui-guide-panel-compact ui-guide-panel-offset' };
const difficultyPanel = { tag: 'div', classes: 'ui-surface-pad-sm home-difficulties-panel' };
const classPanel = { tag: 'div', classes: 'ui-surface-pad-sm' };
const classTile = { tag: 'div', classes: classPanel.classes + ' home-class-tile' };

const text = (label, tag = 'p', options) => ({ text: label, tag, ...options });
const image = (src, variant) => ({ sprite: { src, variant } });
const artwork = visual => ({ visual });
const box = (classes, parts, tag = 'div') => ({ group: { tag, classes }, parts });
const panelBlock = (panel, parts, heading) => ({ panel, parts, heading });
const section = (heading, parts) => ({ divided: true, heading, parts });
const resourceBox = resource => ({ resourceBox: resource });
const term = (family, id, tag, classes) => ({ term: [family, id], tag, classes });
const prefix = (name, options = {}) => (key, tag) => text(name + key, tag, options);
const guideHeading = (name, tag, options = {}) => (key, decoration) => ({
    label: name + key, tag, ...options, ...decoration
});

const curioText = prefix('home.curio.', { plain: true });
const curioHeading = guideHeading('home.curio.', 'h2', { plain: true });
const curioCatalog = resourceBox(link('home.curio.catalog', '/bonuses?v=i&iy=cu'));
const curioStat = (label, stat, fallback) => resourceBox({
    label: 'home.curio.' + label, stat, fallback
});
const curioPanel = (key, vector, ...parts) => panelBlock(compactPanel, parts,
    { ...curioHeading(key, { vector }), tag: 'h3', subheading: true });

const petText = prefix('home.pets.', { plain: true });
const petHeading = guideHeading('home.pets.', 'h2', { plain: true });
const petStats = resourceBox(link('home.pets.statsLink', '/bonuses?v=i&iy=p'));
const petNamedPanel = (key, vector, panel, ...parts) => panelBlock(panel, parts,
    { ...petHeading(key, { vector }), tag: 'h3', subheading: true });

const runeText = prefix('home.runes.', { plain: true });
const runeHeading = guideHeading('home.runes.', 'h2', { plain: true });
const runeStats = resourceBox(link('home.runes.statsLink', '/bonuses?v=i&iy=ru'));
const runeWordPanel = (key, word) => panelBlock({ classes: runePanel.classes + ' ui-guide-panel-mobile-compact' }, [
    runeText(key, 'strong'), { visual: 'runeWordSprites', data: word }, runeText(key + 'Copy', 'div'),
    box('home-runes-bonuses ui-diagram-text', [{ visual: 'runeWordBonuses', data: word }])
]);

const campText = prefix('home.camp.', { localized: true });
const campHeading = guideHeading('home.camp.', 'h3', { localized: true });
const optimizeText = prefix('home.optimizeCamp.', { localized: true });
const optimizeHeading = guideHeading('home.optimizeCamp.', 'h3', { localized: true, inline: true });
const campLink = (name, key, href = campCatalog) => ({ label: name + key, href, localized: true });
const campResource = (key, href) => ({ resource: campLink('home.camp.', key, href) });
const optimizeResource = (key, href) => ({ resource: campLink('home.optimizeCamp.', key, href) });
const campCalculatorLink = {
    resource: campLink('home.camp.', 'calculator', '/tools?x=c'),
    parts: [campText('calculator', 'span')]
};
const campFactorPanel = (sprite, title, keys) => panelBlock(simpleCampPanel, [
    { group: { tag: 'b' }, parts: [sprite, ' ', optimizeText(title, 'span')] },
    { divider: true, style: 'margin-block: .5em' },
    ...keys.map(key => ({ group: { tag: 'p', style: 'margin-block: 1em' }, parts: [
        artwork('factorMarker'), optimizeText(key, 'span')
    ] }))
]);
const campComparisonPanel = (id, count, label) => panelBlock(campPanel, [
    { translated: CAMP.perkNames[id], tag: 'b' }, { visual: 'catComparison', data: count },
    optimizeText(label, 'span')
]);
const campWorkerRows = [
    ['housing', '/bonuses/images/camp/house.png?v=4c438594df', optimizeResource('housingLink', campCatalog + '&is=cphouse')],
    ['jobs', '/bonuses/images/camp/hunt.png?v=f820b88bc7'],
    ['activeCats', campCat, optimizeResource('activeSources', '/bonuses?v=b&b=ccat&c=w')]
].map(([key, sprite, resource], index, rows) => ({
    group: {
        tag: 'div', classes: 'ui-panel-with-icon ui-guide-info-row ui-guide-info-row-roomy' + (index < rows.length - 1 ? ' ui-guide-divider' : '')
    },
    parts: [image(sprite, 'mini'), box('', [
        optimizeText(key, 'b'), '<br>', optimizeText(key + 'Copy', 'span'), ...(resource ? ['<br>', resource] : [])
    ])]
}));

const campCoreBuildings = [
    ['hall', 'Town Hall', 'cphall', '/bonuses/images/camp/hall.png?v=c53d891ad8'], ['tavern', 'Tavern', 'cptavern', '/bonuses/images/camp/tavern.png?v=7745531f8c'],
    ['store', 'Storehouse', 'cpstore', '/bonuses/images/camp/store.png?v=a4a2737861'], ['house', 'Housing', 'cphouse', '/bonuses/images/camp/house.png?v=4c438594df']
];
const campProductionBuildings = [
    ['hunt', 'Hunting Lodge', 'cphunt', '/bonuses/images/camp/hunt.png?v=f820b88bc7'], ['pier', 'Pier', 'cppier', '/bonuses/images/camp/pier.png?v=40a306fbf5'],
    ['lumber', 'Nursery', 'cplumber', '/bonuses/images/camp/lumber.png?v=66a20e7033'], ['mine', 'Mine', 'cpmine', '/bonuses/images/camp/mine.png?v=8d0eeb4af1']
];
const campBuildingTiles = buildings => box('ui-guide-pair ui-guide-pair-tight', buildings.map(([id, name, filter, sprite]) =>
    panelBlock(campPanel, [
        { group: { tag: 'b' }, parts: [image(sprite), ' ', term('display', name)] },
        campText(id + 'Copy'), campResource('upgradesLink', campCatalog + '&is=' + filter)
    ])));

const campConstraints = [
    ['housing', '/bonuses/images/camp/house.png?v=4c438594df'], ['jobs', '/bonuses/images/camp/mine.png?v=8d0eeb4af1'], ['activeCats', campCat]
].map(([key, sprite]) => box('ui-guide-divider ui-panel-with-icon ui-guide-info-row', [
    image(sprite), box('', [campText(key, 'b'), '<br>', campText(key + 'Copy', 'span')])
]));
const campEffects = box('ui-comparison-table ui-comparison-table-mobile-compact home-camp-effect', [
    box('', [...campCoreBuildings, ['hunt', null, null, '/bonuses/images/camp/hunt.png?v=f820b88bc7']].map(([id, name, , sprite]) =>
        box('', [
            box('', [
                box('ui-panel-with-icon ui-guide-info-row', [
                    image(sprite),
                    box('', [name ? term('display', name) : campText('production', 'span')], 'b')
                ])
            ], 'th'),
            box('', [artwork('upArrow'), campText(id + 'Effect', 'span')], 'td')
        ], 'tr')
    ), 'tbody')
], 'table');

const advancedClasses = [
    { id: 'warrior', name: 'Warrior', attribute: 'strength', tree: 'pwa', platforms: [[8, 64, 104, 5]] },
    { id: 'rogue', name: 'Rogue', attribute: 'dexterity', tree: 'pr', platforms: [[8, 64, 104, 5], [30, 34, 60, 5]] },
    { id: 'mage', name: 'Mage', attribute: 'intelligence', tree: 'pm', platforms: [[8, 64, 104, 5], [30, 39, 60, 5], [8, 14, 35, 5], [77, 14, 35, 5]] }
];
const classText = prefix('home.classes.');
const classHeading = guideHeading('home.classes.', 'h2');
const classSprite = id => ({ visual: 'classSprite', data: id });
const className = name => text('display:' + name, 'strong');
const classTree = code => ({ resource: link('home.classes.tree', '/bonuses?v=i&iy=pr&is=' + code) });
const difficultyText = prefix('home.difficulties.');
const difficultyHeading = guideHeading('home.difficulties.', 'h3');

const guildText = prefix('home.guild.', { plain: true });
const guildHeading = guideHeading('home.guild.', 'h2', { plain: true });
const guildArrow = artwork('rightArrow');
const guildDiagram = steps => panelBlock(compactPanel, [
    box('ui-diagram-flow ui-diagram-flow-captioned ui-diagram-flow-tight ui-diagram-centered',
        steps.flatMap(([label, sprite], index) => [
            ...(index ? [guildArrow] : []),
            box('ui-diagram-step ui-diagram-step-wrap', [image(sprite, 'diagram'), '<br>', guildText(label, 'span')])
        ]))
]);
const guildActions = (heading, actions) => panelBlock(compactPanel, [{
    list: actions.map(action => 'home.guild.' + action)
}], { ...guildHeading(heading), tag: 'h3', subheading: true });
const guildRewards = [
    ['funds', '/shell/images/mechanics/guild/funds.png?v=25ad298511'],
    ['xp', '/shell/images/mechanics/guild/xp.png?v=df1bb4b439'],
    ['seals', '/shell/images/mechanics/guild/seals.png?v=f857c93a9d']
].map(([key, sprite], index) =>
    box('ui-panel-with-icon ui-guide-info-row ui-guide-info-row-roomy' +
        (index ? ' ui-guide-divider ui-guide-divider-before' : ''), [
        image(sprite, 'mini'), box('', [guildText(key, 'strong'), '<br>', guildText(key + 'Copy', 'span')])
    ]));
const guildResearch = [
    ['heights', '/shell/images/mechanics/guild/heights.png?v=bbe057de47', 'heightsCopy'],
    ['growth', '/shell/images/mechanics/guild/growth.png?v=a0e9862638', 'growthCopy'],
    ['stock', '/shell/images/mechanics/guild/stock.png?v=edd6bf9ade', 'stockEffect'],
    ['sealRewards', '/shell/images/mechanics/guild/seal-rewards.png?v=4d5d0529ef', 'sealRewardsCopy'],
    ['contribution', '/shell/images/mechanics/guild/contribution.png?v=0cf7febc93', 'contributionCopy'],
    ['efficiency', '/shell/images/mechanics/guild/efficiency.png?v=2f6c86c9eb', 'efficiencyCopy']
].map(([key, sprite, effect]) => box('', [
    { group: { tag: 'th' }, parts: [
        box('ui-panel-with-icon ui-guide-info-row', [image(sprite, 'mini'), guildText(key, 'strong')])
    ] },
    box('', [guildArrow], 'td'),
    { group: { tag: 'td', style: 'text-align: start' }, parts: [guildText(effect, 'span')] }
], 'tr'));

const fishingStat = id => ({ id, label: 'home.fishing.stat.' + id });
const fishingSections = createFishingSections({
    modes: {
        heading: 'home.fishing.modes',
        panels: [
            { heading: 'home.fishing.online', paragraph: 'home.fishing.onlineCopy', icon: 'fishingRod' },
            { heading: 'home.fishing.offline', paragraph: 'home.fishing.offlineCopy', icon: 'fishingAfk' }
        ],
        overlayLink: { label: 'home.fishing.moreFish', detail: 'catch-more-fish' }
    },
    resources: [
        {
            heading: 'home.fishing.rods', icon: 'fishingRod', divided: true,
            paragraphs: ['home.fishing.rodsCopy'],
            resource: link('home.fishing.rodsLink', '/bonuses?v=i&iy=g&is=fishing_rod')
        },
        {
            heading: 'home.progression', divided: true,
            paragraphs: ['home.progressionCopy'],
            resource: link('home.fishing.progression', '/bonuses?v=i&iy=pr&is=pfi')
        },
        { ...hourglassTimeSkip('home.timeSkip.fishing'), afterPanels: ['home.timeSkip.fishingRecords'] },
        {
            heading: 'home.mining.relatedStats', divided: true,
            groups: [
                { heading: 'home.fishing.efficiency', stats: ['fishing_power', 'fishing_speed'].map(fishingStat) },
                { heading: 'home.fishing.rewards', stats: [
                    'fishing_multiloot', 'fishing_manual_multiloot', 'fishing_focus_multiloot',
                    'fishing_weight', 'drop_quantity', 'fishing_offline_gains', 'fishing_experience', 'all_experience'
                ].map(fishingStat) }
            ]
        }
    ]
});

const fishGoalText = prefix('home.fishGoal.');
const fishGoalHeading = guideHeading('home.fishGoal.', 'h3');
const fishGoalPanel = parts => panelBlock({ classes: 'ui-guide-panel-block ui-guide-stack' }, parts);
const fishGoalSprite = variant => image('/items/images/materials/fishing/swordfish.png?v=224418a2f0', variant);
const fishGoalCaption = key => box('ui-guide-caption', [fishGoalText(key, 'span')]);
const fishGoalStat = id => ({ stats: [{ id, label: 'home.fishGoal.stat.' + id }] });
const fishGoalWeight = kg => fishGoalText('kg' + kg, 'span');
const fishGoalBar = (width, classes = 'ui-guide-positive') => ({
    group: { tag: 'div', classes: 'ui-bar ' + classes, style: `width:${width}%` }, parts: []
});
const fishGoalPowerExample = fishGoalPanel([
    fishGoalText('powerExample', 'strong'),
    ...[[5, 100], [8, 100], [10, 100], [12, 0]].map(([kg, chance]) =>
        box('home-fish-goal-row', [
            box('home-fish-goal-weight', [fishGoalSprite('mini'), fishGoalWeight(kg)]),
            box(chance ? 'ui-guide-positive' : 'ui-guide-critical', [`${chance}% ${chance ? '✓' : '×'}`], 'strong')
        ])),
    box('home-fish-goal-row', [fishGoalText('powerSuccess', 'span'), box('ui-guide-positive', ['75%'], 'strong')]),
    box('ui-bar-track home-fish-goal-success', [fishGoalBar(75)])
]);
const fishGoalCell = kg => box('ui-guide-cell home-fish-goal-cell', [fishGoalSprite('diagram'), fishGoalWeight(kg)]);
const fishGoalTrophies = fishGoalPanel([
    ...[1, 2, 12, 36].map(ratio => {
        const bonus = trophyWeightBonus(ratio);
        return box('home-fish-goal-trophy', [
            box('', [`${ratio}×`], 'span'),
            box('ui-bar-track', [fishGoalBar(bonus / trophyWeightBonus(36) * 100)]),
            box('ui-guide-positive', [`+${bonus}%`], 'strong')
        ]);
    }),
    fishGoalCaption('trophyCaption')
]);
const fishGoalDistribution = (primary, secondary) => box('ui-bar-track home-fish-goal-distribution',
    [primary, secondary].map((share, index) => ({
        group: {
            tag: 'span', classes: index ? 'home-fish-goal-secondary' : 'home-fish-goal-primary',
            style: `width:${share}%`
        },
        parts: [`${formatFixedNumber(share, { maximumFractionDigits: 1 })}%`]
    })));
const fishGoalBonus = (amount, label, emphasis = 'ui-guide-positive') => [
    box('home-fish-goal-amount ui-guide-value ' + emphasis, [amount], 'strong'), fishGoalText(label, 'span')
];

const accountTimeline = box('ui-guide-section ui-guide-section-opening', [{ visual: 'accountTimeline' }], 'section');

export const homepageGuideSections = {
    hourglass: hourglassSections, fishing: fishingSections, quests: questSections,
    'account-progression': [
        { title: 'home.quests.act1', showStatsUnavailable: false, blocks: [accountTimeline] },
        ...['home.quests.act2', 'home.quests.act3'].map(title => ({
            title, showStatsUnavailable: false, blocks: [text('home.account.upcoming', 'p', { localized: true })]
        }))
    ]
};
export const homepageGuideNavigation = {
    fishing: fishingNavigation, quests: questNavigation,
    'account-progression': {
        labels: questNavigation.labels,
        stretch: true
    }
};

const aboutGameText = prefix('home.aboutGame.', { localized: true });
const aboutGameHeading = guideHeading('home.aboutGame.', 'h2', { localized: true });

export const homepageDetails = {
    'account-progression': {
        title: 'home.account.title',
        showStatsUnavailable: false,
        blocks: [accountTimeline]
    },
    'about-game': {
        title: 'home.aboutGame.title',
        articleClasses: 'ui-guide-prose',
        showStatsUnavailable: false,
        blocks: [
            box('', [text('home.aboutGame.name', 'strong', { localized: true }), ' ', aboutGameText('intro', 'span')], 'p'),
            aboutGameText('offline'),
            section(aboutGameHeading('social', { vector: 'people' }), [aboutGameText('socialCopy')]),
            section(aboutGameHeading('progress', { vector: 'clock' }), [aboutGameText('progressPace'), aboutGameText('progressCopy')]),
            section(aboutGameHeading('access', { vector: 'cart' }), [aboutGameText('shop'), aboutGameText('earn')]),
            section(aboutGameHeading('audience'), [
                box('ui-guide-pair ui-guide-pair-tight ui-guide-pair-collapse', [
                    { panel: compactPanel, heading: aboutGameHeading('fits', { tag: 'h3', vector: 'check-circle', classes: 'ui-guide-positive' }),
                        list: ['fitsProgress', 'fitsOptimization', 'fitsSquad', 'fitsBackground'].map(key => 'home.aboutGame.' + key) },
                    { panel: compactPanel, heading: aboutGameHeading('skips', { tag: 'h3', vector: 'alert-circle', classes: 'ui-guide-critical' }),
                        list: ['skipsMmo', 'skipsSocial', 'skipsAction', 'skipsSpeed'].map(key => 'home.aboutGame.' + key) }
                ])
            ])
        ]
    },
    'lone-wolf': {
        title: 'display:Lone Wolf',
        showStatsUnavailable: false,
        blocks: [
            { paragraphs: ['home.loneWolf.intro', 'home.loneWolf.mode'] },
            { heading: 'home.loneWolf.compare', divided: true, parts: [
                { panels: [
                    { heading: 'home.loneWolf.standardMode', vector: 'person', count: 5, tone: 'ui-guide-blue', emphasis: 'home.loneWolf.five' },
                    { heading: 'display:Lone Wolf', vector: 'person', count: 1, tone: 'ui-guide-gold', emphasis: 'home.loneWolf.one' }
                ] },
                { table: {
                    headings: [null, 'home.loneWolf.standard', 'display:Lone Wolf'],
                    rows: [
                        ['home.loneWolf.characters', 5, 1],
                        ['home.loneWolf.armor', 5, 1],
                        ['home.loneWolf.weapons', 5, 1],
                        ['home.loneWolf.bonuses', 'home.loneWolf.no', 'home.loneWolf.yes']
                    ]
                } },
                { paragraphs: ['home.loneWolf.equipment'] }
            ] },
            { heading: 'home.loneWolf.bonuses', divided: true, parts: [
                { paragraphs: ['home.loneWolf.bonusCopy'] },
                panelBlock('ui-guide-panel-flow', [
                    { table: { headings: ['home.loneWolf.stat', 'home.loneWolf.bonus'], bonusSource: true } }
                ])
            ] },
            { heading: 'home.loneWolf.tradeoffs', divided: true, parts: [
                panelBlock('ui-guide-panel-flow', [
                    ...[
                        ['benefit', 'combine', 'ui-guide-positive'],
                        ['cost', 'subtract', 'ui-guide-critical'],
                        ['limit', 'subtract', 'ui-guide-critical']
                    ].map(([key, vector, classes]) => box('ui-panel-with-icon ui-guide-info-row', [
                        { vector, classes: 'ui-guide-icon-info ' + classes },
                        { text: 'home.loneWolf.' + key, tag: 'p' }
                    ]))
                ])
            ] }
        ]
    },
    fishing: {
        title: fishingSections[0].title,
        blocks: [...fishingSections[0].blocks],
        visuals: createFishingVisuals,
        showStatsUnavailable: false,
        articleClasses: 'home-detail-article home-fishing-guide ui-guide'
    },
    hourglass: {
        title: 'hourglassUi:title',
        blocks: [...hourglassSections[0].blocks],
        visuals: createHourglassVisuals,
        showStatsUnavailable: false,
        articleClasses: 'home-detail-article home-hourglass-guide ui-guide'
    },

    'optimize-camp': {
        title: 'home.optimizeCamp.title', showStatsUnavailable: false, articleClasses: 'ui-guide-stack ui-guide-stack-tight ui-guide',
        sectionStack: true, visuals: createOptimizeCampVisuals,
        blocks: [
            optimizeText('intro'),
            section(optimizeHeading('performance', { image: artwork('performanceArrow') }), [
                box('ui-guide-pair ui-guide-pair-tight', [
                    campFactorPanel(image('/bonuses/images/camp/house.png?v=4c438594df', 'mini'), 'building', ['buildingLevel', 'fishUpgrades', 'assignedCats']),
                    campFactorPanel(image(campCat, 'mini'), 'cats', ['catRarity', 'catLevel', 'catBonuses'])
                ]), optimizeResource('reference')
            ]),
            section(optimizeHeading('recruitment', { image: image(campCat, 'mini') }), [
                optimizeText('rarityCopy'), optimizeText('tavernCopy'), optimizeText('hallCopy'),
                panelBlock(campPanel, [artwork('recruitment')]),
                optimizeResource('hallLink', campCatalog + '&is=cphall'),
                optimizeResource('tavernLink', campCatalog + '&is=cptavern')
            ]),
            section(optimizeHeading('characteristics'), [
                optimizeText('characteristicsCopy'), box('ui-guide-pair ui-guide-pair-tight', [
                    campComparisonPanel('jack', 1, 'personalPowerCopy'), campComparisonPanel('lead', 3, 'groupPowerCopy')
                ]), optimizeText('recommended', 'b'), optimizeText('huntingExample'),
                panelBlock(simpleCampPanel, [artwork('recommendations')]), optimizeText('otherBuildings'), optimizeResource('reference')
            ]),
            section(optimizeHeading('workers'), [optimizeText('workersCopy'), panelBlock(simpleCampPanel, campWorkerRows)]),
            section(optimizeHeading('storage'), [
                optimizeText('storageCopy'), panelBlock(campPanel, [
                    optimizeText('collectionInterval', 'span'), optimizeText('eightHours'), artwork('idleStorage'),
                    optimizeText('day'), artwork('continuousStorage'),
                    box('home-camp-meter-label', [optimizeText('startTime', 'span'), optimizeText('endTime', 'span')])
                ]), optimizeText('storageAdvice'), optimizeResource('storageLink', campCatalog + '&is=cpstore')
            ]),
            section(optimizeHeading('planning'), [optimizeText('planningCopy'), campCalculatorLink])
        ]
    },
    camp: {
        title: 'home.camp', showStatsUnavailable: false, articleClasses: 'ui-guide-stack ui-guide-stack-tight',
        sectionStack: true, visuals: createCampVisuals,
        blocks: [
            campText('intro'), campText('shared'), { parts: [campResource('reference')] },
            section(campHeading('core', { image: image('/bonuses/images/camp/hall.png?v=c53d891ad8') }), [campBuildingTiles(campCoreBuildings)]),
            section(campHeading('production', { image: image('/bonuses/images/camp/hunt.png?v=f820b88bc7') }), [campBuildingTiles(campProductionBuildings)]),
            section(campHeading('recruitment', { image: image(campCat) }), [
                campText('recruitmentCopy'), panelBlock(campPanel, [artwork('rarity')]), campText('experience'),
                panelBlock(campPanel, [artwork('training')]), campText('rarityCopy'), campResource('reference')
            ]),
            section(campHeading('assignment', { image: image(campCat) }), [
                campText('assignmentCopy'), panelBlock(campPanel, [artwork('assignment')]), campText('constraints'),
                panelBlock(campPanel, [...campConstraints, campResource('activeSources', '/bonuses?v=b&b=ccat&c=w')])
            ]),
            section(campHeading('upgrades', { vector: 'up' }), [
                campText('upgradesCopy'), panelBlock(campPanel, [campEffects]), campText('newSlot'),
                panelBlock(campPanel, [campText('mineProgression', 'span'), artwork('progression')]), campResource('reference')
            ]),
            section(campHeading('fish', { image: image('/items/images/materials/fishing/orange_snapper.png?v=de3461023a') }), [
                campText('fishCopy'), panelBlock(campPanel, [artwork('fish')]), campText('fishDetails'), campResource('reference')
            ]),
            section(campHeading('storage', { image: image('/bonuses/images/camp/store.png?v=a4a2737861') }), [
                campText('storageCopy'), panelBlock(campPanel, [
                    artwork('storage'), box('ui-guide-accent', [
                        { symbol: '⚠' }, ' ', campText('fullWarning', 'span')
                    ], 'p')
                ]),
                campResource('storageLink', campCatalog + '&is=cpstore')
            ]),
            section(campHeading('planning', { vector: 'calculator' }), [
                campText('planningCopy'),
                campCalculatorLink
            ])
        ]
    },
    runes: {
        title: 'display:Runes', showStatsUnavailable: false, articleClasses: 'home-detail-article home-runes-detail ui-guide',
        blocks: [
            { ...runeText('intro'), params: { runes: ['display', 'Runes'], act: ['display', 'Act 2'] } },
            resourceBox(link('home.runes.itemsLink', '/items?t=rn')), runeStats,
            section(runeHeading('rarity', { vector: 'tiers' }), [
                runeText('rarityCopy'), panelBlock(runePanel, [artwork('runeRarity')])
            ]),
            section(runeHeading('fusion', { vector: 'combine' }), [
                runeText('fusionCopy'), panelBlock({ classes: runePanel.classes + ' ui-guide-panel-flush' }, [artwork('runeFusion')])
            ]),
            section(runeHeading('words', { vector: 'diamond' }), [
                runeText('wordsCopy'), box('ui-guide-pair ui-guide-pair-tight', [
                    runeWordPanel('individual', false), runeWordPanel('word', true)
                ]), runeStats
            ]),
            section(runeHeading('sockets', { vector: 'grid' }), [
                runeText('socketsCopy'),
                { ...runeText('unlockCopy'), params: { gemShop: ['mechanic', 'gem_shop'] } },
                runeText('socketLimitsCopy'), resourceBox(link('home.runes.unlockLink', '/bonuses?v=b&b=rs&c=w'))
            ])
        ]
    },
    pets: {
        title: 'catalog.type.pet', showStatsUnavailable: false, articleClasses: 'home-detail-article home-pets-detail ui-guide',
        blocks: [
            petText('intro'), petStats,
            section(petHeading('acquisition', { vector: 'focus' }), [
                petText('acquisitionCopy'), resourceBox(link('home.pets.acquisitionLink', '/items?t=pt'))
            ]),
            section(petHeading('stats', { vector: 'tiers' }), [petText('statsCopy'), panelBlock(offsetPetPanel, [artwork('petTiers')])]),
            section(petHeading('upgrades', { vector: 'trend' }), [
                box('ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight', [
                    petNamedPanel('levelUp', 'up', petPanel, petText('levelCopy')),
                    petNamedPanel('tierUp', 'tiers', petPanel, petText('tierCopy'))
                ]),
                petNamedPanel('cycle', 'rotate', offsetPetPanel, artwork('petCycle'), petText('cycleCopy')),
                petText('reference'), petStats,
                petNamedPanel('protection', 'shield', offsetPetPanel, petText('protectionCopy'))
            ]),
            section(petHeading('instant', { vector: 'bolt' }), [{ group: { tag: 'p' }, parts: [
                petText('instantBefore', ''), { resource: { href: '/items?i=ck' }, parts: [
                    { term: ['item', 'canned_knowledge', 'Canned Knowledge'] }
                ] }, petText('instantAfter', '')
            ] }]),
            section(petHeading('slymes', { vector: 'focus' }), [
                petText('eggCopy'), petText('slymeCopy'), panelBlock(offsetPetPanel, [artwork('petFlow')])
            ]),
            section(petHeading('management', { vector: 'person' }), [petText('managementCopy'),
                panelBlock(offsetPetPanel, [['serviceTier', '▱'], ['salvage', '✧'], ['reroll', '⤨'], ['skin', '◈']].map(([key, symbol], index) =>
                    box('home-pets-service ui-panel-with-icon ui-guide-info-row' + (index ? ' ui-guide-divider ui-guide-divider-before' : ''), [
                        { symbol, classes: 'home-pets-icon' }, box('', [petText(key, 'strong'), petText(key + 'Copy')])
                    ])))
            ])
        ]
    },
    guild: {
        title: 'home.guild.title', showStatsUnavailable: false,
        articleClasses: 'ui-guide-stack ui-guide-stack-tight', sectionStack: true,
        blocks: [
            guildText('intro'),
            section(guildHeading('benefit', { image: image('/shell/images/mechanics/guild/stock.png?v=edd6bf9ade', 'heading') }), [
                guildText('benefitCopy'), guildDiagram([['activity', '/shell/images/mechanics/guild/activity.png?v=fb59f4a1f9'], ['seals', '/shell/images/mechanics/guild/seals.png?v=f857c93a9d'], ['items', '/shell/images/mechanics/guild/stock.png?v=edd6bf9ade']]),
                guildText('stockCopy')
            ]),
            section(guildHeading('stayActive', { image: image('/shell/images/mechanics/guild/activity.png?v=fb59f4a1f9', 'heading') }), [
                box('ui-guide-pair ui-guide-pair-tight', ['personalBenefit', 'collectiveBenefit'].map(key =>
                    panelBlock(compactPanel, [guildText(key + 'Copy')],
                        { ...guildHeading(key), tag: 'h3', subheading: true })))
            ]),
            section(guildHeading('memberActivity', { image: image('/shell/images/mechanics/guild/calendar.png?v=111438bc65', 'heading') }), [
                box('ui-guide-pair ui-guide-pair-tight', [
                    guildActions('daily', ['login', 'donate', 'support']),
                    guildActions('weekly', ['kill', 'boss', 'mine', 'wood'])
                ]), guildText('activityCopy'), guildText('counting')
            ]),
            section(guildHeading('weeklyChest', { image: image('/shell/images/mechanics/guild/chest.png?v=97f5b4bdea', 'heading') }), [
                guildText('chestCopy'), guildDiagram([['members', '/shell/images/mechanics/guild/guild.png?v=e980d01fcc'], ['total', '/shell/images/mechanics/guild/activity.png?v=fb59f4a1f9'], ['chest', '/shell/images/mechanics/guild/chest.png?v=97f5b4bdea']]),
                panelBlock(compactPanel, guildRewards), guildText('limit')
            ]),
            section(guildHeading('research', { image: image('/shell/images/mechanics/guild/research.png?v=f6f48e088b', 'heading') }), [
                guildText('researchCopy'),
                panelBlock(compactPanel, [box('ui-comparison-table ui-comparison-table-mobile-compact', [
                    box('', guildResearch, 'tbody')
                ], 'table')])
            ])
        ]
    },
    curio: {
        title: 'display:Curios', showStatsUnavailable: false, articleClasses: 'home-detail-article home-curio-detail ui-guide',
        blocks: [
            { group: { tag: 'p' }, parts: [
                { ...curioText('introStart', ''), params: { curios: ['display', 'Curios'] } },
                { resource: { href: '/items?i=fs' }, parts: [
                    { ...curioText('fateSpirals', ''), params: { fateSpiral: ['item', 'fate_spiral', 'Fate Spiral'] } }
                ] }, curioText('introEnd', '')
            ] },
            section(curioHeading('rarity', { vector: 'diamond' }), [
                curioText('rarityCopy'), panelBlock(compactPanel, [box('home-curio-rarity',
                    ['common', 'uncommon', 'rare', 'epic', 'legendary'].map(key =>
                        box('ui-rarity-' + key, [{ symbol: '◇' }, curioText(key, '')])))]), curioCatalog
            ]),
            section(curioHeading('pedestals', { vector: 'grid' }), [curioText('pedestalsCopy'), artwork('curioPedestals')]),
            section(curioHeading('upgrading', { vector: 'trend' }), [
                curioText('upgradingCopy'), box('ui-guide-pair ui-guide-pair-tight ui-guide-pair-captioned ui-guide-pair-collapse', [
                    curioPanel('ascension', 'tiers', curioText('ascensionCopy'), curioText('ascensionRarity')),
                    curioPanel('leveling', 'focus', curioText('levelingCopy'), curioText('levelingCost'))
                ]), curioText('upgradesCatalog'), curioCatalog
            ]),
            section(curioHeading('production', { vector: 'focus' }), [
                curioText('productionCopy'), curioStat('production', 'curio_coins', 'ca'),
                curioPanel('capacity', 'warning', curioText('capacityCopy'), curioStat('capacitySources', 'curio_coin_capacity', 'cs'))
            ]),
            section(curioHeading('dismantling', { vector: 'hammer' }), [
                curioText('dismantlingCopy'), curioCatalog, curioPanel('essence', 'spark', curioText('essenceCopy'))
            ])
        ]
    },
    engineer: {
        title: 'display:Engineer',
        blocks: [
            { paragraphs: ['home.engineering.intro'], resource: engineerUpgrades, opening: true },
            { heading: 'home.engineering.production', icon: 'engineer', divided: true,
                paragraphs: ['home.engineering.productionCopy'],
                chain: [
                    ['idea', '/items/images/engineer/idea.png?v=aabed75749'],
                    ['blueprint', '/items/images/engineer/blueprint.png?v=bd6dace299'],
                    ['runic_blueprint', '/items/images/engineer/runic_blueprint.png?v=6fade41833'],
                    ['sun_scroll', '/items/images/engineer/sun_scroll.png?v=b719074452']
                ],
                afterPanels: ['home.engineering.consumption'],
                warning: ['home.engineering.warning', 'home.engineering.warningCopy'] },
            { heading: 'home.engineering.speed', icon: 'engineeringSpeed', divided: true,
                paragraphs: ['home.engineering.speedCopy'], resource: productionUpgrades },
            { heading: 'home.engineering.upgrades', icon: 'engineeringUpgrades', divided: true,
                paragraphs: ['home.engineering.upgradeCopy'],
                list: ['home.engineering.mechanics', 'home.engineering.experience',
                    'home.engineering.portalKills', 'home.engineering.levelCaps'],
                resource: engineerUpgrades },
            { heading: 'home.pilot.tools', divided: true,
                tool: annotated(productionCalculator, 'home.engineering.calculatorNote') }
        ]
    },
    'improve-engineering': {
        title: 'home.engineeringGoal',
        blocks: [
            { heading: 'home.engineering.speed', icon: 'engineeringSpeed', opening: true,
                paragraphs: ['home.engineering.improveProductionCopy'], resource: productionUpgrades },
            { heading: 'home.engineering.balance', icon: 'engineeringBalance', divided: true,
                paragraphs: ['home.engineering.consumption', 'home.engineering.balanceCopy'],
                balance: { heading: 'home.engineering.example', production: 100, spent: 120 },
                afterPanels: ['home.engineering.exampleCopy'] },
            { heading: 'home.engineering.planning', icon: 'calculator', divided: true, parts: [
                text('home.engineering.planningCopy', 'p'),
                { resource: productionCalculator, parts: [text(productionCalculator.label, 'span')] }
            ] },
            { heading: 'home.engineering.related', divided: true, resources: [productionUpgrades, engineerUpgrades] }
        ]
    },
    quests: {
        title: 'home.quests.title',
        showStatsUnavailable: false,
        blocks: [...questSections[0].blocks]
    },
    bonfire: {
        title: 'mechanic:bonfire',
        stackComparisonOnMobile: true,
        blocks: [
            {
                paragraphs: ['home.bonfire.intro'],
                resources: [
                    link('home.bonfire.bonuses', '/bonuses?v=i&iy=b'),
                    link('home.bonfire.ashBonuses', '/bonuses?v=i&iy=ba'),
                    link('home.bonfire.sacrificeBonuses', '/bonuses?v=i&iy=bs')
                ]
            },
            {
                heading: 'home.bonfire.acquisition', divided: true,
                paragraphs: ['home.bonfire.ashCurrency'],
                panels: [
                    {
                        heading: 'home.bonfire.burning', icon: 'bonfire',
                        inline: { parts: [
                            'home.bonfire.burningStart',
                            link('home.bonfire.logs', '/items?t=wd'),
                            'home.bonfire.burningAnd',
                            link('home.bonfire.coal', '/items?i=chd,plf'),
                            'home.bonfire.burningEnd'
                        ] },
                        emphasis: 'home.bonfire.optimalHeat',
                        emphasisCopy: 'home.bonfire.optimalHeatCopy'
                    },
                    {
                        heading: 'home.bonfire.kills', icon: 'attack',
                        paragraph: 'home.bonfire.killsCopy',
                        resources: [link('home.bonfire.killSources', '/bonuses?b=ac')]
                    }
                ]
            },
            {
                heading: 'home.bonfire.heatedZones', icon: 'bonfire', divided: true,
                paragraphs: ['home.bonfire.heatedZonesCopy', 'home.bonfire.heatedCondition'],
                resource: link('home.bonfire.heatedSources', '/bonuses?cd=f')
            },
            {
                heading: 'home.bonfire.branches', divided: true,
                stackedPanels: [
                    {
                        heading: 'display:Ash', paragraphs: ['home.bonfire.ashCopy'],
                        resources: [link('home.bonfire.ashBonuses', '/bonuses?v=i&iy=ba')]
                    },
                    {
                        heading: 'home.bonfire.sacrifice',
                        paragraphs: ['home.bonfire.sacrificeCopy', 'home.bonfire.sacrificeCapCopy'],
                        resources: [
                            link('home.bonfire.sacrificeBonuses', '/bonuses?v=i&iy=bs'),
                            link('home.bonfire.capSources', '/bonuses?b=sl')
                        ]
                    }
                ]
            },
            {
                heading: 'home.bonfire.refund', icon: 'sacrificeRefund', divided: true,
                paragraphs: ['home.bonfire.refundCopy'],
                resource: link('home.bonfire.refundSources', '/bonuses?b=sr')
            }
        ]
    },
    hunter: {
        title: 'mechanic:hunter',
        blocks: [
            {
                paragraphs: ['home.hunter.intro'],
                resource: hunterUpgrades
            },
            {
                heading: 'home.hunter.upgrading', icon: 'hunter', divided: true,
                paragraphs: ['home.hunter.upgradingCopy', 'home.hunter.maxLevelCopy'],
                resource: link('home.hunter.maxLevelSources', '/bonuses?b=hl')
            },
            {
                heading: 'home.hunter.reducingCosts', icon: 'hunterCostReduction', divided: true,
                paragraphs: ['home.hunter.reducingCostsCopy'],
                resource: hunterCostSources
            },
            {
                heading: 'home.hunter.resourceRefund', icon: 'hunterRefund', divided: true,
                paragraphs: ['home.hunter.resourceRefundCopy'],
                resource: link('home.hunter.refundSources', '/bonuses?b=ht')
            },
            {
                heading: 'home.hunter.accumulatingDiscount', icon: 'hunterCostCruncher', divided: true,
                paragraphs: ['home.hunter.discountCopy'],
                hunterDiscount: {
                    rows: [
                        [0, 100], [1, 90], [2, 80], [3, 70], [4, 60], [5, 50],
                        [6, 40], [7, 30], [8, 20], [9, 10], [10, 1]
                    ],
                    calculator: {
                        parts: [
                            'home.hunter.calculatorStart',
                            { ...hunterUpgrades, label: 'home.hunter.calculatorUpgrades' },
                            'home.hunter.calculatorDetails',
                            { ...hunterCostSources, label: 'home.hunter.calculatorCost' },
                            'home.hunter.calculatorAnd',
                            link('home.hunter.calculatorDiscount', '/bonuses?v=i&iq=Hunter+Cost+Cruncher&iy=gs'),
                            'home.hunter.calculatorEnd'
                        ]
                    }
                }
            }
        ]
    },
    smithing: {
        title: 'nav:smith',
        blocks: [
            { paragraphs: ['home.smith.intro'], resource: smithRecipes },
            {
                heading: 'display:Smeltery', icon: 'smeltery', divided: true,
                paragraphs: ['home.smith.smelteryCopy'], resource: smelteryRecipes
            },
            {
                heading: 'home.smith.craft', icon: 'attack', divided: true,
                paragraphs: ['home.smith.craftCopy'], resource: craftGuide
            },
            {
                heading: 'home.timeSkip', icon: 'fuel', divided: true,
                inline: {
                    parts: [{ ...link('Solid Fuel', '/items?i=sofu'), displayLabel: true }, 'home.timeSkip.smithing']
                }
            },
            { heading: 'home.smith.stats', divided: true, statLinks: [smithMulticraft, smithSpeed] },
            {
                heading: 'home.pilot.tools', divided: true,
                tool: annotated(recipes, 'home.smith.calculatorNote')
            }
        ]
    },
    craft: {
        title: 'home.craft',
        blocks: [
            {
                heading: smithMulticraft.label,
                paragraphs: ['home.craft.multicraftCopy'],
                resource: { ...smithMulticraft, label: 'home.craft.multicraftSources' }
            },
            {
                heading: smithSpeed.label, divided: true,
                paragraphs: ['home.craft.speedCopy'],
                resource: { ...smithSpeed, label: 'home.craft.speedSources' }
            },
            { divided: true, resource: { ...smithRecipes, label: 'home.craft.recipes' }, tool: recipes }
        ]
    },
    mining: {
        title: 'display:Mining',
        blocks: [
            { paragraphs: ['home.mining.intro'], resource: deposits },
            {
                heading: 'home.mining.tool', icon: 'pickaxe', divided: true,
                paragraphs: ['home.mining.toolCopy'], resource: pickaxes
            },
            {
                heading: 'home.mining.modes', divided: true,
                panels: [
                    { heading: 'home.mining.online', paragraph: 'home.mining.onlineCopy', icon: 'pickaxe' },
                    { heading: 'home.mining.offline', paragraph: 'home.mining.offlineCopy', icon: 'miningAfk' }
                ],
                afterPanels: ['home.mining.initialAfk'],
                resource: mineGuide
            },
            hourglassTimeSkip('home.timeSkip.mining'),
            {
                heading: 'home.mining.processing', icon: 'smeltery', divided: true,
                paragraphs: ['home.mining.processingCopy'], resource: link('home.mining.smeltery', '/items?m=sm')
            },
            {
                heading: 'home.progression', divided: true,
                paragraphs: ['home.progressionCopy'],
                resource: link('home.mining.progression', '/bonuses?v=i&iy=pr&is=pi')
            },
            {
                heading: 'home.mining.relatedStats', divided: true,
                groups: [
                    { heading: 'home.mining.efficiency', stats: ['mining_power', miningSpeed, ...miningPower.slice(1)] },
                    { heading: 'home.mining.rewards', stats: [
                        'mining_multiloot', 'drop_quantity', miningAfk, 'mining_experience'
                    ] }
                ]
            }
        ]
    },
    'mine-more-ore': {
        title: 'home.mine',
        blocks: [
            { paragraphs: ['home.mineCopy'] },
            {
                heading: 'home.mining.morePower', icon: 'pickaxe', divided: true,
                paragraphs: ['home.mining.oneHit', 'home.mining.cap', 'home.mining.afterCap'],
                hitExample: { required: 100, base: 80, critChance: 25, critical: 160 },
                stats: miningPower
            },
            {
                heading: 'home.mining.moreSpeed', icon: 'miningSpeed', divided: true,
                paragraphs: ['home.mining.speedCopy'], stats: [miningSpeed]
            },
            {
                heading: 'home.mining.moreLoot', icon: 'miningLoot', divided: true,
                stackedPanels: [
                    { heading: 'home.mining.baseLoot', entries: [{ stat: 'mining_multiloot', copy: 'home.mining.baseLootCopy' }] },
                    { heading: 'home.mining.extraLoot', entries: [{ stat: 'drop_quantity', copy: 'home.mining.extraLootCopy' }] }
                ]
            },
            {
                heading: 'home.mining.moreAfk', icon: 'miningAfk', divided: true,
                paragraphs: ['home.mining.afkCopy'], stats: [miningAfk]
            },
            { heading: 'home.related', divided: true, resources: [deposits, pickaxes] }
        ]
    },

    woodcutting: {
        title: 'display:Woodcutting',
        stackComparisonOnMobile: true,
        blocks: [
            { paragraphs: ['home.woodcutting.intro'], resource: trees },
            {
                heading: 'home.mining.tool', icon: 'axe', divided: true,
                paragraphs: ['home.woodcutting.toolCopy'], resource: axes
            },
            {
                heading: 'home.woodcutting.modes', divided: true,
                panels: [
                    { heading: 'home.woodcutting.online', paragraph: 'home.mining.onlineCopy', icon: 'axe' },
                    { heading: 'home.woodcutting.offline', paragraph: 'home.woodcutting.offlineCopy', icon: 'woodAfk' }
                ],
                afterPanels: ['home.woodcutting.initialAfk'],
                resource: woodGuide
            },
            hourglassTimeSkip('home.timeSkip.woodcutting'),
            {
                heading: 'home.woodcutting.processing', icon: 'charcoal', divided: true,
                paragraphs: ['home.woodcutting.processingCopy'], resource: link('home.mining.smeltery', '/items?m=sm')
            },
            {
                heading: 'home.progression', divided: true,
                paragraphs: ['home.progressionCopy'],
                resource: link('home.woodcutting.progression', '/bonuses?v=i&iy=pr&is=pw')
            },
            {
                heading: 'home.mining.relatedStats', divided: true,
                groups: [
                    { heading: 'home.woodcutting.efficiency', stats: [woodPower[0], woodSpeed, ...woodPower.slice(1)] },
                    { heading: 'home.woodcutting.rewards', stats: [woodLoot, 'drop_quantity', woodAfk, 'woodcutting_experience'] }
                ]
            }
        ]
    },
    'gather-more-wood': {
        title: 'home.chop',
        blocks: [
            { paragraphs: ['home.chopCopy'] },
            {
                heading: 'home.woodcutting.morePower', icon: 'axe', divided: true,
                paragraphs: ['home.woodcutting.oneHit', 'home.woodcutting.cap', 'home.woodcutting.afterCap'],
                hitExample: { required: 100, base: 80, critChance: 25, critical: 160, labels: 'home.woodcutting' },
                stats: woodPower
            },
            {
                heading: 'home.woodcutting.moreSpeed', icon: 'woodSpeed', divided: true,
                paragraphs: ['home.woodcutting.speedCopy'], stats: [woodSpeed]
            },
            {
                heading: 'home.mining.moreLoot', icon: 'woodLoot', divided: true,
                stackedPanels: [
                    { heading: 'home.mining.baseLoot', entries: [{ stat: woodLoot, copy: 'home.woodcutting.baseLootCopy' }] },
                    { heading: 'home.mining.extraLoot', entries: [{ stat: 'drop_quantity', copy: 'home.woodcutting.extraLootCopy' }] }
                ]
            },
            {
                heading: 'home.woodcutting.moreAfk', icon: 'woodAfk', divided: true,
                paragraphs: ['home.woodcutting.afkCopy'], stats: [woodAfk]
            },
            { heading: 'home.related', divided: true, resources: [trees, axes] }
        ]
    },


    'catch-more-fish': {
        title: 'home.fish',
        articleClasses: 'home-detail-article home-fish-goal-guide ui-guide',
        blocks: [
            { paragraphs: ['home.fishCopy'] },
            section(fishGoalHeading('power', { icon: 'fishingRod' }), [
                fishGoalText('powerCopy'), fishGoalText('powerWeight'), fishGoalPowerExample,
                box('home-fish-goal-after-visual', [fishGoalText('powerAdvice')]), fishGoalStat('fishing_power')
            ]),
            section(fishGoalHeading('speed', {
                image: image('/bonuses/images/progression/fishing_speed.png?v=30d69d1c21', 'heading')
            }), [fishGoalText('speedCopy'), fishGoalStat('fishing_speed')]),
            section(fishGoalHeading('loot', { vector: 'grid' }), [
                box('ui-guide-pair ui-guide-pair-collapse', [
                    fishGoalPanel([
                        fishGoalStat('fishing_multiloot'), fishGoalText('multiCopy', 'div'),
                        box('ui-guide-pair', [fishGoalCell(5), fishGoalCell(5)]),
                        box('ui-guide-positive', [fishGoalText('lootTotal', 'span')], 'strong')
                    ]),
                    fishGoalPanel([
                        fishGoalStat('fishing_weight'), fishGoalText('weightCopy', 'div'), fishGoalCell(10),
                        box('ui-guide-positive', [fishGoalText('lootTotal', 'span')], 'strong')
                    ])
                ]),
                box('home-fish-goal-after-visual', [fishGoalText('lootCopy')])
            ]),
            section(fishGoalHeading('trophies', { vector: 'spark' }), [
                fishGoalText('trophyCopy'),
                fishGoalText('trophyRecordBonus'),
                fishGoalText('trophyStarChance'),
                fishGoalText('trophyAdvice'),
                fishGoalTrophies
            ]),
            section(fishGoalHeading('location'), [
                fishGoalText('locationCopy'),
                fishGoalPanel([
                    box('', ['Magic Find: 0'], 'strong'), fishGoalDistribution(89.958, 9),
                    box('', ['Magic Find: 300'], 'strong'), fishGoalDistribution(73.926323, 22.754729),
                    box('ui-guide-caption home-fish-goal-legend', [
                        box('ui-guide-positive', ['● ', fishGoalText('primary', 'span')], 'span'),
                        box('home-fishing-secondary', ['● ', fishGoalText('secondary', 'span')], 'span'),
                        box('', ['● ', fishGoalText('noCatch', 'span')], 'span')
                    ])
                ]),
                box('home-fish-goal-after-visual', [fishGoalText('magicFindCopy')]), fishGoalStat('drop_quantity')
            ]),
            section(fishGoalHeading('online'), [
                fishGoalText('onlineCopy'),
                fishGoalPanel([
                    box('ui-guide-pair', [
                        box('home-fish-goal-bonuses', [
                            fishGoalCaption('focus'), ...fishGoalBonus('+120%', 'multiloot'),
                            ...fishGoalBonus('+2%', 'weight', 'home-fishing-accent')
                        ]),
                        box('home-fish-goal-bonuses', [
                            fishGoalCaption('minigame'), ...fishGoalBonus('+40%', 'multiloot')
                        ])
                    ]),
                    fishGoalCaption('onlineCaption')
                ]),
                box('home-fish-goal-after-visual', [fishGoalText('manualLimit')]), { resource: fishingTree }
            ]),
            section(fishGoalHeading('afk', { icon: 'fishingAfk' }), [
                fishGoalText('afkCopy'), fishGoalStat('fishing_offline_gains')
            ]),
            section(fishGoalHeading('related'), [
                box('ui-guide-stack', [
                    { resource: fishingSpots }, { resource: fishingRods },
                    { resource: link('home.fishGoal.hourglasses', '/items?i=1hh,8hh,24hh') },
                    { overlayLink: { label: 'home.fishGoal.mechanics', detail: 'fishing' } }
                ])
            ])
        ]
    },

    'classes-talents': {
        title: 'home.classes.title', showStatsUnavailable: false, articleClasses: 'home-detail-article home-classes-detail ui-guide',
        blocks: [
            classText('intro'), panelBlock(classTile, [classSprite('beginner'), term('classGuide', 'beginner', 'strong'), classTree('pn')]),
            artwork('classBranch'),
            box('home-class-grid', advancedClasses.map(entry => panelBlock(classTile, [
                classSprite(entry.id), className(entry.name), { group: { tag: 'small' }, parts: [classText('primaryAttribute', 'span')] },
                box('home-class-attribute home-class-' + entry.id, [term('classGuide', entry.attribute, 'span')], 'span'),
                { divider: true }, { group: { tag: 'small' }, parts: [classText('focus', 'span')] }, classText(entry.id + '.focus', 'span'), classTree(entry.tree)
            ]))),
            section(classHeading('attributes', { vector: 'columns' }), [classText('attack'), classText('weapons')]),
            section(classHeading('characterProgression', { vector: 'branch' }), [classText('points'), classText('passives')]),
            section(classHeading('choose', { vector: 'scales' }), [panelBlock(classPanel, advancedClasses.map((entry, index) =>
                box('home-class-entry ui-panel-with-icon ui-guide-info-row' + (index ? ' ui-guide-divider ui-guide-divider-before' : ''), [
                    classSprite(entry.id), box('', [
                        { group: { tag: 'strong' }, parts: [
                            text('display:' + entry.name, 'span'), ' - ', classText(entry.id + '.stage', 'span')
                        ] }, classText(entry.id + '.description'), ...(entry.id === 'warrior' ? [classText('warrior.penalty')] : [])
                    ])
                ])))]),
            section(classHeading('activeSkills', { vector: 'bolt' }), [
                classText('online'), box('home-class-grid', advancedClasses.map(entry => panelBlock(classTile, [
                    classSprite(entry.id), className(entry.name), { visual: 'classLocation', data: entry.platforms },
                    classText(entry.id + '.location', 'span')
                ]))), { group: { tag: 'p' }, parts: [{ overlayLink: { label: 'home.classes.combatLink', detail: 'combat' } }] }
            ])
        ]
    },
    difficulties: {
        title: 'home.difficulties.title', showStatsUnavailable: false, articleClasses: 'home-detail-article home-difficulties-detail ui-guide',
        blocks: [
            difficultyText('intro'), panelBlock(difficultyPanel, [artwork('difficultyMatrix')]),
            section(difficultyHeading('quantity', { icon: 'loot' }), [
                difficultyText('quantityCopy'), panelBlock(difficultyPanel, [
                    difficultyText('multiplier', 'small'), artwork('difficultyBars'),
                    { ...difficultyText('comparison', 'small'), plain: true,
                        params: { nightmare: ['difficulty', 'nightmare'], hard: ['difficulty', 'hard'] } }
                ]), difficultyText('otherLoot')
            ]),
            section(difficultyHeading('unique', { icon: 'difficulties' }), [difficultyText('uniqueCopy'), difficultyText('bossLoot')]),
            section(difficultyHeading('selection', { icon: 'armor' }), [
                difficultyText('selectionCopy'), resourceBox({ ...monsterLoot, label: 'home.difficulties.monsters' }), resourceBox(afk)
            ])
        ]
    },
    combat: {
        title: 'catalog.mechanic.zone',
        blocks: [
            { paragraphs: ['home.pilot.combatIntro'], resource: { ...monsterLoot, label: 'home.pilot.monsters' } },
            {
                panels: [
                    combatMode('online', 'onlineIntro', 'attack', [
                        ['home.pilot.skillsOn', true], ['home.pilot.afkOff', false]
                    ]),
                    combatMode('offline', 'offlineIntro', 'afk', [
                        ['home.pilot.skillsOff', false], ['home.pilot.afkOn', true]
                    ])
                ]
            },
            {
                heading: 'home.pilot.afkRole',
                inline: { stat: afkStat, after: 'home.pilot.afkRoleCopy' }
            },
            hourglassTimeSkip('home.timeSkip.combat'),
            {
                heading: 'home.pilot.survival', icon: 'armor', divided: true,
                paragraphs: ['home.pilot.survivalArmor', 'home.pilot.survivalModes'],
                panels: [combatMode('online', 'survivalOnline', 'attack'), combatMode('offline', 'survivalOffline', 'afk')]
            },
            {
                heading: 'home.stats', divided: true,
                groups: [
                    { heading: 'home.pilot.combatEffectiveness', stats: [...combat, ...survivalStats] },
                    { heading: 'home.pilot.combatRewards', stats: rewards }
                ]
            },
            {
                heading: 'home.progression', divided: true,
                paragraphs: ['home.classes.combatProgression'],
                overlayLink: { label: 'home.classes.title', detail: 'classes-talents' }
            },
            pilotTools('combatCalculator')
        ]
    },
    'kill-faster': {
        title: 'home.kill',
        blocks: [
            { paragraphs: ['home.pilot.killIntro'] },
            {
                heading: 'home.pilot.moreDamage', sideIcon: 'attack',
                paragraphs: ['home.pilot.damageTime', 'home.pilot.damageCap'],
                inline: {
                    before: 'home.pilot.damageCheck',
                    link: afk,
                    linkOnly: true,
                    punctuation: '.'
                },
                stats: damageStats
            },
            { heading: 'home.pilot.lessDowntime', sideIcon: 'time', paragraphs: ['home.pilot.downtimeCopy'], stats: movementStats },
            { heading: 'home.pilot.improveSurvival', sideIcon: 'armor', paragraphs: ['home.pilot.improveSurvivalCopy'], stats: survivalStats },
            { heading: 'home.pilot.moreAfk', sideIcon: 'afk', paragraphs: ['home.pilot.moreAfkCopy', 'home.pilot.afkAfterCap'], stats: [afkStat] },
            pilotTools('killCalculator')
        ]
    },
    'monster-loot': {
        title: 'home.loot',
        blocks: [
            {
                heading: 'home.loot.kills', icon: 'attack',
                paragraphs: ['home.loot.killsCopy'],
                resource: detailLink('home.loot.killGuide', 'kill-faster')
            },
            {
                heading: 'home.loot.bonuses', icon: 'loot', divided: true,
                paragraphs: ['home.loot.bonusesCopy'],
                stackedPanels: [
                    {
                        heading: 'home.loot.base',
                        entries: [{ stat: 'combat_multiloot', copy: 'home.loot.baseCopy' }]
                    },
                    {
                        heading: 'home.loot.other',
                        entries: [{ stat: 'drop_quantity', copy: 'home.loot.otherCopy' }],
                        frequencies: [[0, 1], [100, 2], [200, 3], [300, 4]]
                    }
                ]
            },
            {
                heading: 'home.loot.cardsRunes', icon: 'cards', divided: true,
                paragraphs: ['home.loot.cardsRunesCopy'],
                stackedPanels: [{
                    entries: [
                        { stat: 'card_drop_chance', copy: 'home.loot.cardsCopy' },
                        { stat: 'rune_drop_chance', copy: 'home.loot.runesCopy' }
                    ]
                }]
            },
            {
                heading: 'home.pilot.tools', divided: true,
                tools: [
                    { ...annotated(monsterLoot, 'home.loot.monstersNote'), icon: 'cards' },
                    annotated(afk, 'home.loot.calculatorNote')
                ]
            }
        ]
    }
};

export const homepageGuides = [];

export function bonusDestination(id, definitions) {
    const stat = definitions.find(entry => entry.id === id);
    if (!stat) return null;
    const key = definitions.find(entry => entry.key === stat.key) === stat ? stat.key : id;
    return { ...link(stat.label, `/bonuses?${new URLSearchParams({ b: key || id })}`), displayLabel: true };
}
