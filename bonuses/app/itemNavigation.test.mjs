import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setLocale, translateLabel } from '../../i18n/locale.js';
import { actionsMethods } from './actions.js';
import { displayMethods } from './display.js';
import { buildItemNavigation, itemNavigation, resolveNavigationLabel } from './itemNavigation.js';
import { BonusSourceResolver } from './sourceResolver.js';
import { BonusUrlState } from './urlState.js';
import { viewStateComputed } from './viewState.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const data = read('../bonuses.json');
const itemFile = read('../' + data.item_files[0]);
data.items = new Map((itemFile.items ?? itemFile).map(item => [item.id, item]));
const resolver = new BonusSourceResolver({ data });
data.sources = data.source_files.flatMap(path => {
    const file = read('../' + path);
    return file.bonuses.map(raw => {
        const source = resolver.resolveSourceItemRef(raw);
        return { ...source, type: source.type ?? file.type };
    });
});

function makeApp() {
    const app = {
        ...actionsMethods,
        ...displayMethods,
        data,
        $label: translateLabel,
        viewMode: 'item',
        itemSearch: '',
        itemType: null,
        itemSectionAllMode: true,
        hiddenItemSections: new Set(),
        ensureDataLoaded: async () => true,
        closeMobilePanels() {},
        syncUrl({ push = false } = {}) {
            this.lastSync = { push, search: this._buildItemViewParams().toString() };
        }
    };
    for (const [name, get] of Object.entries(viewStateComputed)) {
        Object.defineProperty(app, name, { get });
    }
    return app;
}

function flatten(nodes) {
    return nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
}

test('configuration covers each resolved type and has valid unique destinations and labels', () => {
    const app = makeApp();
    const groups = itemNavigation.groups(data);
    const nodes = flatten(groups);
    assert.deepEqual(groups.filter(group => group.children.some(node => node.id === 'type:curios'))
        .map(group => group.id), ['group:mechanics']);
    assert.equal(new Set(nodes.map(node => node.id)).size, nodes.length);
    const targets = nodes.filter(node => node.target);
    const typeTargets = targets.filter(node => !node.target.section).map(node => node.target.typeId);
    assert.equal(typeTargets.length, 17);
    assert.deepEqual(new Set(typeTargets), new Set(data.sources.map(source => source.type)));
    assert.equal(app.activeItemNavigation.id, itemNavigation.defaultEntryId);
    assert.equal(app.itemNavigation.destinations.length, targets.length);
    assert.equal(new Set(targets.map(({ target }) =>
        [target.typeId, target.section?.mode, target.section?.id].join('/')
    )).size, targets.length);
    for (const node of nodes) {
        const ref = node.label ?? node.heading;
        if (ref) assert.notEqual(resolveNavigationLabel(ref, data, translateLabel), ref.messageKey ?? ref.id);
        if (!node.target) assert.ok(node.children.length);
        if (node.target?.section) {
            app.itemType = node.target.typeId;
            assert.equal(app.itemSubfilterMode, node.target.section.mode);
            assert.ok(app.itemSectionCatalog.some(entry => entry.id === node.target.section.id));
        }
    }
    const hourglass = nodes.find(node => node.id === 'type:hourglass');
    assert.deepEqual(hourglass.children.map(entry => entry.target.section.id), [
        'hourglass_timeline', 'hourglass_awakening', 'hourglass_rift', 'hourglass_shop'
    ]);
    const progression = nodes.find(node => node.id === 'type:progression');
    assert.deepEqual(progression.children.map(group => group.children.map(entry => entry.target.section.id)), [
        ['progression_novice', 'progression_warrior', 'progression_rogue', 'progression_mage'],
        ['progression_mining', 'progression_woodcutting', 'progression_fishing']
    ]);
    app.itemType = 'gear';
    const gear = nodes.find(node => node.id === 'type:gear');
    const gearSlots = new Set(app.itemSectionCatalog.map(entry => entry.id));
    assert.deepEqual(gear.children.map(entry => entry.target.section.id),
        data.slot_types.filter(slot => gearSlots.has(slot.id)).map(slot => slot.id));
    assert.deepEqual(nodes.filter(node => node.id.startsWith('disclosure:')).map(node =>
        node.children.map(child => data.types[child.target.typeId].key)
    ), [['ep', 'e'], ['b', 'ba', 'bs']]);
});

