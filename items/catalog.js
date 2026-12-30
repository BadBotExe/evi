import { searchFold } from '../i18n/search-ru.js';
import { t, translateLabel } from '../i18n/locale.js';

export function sourceLocation(source, drop) {
    const act = source?.act ?? drop?.act;
    if (!act) return null;
    const actLabel = translateLabel('Act {0}', [String(act)]);
    if (source?.place) return t('catalog.location.' + source.place, { act }, actLabel);
    return source?.zone ? translateLabel('Act {0} Zone {1}', [String(act), String(source.zone)]) : actLabel;
}

const typeFamilies = ['curio', 'pet', 'rune'];
const typeByAssetFolder = {
    cards: 'card', materials: 'material', runes: 'rune', pets: 'pet',
    gear: 'gear', usables: 'usable'
};

function itemTypes(item) {
    const categories = [item.category ?? []].flat().filter(category => !/^act\d+$/.test(category));
    const families = typeFamilies.filter(family => categories.some(category => category.startsWith(family + '_')));
    const assetType = item.id.startsWith('recipe_') ? 'recipe'
        : typeByAssetFolder[(item.icon ?? item.image)?.split('/')[1]];
    return [...new Set([...families, ...categories, ...(assetType ? [assetType] : [])])];
}

export function catalogFilterTypes(items) {
    const types = new Set(items.flatMap(item => item.types));
    return [...types].filter(type => !typeFamilies.some(family => type.startsWith(family + '_')));
}

export function catalogSubtypeOptions(items, types) {
    const options = new Map(types.map(type => [type, new Set()]));
    for (const item of items) {
        for (const [type, subtypes] of item.subtypes) {
            for (const subtype of subtypes) options.get(type)?.add(subtype);
        }
    }
    return new Map([...options].filter(([, subtypes]) => subtypes.size > 1));
}

function sourceLeaves(source, sourcesById, visited = new Set()) {
    if (!source || visited.has(source.id)) return [];
    visited.add(source.id);
    if (source.type !== 'source_group') return [source];
    return (source.source_refs ?? []).flatMap(id => sourceLeaves(sourcesById.get(id), sourcesById, visited));
}

export function sourceMechanics(source, sourcesById, visited = new Set()) {
    return sourceLeaves(source, sourcesById, visited).map(entry => entry.mechanic ?? entry.type).filter(Boolean);
}

function resolveSource(ref, sourcesById) {
    const entry = typeof ref === 'string' ? { ref } : ref;
    const source = sourcesById.get(entry.ref);
    if (!source) return null;
    return {
        ...source,
        ...(source.type === 'source_group' ? { members: sourceLeaves(source, sourcesById).map(member => member.id) } : {}),
        modes: entry.modes ?? [],
        recipes: entry.recipes ?? source.recipes ?? [],
        during: (entry.during_refs ?? []).map(id => sourcesById.get(id)).filter(Boolean)
    };
}

function indexDrops(cardsData, itemsById, sourcesById) {
    const index = new Map();
    for (const category of cardsData.categories ?? []) {
        for (const card of category.cards ?? []) {
            if (card.placeholder) continue;
            const pond = cardsData.fishing?.ponds?.[card.id];
            const cardItem = itemsById.get(card.item_id);
            const locations = (cardItem?.source_refs ?? []).map(ref => resolveSource(ref, sourcesById))
                .filter(source => ['fishing', 'tree', 'vein', 'zone', 'boss'].includes(source?.type));
            const location = locations.length === 1 ? locations[0] : null;
            const act = location?.act ?? pond?.act ?? (Number(/^act(\d+)$/.exec(category.id)?.[1]) || null);
            const type = pond ? 'fishing' : location?.type ?? 'zone';
            const name = card.name ?? cardItem?.name?.replace(/ Card$/i, '') ?? card.id;
            for (const [mode, data] of Object.entries(card.modes ?? {})) {
                const ids = new Set((data.drops ?? []).filter(drop => drop.baseRate !== 0).map(drop => drop.item));
                if (pond) {
                    for (const id of [...Object.keys(pond.fish), ...Object.keys(pond.extra ?? {}), card.item_id, 'old_boot']) {
                        ids.add(id);
                    }
                }
                for (const id of ids) {
                    if (!itemsById.has(id)) continue;
                    if (!index.has(id)) index.set(id, new Map());
                    const drops = index.get(id);
                    if (!drops.has(card.id)) drops.set(card.id, { card, type, name, act, location, modes: [] });
                    drops.get(card.id).modes.push(mode);
                }
            }
        }
    }
    return index;
}

