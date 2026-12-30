import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BonusNavigation, groupBonusNavigation } from './BonusDesktopControls.js';
import { setLocale, translateLabel } from '../../i18n/locale.js';

const { bonus_types: bonuses } = JSON.parse(readFileSync(new URL('../bonuses.json', import.meta.url), 'utf8'));
const groups = groupBonusNavigation(bonuses);
const groupedBonuses = groups.flatMap(group => group.bonuses);

assert.equal(groupedBonuses.length, bonuses.length);
assert.deepEqual(new Set(groupedBonuses), new Set(bonuses));
assert.ok(!groups.some(group => group.label === 'Other'), 'all current definitions have meaningful categories');
const orderedCategories = {
    'Combat Stats': ['attack', 'attack_speed', 'crit_chance', 'crit_damage', 'phys_defence', 'magic_defence', 'movement_speed'],
    Attributes: ['strength', 'dexterity', 'intelligence', 'con', 'men'],
    'Health and Mana': ['hp', 'hp_regeneration', 'mana', 'mana_regeneration'],
    Loot: ['drop_quantity', 'combat_multiloot', 'card_drop_chance', 'rune_drop_chance', 'gold_multiplier'],
    'Experience and AFK': ['all_experience', 'combat_experience', 'offline_gains', 'combat_offline_gains'],
    World: ['respawn_time', 'portal_kills'],
    Mining: ['mining_power', 'mining_crit_chance', 'mining_crit_damage', 'mining_speed', 'mining_multiloot', 'mining_experience', 'mining_offline_gains'],
    Woodcutting: ['woodcutting_power', 'woodcutting_crit_chance', 'woodcutting_crit_damage', 'woodcutting_speed', 'woodcutting_multiloot', 'woodcutting_experience', 'woodcutting_offline_gains'],
    Fishing: ['fishing_power', 'fishing_speed', 'fishing_weight', 'fishing_multiloot', 'fishing_manual_multiloot', 'fishing_focus_multiloot', 'fishing_experience', 'fishing_offline_gains']
};
const reversedGroups = groupBonusNavigation([...bonuses].reverse());
for (const [label, ids] of Object.entries(orderedCategories)) {
    assert.deepEqual(groups.find(group => group.label === label).bonuses.map(bonus => bonus.id), ids);
    assert.deepEqual(reversedGroups.find(group => group.label === label).bonuses.map(bonus => bonus.id), ids,
        `${label} uses meaningful navigation order independent of the search input order`);
}
assert.ok(!groups.some(group => group.label === 'Professions'));
for (const [label, prefix] of [['Mining', 'mining_'], ['Woodcutting', 'woodcutting_'], ['Fishing', 'fishing_']]) {
    assert.deepEqual(new Set(groups.find(group => group.label === label).bonuses),
        new Set(bonuses.filter(bonus => bonus.id.startsWith(prefix))), `all ${label} bonuses have their own category`);
}
assert.deepEqual(groupBonusNavigation(bonuses.filter(bonus => bonus.id === 'camp_active_cats')),
    [{ label: 'Camp', bonuses: [bonuses.find(bonus => bonus.id === 'camp_active_cats')] }]);

const navigationContext = {
    $label: translateLabel,
    app: { filteredBonusTypes: bonuses, bonusPublicHref: bonus => '/bonuses?b=' + bonus.id }
};
const navigation = BonusNavigation.computed.navigation.call(navigationContext);
const categoryNodes = navigation.groups.flatMap(section => section.children);
assert.deepEqual(navigation.groups.filter(section => section.children.some(node => node.id === 'bonus-category:curios'))
    .map(section => section.id), ['bonus-section:mechanics']);
assert.deepEqual(new Set(categoryNodes.flatMap(category => category.children.map(node => node.target))), new Set(bonuses));
assert.equal(categoryNodes.length, groups.length, 'all bonus categories appear in the shared navigation');
assert.equal(categoryNodes.find(node => node.id === 'bonus-category:curios').label, 'Curios');
assert.ok(categoryNodes.every(category => !/\s/.test(category.id)), 'disclosure identifiers work with aria-controls');
assert.deepEqual(navigation.groups.find(section => section.id === 'bonus-section:professions').children.map(category => category.label),
    ['Mining', 'Woodcutting', 'Fishing']);

setLocale('ru');
assert.equal(BonusNavigation.computed.navigation.call(navigationContext).groups.flatMap(section => section.children)
    .find(node => node.id === 'bonus-category:curios').label, expectedRu.BonusDesktopControlstest1);
for (const group of groups) assert.notEqual(translateLabel(group.label), group.label, group.label);
assert.equal(BonusNavigation.computed.navigation.call(navigationContext).groups.find(section => section.id === 'bonus-section:professions').label, expectedRu.BonusDesktopControlstest2);
assert.equal(translateLabel('Character Settings'), expectedRu.BonusDesktopControlstest3);
setLocale('en');