test('menu and page follow the same catalog order for every section', () => {
    const app = makeApp();
    const nodes = flatten(app.itemNavigation.groups);
    for (const type of ['base_stats', 'progression', 'gear', 'hourglass']) {
        app.itemType = type;
        const menu = nodes.filter(node => node.target?.typeId === type && node.target.section)
            .map(node => node.target.section.id);
        assert.deepEqual(app.itemSections.map(section => section.id), menu, type);
    }
});

test('sidebar group labels and existing game terminology localize without changing ids', t => {
    t.after(() => setLocale('en'));
    const app = makeApp();
    const readLabels = locale => {
        setLocale(locale);
        return flatten(buildItemNavigation(data, app.itemTypeEntries, translateLabel).groups);
    };
    const en = readLabels('en');
    const ru = readLabels('ru');
    assert.deepEqual(en.map(node => node.id), ru.map(node => node.id));
    for (const nodes of [en, ru]) {
        assert.ok(nodes.every(node => node.label && !node.label.startsWith('bonuses.itemNav.')));
    }
    const label = (nodes, id) => nodes.find(node => node.id === id).label;
    assert.equal(label(en, 'group:mechanics'), 'Game Mechanics');
    assert.equal(label(ru, 'group:mechanics'), expectedRu.itemNavigationtest1);
    for (const [nodes, title, limits] of [[en, 'Curios', 'Curio Limits'], [ru, expectedRu.itemNavigationtest2, expectedRu.itemNavigationtest3]]) {
        assert.equal(label(nodes, 'type:curios'), title);
        assert.equal(label(nodes, 'type:base_stats/category:base_stats_curios'), limits);
        assert.equal(nodes.filter(node => node.label === title).length, 1);
    }
    assert.equal(label(en, 'type:hunter_upgrades'), 'Hunter');
    assert.equal(label(ru, 'type:hunter_upgrades'), expectedRu.itemNavigationtest4);
    assert.equal(label(en, 'type:camp_production'), 'Camp');
    assert.equal(label(ru, 'type:camp_production'), expectedRu.itemNavigationtest5);
    assert.equal(label(en, 'type:progression/category:progression_rogue'), 'Rogue');
    assert.equal(label(ru, 'type:progression/category:progression_rogue'), expectedRu.itemNavigationtest6);
    assert.equal(label(ru, 'type:gear/slot:chest'), expectedRu.itemNavigationtest7);
    app.itemType = 'gear';
    assert.equal(app.itemSubfilterEntries.find(entry => entry.id === 'chest').label, label(ru, 'type:gear/slot:chest'));
    setLocale('en');
    assert.equal(app.itemSubfilterEntries.find(entry => entry.id === 'chest').label, label(en, 'type:gear/slot:chest'));
});

test('Hourglass Awakening uses the menu translation in the section heading', async t => {
    t.after(() => setLocale('en'));
    const app = makeApp();
    await app.selectItemNavigation(app.itemNavigation.destinations.find(entry => entry.id === 'type:hourglass').target);
    for (const [locale, expected] of [['ru', expectedRu.itemNavigationtest8], ['en', 'Awakening']]) {
        setLocale(locale);
        const section = app.renderedItemSections.find(entry => entry.id === 'hourglass_awakening');
        assert.equal(section.label, expected);
    }
});