function indexItemBonuses(sources) {
    const byItem = new Map();
    for (const source of sources) {
        const id = source.item_id ?? source.id;
        if (!byItem.has(id)) byItem.set(id, new Set());
        for (const bonus of source.bonuses ?? []) byItem.get(id).add(bonus.bonus);
    }
    return byItem;
}

export function buildCatalog(items, sourceData, cardsData, bonusSources = []) {
    const itemsById = new Map(items.map(item => [item.id, item]));
    const sourcesById = new Map(sourceData.sources.map(source => [source.id, source]));
    const dropIndex = indexDrops(cardsData, itemsById, sourcesById);
    const bonusesByItem = indexItemBonuses(bonusSources);
    const gearSlots = new Map(bonusSources.filter(source => source.type === 'gear' && source.slot)
        .map(source => [source.item_id ?? source.id, source.slot]));
    const bonusFilters = Object.entries(sourceData.mechanic_bonus_filters ?? {});
    const itemFilters = Object.entries(sourceData.mechanic_item_filters ?? {});

    return [...itemsById.values()].map(item => {
        const types = itemTypes(item);
        const subtypes = new Map();
        for (const family of typeFamilies) {
            const members = types.filter(type => type.startsWith(family + '_'));
            if (members.length) subtypes.set(family, members);
        }
        const gearSlot = gearSlots.get(item.id);
        if (gearSlot && types.includes('gear')) subtypes.set('gear', [gearSlot]);
        const sources = (item.source_refs ?? []).map(ref => resolveSource(ref, sourcesById)).filter(Boolean);
        const drops = [...(dropIndex.get(item.id)?.values() ?? [])];
        const mechanics = new Set([
            ...itemFilters.filter(([, ids]) => ids.includes(item.id)).map(([mechanic]) => mechanic),
            ...sources.flatMap(source => [source, ...source.during].flatMap(entry => sourceMechanics(entry, sourcesById))),
            ...drops.map(drop => drop.type)
        ]);
        const mechanicBonuses = new Map();
        const itemBonuses = bonusesByItem.get(item.id);
        if (itemBonuses) {
            for (const [mechanic, bonuses] of bonusFilters) {
                const matches = bonuses.filter(id => itemBonuses.has(id));
                if (!matches.length) continue;
                mechanics.add(mechanic);
                mechanicBonuses.set(mechanic, matches);
            }
        }
        return { ...item, types, subtypes, sources, drops, mechanics, mechanicBonuses };
    });
}

function isCoveredSourceGroup(group, item) {
    if (!group.members?.length || group.during.length || group.recipes.length) return false;
    return group.members.every(id => {
        const sources = item.sources.filter(source => source.id === id && !source.during.length && !source.recipes.length);
        if (sources.some(source => !source.modes.length)) return true;
        const drops = item.drops.filter(drop => drop.location?.id === id);
        const modes = new Set([...sources, ...drops].flatMap(entry => entry.modes));
        return group.modes.length ? group.modes.every(mode => modes.has(mode)) : modes.size > 0;
    });
}

export function catalogBonusSourceHref(source, bonusData) {
    if (!source?.bonus_source_ref || !bonusData) return null;
    const target = bonusData.sources.find(entry => entry.id === source.bonus_source_ref);
    const typeKey = bonusData.types[target?.type]?.key;
    if (!typeKey) return null;
    return '/bonuses?' + new URLSearchParams({ v: 'i', iy: typeKey });
}

export function catalogSourceGroups(item) {
    const groups = new Map();
    const add = (type, entry) => {
        if (!groups.has(type)) groups.set(type, []);
        groups.get(type).push(entry);
    };

    for (const source of item.sources) {
        if (isCoveredSourceGroup(source, item)) continue;
        const linkedDrops = source.during.length ? [] : item.drops.filter(drop => drop.location?.id === source.id);
        const coveredModes = new Set(linkedDrops.flatMap(drop => drop.modes));
        const modes = source.modes.filter(mode => !coveredModes.has(mode));
        if (linkedDrops.length && !modes.length) continue;
        add(source.type, { source, modes });
    }
    for (const drop of item.drops) {
        add(drop.type, { source: drop.location, modes: drop.modes, drop });
    }
    return groups;
}

