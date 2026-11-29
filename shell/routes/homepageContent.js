import { resolveShellRoute } from '../routing/routeResolver.js?v=e9b5811898';
import { serializeCardsRouteState } from '../../cards/app/urlState.js';
import { renderCampDetail, renderOptimizeCampDetail } from './homepageCamp.js';

const route = (key, label) => ({ href: resolveShellRoute(key).href, label, route: key });
const link = (label, href) => ({ label, href });
const tool = (label, key) => ({ ...link(label, `/tools?x=${key}`), displayLabel: true });

const items = route('catalog', 'nav.catalog');
const cardsLink = (label, filter) =>
    link(label, `${resolveShellRoute('cards').href}?${serializeCardsRouteState({ filter })}`);
const monsterLoot = cardsLink('home.loot.monsters', 'monsters');
const smithPath = resolveShellRoute('smith').href;
const smithRecipes = link('home.smith.recipes', `${smithPath}?a=a1`);
const smelteryRecipes = link('home.smith.smelteryRecipes', `${smithPath}?a=sm`);
const craftGuide = link('home.craft.guide', '/?detail=craft');
const smithMulticraft = link('display:Smeltery Multicraft', '/bonuses?b=sm');
const smithSpeed = link('stat:smeltery_speed', '/bonuses?b=sp');
const allTools = route('tools', 'home.allTools');
const afk = tool('AFK Combat Calculator', 'a');
const recipes = tool('Craft Planner', 's');
const camp = tool('Camp Calculator', 'c');
const hourglass = tool('Hourglass Rebirth Calculator', 'h');
const productionCalculator = { ...link('home.engineering.calculator', '/tools?x=e&em=c'), iconInLink: true };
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

const miningIcon = ['⛏', 'copper_pickaxe'];
const deposits = cardsLink('home.mining.deposits', 'ore');
const pickaxes = link('home.mining.pickaxes', '/bonuses?v=i&iy=g&is=px');
const mineGuide = link('home.mining.guide', '/?detail=mine-more-ore');
const miningPower = ['mining_power', 'mining_crit_chance', 'mining_crit_damage'];
const miningSpeed = 'mining_speed';
const miningAfk = 'mining_offline_gains';

const woodIcon = ['🪓', 'copper_axe'];
const trees = cardsLink('home.woodcutting.trees', 'trees');
const axes = link('home.woodcutting.axes', '/bonuses?v=i&iy=g&is=axe');
const woodGuide = link('home.woodcutting.guide', '/?detail=gather-more-wood');
const woodPower = ['woodcutting_power', 'woodcutting_crit_chance', 'woodcutting_crit_damage'];
const woodSpeed = 'woodcutting_speed';
const woodLoot = 'woodcutting_multiloot';
const woodAfk = 'woodcutting_offline_gains';