test('sidebar targets, filter chips and items share section state, independently of search', async () => {
    const app = makeApp();
    const route = new BonusUrlState(app);
    const select = id => app.selectItemNavigation(app.itemNavigation.destinations.find(entry => entry.id === id).target);
    const rogue = 'type:progression/category:progression_rogue';
    await select(rogue);
    assert.deepEqual(app.activeItemNavigation.ancestors, ['type:progression']);
    assert.deepEqual(app.visibleItemSections.map(section => section.id), ['progression_rogue']);
    assert.ok(app.isItemSectionSelected('progression_rogue'));
    assert.deepEqual(app.lastSync, { push: true, search: 'v=i&iy=pr&is=pr' });
    await select(rogue);
    assert.equal(app.lastSync.push, false);

    app.toggleItemSection('progression_fishing');
    assert.equal(app.activeItemNavigation.id, 'type:progression/category:progression_fishing');
    const destinationCount = app.itemNavigation.destinations.length;
    app.itemSearch = 'zero matches expected here';
    assert.deepEqual(app.visibleItemSections, []);
    assert.equal(app.itemNavigation.destinations.length, destinationCount);
    const search = app._buildItemViewParams();
    assert.equal(search.get('is'), 'pfi');
    route.applyItemViewState(search);
    assert.deepEqual(app.selectedItemSectionIds, ['progression_fishing']);
    await select(rogue);
    assert.deepEqual(app.selectedItemSectionIds, ['progression_rogue']);
    assert.equal(app._buildItemViewParams().get('iq'), app.itemSearch);
    await select('type:progression');
    assert.equal(app.lastSync.push, true);
    assert.equal(app._buildItemViewParams().has('is'), false);
    assert.equal(app.activeItemNavigation.id, 'type:progression');
    app.itemSearch = '';
    assert.equal(app.visibleItemSections.length, 7);
    assert.deepEqual(app.renderedItemSections, app.visibleItemSections);
});

test('gear slot links and sidebar selections share the existing slot filters', async () => {
    const app = makeApp();
    const route = new BonusUrlState(app);
    route.applyItemViewState(new URLSearchParams('iy=g&is=px'));
    assert.equal(app.activeItemNavigation.id, 'type:gear/slot:pickaxe');
    assert.deepEqual(app.activeItemNavigation.ancestors, ['type:gear']);
    assert.deepEqual(app.visibleItemSections.map(section => section.id), ['pickaxe']);

    const axe = app.itemNavigation.destinations.find(entry => entry.id === 'type:gear/slot:axe');
    await app.selectItemNavigation(axe.target);
    assert.ok(app.isItemSectionSelected('axe'));
    assert.deepEqual(app.lastSync, { push: true, search: 'v=i&iy=g&is=axe' });

    await app.selectItemNavigation({ typeId: 'gear' });
    assert.equal(app.activeItemNavigation.id, 'type:gear');
    assert.equal(app.visibleItemSections.length, app.itemSectionCatalog.length);
    assert.equal(app._buildItemViewParams().has('is'), false);
});

test('direct links and legacy hidden filters round-trip, including both Rune keys', () => {
    const app = makeApp();
    const route = new BonusUrlState(app);
    const apply = search => route.applyItemViewState(new URLSearchParams(search));
    for (const [key, section] of [['ae', 'rune_all_experience'], ['rp', 'rune_pre']]) {
        apply('iy=ru&is=' + key);
        assert.deepEqual(app.selectedItemSectionIds, [section]);
        assert.equal(app._buildItemViewParams().get('is'), key);
        assert.equal(app.activeItemNavigation.id, 'type:runes');
    }
    assert.equal(new Set(data.categories.map(section => section.key)).size, data.categories.length);
    apply('iy=ep&is=su');
    assert.deepEqual(app.selectedItemSectionIds, ['sun_scroll']);
    assert.deepEqual(app.activeItemNavigation.ancestors, ['disclosure:engineer']);
    apply('iy=ba');
    assert.equal(app.activeItemNavigation.id, 'type:bonfire_ash');
    assert.deepEqual(app.activeItemNavigation.ancestors, ['disclosure:bonfire']);
    apply('iy=cp&is=cphouse');
    assert.deepEqual(app.selectedItemSectionIds, ['camp_house']);
    apply('iy=pr&ih=pn-pm&is=pfi');
    assert.deepEqual([...app.hiddenItemSections], ['progression_novice', 'progression_mage']);
    assert.equal(app.activeItemNavigation.id, 'type:progression');
    assert.equal(app._buildItemViewParams().toString(), 'v=i&iy=pr&ih=pn-pm');
    apply('iy=unknown&is=pfi');
    assert.equal(app.activeItemNavigation.id, 'type:base_stats');
});


