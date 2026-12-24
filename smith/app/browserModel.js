import { normalizeSearchText } from '../../shell/search/searchQuery.js?v=ba06b3a3e8';
import gameRu from '../../i18n/game-ru.js?v=da4d80f411';
import { gameTerm, translateLabel } from '../../i18n/locale.js?v=e3a59bbaf9';

export function resolveSelectedSmithItemId(data, itemId, activeActIds = new Set()) {
    if (itemId && data?.itemsById?.[itemId]) return itemId;
    return buildSmithBrowseSections(data, '', '', activeActIds)[0]?.entries[0]?.item.id ?? '';
}

export function buildSmithGridEntries(tab, itemById, selectedItemId, query = '') {
    const normalizedQuery = normalizeSearchText(query);
    return (tab?.item_ids ?? [])
        .map(itemId => itemById[itemId] ?? null)
        .filter(Boolean)
        .filter(item => !normalizedQuery || [item.name, gameTerm('item', item.id, translateLabel(item.name)), gameRu.item[item.id], item.id]
            .some(name => name && normalizeSearchText(name).includes(normalizedQuery)))
        .map(item => ({
            item,
            isSelected: item.id === selectedItemId
        }));
}

export function buildSmithTabSummaries(data, activeActIds, query = '') {
    return (data?.tabs ?? []).map(tab => ({
        id: tab.id,
        label: tab.label,
        isActive: activeActIds.has(tab.id),
        count: buildSmithGridEntries(tab, data.itemsById, '', query).length
    }));
}

export function buildSmithBrowseSections(data, selectedItemId, query = '', activeActIds = new Set()) {
    return (data?.tabs ?? [])
        .filter(tab => !activeActIds.size || activeActIds.has(tab.id))
        .map(tab => ({
            actId: tab.id,
            label: tab.label,
            entries: buildSmithGridEntries(tab, data?.itemsById, selectedItemId, query)
        }))
        .filter(section => section.entries.length > 0);
}
