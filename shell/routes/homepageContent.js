import { resolveShellRoute } from '../routing/routeResolver.js?v=e9b5811898';

const route = (key, label) => ({ href: resolveShellRoute(key).href, label, route: key });
const link = (label, href) => ({ label, href });
const tool = (label, key) => ({ ...link(label, `/tools?x=${key}`), displayLabel: true });

const items = route('catalog', 'nav.catalog');
const cards = route('cards', 'nav:cards');
const monsterLoot = { ...cards, label: 'home.loot.monsters' };
const smith = route('smith', 'nav:smith');
const allTools = route('tools', 'home.allTools');
const afk = tool('AFK Combat Calculator', 'a');
const recipes = tool('Smith Recipe Calculator', 's');
const engineer = tool('Engineering Planner', 'e');
const camp = tool('Camp Calculator', 'c');
const hourglass = tool('Hourglass Rebirth Calculator', 'h');
const throughput = link('home.throughput', '/tools?x=e&em=c');

const combat = ['attack', 'attack_speed', 'crit_chance', 'crit_damage', 'movement_speed', 'respawn_time'];
const loot = ['drop_quantity', 'combat_multiloot', 'card_drop_chance', 'rune_drop_chance'];
const smelting = ['smeltery_speed', 'smeltery_capacity', 'smeltery_multicraft'];

const gathering = {
    mining: {
        icon: ['◆', 'copper_ore'],
        primary: link('home.miningResources', '/items?m=vn'),
        related: [link('catalog.type.ore', '/items?m=vn&t=or')],
        stats: ['mining_power', 'mining_speed', 'mining_crit_chance', 'mining_crit_damage',
            'mining_multiloot', 'mining_offline_gains'],
        experience: 'mining_experience'
    },
    woodcutting: {
        icon: ['♧', 'goak_log'],
        primary: link('home.woodResources', '/items?m=tr'),
        related: [link('catalog.type.wood', '/items?m=tr&t=wd')],
        stats: ['woodcutting_power', 'woodcutting_speed', 'woodcutting_crit_chance',
            'woodcutting_crit_damage', 'woodcutting_multiloot', 'woodcutting_offline_gains'],
        experience: 'woodcutting_experience'
    },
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
const smithIcon = ['⚒', 'copper_bar'];

const engineeringStats = ['engineer_production_speed'];
const campProduction = ['camp_ore_production', 'camp_wood_production', 'camp_fish_production'];
const campLimits = ['camp_rp_cap', 'camp_squad_size'];
const engineeringIcon = ['⚙', 'blueprint'];
const campIcon = ['⌂', 'camp_rp'];
const hourglassIcon = ['⌛', 'sands_of_time'];
const engineeringResources = link('home.engineeringResources', '/items?m=en');

const annotated = (destination, note) => ({ ...destination, note });

export const homepageGoals = [
    { label: 'home.kill', description: 'home.killCopy', icon: combatIcon, detail: 'kill-faster',
        trigger: 'home.pilot.details', triggerLabel: 'home.pilot.killDetails', links: [afk] },
    { label: 'home.loot', description: 'home.lootCopy', icon: ['✦', 'gold'], detail: 'monster-loot',
        trigger: 'home.loot.details', links: [{ ...monsterLoot, label: 'home.loot.monstersLink' }] },
    { label: 'home.mine', description: 'home.mineCopy', icon: gathering.mining.icon,
        stats: gathering.mining.stats, links: [gathering.mining.primary, ...gathering.mining.related] },
    { label: 'home.chop', description: 'home.chopCopy', icon: gathering.woodcutting.icon,
        stats: gathering.woodcutting.stats, links: [gathering.woodcutting.primary, ...gathering.woodcutting.related] },
    { label: 'home.fish', description: 'home.fishCopy', icon: gathering.fishing.icon,
        stats: gathering.fishing.stats, links: [gathering.fishing.primary, ...gathering.fishing.related] },
    { label: 'home.craft', description: 'home.craftCopy', icon: smithIcon,
        stats: smelting, links: [annotated(recipes, 'home.recipesNote'), smith] },
    { label: 'home.engineeringGoal', description: 'home.engineeringGoalCopy', icon: engineeringIcon,
        stats: engineeringStats, links: [annotated(engineer, 'home.engineerNote'), throughput, engineeringResources] },
    { label: 'home.campGoal', description: 'home.campGoalCopy', icon: campIcon,
        stats: [...campProduction, 'camp_rp_rate', ...campLimits], links: [annotated(camp, 'home.campNote')] },
    { label: 'home.rebirthGoal', description: 'home.rebirthGoalCopy', icon: hourglassIcon,
        stats: ['hourglass_five_item_merge', 'sand_generator_speed', 'timeline_engine_speed'],
        links: [annotated(hourglass, 'home.hourglassNote')] }
];

export const homepageSections = [
    {
        id: 'mechanics',
        cards: [
            { label: 'catalog.mechanic.zone', icon: combatIcon, detail: 'combat' },
            gatheringMechanic('catalog.mechanic.vein', gathering.mining),
            gatheringMechanic('catalog.mechanic.tree', gathering.woodcutting),
            gatheringMechanic('catalog.mechanic.fishing', gathering.fishing),
            { label: 'home.smithing', icon: smithIcon, primary: smith, stats: smelting,
                related: [recipes, link('home.smeltingResources', '/items?m=sm')] },
            { label: 'home.hunter', icon: ['◎', 'hunting_key'],
                stats: ['hunter_max_level', 'hunter_cost_reduction', 'hunter_upgrade_refund',
                    'hunting_keys_from_quests', 'hunting_keys_capacity'] },
            { label: 'home.bonfire', icon: ['♨', 'ash'],
                stats: ['fuel_capacity', 'fuel_efficiency', 'ash_upgrades_discount', 'ash_chance', 'sacrifice_max_level'],
                related: [link('home.heatedRespawn', '/bonuses?b=rt&cd=f')] },
            { label: 'home.engineer', icon: engineeringIcon, primary: engineer,
                stats: engineeringStats,
                related: [engineeringResources, throughput] },
            { label: 'home.curio', icon: ['✧', 'fate_spiral'], primary: link('home.curioItems', '/items?m=cu'),
                stats: ['curio_coins', 'curio_coin_capacity', 'curio_inventory'], related: [allTools] },
            { label: 'home.camp', icon: campIcon, primary: camp,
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

export const homepageDetails = {
    combat: {
        title: 'catalog.mechanic.zone',
        blocks: [
            { paragraphs: ['home.pilot.combatIntro'], resource: { ...cards, label: 'home.pilot.monsters' } },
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
            {
                heading: 'home.pilot.survival', icon: 'armor', divided: true,
                paragraphs: ['home.pilot.survivalArmor', 'home.pilot.survivalModes'],
                panels: [combatMode('online', 'survivalOnline'), combatMode('offline', 'survivalOffline')]
            },
            {
                heading: 'home.stats', divided: true,
                groups: [
                    { heading: 'home.pilot.combatEffectiveness', stats: [...combat, ...survivalStats] },
                    { heading: 'home.pilot.combatRewards', stats: rewards }
                ]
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