test('base stats groups cover all 37 values and use the shared category filters', async t => {
    t.after(() => setLocale('en'));
    const app = makeApp();
    const route = new BonusUrlState(app);
    const groups = {
        character: ['hp', 'hp_regeneration', 'mana', 'mana_regeneration', 'attack', 'attack_speed', 'movement_speed', 'crit_chance', 'crit_damage'],
        gathering: ['mining_power', 'mining_speed', 'woodcutting_power', 'woodcutting_speed', 'fishing_power', 'fishing_speed'],
        world: ['respawn_time', 'portal_kills', 'gold_multiplier', 'offline_gains'],
        camp: ['camp_active_cats', 'camp_squad_size', 'camp_tavern_offers', 'camp_storage_item_slots'],
        bonfire: ['fuel_capacity'],
        smithing: ['smeltery_capacity'],
        runes: ['rune_socket', 'rune_inventory', 'maximum_rune_stack'],
        curios: ['curio_coin_capacity', 'curio_inventory'],
        vendors: ['vendor_stock_1', 'vendor_stock_2', 'vendor_stock_3'],
        hunter: ['hunting_keys_capacity', 'hunting_keys_from_quests'],
        pets: ['pet_egg_cooldown'],
        hourglass: ['rift_worker']
    };
    const sections = app.visibleItemSections;
    assert.equal(app.renderedItemSections.length, 1);
    assert.deepEqual(app.renderedItemSections[0].items, sections.flatMap(section => section.items));
    assert.deepEqual(sections.map(section => section.id), Object.keys(groups).map(id => 'base_stats_' + id));
    assert.equal(sections.reduce((count, section) => count + section.items.length, 0), 13);
    for (const section of sections) {
        assert.equal(section.items.length, section.id === 'base_stats_character' ? 2 : 1);
        assert.deepEqual(section.items.flatMap(item => item.bonuses.map(bonus => bonus.bonus)), groups[section.id.slice('base_stats_'.length)]);
    }
    route.applyItemViewState(new URLSearchParams('iy=i&is=bs_character'));
    assert.equal(app.activeItemNavigation.id, 'type:base_stats/category:base_stats_character');
    const characterCards = app.renderedItemSections[0].items;
    assert.deepEqual(characterCards.map(item => item.id), ['base_stats_character', 'base_stats_combat']);
    assert.deepEqual(characterCards.map(item => item.bonuses.map(bonus => bonus.bonus)), [
        ['hp', 'hp_regeneration', 'mana', 'mana_regeneration'],
        ['attack', 'attack_speed', 'movement_speed', 'crit_chance', 'crit_damage']
    ]);
    assert.equal(app._buildItemViewParams().get('is'), 'bs_character');
    const camp = 'type:base_stats/category:base_stats_camp';
    route.applyItemViewState(new URLSearchParams('iy=i&is=bs_camp'));
    assert.equal(app.activeItemNavigation.id, camp);
    assert.deepEqual(app.visibleItemSections.map(section => section.id), ['base_stats_camp']);
    assert.deepEqual(app.renderedItemSections[0].items.map(item => item.id), ['base_stats_camp']);
    assert.equal(app.renderedItemSections[0].items[0].description, undefined);
    assert.equal(app._buildItemViewParams().get('is'), 'bs_camp');
    await app.selectItemNavigation({ typeId: 'base_stats' });
    assert.equal(app.visibleItemSections.length, 12);
    app.toggleItemSection('base_stats_gathering');
    assert.equal(app.activeItemNavigation.id, 'type:base_stats/category:base_stats_gathering');
    await app.selectItemNavigation({ typeId: 'base_stats' });
    app.itemSearch = 'Fishing Power';
    assert.deepEqual(app.visibleItemSections.map(section => section.id), ['base_stats_gathering']);
    setLocale('ru');
    assert.equal(app.itemNavigation.groups[0].children[0].children[0].label, expectedRu.itemNavigationtest9);
    assert.equal(translateLabel(characterCards[1].name), expectedRu.itemNavigationtest10);
    app.itemSearch = translateLabel('Fishing Power');
    assert.deepEqual(app.visibleItemSections.map(section => section.id), ['base_stats_gathering']);
});