export function filterCatalog(items, { query = '', type = '', mechanic = '', ids = [], shared = false }, names) {
    if (shared) {
        const byId = new Map(items.map(item => [item.id, item]));
        return ids.map(id => byId.get(id)).filter(Boolean);
    }
    const normalize = value => value.toLowerCase().replaceAll(...searchFold).replaceAll('_', ' ');
    const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
    return items.filter(item =>
        (!type || item.types.includes(type)) &&
        (!mechanic || item.mechanics.has(mechanic)) &&
        (!terms.length || terms.every(term =>
            [...names(item), item.id].some(name => normalize(name).includes(term))
        ))
    );
}

export function filterDesktopCatalog(items, query, selections, names) {
    const matchesType = item => !selections.type.size || item.types.some(type => {
        if (!selections.type.has(type)) return false;
        const selected = selections.subtypes?.get(type);
        return !selected?.size || item.subtypes?.get(type)?.some(id => selected.has(id));
    });
    const matchesMechanic = item => !selections.mechanic.size ||
        [...item.mechanics].some(mechanic => selections.mechanic.has(mechanic));
    const counts = { type: new Map(), mechanic: new Map(), subtypes: new Map() };
    const filtered = [];
    function count(countsByValue, values) {
        for (const value of new Set(values)) {
            countsByValue.set(value, (countsByValue.get(value) ?? 0) + 1);
        }
    }

    for (const item of filterCatalog(items, { query }, names)) {
        const type = matchesType(item);
        const mechanic = matchesMechanic(item);
        if (type) count(counts.mechanic, item.mechanics);
        if (mechanic) {
            count(counts.type, item.types);
            for (const [parent, subtypes] of item.subtypes ?? []) {
                if (!selections.type.has(parent)) continue;
                if (!counts.subtypes.has(parent)) counts.subtypes.set(parent, new Map());
                count(counts.subtypes.get(parent), subtypes);
            }
        }
        if (type && mechanic) filtered.push(item);
    }
    return { filtered, counts };
}

export function catalogRouteKeys(items) {
    return {
        keyById: new Map(items.map(item => [item.id, item.key])),
        idByKey: new Map(items.map(item => [item.key, item.id]))
    };
}

export function parseCatalogSearch(search, idByKey) {
    const params = new URLSearchParams(search);
    const value = params.get('i') ?? params.get('items');
    const ids = (value ?? '').split(',').map(id => id.trim()).filter(Boolean)
        .map(id => idByKey?.get(id) ?? id);
    return { shared: value !== null, ids: [...new Set(ids)] };
}

export const catalogQueryLimit = 200;

function resolveFilter(value, choices, keys) {
    return choices.find(id => id === value || (value !== null && keys?.[id] === value)) ?? '';
}

export function parseCatalogFilters(search, types, mechanics, keys) {
    const params = new URLSearchParams(search);
    const filters = { query: (params.get('q') ?? '').slice(0, catalogQueryLimit) };
    for (const [param, name, choices] of [['t', 'type', types], ['m', 'mechanic', mechanics]]) {
        const values = (params.get(param) ?? '').split('-').map(value => resolveFilter(value, choices, keys?.[name + 's']));
        filters[name] = values[0] ?? '';
        if (values[0] && values.length > 1) filters[name + 's'] = [...new Set(values.filter(Boolean))];
    }
    const subtypes = [];
    for (const parent of filters.types ?? [filters.type]) {
        const key = keys ? keys.types[parent] : parent;
        const ids = (params.get('s.' + key) ?? '').split('-').filter(Boolean);
        if (parent && ids.length) subtypes.push([parent, ids]);
    }
    if (subtypes.length) filters.subtypes = subtypes;
    return filters;
}

export function catalogHref(ids = [], keyById, filters = {}, keys) {
    const { query, type, mechanic, shared = false } = filters;
    const params = new URLSearchParams();
    if (query?.trim()) params.set('q', query.slice(0, catalogQueryLimit));
    function addList(name, ids, mapping) {
        const values = ids.map(id => mapping ? mapping[id] : id).filter(Boolean);
        if (values.length) params.set(name, values.join('-'));
    }
    addList('t', filters.types ?? [type], keys?.types);
    addList('m', filters.mechanics ?? [mechanic], keys?.mechanics);
    for (const [parent, selected] of filters.subtypes ?? []) {
        const key = keys ? keys.types[parent] : parent;
        if (key) addList('s.' + key, selected);
    }
    const itemParam = shared || ids.length
        ? 'i=' + ids.map(id => encodeURIComponent(keyById?.get(id) ?? id)).join(',')
        : '';
    const search = [itemParam, params.toString()].filter(Boolean).join('&');
    return search ? '/items?' + search : '/items';
}