const gathering = {
    fishing: {
        icon: ['≈', 'swordfish'],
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

const combatIcon = ['⚔', 'copper_sword'];
export const classGuideSprites = {
    beginner: '/shell/images/mechanics/class-beginner.png',
    warrior: '/shell/images/mechanics/class-warrior.png',
    rogue: '/shell/images/mechanics/class-rogue.png',
    mage: '/shell/images/mechanics/class-mage.png'
};
const classesIcon = ['⚔', null, classGuideSprites.warrior];
export const difficultiesSprite = '/shell/images/mechanics/difficulties.png';
const smithIcon = ['⚒', null, '/shell/images/mechanics/smithing.png'];

const campProduction = ['camp_ore_production', 'camp_wood_production', 'camp_fish_production'];
const campLimits = ['camp_rp_cap', 'camp_squad_size'];
const engineeringIcon = ['⚙', null, '/shell/images/mechanics/engineer.png'];
const campIcon = ['⌂', null, '/shell/images/mechanics/camp.png'];
const hourglassIcon = ['⌛', null, '/shell/images/mechanics/hourglass.png'];

const annotated = (destination, note) => ({ ...destination, note });

export const homepageGoals = [
    { label: 'home.kill', description: 'home.killCopy', icon: combatIcon, detail: 'kill-faster',
        trigger: 'home.pilot.details', triggerLabel: 'home.pilot.killDetails', links: [afk] },
    { label: 'home.loot', description: 'home.lootCopy', icon: ['✦', 'gold'], detail: 'monster-loot',
        trigger: 'home.loot.details', links: [{ ...monsterLoot, label: 'home.loot.monstersLink' }] },
    { label: 'home.mine', description: 'home.mineCopy', icon: miningIcon, detail: 'mine-more-ore',
        trigger: mineGuide.label, links: [deposits] },
    { label: 'home.chop', description: 'home.chopCopy', icon: woodIcon, detail: 'gather-more-wood',
        trigger: woodGuide.label, links: [trees] },
    { label: 'home.fish', description: 'home.fishCopy', icon: gathering.fishing.icon,
        stats: gathering.fishing.stats, links: [gathering.fishing.primary, ...gathering.fishing.related] },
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
        id: 'mechanics',
        cards: [
            { label: 'catalog.mechanic.zone', icon: combatIcon, detail: 'combat' },
            { label: 'home.classes.title', icon: classesIcon, detail: 'classes-talents' },
            { label: 'home.difficulties.title', icon: ['◇', null, difficultiesSprite], detail: 'difficulties' },
            { label: 'display:Mining', icon: miningIcon, detail: 'mining' },
            { label: 'display:Woodcutting', icon: woodIcon, detail: 'woodcutting' },
            gatheringMechanic('catalog.mechanic.fishing', gathering.fishing),
            { label: 'nav:smith', icon: smithIcon, detail: 'smithing' },
            { label: 'mechanic:hunter', icon: ['◎', null, '/shell/images/mechanics/hunter.png'], detail: 'hunter' },
            { label: 'mechanic:bonfire', icon: ['♨', null, '/shell/images/mechanics/bonfire.png'], detail: 'bonfire' },
            { label: 'display:Engineer', icon: engineeringIcon, detail: 'engineer' },
            { label: 'display:Runes', icon: ['◇', null, '/shell/images/mechanics/runes.png'], detail: 'runes' },
            { label: 'display:Curios', icon: ['✧', null, '/shell/images/mechanics/curios.png'], detail: 'curio' },
            { label: 'catalog.type.pet', icon: ['🐾', null, '/shell/images/mechanics/pets.png'], detail: 'pets' },
            { label: 'home.camp', icon: campIcon, detail: 'camp', primary: camp,
                stats: [...campProduction, ...campLimits] },
            { label: 'home.hourglass', icon: hourglassIcon, primary: hourglass,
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

export const homepageDetails = {
    'optimize-camp': {
        title: 'home.optimizeCamp.title', icon: 'camp', panelVariant: 'ui-guide-overlay',
        render: renderOptimizeCampDetail, blocks: []
    },
    camp: { title: 'home.camp', icon: 'camp', panelVariant: 'ui-guide-overlay', render: renderCampDetail, blocks: [] },
    runes: {
        title: 'display:Runes', icon: 'runes',
        blocks: [
            { resource: { label: 'home.runes.itemsLink', href: '/items?t=rn' } },
            { resource: { label: 'home.runes.statsLink', href: '/bonuses?v=i&iy=ru' } },
            { resource: { label: 'home.runes.unlockLink', href: '/bonuses?v=b&b=rs&c=w' } }
        ]
    },
    pets: {
        title: 'catalog.type.pet', icon: 'pets',
        blocks: [
            { resource: { label: 'home.pets.statsLink', href: '/bonuses?v=i&iy=p' } },
            { resource: { label: 'home.pets.acquisitionLink', href: '/items?t=pt' } }
        ]
    },
    curio: {
        title: 'display:Curios', icon: 'curio',
        blocks: [
            { heading: 'rarity', icon: '◇' },
            { heading: 'pedestals', icon: '▦' },
            { heading: 'upgrading', icon: '↗' },
            { heading: 'production', icon: '◉' },
            { heading: 'dismantling', icon: '⚒' }
        ]
    },
    engineer: {
        title: 'display:Engineer', icon: 'engineer',
        blocks: [
            { paragraphs: ['home.engineering.intro'], resource: engineerUpgrades, opening: true },
            { heading: 'home.engineering.production', icon: 'engineer', divided: true,
                paragraphs: ['home.engineering.productionCopy'],
                chain: ['idea', 'blueprint', 'runic_blueprint', 'sun_scroll'],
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
        title: 'home.engineeringGoal', icon: 'engineer',
        blocks: [
            { heading: 'home.engineering.speed', icon: 'engineeringSpeed', opening: true,
                paragraphs: ['home.engineering.improveProductionCopy'], resource: productionUpgrades },
            { heading: 'home.engineering.balance', icon: 'engineeringBalance', divided: true,
                paragraphs: ['home.engineering.consumption', 'home.engineering.balanceCopy'],
                balance: { heading: 'home.engineering.example', production: 100, spent: 120 },
                afterPanels: ['home.engineering.exampleCopy'] },
            { heading: 'home.engineering.planning', icon: 'calculator', divided: true,
                paragraphs: ['home.engineering.planningCopy'], tool: productionCalculator },
            { heading: 'home.engineering.related', divided: true, resources: [productionUpgrades, engineerUpgrades] }
        ]
    },
    bonfire: {
        title: 'mechanic:bonfire',
        icon: 'bonfire',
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
        icon: 'hunter',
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
        icon: 'anvil',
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
        icon: 'attack',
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
        icon: 'pickaxe',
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
        icon: 'pickaxe',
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
        icon: 'axe',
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
        icon: 'axe',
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

    'classes-talents': { title: 'home.classes.title', icon: 'classGuide', blocks: [] },
    difficulties: {
        title: 'home.difficulties.title',
        icon: 'difficulties',
        links: [route('cards', 'home.difficulties.monsters'), afk],
        blocks: []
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
        icon: 'loot',
        blocks: [
            {
                heading: 'home.loot.kills', icon: 'attack',
                paragraphs: ['home.loot.killsCopy'],
                resource: link('home.loot.killGuide', '/?detail=kill-faster')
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
