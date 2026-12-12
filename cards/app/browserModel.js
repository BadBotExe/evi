export const cardFilterCategories = [
    { id: 'monsters', key: 'mo', label: 'cards.filterMonsters', mechanics: ['zone', 'boss'] },
    { id: 'ore', key: 'or', label: 'catalog.type.ore', mechanics: ['vein'] },
    { id: 'trees', key: 'tr', label: 'catalog.mechanic.tree', mechanics: ['tree'] },
    { id: 'fishing', key: 'fi', label: 'catalog.mechanic.fishing', mechanics: ['fishing'] }
];

export const desktopCardCategories = [
    { id: 'act1' },
    { id: 'act2' },
    { id: 'act3' },
    { id: 'act4' },
    { id: 'ore', label: 'cards.catalogMining', mechanic: 'vein' },
    { id: 'trees', label: 'cards.catalogWoodcutting', mechanic: 'tree' },
    { id: 'fishing' },
    { id: 'modes' }
];

export function desktopCategorySelection(filters) {
    return new Set(desktopCardCategories
        .filter(({ id }) => filters.has(id) || (id.startsWith('act') && filters.has('monsters')))
        .map(({ id }) => id));
}

function matchesCategory(card, categoryId, { id, mechanic }) {
    return mechanic ? card.sourceMechanics?.includes(mechanic) : categoryId === id;
}

export function normalizeCardSearchQuery(rawQuery) {
    return String(rawQuery ?? '').toLowerCase().trim();
}

export function matchesCardSearchQuery(card, query) {
    if (!query) return true;
    return [card.name, card.short_name, ...(card.searchNames ?? [])]
        .some(name => name?.toLowerCase().includes(query));
}

export function cardMatchesBrowserFilters(card, activeFilters, query, categoryId) {
    if (card.placeholder) return false;
    const categories = cardFilterCategories.filter(category => activeFilters.has(category.id));
    const exactCategories = desktopCardCategories.filter(({ id, label }) =>
        !label && id !== 'fishing' && activeFilters.has(id));
    const hasBonusFilter = activeFilters.size > categories.length + exactCategories.length;
    if ((categories.length || exactCategories.length) &&
        !categories.some(({ mechanics }) => card.sourceMechanics?.some(mechanic => mechanics.includes(mechanic))) &&
        !exactCategories.some(category => matchesCategory(card, categoryId, category))) return false;
    if (hasBonusFilter && !activeFilters.has(card.bonus_type)) return false;
    return matchesCardSearchQuery(card, query);
}

export function cardMatchesDesktopCategories(card, categoryId, selection) {
    return !card.placeholder && (!selection.size ||
        desktopCardCategories.some(category => selection.has(category.id) && matchesCategory(card, categoryId, category)));
}

export function countDesktopCardCategories(categories, query) {
    const counts = new Map(desktopCardCategories.map(({ id }) => [id, 0]));
    for (const category of categories ?? []) {
        for (const card of category.cards ?? []) {
            if (card.placeholder || !matchesCardSearchQuery(card, query)) continue;
            for (const filter of desktopCardCategories) {
                if (matchesCategory(card, category.id, filter)) {
                    counts.set(filter.id, counts.get(filter.id) + 1);
                }
            }
        }
    }
    return counts;
}

export function buildDesktopBrowserSections(categories, { activeFilters, query, selectedId }) {
    const selection = desktopCategorySelection(activeFilters);
    const sections = [];
    for (const category of categories ?? []) {
        const entries = (category.cards ?? [])
            .filter(card => cardMatchesDesktopCategories(card, category.id, selection) &&
                matchesCardSearchQuery(card, query))
            .map(card => ({ kind: 'card', card, isSelected: card.id === selectedId }));
        if (entries.length) sections.push({ label: category.label, entries });
    }
    return { sections, showEmptyMessage: !sections.length && Boolean(query || selection.size) };
}

export function buildMobileBrowserSections(categories, { activeFilters, query, selectedId }) {
    const sections = [];

    for (const category of categories ?? []) {
        const cards = (category.cards ?? []).filter(card => cardMatchesBrowserFilters(card, activeFilters, query, category.id));
        if (cards.length === 0) continue;

        sections.push({
            label: category.label,
            entries: cards.map(card => ({
                card,
                isSelected: card.id === selectedId
            }))
        });
    }

    return {
        sections,
        showEmptyMessage: sections.length === 0 && Boolean(query)
    };
}
